"""SMTP email notification service for emergency triage alerts.

Honesty & safety rule:
- Never falsely claim an email was sent.
- When SMTP is unconfigured, record status as "Demo Mode".
- When SMTP fails, catch gracefully and record status as "Failed" with reason.
"""

from __future__ import annotations

import logging
import smtplib
from email.message import EmailMessage
from typing import Any, Dict, List

from config import Config

logger = logging.getLogger(__name__)


class EmailService:
    def __init__(self, app_config=Config):
        self.cfg = app_config

    def is_configured(self) -> bool:
        return bool(
            self.cfg.SMTP_ENABLED
            and self.cfg.SMTP_HOST
            and self.cfg.ALERT_RECIPIENT_EMAILS
        )

    def get_status(self) -> Dict[str, Any]:
        return {
            "enabled": self.is_configured(),
            "mode": "Live SMTP" if self.is_configured() else "Demo Mode (No live email sent)",
            "host": self.cfg.SMTP_HOST if self.cfg.SMTP_HOST else "Not configured",
            "recipient_count": len(self.cfg.ALERT_RECIPIENT_EMAILS),
        }

    def send_emergency_alert(
        self,
        alert_code: str,
        patient_code: str,
        warning_signs: List[str],
        priority: str,
        timestamp: str,
        assessment_id: int,
        simulate_failure: bool = False,
    ) -> Dict[str, str]:
        """Attempt SMTP delivery and return honest delivery status."""
        if simulate_failure:
            logger.warning("Simulated SMTP failure for alert %s", alert_code)
            return {
                "email_status": "Failed",
                "email_error": "Simulated SMTP connection timeout (demo failure scenario). Alert safely stored in dashboard.",
            }

        if not self.is_configured():
            return {
                "email_status": "Demo Mode",
                "email_error": "SMTP not configured — no external email sent. Alert logged in dashboard.",
            }

        dashboard_link = f"{self.cfg.DASHBOARD_URL}?assessment={assessment_id}"
        signs_text = ", ".join(warning_signs) if warning_signs else "Critical warning sign flagged"

        msg = EmailMessage()
        msg["Subject"] = f"[CareConnect AI – {priority}] Emergency Triage Alert {alert_code}"
        msg["From"] = self.cfg.SMTP_FROM_EMAIL
        msg["To"] = ", ".join(self.cfg.ALERT_RECIPIENT_EMAILS)
        msg.set_content(
            f"CareConnect AI Emergency Triage Alert\n"
            f"=====================================\n"
            f"Alert ID: {alert_code}\n"
            f"Patient ID: {patient_code}\n"
            f"Priority Level: {priority} – CRITICAL\n"
            f"Warning Signs: {signs_text}\n"
            f"Timestamp (UTC): {timestamp}\n"
            f"Dashboard Record: {dashboard_link}\n\n"
            f"Safety Notice: CareConnect AI provides preliminary urgency suggestions "
            f"and does NOT automatically contact emergency services.\n"
        )

        try:
            with smtplib.SMTP(self.cfg.SMTP_HOST, self.cfg.SMTP_PORT, timeout=8) as server:
                if self.cfg.SMTP_USE_TLS:
                    server.starttls()
                if self.cfg.SMTP_USERNAME and self.cfg.SMTP_PASSWORD:
                    server.login(self.cfg.SMTP_USERNAME, self.cfg.SMTP_PASSWORD)
                server.send_message(msg)
            return {"email_status": "Sent", "email_error": ""}
        except Exception as exc:
            logger.error("SMTP delivery failed for %s: %s", alert_code, exc)
            return {
                "email_status": "Failed",
                "email_error": f"SMTP error: {exc}",
            }


email_service = EmailService()
