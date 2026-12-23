import json
import uuid
from flask import Blueprint, current_app, jsonify, request

from models import Assessment, Patient, db
from services.alert_service import create_emergency_alert
from services.bedrock_service import bedrock_service
from services.nlp_engine import nlp_engine
from services.triage_service import classify_triage

patients_bp = Blueprint("patients", __name__)

PRIORITY_RANK = {"RED": 0, "YELLOW": 1, "GREY": 2, "GREEN": 3}


@patients_bp.route("/api/patients", methods=["POST"])
def create_patient():
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    symptoms = (data.get("symptoms") or "").strip()
    raw_age = data.get("age")

    errors = {}
    if not name or len(name) < 2:
        errors["name"] = "Patient name must be at least 2 characters."
    try:
        age = int(raw_age)
        if age < 0 or age > 125:
            errors["age"] = "Age must be between 0 and 125."
    except (TypeError, ValueError):
        errors["age"] = "Please enter a valid numeric age."
        age = 0
    if not symptoms or len(symptoms) < 3:
        errors["symptoms"] = "Please describe primary symptoms (at least 3 characters)."

    if errors:
        return jsonify({"error": "Validation failed", "details": errors}), 400

    patient_code = f"CC-{uuid.uuid4().hex[:6].upper()}"
    language = (data.get("preferred_language") or "en").lower()
    if language not in {"en", "te", "hi"}:
        language = "en"

    patient = Patient(
        patient_code=patient_code,
        name=name,
        age=age,
        gender=(data.get("gender") or "Not specified").strip(),
        contact_number=(data.get("contact_number") or "").strip(),
        symptoms=symptoms,
        symptom_duration=(data.get("symptom_duration") or "").strip(),
        symptom_severity=(data.get("symptom_severity") or "").strip(),
        existing_conditions=(data.get("existing_conditions") or "").strip(),
        additional_info=(data.get("additional_info") or "").strip(),
        preferred_language=language,
        location_note=(data.get("location_note") or "").strip() if data.get("location_permission") else "",
        is_demo=bool(data.get("is_demo", True)),
    )

    try:
        db.session.add(patient)
        db.session.flush()

        # Automatically generate triage assessment if requested (default True)
        assessment = None
        alert = None
        if data.get("auto_assess", True):
            combined_text = " ".join(
                part
                for part in [
                    patient.symptoms,
                    patient.additional_info,
                ]
                if part
            )
            analysis = nlp_engine.analyze_text(
                combined_text,
                explicit_duration=patient.symptom_duration,
                explicit_severity=patient.symptom_severity,
            )
            triage = classify_triage(
                analysis,
                existing_conditions=patient.existing_conditions,
                age=patient.age,
            )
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
                socketio.emit("dashboard_updated", {"reason": "new_patient", "patient_id": patient.id})
        else:
            db.session.commit()

        return jsonify(
            {
                "patient": patient.to_dict(),
                "assessment": assessment.to_dict(include_patient=True) if assessment else None,
                "alert": alert.to_dict() if alert else None,
            }
        ), 201
    except Exception as exc:
        db.session.rollback()
        return jsonify({"error": f"Failed to register patient: {exc}"}), 500


@patients_bp.route("/api/patients", methods=["GET"])
def list_patients():
    search = (request.args.get("search") or "").strip().lower()
    priority_filter = (request.args.get("priority") or "").strip().upper()
    review_filter = (request.args.get("review_status") or "").strip().lower()
    sort_by = (request.args.get("sort") or "priority").strip().lower()

    patients = Patient.query.all()
    results = [p.to_dict() for p in patients]

    if search:
        results = [
            p
            for p in results
            if search in p["name"].lower()
            or search in p["patient_code"].lower()
            or search in p["symptoms"].lower()
        ]
    if priority_filter and priority_filter != "ALL":
        results = [p for p in results if p["latest_priority"] == priority_filter]
    if review_filter and review_filter != "all":
        results = [p for p in results if p["latest_review_status"].lower() == review_filter]

    if sort_by == "newest":
        results.sort(key=lambda p: p["created_at"] or "", reverse=True)
    elif sort_by == "oldest":
        results.sort(key=lambda p: p["created_at"] or "")
    else:
        # Critical patients MUST appear at the top of the queue (newest first within each tier)
        results.sort(key=lambda p: p["created_at"] or "", reverse=True)
        results.sort(key=lambda p: PRIORITY_RANK.get(p["latest_priority"], 9))

    return jsonify({"patients": results, "total": len(results)})


@patients_bp.route("/api/patients/<int:patient_id>", methods=["GET"])
def get_patient(patient_id: int):
    patient = db.session.get(Patient, patient_id)
    if not patient:
        return jsonify({"error": "Patient not found"}), 404
    return jsonify({"patient": patient.to_dict(include_assessments=True)})
