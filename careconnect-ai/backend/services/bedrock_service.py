"""Amazon Bedrock service integration with safe Local NLP fallback.

Design guarantees:
- Reads AWS configuration from environment variables via Config.
- Never sends identifiable patient information (names, contacts, IDs) to Bedrock in demo mode.
- Always lets deterministic emergency rules override generative responses.
- Gracefully falls back to Local NLP Demo Mode on missing credentials, timeouts, or errors.
"""

from __future__ import annotations

import json
import logging
from typing import Any, Dict, List, Optional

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


SYSTEM_PROMPT = (
    "You are CareConnect Assistant, a clinical triage intake decision-support helper. "
    "Rules: (1) Never diagnose diseases, prescribe medications, or give dosages. "
    "(2) Do not invent confidence percentages. "
    "(3) Keep replies concise, empathetic, and clear (2-4 sentences). "
    "(4) Encourage professional medical review. "
    "(5) Do not claim emergency services have been contacted."
)


class BedrockService:
    def __init__(self, app_config=Config):
        self.cfg = app_config

    def is_configured(self) -> bool:
        return bool(
            BOTO3_AVAILABLE
            and self.cfg.USE_AWS
            and self.cfg.BEDROCK_ENABLED
            and self.cfg.BEDROCK_MODEL_ID
            and self.cfg.AWS_REGION
        )

    def get_mode_status(self) -> Dict[str, Any]:
        configured = self.is_configured()
        return {
            "enabled": configured,
            "mode": "Amazon Bedrock Mode" if configured else "Local NLP Demo Mode",
            "region": self.cfg.AWS_REGION,
            "model_id": self.cfg.BEDROCK_MODEL_ID if configured else "Not active (fallback)",
            "boto3_installed": BOTO3_AVAILABLE,
        }

    def _create_client(self):
        kwargs: Dict[str, Any] = {
            "region_name": self.cfg.AWS_REGION,
            "config": BotoConfig(
                connect_timeout=self.cfg.BEDROCK_TIMEOUT_SECONDS,
                read_timeout=self.cfg.BEDROCK_TIMEOUT_SECONDS,
                retries={"max_attempts": 1},
            ),
        }
        if self.cfg.AWS_ACCESS_KEY_ID and self.cfg.AWS_SECRET_ACCESS_KEY:
            kwargs["aws_access_key_id"] = self.cfg.AWS_ACCESS_KEY_ID
            kwargs["aws_secret_access_key"] = self.cfg.AWS_SECRET_ACCESS_KEY
            if self.cfg.AWS_SESSION_TOKEN:
                kwargs["aws_session_token"] = self.cfg.AWS_SESSION_TOKEN
        return boto3.client("bedrock-runtime", **kwargs)

    def generate_response(
        self,
        user_message: str,
        conversation_history: List[Dict[str, str]],
        triage_summary: Dict[str, Any],
        language: str = "en",
        simulate_unavailable: bool = False,
    ) -> Optional[Dict[str, str]]:
        """Attempt to generate a contextual non-emergency response using Amazon Bedrock.

        Returns None when unavailable so the caller seamlessly uses the Local NLP reply.
        Note: Identifiable patient fields are intentionally excluded from prompts.
        """
        if simulate_unavailable or not self.is_configured():
            return None

        # Never let Bedrock override critical emergency escalation
        if triage_summary.get("priority") == "RED":
            return None

        lang_name = {"en": "English", "te": "Telugu", "hi": "Hindi"}.get(language, "English")
        context_note = (
            f"Suggested urgency (for reference only): {triage_summary.get('priority_label', 'GREY')}. "
            f"Detected symptoms (anonymized): {', '.join(triage_summary.get('detected_symptoms', [])) or 'none'}. "
            f"Respond in {lang_name}."
        )

        # Keep only the last 6 anonymized turns
        trimmed_history = conversation_history[-6:]
        messages_payload = []
        for turn in trimmed_history:
            role = "user" if turn.get("sender") == "patient" else "assistant"
            messages_payload.append({"role": role, "content": str(turn.get("message", ""))})
        if not messages_payload or messages_payload[-1]["content"] != user_message:
            messages_payload.append({"role": "user", "content": user_message})

        try:
            client = self._create_client()
            if self.cfg.BEDROCK_MODEL_ID.startswith("anthropic."):
                body = json.dumps(
                    {
                        "anthropic_version": "bedrock-2023-05-31",
                        "max_tokens": 220,
                        "system": f"{SYSTEM_PROMPT}\n{context_note}",
                        "messages": messages_payload,
                        "temperature": 0.2,
                    }
                )
                resp = client.invoke_model(
                    modelId=self.cfg.BEDROCK_MODEL_ID,
                    contentType="application/json",
                    accept="application/json",
                    body=body,
                )
                payload = json.loads(resp["body"].read().decode("utf-8"))
                content_blocks = payload.get("content", [])
                reply = "".join(b.get("text", "") for b in content_blocks if isinstance(b, dict)).strip()
            else:
                # Generic Converse API for non-Anthropic Bedrock models
                converse_messages = [
                    {"role": m["role"], "content": [{"text": m["content"]}]}
                    for m in messages_payload
                ]
                resp = client.converse(
                    modelId=self.cfg.BEDROCK_MODEL_ID,
                    system=[{"text": f"{SYSTEM_PROMPT}\n{context_note}"}],
                    messages=converse_messages,
                    inferenceConfig={"maxTokens": 220, "temperature": 0.2},
                )
                output = resp.get("output", {}).get("message", {}).get("content", [])
                reply = "".join(block.get("text", "") for block in output).strip()

            if reply:
                return {"reply": reply, "mode": "Amazon Bedrock Mode"}
            return None
        except (NoCredentialsError, ClientError, BotoCoreError, Exception) as exc:
            logger.warning("Bedrock unavailable, falling back to Local NLP: %s", exc)
            return None


bedrock_service = BedrockService()
