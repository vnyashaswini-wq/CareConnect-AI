"""Emergency alert orchestration service.

Creates deduplicated emergency alerts, triggers honest SMTP notification attempts,
logs in-app notifications, and emits real-time SocketIO events.
"""

from __future__ import annotations

import uuid
from typing import Any, Dict, List, Optional

from models import Assessment, EmergencyAlert, Notification, Patient, db
from services.email_service import email_service


def _emit_socket(socketio, event: str, payload: Dict[str, Any]):
    if socketio is None:
        return
    try:
        socketio.emit(event, payload)
    except Exception:
        # Never block critical database persistence if websocket broadcast fails
        pass


def create_emergency_alert(
    patient: Patient,
    assessment: Assessment,
    warning_signs: List[str],
    reason: str,
    socketio=None,
    simulate_smtp_failure: bool = False,
) -> Optional[EmergencyAlert]:
    """Create a deduplicated RED emergency alert for the given assessment."""
    # Prevent duplicate alerts for the same assessment
    existing = EmergencyAlert.query.filter_by(assessment_id=assessment.id).first()
    if existing:
        return existing

    alert_code = f"ALT-{uuid.uuid4().hex[:8].upper()}"
    timestamp_str = (
        assessment.created_at.isoformat() if assessment.created_at else ""
    )

    # Attempt SMTP email (never lies about delivery status)
    mail_result = email_service.send_emergency_alert(
        alert_code=alert_code,
        patient_code=patient.patient_code,
        warning_signs=warning_signs,
        priority=assessment.priority,
        timestamp=timestamp_str,
        assessment_id=assessment.id,
        simulate_failure=simulate_smtp_failure,
    )

    alert = EmergencyAlert(
        alert_code=alert_code,
        patient_id=patient.id,
        assessment_id=assessment.id,
        alert_reason=reason,
        warning_signs=json_dumps(warning_signs),
        priority="RED",
        status="Active",
        email_status=mail_result["email_status"],
        email_error=mail_result["email_error"],
    )
    db.session.add(alert)
    db.session.flush()

    # In-app dashboard notification
    in_app_notif = Notification(
        alert_id=alert.id,
        notification_type="emergency_alert",
        title=f"Critical Alert: {patient.name} ({patient.patient_code})",
        message=(
            f"Warning signs: {', '.join(warning_signs) if warning_signs else 'Critical triage flag'}. "
            f"Clinician review required immediately."
        ),
        delivery_status="Delivered (In-App)",
        is_read=False,
    )
    db.session.add(in_app_notif)

    # Email notification status record
    email_notif = Notification(
        alert_id=alert.id,
        notification_type="email",
        title=f"Alert Email Status: {mail_result['email_status']} ({alert_code})",
        message=mail_result["email_error"] or "Emergency notification email handed off to SMTP server.",
        delivery_status=mail_result["email_status"],
        is_read=False,
    )
    db.session.add(email_notif)
    db.session.commit()

    payload = {
        "alert": alert.to_dict(),
        "notification": in_app_notif.to_dict(),
    }
    _emit_socket(socketio, "new_emergency_alert", payload)
    _emit_socket(socketio, "dashboard_updated", {"reason": "emergency_alert", "patient_id": patient.id})
    return alert


def json_dumps(value) -> str:
    import json
    return json.dumps(value, ensure_ascii=False)
