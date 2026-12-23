import json
from flask import Blueprint, Response, current_app, jsonify, request

from config import Config
from models import Assessment, EmergencyAlert, Patient, db
from services.alert_service import create_emergency_alert
from services.bedrock_service import bedrock_service
from services.nlp_engine import nlp_engine
from services.triage_service import classify_triage

assessments_bp = Blueprint("assessments", __name__)


@assessments_bp.route("/api/assessments", methods=["POST"])
def create_assessment():
    data = request.get_json(silent=True) or {}
    patient_id = data.get("patient_id")
    if not patient_id:
        return jsonify({"error": "patient_id is required"}), 400

    patient = db.session.get(Patient, int(patient_id))
    if not patient:
        return jsonify({"error": "Patient not found"}), 404

    symptoms_text = (data.get("symptoms") or patient.symptoms or "").strip()
    if not symptoms_text:
        return jsonify({"error": "symptoms text is required"}), 400

    duration = (data.get("duration") or patient.symptom_duration or "").strip()
    severity = (data.get("severity") or patient.symptom_severity or "").strip()

    analysis = nlp_engine.analyze_text(
        symptoms_text,
        explicit_duration=duration,
        explicit_severity=severity,
    )
    triage = classify_triage(
        analysis,
        existing_conditions=patient.existing_conditions,
        age=patient.age,
    )

    try:
        assessment = Assessment(
            patient_id=patient.id,
            detected_symptoms=json.dumps(analysis["detected_symptoms"], ensure_ascii=False),
            negated_symptoms=json.dumps(analysis["negated_symptoms"], ensure_ascii=False),
            warning_signs=json.dumps(triage["warning_signs"], ensure_ascii=False),
            duration_extracted=analysis["duration"],
            severity_extracted=analysis["severity"],
            priority=triage["priority"],
            classification_reason=triage["classification_reason"],
            recommended_escalation=triage["recommended_escalation"],
            matched_rules=json.dumps(triage["matched_rules"], ensure_ascii=False),
            ai_mode=bedrock_service.get_mode_status()["mode"],
            review_status="Pending Review",
        )
        db.session.add(assessment)
        db.session.commit()

        socketio = current_app.extensions.get("socketio")
        alert = None
        if assessment.priority == "RED":
            alert = create_emergency_alert(
                patient,
                assessment,
                triage["warning_signs"],
                triage["classification_reason"],
                socketio=socketio,
                simulate_smtp_failure=bool(data.get("simulate_smtp_failure", False)),
            )
        elif socketio:
            socketio.emit("dashboard_updated", {"reason": "new_assessment", "patient_id": patient.id})

        return jsonify(
            {
                "assessment": assessment.to_dict(include_patient=True, include_reviews=True),
                "alert": alert.to_dict() if alert else None,
            }
        ), 201
    except Exception as exc:
        db.session.rollback()
        return jsonify({"error": f"Failed to create assessment: {exc}"}), 500


@assessments_bp.route("/api/assessments", methods=["GET"])
def list_assessments():
    priority = (request.args.get("priority") or "").strip().upper()
    query = Assessment.query.order_by(Assessment.created_at.desc())
    if priority and priority != "ALL":
        query = query.filter_by(priority=priority)
    items = [a.to_dict(include_patient=True, include_reviews=True) for a in query.all()]
    return jsonify({"assessments": items, "total": len(items)})


@assessments_bp.route("/api/assessments/<int:assessment_id>", methods=["GET"])
def get_assessment(assessment_id: int):
    assessment = db.session.get(Assessment, assessment_id)
    if not assessment:
        return jsonify({"error": "Assessment not found"}), 404
    alert = EmergencyAlert.query.filter_by(assessment_id=assessment.id).first()
    data = assessment.to_dict(include_patient=True, include_reviews=True)
    data["alert"] = alert.to_dict() if alert else None
    return jsonify({"assessment": data})


@assessments_bp.route("/api/assessments/<int:assessment_id>/report", methods=["GET"])
def download_assessment_report(assessment_id: int):
    assessment = db.session.get(Assessment, assessment_id)
    if not assessment:
        return jsonify({"error": "Assessment not found"}), 404

    p = assessment.patient
    data = assessment.to_dict(include_patient=True, include_reviews=True)
    alert = EmergencyAlert.query.filter_by(assessment_id=assessment.id).first()

    lines = [
        "================================================================",
        "CareConnect AI — Preliminary Patient Triage Assessment Report",
        "================================================================",
        f"Patient ID:          {p.patient_code if p else assessment.patient_id}",
        f"Patient Name:        {p.name if p else 'Unknown'}",
        f"Age / Gender:        {p.age if p else 'N/A'} / {p.gender if p else 'N/A'}",
        f"Preferred Language:  {(p.preferred_language if p else 'en').upper()}",
        f"Assessment ID:       #{assessment.id}",
        f"Assessment Time:     {data['created_at']}",
        f"Suggested Priority:  {data['priority']}",
        f"Review Status:       {data['review_status']}",
        f"AI Mode:             {data['ai_mode']}",
        "",
        "REPORTED SYMPTOMS",
        "-----------------",
        p.symptoms if p else "N/A",
        f"Duration:            {data['duration_extracted'] or 'Not specified'}",
        f"Severity:            {data['severity_extracted'] or 'Not specified'}",
        f"Existing Conditions: {p.existing_conditions or 'None reported' if p else 'N/A'}",
        "",
        "DETECTED SYMPTOMS & WARNING SIGNS",
        "---------------------------------",
        f"Detected Symptoms:   {', '.join(data['detected_symptoms']) or 'None identified'}",
        f"Negated Symptoms:    {', '.join(data['negated_symptoms']) or 'None'}",
        f"Warning Signs:       {', '.join(data['warning_signs']) or 'None'}",
        "",
        "EXPLAINABLE CLASSIFICATION",
        "--------------------------",
        f"Reason:              {data['classification_reason']}",
        f"Recommended Action:  {data['recommended_escalation']}",
    ]

    if alert:
        lines += [
            "",
            "EMERGENCY ALERT RECORD",
            "----------------------",
            f"Alert Code:          {alert.alert_code}",
            f"Alert Status:        {alert.status}",
            f"Email Status:        {alert.email_status}",
            f"Acknowledged By:     {alert.acknowledged_by or 'Pending'}",
        ]

    if data.get("reviews"):
        lines += ["", "CLINICIAN REVIEWS", "-----------------"]
        for r in data["reviews"]:
            lines.append(
                f"- [{r['reviewed_at']}] {r['clinician_name']} | Decision: {r['reviewed_priority']} "
                f"({r['review_status']}) | Notes: {r['clinician_notes']}"
            )

    lines += [
        "",
        "----------------------------------------------------------------",
        f"CLINICAL SAFETY NOTICE: {Config.CLINICAL_DISCLAIMER}",
        "CareConnect AI does NOT provide medical diagnoses, prescriptions,",
        "or automatically contact emergency services.",
        "================================================================",
    ]

    report_text = "\n".join(lines)
    filename = f"CareConnect_Assessment_{p.patient_code if p else assessment.id}.txt"
    return Response(
        report_text,
        mimetype="text/plain; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
