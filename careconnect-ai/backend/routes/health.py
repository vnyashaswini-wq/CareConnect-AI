import json
import uuid
from flask import Blueprint, current_app, jsonify, request

from config import Config, DATA_DIR
from models import Assessment, ChatMessage, ChatSession, Patient, db
from services.alert_service import create_emergency_alert
from services.bedrock_service import bedrock_service
from services.email_service import email_service
from services.lex_service import lex_service
from services.nlp_engine import nlp_engine
from services.triage_service import classify_triage

health_bp = Blueprint("health", __name__)


def _read_json_file(filename: str):
    path = DATA_DIR / filename
    with open(path, "r", encoding="utf-8") as fh:
        return json.load(fh)


@health_bp.route("/api/health", methods=["GET"])
def health_check():
    db_ok = True
    try:
        db.session.execute(db.text("SELECT 1"))
    except Exception:
        db_ok = False
    return jsonify(
        {
            "status": "healthy" if db_ok else "degraded",
            "service": "CareConnect AI Backend",
            "database": "connected" if db_ok else "error",
            "ai_mode": bedrock_service.get_mode_status()["mode"],
            "lex_mode": lex_service.get_mode_status()["mode"],
            "email_mode": email_service.get_status()["mode"],
            "disclaimer": Config.CLINICAL_DISCLAIMER,
        }
    ), (200 if db_ok else 503)


@health_bp.route("/api/settings/status", methods=["GET"])
def settings_status():
    return jsonify(
        {
            "ai": bedrock_service.get_mode_status(),
            "lex": lex_service.get_mode_status(),
            "email": email_service.get_status(),
            "default_country": current_app.config.get("DEFAULT_COUNTRY", "IN"),
            "disclaimer": current_app.config.get("CLINICAL_DISCLAIMER", Config.CLINICAL_DISCLAIMER),
            "clinical_safety": {
                "diagnoses_enabled": False,
                "prescriptions_enabled": False,
                "auto_downgrade_critical": False,
                "emergency_services_auto_contacted": False,
                "pii_sent_to_external_ai": False,
            },
        }
    )


@health_bp.route("/api/emergency-contacts", methods=["GET"])
def emergency_contacts():
    contacts = _read_json_file("emergency_contacts.json")
    country = (request.args.get("country") or current_app.config.get("DEFAULT_COUNTRY", "IN")).upper()
    selected = contacts.get(country) or contacts["IN"]
    return jsonify({"country_code": country if country in contacts else "IN", "selected": selected, "all": contacts})


@health_bp.route("/api/resources", methods=["GET"])
def hospital_resources():
    return jsonify(_read_json_file("hospital_resources.json"))


@health_bp.route("/api/demo/scenarios", methods=["GET"])
def list_demo_scenarios():
    scenarios = _read_json_file("demo_scenarios.json")
    return jsonify({"scenarios": scenarios})


@health_bp.route("/api/demo/run/<scenario_id>", methods=["POST"])
def run_demo_scenario(scenario_id: str):
    scenarios = _read_json_file("demo_scenarios.json")
    scenario = next((s for s in scenarios if s["id"] == scenario_id), None)
    if not scenario:
        return jsonify({"error": f"Unknown demo scenario: {scenario_id}"}), 404

    socketio = current_app.extensions.get("socketio")
    p_data = scenario["patient"]
    patient_code = f"CC-DEMO-{uuid.uuid4().hex[:5].upper()}"
    simulate_aws_off = bool(scenario.get("simulate_aws_unavailable", False))
    simulate_smtp_fail = bool(scenario.get("simulate_smtp_failure", False))

    # Multi-turn chat scenario
    if "messages" in scenario:
        messages_text = scenario["messages"]
        combined_symptoms = " | ".join(messages_text)
        patient = Patient(
            patient_code=patient_code,
            name=p_data["name"],
            age=int(p_data.get("age", 40)),
            gender=p_data.get("gender", "Not specified"),
            symptoms=combined_symptoms,
            preferred_language=p_data.get("preferred_language", "en"),
            is_demo=True,
        )
        db.session.add(patient)
        db.session.flush()

        session_code = f"sess-{uuid.uuid4().hex[:10]}"
        session = ChatSession(
            patient_id=patient.id,
            session_id=session_code,
            language=patient.preferred_language,
            context_state="{}",
        )
        db.session.add(session)
        db.session.flush()

        ctx = {}
        current_priority = None
        last_analysis = None
        last_triage = None
        transcript = []

        for msg_text in messages_text:
            user_msg = ChatMessage(session_id=session.id, sender="patient", message=msg_text)
            db.session.add(user_msg)
            last_analysis = nlp_engine.analyze_text(msg_text, existing_context=ctx)
            ctx = last_analysis["context_state"]
            last_triage = classify_triage(
                last_analysis,
                age=patient.age,
                current_priority=current_priority,
            )
            current_priority = last_triage["priority"]
            reply, _ = nlp_engine.generate_contextual_reply(
                last_analysis,
                last_triage,
                language=patient.preferred_language,
                alert_created=(last_triage["priority"] == "RED"),
            )
            bot_msg = ChatMessage(
                session_id=session.id,
                sender="assistant",
                message=reply,
                metadata_json=json.dumps({"priority": current_priority}),
            )
            db.session.add(bot_msg)
            transcript.append({"patient": msg_text, "assistant": reply, "priority": current_priority})

        session.context_state = json.dumps(ctx, ensure_ascii=False)
        assessment = Assessment(
            patient_id=patient.id,
            detected_symptoms=json.dumps(last_analysis["detected_symptoms"], ensure_ascii=False),
            negated_symptoms=json.dumps(last_analysis["negated_symptoms"], ensure_ascii=False),
            warning_signs=json.dumps(last_triage["warning_signs"], ensure_ascii=False),
            duration_extracted=last_analysis["duration"],
            severity_extracted=last_analysis["severity"],
            priority=last_triage["priority"],
            classification_reason=last_triage["classification_reason"],
            recommended_escalation=last_triage["recommended_escalation"],
            matched_rules=json.dumps(last_triage["matched_rules"], ensure_ascii=False),
            ai_mode="Local NLP Demo Mode",
            review_status="Pending Review",
        )
        db.session.add(assessment)
        db.session.commit()

        alert = None
        if assessment.priority == "RED":
            alert = create_emergency_alert(
                patient,
                assessment,
                last_triage["warning_signs"],
                last_triage["classification_reason"],
                socketio=socketio,
                simulate_smtp_failure=simulate_smtp_fail,
            )
        elif socketio:
            socketio.emit("dashboard_updated", {"reason": "demo_scenario", "patient_id": patient.id})

        return jsonify(
            {
                "scenario": scenario,
                "patient": patient.to_dict(),
                "assessment": assessment.to_dict(include_patient=True),
                "alert": alert.to_dict() if alert else None,
                "session_id": session.session_id,
                "transcript": transcript,
            }
        ), 201

    # Single intake scenario
    symptoms_text = p_data["symptoms"]
    patient = Patient(
        patient_code=patient_code,
        name=p_data["name"],
        age=int(p_data.get("age", 35)),
        gender=p_data.get("gender", "Not specified"),
        symptoms=symptoms_text,
        symptom_duration=p_data.get("symptom_duration", ""),
        symptom_severity=p_data.get("symptom_severity", ""),
        existing_conditions=p_data.get("existing_conditions", ""),
        preferred_language=p_data.get("preferred_language", "en"),
        is_demo=True,
    )
    db.session.add(patient)
    db.session.flush()

    analysis = nlp_engine.analyze_text(
        symptoms_text,
        explicit_duration=patient.symptom_duration,
        explicit_severity=patient.symptom_severity,
    )
    triage = classify_triage(
        analysis,
        existing_conditions=patient.existing_conditions,
        age=patient.age,
    )
    ai_mode = (
        "Local NLP Demo Mode (AWS Fallback Verified)"
        if simulate_aws_off
        else bedrock_service.get_mode_status()["mode"]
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
        ai_mode=ai_mode,
        review_status="Pending Review",
    )
    db.session.add(assessment)
    db.session.commit()

    alert = None
    if assessment.priority == "RED":
        alert = create_emergency_alert(
            patient,
            assessment,
            triage["warning_signs"],
            triage["classification_reason"],
            socketio=socketio,
            simulate_smtp_failure=simulate_smtp_fail,
        )
    elif socketio:
        socketio.emit("dashboard_updated", {"reason": "demo_scenario", "patient_id": patient.id})

    return jsonify(
        {
            "scenario": scenario,
            "patient": patient.to_dict(),
            "assessment": assessment.to_dict(include_patient=True),
            "alert": alert.to_dict() if alert else None,
        }
    ), 201
