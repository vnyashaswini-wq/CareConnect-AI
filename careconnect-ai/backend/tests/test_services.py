from services.bedrock_service import BedrockService
from services.email_service import EmailService
from services.lex_service import LexV2Service
from services.nlp_engine import nlp_engine
from config import TestConfig


def test_bedrock_falls_back_gracefully():
    svc = BedrockService(TestConfig)
    assert svc.is_configured() is False
    assert svc.get_mode_status()["mode"] == "Local NLP Demo Mode"
    result = svc.generate_response(
        user_message="I have a mild cold",
        conversation_history=[],
        triage_summary={"priority": "GREEN", "priority_label": "GREEN", "detected_symptoms": ["Mild cold"]},
    )
    assert result is None


def test_lex_falls_back_locally():
    svc = LexV2Service(TestConfig)
    assert svc.is_configured() is False
    analysis = nlp_engine.analyze_text("Severe chest pain")
    intent = svc.recognize_intent("Severe chest pain", "sess-1", analysis)
    assert intent["intent"] == "EmergencyWarning"
    assert intent["source"] == "Local Intent Fallback"


def test_email_service_honest_demo_and_failure():
    svc = EmailService(TestConfig)
    demo_res = svc.send_emergency_alert(
        alert_code="ALT-1",
        patient_code="CC-1",
        warning_signs=["Chest pain"],
        priority="RED",
        timestamp="2026-01-01T00:00:00Z",
        assessment_id=1,
    )
    assert demo_res["email_status"] == "Demo Mode"

    fail_res = svc.send_emergency_alert(
        alert_code="ALT-2",
        patient_code="CC-2",
        warning_signs=["Chest pain"],
        priority="RED",
        timestamp="2026-01-01T00:00:00Z",
        assessment_id=2,
        simulate_failure=True,
    )
    assert fail_res["email_status"] == "Failed"
    assert "timeout" in fail_res["email_error"].lower()
