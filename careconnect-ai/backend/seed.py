import json
from datetime import datetime, timedelta, timezone
import uuid

from models import (
    Assessment,
    ChatMessage,
    ChatSession,
    ClinicianReview,
    EmergencyAlert,
    Notification,
    Patient,
    db,
)
from services.nlp_engine import nlp_engine
from services.triage_service import classify_triage


FICTIONAL_PATIENTS = [
    {
        "patient_code": "CC-1001",
        "name": "Aarav Sharma",
        "age": 59,
        "gender": "Male",
        "symptoms": "Severe chest pain and difficulty breathing with sweating",
        "duration": "25 minutes",
        "severity": "severe",
        "conditions": "Hypertension",
        "lang": "en",
        "days_ago": 0,
        "hours_ago": 1,
        "review_status": "Pending Review",
        "email_status": "Demo Mode",
        "alert_status": "Active",
    },
    {
        "patient_code": "CC-1002",
        "name": "Lakshmi Narayana",
        "age": 66,
        "gender": "Female",
        "symptoms": "Sudden face drooping and slurred speech, right arm weakness",
        "duration": "15 minutes",
        "severity": "severe",
        "conditions": "Diabetes Type 2",
        "lang": "te",
        "days_ago": 0,
        "hours_ago": 3,
        "review_status": "In Review",
        "email_status": "Demo Mode",
        "alert_status": "Acknowledged",
        "ack_by": "Dr. Kavya Rao",
        "note": "Escalated immediately to stroke pathway team for rapid imaging review.",
    },
    {
        "patient_code": "CC-1003",
        "name": "Dev Patel",
        "age": 31,
        "gender": "Male",
        "symptoms": "Heavy bleeding from a deep wound after a road accident",
        "duration": "10 minutes",
        "severity": "severe",
        "conditions": "None reported",
        "lang": "en",
        "days_ago": 1,
        "hours_ago": 2,
        "review_status": "Reviewed",
        "email_status": "Failed",
        "email_error": "Demo SMTP timeout recorded; alert remained visible in dashboard.",
        "alert_status": "Acknowledged",
        "ack_by": "Dr. Sanjay Kulkarni",
        "note": "Trauma bay notified directly. Hemostasis protocol initiated.",
    },
    {
        "patient_code": "CC-1004",
        "name": "Priya Menon",
        "age": 36,
        "gender": "Female",
        "symptoms": "High fever with chills and persistent vomiting since yesterday",
        "duration": "2 days",
        "severity": "moderate",
        "conditions": "None reported",
        "lang": "en",
        "days_ago": 1,
        "hours_ago": 5,
        "review_status": "Pending Review",
    },
    {
        "patient_code": "CC-1005",
        "name": "Mohammed Farhan",
        "age": 48,
        "gender": "Male",
        "symptoms": "Severe abdominal pain and moderate dizziness since morning",
        "duration": "6 hours",
        "severity": "moderate",
        "conditions": "History of gastritis",
        "lang": "hi",
        "days_ago": 2,
        "hours_ago": 4,
        "review_status": "In Review",
    },
    {
        "patient_code": "CC-1006",
        "name": "Neha Deshmukh",
        "age": 28,
        "gender": "Female",
        "symptoms": "Fast heartbeat palpitations and persistent cough for days",
        "duration": "3 days",
        "severity": "moderate",
        "conditions": "Mild asthma",
        "lang": "en",
        "days_ago": 2,
        "hours_ago": 8,
        "review_status": "Pending Review",
    },
    {
        "patient_code": "CC-1007",
        "name": "Suresh Reddy",
        "age": 43,
        "gender": "Male",
        "symptoms": "Spreading rash and painful swelling around lower leg",
        "duration": "2 days",
        "severity": "moderate",
        "conditions": "None reported",
        "lang": "te",
        "days_ago": 3,
        "hours_ago": 3,
        "review_status": "Reviewed",
        "note": "Scheduled for same-day clinical inspection for possible skin infection.",
    },
    {
        "patient_code": "CC-1008",
        "name": "Anjali Gupta",
        "age": 24,
        "gender": "Female",
        "symptoms": "Mild cold, runny nose, and slight sore throat with no chest pain",
        "duration": "2 days",
        "severity": "mild",
        "conditions": "None",
        "lang": "hi",
        "days_ago": 3,
        "hours_ago": 9,
        "review_status": "Reviewed",
        "note": "Routine supportive advice pending follow-up if symptoms worsen.",
    },
    {
        "patient_code": "CC-1009",
        "name": "Karthik Iyer",
        "age": 33,
        "gender": "Male",
        "symptoms": "Mild headache and tired body ache after work",
        "duration": "1 day",
        "severity": "mild",
        "conditions": "None",
        "lang": "en",
        "days_ago": 4,
        "hours_ago": 6,
        "review_status": "Pending Review",
    },
    {
        "patient_code": "CC-1010",
        "name": "Sneha Banerjee",
        "age": 27,
        "gender": "Female",
        "symptoms": "Mild nausea and indigestion after meals",
        "duration": "1 day",
        "severity": "mild",
        "conditions": "None reported",
        "lang": "en",
        "days_ago": 4,
        "hours_ago": 11,
        "review_status": "Reviewed",
        "note": "Low apparent urgency; routine clinician sign-off recorded.",
    },
    {
        "patient_code": "CC-1011",
        "name": "Ramesh Verma",
        "age": 54,
        "gender": "Male",
        "symptoms": "Not feeling well since last week",
        "duration": "",
        "severity": "",
        "conditions": "",
        "lang": "en",
        "days_ago": 5,
        "hours_ago": 4,
        "review_status": "Pending Review",
    },
    {
        "patient_code": "CC-1012",
        "name": "Fatima Siddiqui",
        "age": 39,
        "gender": "Female",
        "symptoms": "Just need general guidance about something unclear",
        "duration": "",
        "severity": "",
        "conditions": "Hypothyroidism (demo)",
        "lang": "en",
        "days_ago": 5,
        "hours_ago": 7,
        "review_status": "Pending Review",
    },
]


def seed_database(force: bool = False):
    """Idempotently seed 12 fictional patients, assessments, alerts, reviews, and chats."""
    if not force and Patient.query.count() > 0:
        return False

    now = datetime.now(timezone.utc)
    for idx, item in enumerate(FICTIONAL_PATIENTS, start=1):
        created_at = now - timedelta(days=item["days_ago"], hours=item["hours_ago"])
        patient = Patient(
            patient_code=item["patient_code"],
            name=item["name"],
            age=item["age"],
            gender=item["gender"],
            contact_number=f"+91-90000-00{100 + idx}",
            symptoms=item["symptoms"],
            symptom_duration=item["duration"],
            symptom_severity=item["severity"],
            existing_conditions=item["conditions"],
            preferred_language=item["lang"],
            is_demo=True,
            created_at=created_at,
        )
        db.session.add(patient)
        db.session.flush()

        analysis = nlp_engine.analyze_text(
            item["symptoms"],
            explicit_duration=item["duration"],
            explicit_severity=item["severity"],
        )
        triage = classify_triage(
            analysis,
            existing_conditions=item["conditions"],
            age=item["age"],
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
            ai_mode="Local NLP Demo Mode",
            review_status=item.get("review_status", "Pending Review"),
            created_at=created_at,
        )
        db.session.add(assessment)
        db.session.flush()

        # Add clinician review where defined
        if item.get("note"):
            review = ClinicianReview(
                assessment_id=assessment.id,
                clinician_name=item.get("ack_by", "Dr. Demo Reviewer"),
                clinician_notes=item["note"],
                reviewed_priority=triage["priority"],
                review_status=item["review_status"],
                reviewed_at=created_at + timedelta(minutes=18),
            )
            db.session.add(review)

        # Create emergency alert + notifications for critical seeded patients
        if triage["priority"] == "RED":
            alert_code = f"ALT-SEED-{100 + idx}"
            ack_status = item.get("alert_status", "Active")
            alert = EmergencyAlert(
                alert_code=alert_code,
                patient_id=patient.id,
                assessment_id=assessment.id,
                alert_reason=triage["classification_reason"],
                warning_signs=json.dumps(triage["warning_signs"], ensure_ascii=False),
                priority="RED",
                status=ack_status,
                email_status=item.get("email_status", "Demo Mode"),
                email_error=item.get("email_error", "Demo Mode — no external email sent."),
                acknowledged_by=item.get("ack_by") if ack_status == "Acknowledged" else None,
                created_at=created_at + timedelta(seconds=5),
                acknowledged_at=(created_at + timedelta(minutes=8))
                if ack_status == "Acknowledged"
                else None,
            )
            db.session.add(alert)
            db.session.flush()

            db.session.add(
                Notification(
                    alert_id=alert.id,
                    notification_type="emergency_alert",
                    title=f"Critical Alert: {patient.name} ({patient.patient_code})",
                    message=f"Warning signs: {', '.join(triage['warning_signs'])}.",
                    delivery_status="Delivered (In-App)",
                    is_read=(ack_status == "Acknowledged"),
                    created_at=created_at + timedelta(seconds=6),
                )
            )
            db.session.add(
                Notification(
                    alert_id=alert.id,
                    notification_type="email",
                    title=f"Alert Email Status: {alert.email_status} ({alert_code})",
                    message=alert.email_error or "Email logged in demo mode.",
                    delivery_status=alert.email_status,
                    is_read=(ack_status == "Acknowledged"),
                    created_at=created_at + timedelta(seconds=8),
                )
            )

        # Add sample multi-turn chat sessions for the first 3 patients
        if idx <= 3:
            sess = ChatSession(
                patient_id=patient.id,
                session_id=f"sess-seed-{idx}-{uuid.uuid4().hex[:6]}",
                language=item["lang"],
                context_state=json.dumps(analysis["context_state"], ensure_ascii=False),
                created_at=created_at,
                updated_at=created_at + timedelta(minutes=2),
            )
            db.session.add(sess)
            db.session.flush()
            reply, _ = nlp_engine.generate_contextual_reply(
                analysis, triage, language=item["lang"], alert_created=(triage["priority"] == "RED")
            )
            db.session.add_all(
                [
                    ChatMessage(
                        session_id=sess.id,
                        sender="assistant",
                        message="Hello! I am CareConnect Assistant. Please describe your symptoms.",
                        timestamp=created_at,
                    ),
                    ChatMessage(
                        session_id=sess.id,
                        sender="patient",
                        message=item["symptoms"],
                        timestamp=created_at + timedelta(seconds=30),
                    ),
                    ChatMessage(
                        session_id=sess.id,
                        sender="assistant",
                        message=reply,
                        metadata_json=json.dumps({"priority": triage["priority"]}),
                        timestamp=created_at + timedelta(seconds=33),
                    ),
                ]
            )

    db.session.commit()
    return True


if __name__ == "__main__":
    from app import create_app

    app = create_app()
    with app.app_context():
        db.create_all()
        inserted = seed_database(force=False)
        if inserted:
            print("Seeded 12 fictional demo patients into CareConnect AI database.")
        else:
            print("Database already contains patient records. Skipping seed.")
