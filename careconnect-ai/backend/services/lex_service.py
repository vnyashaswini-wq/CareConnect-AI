"""Amazon Lex V2 intent recognition service with safe local fallback.

Supported intents:
- StartAssessment
- ProvideSymptoms
- ProvideDuration
- ProvideSeverity
- EmergencyWarning
- ProvidePatientDetails
- EndConversation
- GeneralHelp
"""

from __future__ import annotations

import logging
import re
from typing import Any, Dict

from config import Config

logger = logging.getLogger(__name__)

try:
    import boto3
    from botocore.config import Config as BotoConfig
    from botocore.exceptions import BotoCoreError, ClientError, NoCredentialsError

    BOTO3_AVAILABLE = True
except ImportError:
    BOTO3_AVAILABLE = False
    BotoCoreError = Exception  # type: ignore
    ClientError = Exception  # type: ignore
    NoCredentialsError = Exception  # type: ignore

SUPPORTED_INTENTS = [
    "StartAssessment",
    "ProvideSymptoms",
    "ProvideDuration",
    "ProvideSeverity",
    "EmergencyWarning",
    "ProvidePatientDetails",
    "EndConversation",
    "GeneralHelp",
]


class LexV2Service:
    def __init__(self, app_config=Config):
        self.cfg = app_config

    def is_configured(self) -> bool:
        return bool(
            BOTO3_AVAILABLE
            and self.cfg.USE_AWS
            and self.cfg.LEX_ENABLED
            and self.cfg.LEX_BOT_ID
            and self.cfg.LEX_BOT_ALIAS_ID
            and self.cfg.AWS_REGION
        )

    def get_mode_status(self) -> Dict[str, Any]:
        configured = self.is_configured()
        return {
            "enabled": configured,
            "mode": "Amazon Lex V2 Active" if configured else "Local Intent Fallback",
            "region": self.cfg.AWS_REGION,
            "bot_id": self.cfg.LEX_BOT_ID if configured else "",
            "bot_alias_id": self.cfg.LEX_BOT_ALIAS_ID if configured else "",
            "locale_id": self.cfg.LEX_LOCALE_ID,
            "supported_intents": SUPPORTED_INTENTS,
        }

    def _create_client(self):
        kwargs: Dict[str, Any] = {
            "region_name": self.cfg.AWS_REGION,
            "config": BotoConfig(
                connect_timeout=self.cfg.LEX_TIMEOUT_SECONDS,
                read_timeout=self.cfg.LEX_TIMEOUT_SECONDS,
                retries={"max_attempts": 1},
            ),
        }
        if self.cfg.AWS_ACCESS_KEY_ID and self.cfg.AWS_SECRET_ACCESS_KEY:
            kwargs["aws_access_key_id"] = self.cfg.AWS_ACCESS_KEY_ID
            kwargs["aws_secret_access_key"] = self.cfg.AWS_SECRET_ACCESS_KEY
            if self.cfg.AWS_SESSION_TOKEN:
                kwargs["aws_session_token"] = self.cfg.AWS_SESSION_TOKEN
        return boto3.client("lexv2-runtime", **kwargs)

    def recognize_intent_local(
        self, text: str, analysis: Dict[str, Any]
    ) -> Dict[str, Any]:
        """Deterministic local intent mapping mirroring the Lex V2 bot schema."""
        lower = (text or "").lower().strip()

        if analysis.get("warning_signs"):
            intent = "EmergencyWarning"
        elif any(p in lower for p in ("bye", "thank you", "thanks", "end chat", "done", "goodbye")):
            intent = "EndConversation"
        elif any(p in lower for p in ("start assessment", "begin", "register", "new assessment", "hi", "hello", "hey")):
            intent = "StartAssessment"
        elif any(p in lower for p in ("my name is", "i am ", "age ", "years old")):
            intent = "ProvidePatientDetails"
        elif analysis.get("turn_new_symptoms") or analysis.get("turn_negated_symptoms"):
            intent = "ProvideSymptoms"
        elif analysis.get("duration") and re.search(r"\b(started|ago|since|for|days?|hours?|minutes?)\b", lower):
            intent = "ProvideDuration"
        elif analysis.get("severity") and any(w in lower for w in ("mild", "moderate", "severe", "pain", "10", "worse")):
            intent = "ProvideSeverity"
        elif any(p in lower for p in ("help", "what can you do", "how does this work")):
            intent = "GeneralHelp"
        else:
            intent = "ProvideSymptoms" if analysis.get("detected_symptoms") else "GeneralHelp"

        return {
            "intent": intent,
            "source": "Local Intent Fallback",
            "slots": {
                "duration": analysis.get("duration") or None,
                "severity": analysis.get("severity") or None,
            },
        }

    def recognize_intent(
        self,
        text: str,
        session_id: str,
        analysis: Dict[str, Any],
        simulate_unavailable: bool = False,
    ) -> Dict[str, Any]:
        """Call Amazon Lex V2 recognize_text if configured, else fallback locally."""
        if simulate_unavailable or not self.is_configured():
            return self.recognize_intent_local(text, analysis)

        try:
            client = self._create_client()
            resp = client.recognize_text(
                botId=self.cfg.LEX_BOT_ID,
                botAliasId=self.cfg.LEX_BOT_ALIAS_ID,
                localeId=self.cfg.LEX_LOCALE_ID,
                sessionId=session_id,
                text=text,
            )
            session_state = resp.get("sessionState", {})
            intent_obj = session_state.get("intent", {})
            intent_name = intent_obj.get("name") or "GeneralHelp"
            raw_slots = intent_obj.get("slots", {}) or {}
            slots = {
                k: (v.get("value", {}).get("interpretedValue") if isinstance(v, dict) else None)
                for k, v in raw_slots.items()
            }
            return {
                "intent": intent_name,
                "source": "Amazon Lex V2",
                "slots": slots,
            }
        except (NoCredentialsError, ClientError, BotoCoreError, Exception) as exc:
            logger.warning("Amazon Lex V2 unavailable, using local intent fallback: %s", exc)
            fallback = self.recognize_intent_local(text, analysis)
            fallback["fallback_reason"] = "AWS Lex V2 unreachable"
            return fallback


lex_service = LexV2Service()
