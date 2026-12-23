import json
from datetime import datetime, timezone
from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()


def utc_now():
    return datetime.now(timezone.utc)


def _loads(value, default):
    if value is None:
        return default
    if isinstance(value, (list, dict)):
        return value
    try:
        return json.loads(value)
    except (TypeError, ValueError):
        return default


def _iso(dt):
    if not dt:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc).isoformat()
    return dt.isoformat()


class Patient(db.Model):
    __tablename__ = "patients"

    id = db.Column(db.Integer, primary_key=True)
    patient_code = db.Column(db.String(32), unique=True, nullable=False, index=True)
    name = db.Column(db.String(120), nullable=False)
    age = db.Column(db.Integer, nullable=False)
    gender = db.Column(db.String(32), nullable=True)
    contact_number = db.Column(db.String(40), nullable=True)
    symptoms = db.Column(db.Text, nullable=False)
    symptom_duration = db.Column(db.String(120), nullable=True)
    symptom_severity = db.Column(db.String(40), nullable=True)
    existing_conditions = db.Column(db.Text, nullable=True)
    additional_info = db.Column(db.Text, nullable=True)
    preferred_language = db.Column(db.String(10), default="en", nullable=False)
    location_note = db.Column(db.String(200), nullable=True)
    is_demo = db.Column(db.Boolean, default=True, nullable=False)
    created_at = db.Column(db.DateTime, default=utc_now, nullable=False)

    assessments = db.relationship(
        "Assessment", backref="patient", lazy=True, cascade="all, delete-orphan"
    )
    chat_sessions = db.relationship(
        "ChatSession", backref="patient", lazy=True, cascade="all, delete-orphan"
    )
    alerts = db.relationship(
        "EmergencyAlert", backref="patient", lazy=True, cascade="all, delete-orphan"
    )

    def to_dict(self, include_assessments: bool = False):
        latest = None
        if self.assessments:
            latest = max(self.assessments, key=lambda a: a.created_at or utc_now())
        data = {
            "id": self.id,
            "patient_code": self.patient_code,
            "name": self.name,
            "age": self.age,
            "gender": self.gender or "Not specified",
            "contact_number": self.contact_number or "",
            "symptoms": self.symptoms,
            "symptom_duration": self.symptom_duration or "",
            "symptom_severity": self.symptom_severity or "",
            "existing_conditions": self.existing_conditions or "",
            "additional_info": self.additional_info or "",
            "preferred_language": self.preferred_language or "en",
            "location_note": self.location_note or "",
            "is_demo": self.is_demo,
            "created_at": _iso(self.created_at),
            "latest_priority": latest.priority if latest else "GREY",
            "latest_review_status": latest.review_status if latest else "Pending Review",
            "latest_assessment_id": latest.id if latest else None,
        }
        if include_assessments:
            ordered = sorted(
                self.assessments,
                key=lambda a: a.created_at or utc_now(),
                reverse=True,
            )
            data["assessments"] = [a.to_dict(include_reviews=True) for a in ordered]
            ordered_sessions = sorted(
                self.chat_sessions,
                key=lambda s: s.updated_at or s.created_at or utc_now(),
                reverse=True,
            )
            data["chat_sessions"] = [s.to_dict(include_messages=True) for s in ordered_sessions]
        return data


class Assessment(db.Model):
    __tablename__ = "assessments"

    id = db.Column(db.Integer, primary_key=True)
    patient_id = db.Column(db.Integer, db.ForeignKey("patients.id"), nullable=False, index=True)
    detected_symptoms = db.Column(db.Text, nullable=False, default="[]")
    negated_symptoms = db.Column(db.Text, nullable=False, default="[]")
    warning_signs = db.Column(db.Text, nullable=False, default="[]")
    duration_extracted = db.Column(db.String(120), nullable=True)
    severity_extracted = db.Column(db.String(40), nullable=True)
    priority = db.Column(db.String(20), nullable=False, index=True)  # RED, YELLOW, GREEN, GREY
    classification_reason = db.Column(db.Text, nullable=False)
    recommended_escalation = db.Column(db.Text, nullable=False)
    matched_rules = db.Column(db.Text, nullable=False, default="[]")
    ai_mode = db.Column(db.String(64), default="Local NLP Demo Mode", nullable=False)
    review_status = db.Column(db.String(40), default="Pending Review", nullable=False)
    created_at = db.Column(db.DateTime, default=utc_now, nullable=False)

    reviews = db.relationship(
        "ClinicianReview", backref="assessment", lazy=True, cascade="all, delete-orphan"
    )
    alerts = db.relationship(
        "EmergencyAlert", backref="assessment", lazy=True, cascade="all, delete-orphan"
    )

    def to_dict(self, include_patient: bool = False, include_reviews: bool = False):
        data = {
            "id": self.id,
            "patient_id": self.patient_id,
            "detected_symptoms": _loads(self.detected_symptoms, []),
            "negated_symptoms": _loads(self.negated_symptoms, []),
            "warning_signs": _loads(self.warning_signs, []),
            "duration_extracted": self.duration_extracted or "",
            "severity_extracted": self.severity_extracted or "",
            "priority": self.priority,
            "classification_reason": self.classification_reason,
            "recommended_escalation": self.recommended_escalation,
            "matched_rules": _loads(self.matched_rules, []),
            "ai_mode": self.ai_mode,
            "review_status": self.review_status,
            "created_at": _iso(self.created_at),
            "disclaimer": (
                "CareConnect AI provides preliminary urgency suggestions and is not a "
                "substitute for professional medical assessment."
            ),
        }
        if include_patient and self.patient:
            data["patient"] = {
                "id": self.patient.id,
                "patient_code": self.patient.patient_code,
                "name": self.patient.name,
                "age": self.patient.age,
                "gender": self.patient.gender or "Not specified",
                "symptoms": self.patient.symptoms,
                "preferred_language": self.patient.preferred_language,
                "existing_conditions": self.patient.existing_conditions or "",
                "created_at": _iso(self.patient.created_at),
            }
        if include_reviews:
            ordered = sorted(
                self.reviews,
                key=lambda r: r.reviewed_at or utc_now(),
                reverse=True,
            )
            data["reviews"] = [r.to_dict() for r in ordered]
        return data


class ChatSession(db.Model):
    __tablename__ = "chat_sessions"

    id = db.Column(db.Integer, primary_key=True)
    patient_id = db.Column(db.Integer, db.ForeignKey("patients.id"), nullable=True, index=True)
    session_id = db.Column(db.String(64), unique=True, nullable=False, index=True)
    language = db.Column(db.String(10), default="en", nullable=False)
    context_state = db.Column(db.Text, default="{}", nullable=False)
    created_at = db.Column(db.DateTime, default=utc_now, nullable=False)
    updated_at = db.Column(db.DateTime, default=utc_now, onupdate=utc_now, nullable=False)

    messages = db.relationship(
        "ChatMessage", backref="session", lazy=True, cascade="all, delete-orphan"
    )

    def to_dict(self, include_messages: bool = False):
        data = {
            "id": self.id,
            "patient_id": self.patient_id,
            "patient_name": self.patient.name if self.patient else "Guest Visitor",
            "patient_code": self.patient.patient_code if self.patient else None,
            "session_id": self.session_id,
            "language": self.language,
            "context_state": _loads(self.context_state, {}),
            "message_count": len(self.messages),
            "created_at": _iso(self.created_at),
            "updated_at": _iso(self.updated_at),
        }
        if include_messages:
            ordered = sorted(self.messages, key=lambda m: (m.timestamp or utc_now(), m.id or 0))
            data["messages"] = [m.to_dict() for m in ordered]
        return data


class ChatMessage(db.Model):
    __tablename__ = "chat_messages"

    id = db.Column(db.Integer, primary_key=True)
    session_id = db.Column(
        db.Integer, db.ForeignKey("chat_sessions.id"), nullable=False, index=True
    )
    sender = db.Column(db.String(20), nullable=False)  # patient | assistant | system
    message = db.Column(db.Text, nullable=False)
    metadata_json = db.Column(db.Text, default="{}", nullable=False)
    timestamp = db.Column(db.DateTime, default=utc_now, nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "session_id": self.session.session_id if self.session else str(self.session_id),
            "sender": self.sender,
            "message": self.message,
            "metadata": _loads(self.metadata_json, {}),
            "timestamp": _iso(self.timestamp),
        }


class EmergencyAlert(db.Model):
    __tablename__ = "emergency_alerts"

    id = db.Column(db.Integer, primary_key=True)
    alert_code = db.Column(db.String(32), unique=True, nullable=False, index=True)
    patient_id = db.Column(db.Integer, db.ForeignKey("patients.id"), nullable=False, index=True)
    assessment_id = db.Column(
        db.Integer, db.ForeignKey("assessments.id"), nullable=False, unique=True, index=True
    )
    alert_reason = db.Column(db.Text, nullable=False)
    warning_signs = db.Column(db.Text, default="[]", nullable=False)
    priority = db.Column(db.String(20), default="RED", nullable=False)
    status = db.Column(db.String(32), default="Active", nullable=False)  # Active | Acknowledged
    email_status = db.Column(
        db.String(40), default="Demo Mode", nullable=False
    )  # Sent | Failed | Demo Mode | Not Sent
    email_error = db.Column(db.Text, nullable=True)
    acknowledged_by = db.Column(db.String(100), nullable=True)
    created_at = db.Column(db.DateTime, default=utc_now, nullable=False)
    acknowledged_at = db.Column(db.DateTime, nullable=True)

    notifications = db.relationship(
        "Notification", backref="alert", lazy=True, cascade="all, delete-orphan"
    )

    def to_dict(self):
        return {
            "id": self.id,
            "alert_code": self.alert_code,
            "patient_id": self.patient_id,
            "patient_code": self.patient.patient_code if self.patient else None,
            "patient_name": self.patient.name if self.patient else "Unknown",
            "assessment_id": self.assessment_id,
            "alert_reason": self.alert_reason,
            "warning_signs": _loads(self.warning_signs, []),
            "priority": self.priority,
            "status": self.status,
            "email_status": self.email_status,
            "email_error": self.email_error or "",
            "acknowledged_by": self.acknowledged_by or "",
            "created_at": _iso(self.created_at),
            "acknowledged_at": _iso(self.acknowledged_at),
        }


class ClinicianReview(db.Model):
    __tablename__ = "clinician_reviews"

    id = db.Column(db.Integer, primary_key=True)
    assessment_id = db.Column(
        db.Integer, db.ForeignKey("assessments.id"), nullable=False, index=True
    )
    clinician_name = db.Column(db.String(120), default="Dr. Demo Reviewer", nullable=False)
    clinician_notes = db.Column(db.Text, nullable=False)
    reviewed_priority = db.Column(db.String(20), nullable=False)
    review_status = db.Column(db.String(40), default="Reviewed", nullable=False)
    reviewed_at = db.Column(db.DateTime, default=utc_now, nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "assessment_id": self.assessment_id,
            "clinician_name": self.clinician_name,
            "clinician_notes": self.clinician_notes,
            "reviewed_priority": self.reviewed_priority,
            "review_status": self.review_status,
            "reviewed_at": _iso(self.reviewed_at),
        }


class Notification(db.Model):
    __tablename__ = "notifications"

    id = db.Column(db.Integer, primary_key=True)
    alert_id = db.Column(
        db.Integer, db.ForeignKey("emergency_alerts.id"), nullable=True, index=True
    )
    notification_type = db.Column(db.String(40), nullable=False)  # emergency_alert | email | system
    title = db.Column(db.String(160), nullable=False)
    message = db.Column(db.Text, nullable=False)
    delivery_status = db.Column(db.String(40), nullable=False)
    is_read = db.Column(db.Boolean, default=False, nullable=False)
    created_at = db.Column(db.DateTime, default=utc_now, nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "alert_id": self.alert_id,
            "alert_code": self.alert.alert_code if self.alert else None,
            "patient_name": self.alert.patient.name if (self.alert and self.alert.patient) else None,
            "notification_type": self.notification_type,
            "title": self.title,
            "message": self.message,
            "delivery_status": self.delivery_status,
            "is_read": self.is_read,
            "created_at": _iso(self.created_at),
        }
