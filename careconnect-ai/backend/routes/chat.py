import json
import uuid
from flask import Blueprint, current_app, jsonify, request

from models import Assessment, ChatMessage, ChatSession, Patient, db, utc_now
from services.alert_service import create_emergency_alert
from services.bedrock_service import bedrock_service
from services.lex_service import lex_service
from services.nlp_engine import nlp_engine
from services.triage_service import classify_triage

chat_bp = Blueprint("chat", __name__)


def _find_session(session_identifier: str):
    session = ChatSession.query.filter_by(session_id=str(session_identifier)).first()
    if session:
        return session
    if str(session_identifier).isdigit():
        return db.session.get(ChatSession, int(session_identifier))
    return None


@chat_bp.route("/api/chat/sessions", methods=["GET"])
def list_chat_sessions():
    sessions = ChatSession.query.order_by(ChatSession.updated_at.desc()).all()
    return jsonify({"sessions": [s.to_dict(include_messages=True) for s in sessions]})


@chat_bp.route("/api/chat/sessions", methods=["POST"])
def create_chat_session():
    data = request.get_json(silent=True) or {}
    language = (data.get("language") or "en").lower()
    if language not in {"en", "te", "hi"}:
        language = "en"

    patient_id = data.get("patient_id")
    if patient_id is not None:
        patient = db.session.get(Patient, int(patient_id))
        if not patient:
            return jsonify({"error": "Patient not found"}), 404

    session_code = f"sess-{uuid.uuid4().hex[:12]}"
    session = ChatSession(
        patient_id=patient_id,
        session_id=session_code,
        language=language,
        context_state="{}",
    )
    db.session.add(session)
    db.session.flush()

    greetings = {
        "en": "Hello! I am CareConnect Assistant. Please describe your symptoms.",
        "te": "నమస్కారం! నేను CareConnect Assistant. దయచేసి మీ లక్షణాలను వివరించండి.",
        "hi": "नमस्ते! मैं CareConnect Assistant हूँ। कृपया अपने लक्षण बताएं।",
    }
    welcome = ChatMessage(
        session_id=session.id,
        sender="assistant",
        message=greetings[language],
        metadata_json=json.dumps({"intent": "StartAssessment", "mode": "Local NLP Demo Mode"}),
    )
    db.session.add(welcome)
    db.session.commit()

    return jsonify({"session": session.to_dict(include_messages=True)}), 201


@chat_bp.route("/api/chat/sessions/<session_identifier>", methods=["GET"])
def get_chat_session(session_identifier: str):
    session = _find_session(session_identifier)
    if not session:
        return jsonify({"error": "Chat session not found"}), 404
    return jsonify({"session": session.to_dict(include_messages=True)})


@chat_bp.route("/api/chat", methods=["POST"])
def send_chat_message():
    data = request.get_json(silent=True) or {}
    message_text = (data.get("message") or "").strip()
    if not message_text:
        return jsonify({"error": "Message cannot be empty"}), 400

    language = (data.get("language") or "en").lower()
    if language not in {"en", "te", "hi"}:
        language = "en"

    simulate_aws_unavailable = bool(data.get("simulate_aws_unavailable", False))
    session_code = data.get("session_id")
    patient_id = data.get("patient_id")

    session = _find_session(session_code) if session_code else None
    if not session:
        session = ChatSession(
            patient_id=int(patient_id) if patient_id else None,
            session_id=session_code or f"sess-{uuid.uuid4().hex[:12]}",
            language=language,
            context_state="{}",
        )
        db.session.add(session)
        db.session.flush()
    else:
        session.language = language
        if patient_id and not session.patient_id:
            session.patient_id = int(patient_id)

    try:
        ctx = json.loads(session.context_state or "{}")
    except ValueError:
        ctx = {}
    previous_priority = ctx.get("last_priority")

    # Save patient message
    user_msg = ChatMessage(
        session_id=session.id,
        sender="patient",
        message=message_text,
        metadata_json=json.dumps({"language": language}),
    )
    db.session.add(user_msg)
    db.session.flush()

    # STEP 1: Deterministic emergency & NLP extraction ALWAYS runs BEFORE any AWS/AI call
    analysis = nlp_engine.analyze_text(message_text, existing_context=ctx)
    patient_obj = db.session.get(Patient, session.patient_id) if session.patient_id else None
    triage = classify_triage(
        analysis,
        existing_conditions=patient_obj.existing_conditions if patient_obj else "",
        age=patient_obj.age if patient_obj else None,
        current_priority=previous_priority,
    )

    # STEP 2: Optional Amazon Lex V2 intent detection (with local fallback)
    lex_result = lex_service.recognize_intent(
        message_text,
        session_id=session.session_id,
        analysis=analysis,
        simulate_unavailable=simulate_aws_unavailable,
    )

    # STEP 3: Create linked patient + assessment + emergency alert immediately on RED warning
    alert_obj = None
    assessment_obj = None
    socketio = current_app.extensions.get("socketio")

    if triage["priority"] == "RED" and triage.get("needs_alert"):
        if not patient_obj:
            patient_obj = Patient(
                patient_code=f"CC-CHAT-{uuid.uuid4().hex[:5].upper()}",
                name=(data.get("patient_name") or "Chatbot Visitor (Demo)").strip(),
                age=int(data.get("age") or 40),
                gender="Not specified",
                symptoms=message_text,
                symptom_duration=analysis["duration"],
                symptom_severity=analysis["severity"] or "severe",
                preferred_language=language,
                is_demo=True,
            )
            db.session.add(patient_obj)
            db.session.flush()
            session.patient_id = patient_obj.id

        assessment_obj = Assessment(
            patient_id=patient_obj.id,
            detected_symptoms=json.dumps(analysis["detected_symptoms"], ensure_ascii=False),
            negated_symptoms=json.dumps(analysis["negated_symptoms"], ensure_ascii=False),
            warning_signs=json.dumps(triage["warning_signs"], ensure_ascii=False),
            duration_extracted=analysis["duration"],
            severity_extracted=analysis["severity"],
            priority="RED",
            classification_reason=triage["classification_reason"],
            recommended_escalation=triage["recommended_escalation"],
            matched_rules=json.dumps(triage["matched_rules"], ensure_ascii=False),
            ai_mode="Emergency Rule Engine (Priority Override)",
            review_status="Pending Review",
        )
        db.session.add(assessment_obj)
        db.session.flush()
        db.session.commit()

        alert_obj = create_emergency_alert(
            patient_obj,
            assessment_obj,
            triage["warning_signs"],
            triage["classification_reason"],
            socketio=socketio,
        )

    # STEP 4: Generate response (Local NLP always runs first for RED; Bedrock optional for non-RED)
    ai_mode = "Local NLP Demo Mode"
    translation_note = ""
    reply_text = ""

    if triage["priority"] != "RED" and not simulate_aws_unavailable:
        history = [
            {"sender": m.sender, "message": m.message}
            for m in sorted(session.messages, key=lambda x: x.id or 0)
        ]
        bedrock_out = bedrock_service.generate_response(
            user_message=message_text,
            conversation_history=history,
            triage_summary={
                "priority": triage["priority"],
                "priority_label": triage["priority_label"],
                "detected_symptoms": analysis["detected_symptoms"],
            },
            language=language,
            simulate_unavailable=simulate_aws_unavailable,
        )
        if bedrock_out:
            reply_text = bedrock_out["reply"]
            ai_mode = bedrock_out["mode"]

    if not reply_text:
        reply_text, translation_note = nlp_engine.generate_contextual_reply(
            analysis,
            triage,
            language=language,
            alert_created=(alert_obj is not None or triage["priority"] == "RED"),
        )
        if triage["priority"] == "RED":
            ai_mode = "Emergency Rule Engine (Priority Override)"

    # Persist updated conversation context
    new_ctx = analysis["context_state"]
    new_ctx["last_priority"] = triage["priority"]
    new_ctx["last_intent"] = lex_result["intent"]
    session.context_state = json.dumps(new_ctx, ensure_ascii=False)
    session.updated_at = utc_now()

    metadata = {
        "priority": triage["priority"],
        "priority_label": triage["priority_label"],
        "detected_symptoms": analysis["detected_symptoms"],
        "negated_symptoms": analysis["negated_symptoms"],
        "warning_signs": triage["warning_signs"],
        "duration": analysis["duration"],
        "severity": analysis["severity"],
        "intent": lex_result["intent"],
        "intent_source": lex_result["source"],
        "ai_mode": ai_mode,
        "corrections_applied": analysis["corrections_applied"],
        "translation_note": translation_note,
        "alert_code": alert_obj.alert_code if alert_obj else None,
        "classification_reason": triage["classification_reason"],
        "recommended_escalation": triage["recommended_escalation"],
    }

    bot_msg = ChatMessage(
        session_id=session.id,
        sender="assistant",
        message=reply_text,
        metadata_json=json.dumps(metadata, ensure_ascii=False),
    )
    db.session.add(bot_msg)
    db.session.commit()

    return jsonify(
        {
            "session_id": session.session_id,
            "user_message": user_msg.to_dict(),
            "assistant_message": bot_msg.to_dict(),
            "triage": triage,
            "analysis": {
                "detected_symptoms": analysis["detected_symptoms"],
                "negated_symptoms": analysis["negated_symptoms"],
                "duration": analysis["duration"],
                "severity": analysis["severity"],
                "corrections_applied": analysis["corrections_applied"],
            },
            "intent": lex_result,
            "ai_mode": ai_mode,
            "translation_note": translation_note,
            "alert": alert_obj.to_dict() if alert_obj else None,
            "assessment_id": assessment_obj.id if assessment_obj else None,
        }
    )
