import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
FRONTEND_DIST_DIR = BASE_DIR.parent / "frontend" / "dist"

load_dotenv(BASE_DIR / ".env")


def _to_bool(value: str, default: bool = False) -> bool:
    if value is None:
        return default
    return str(value).strip().lower() in {"1", "true", "yes", "on"}


class Config:
    SECRET_KEY = os.getenv("SECRET_KEY", "careconnect-dev-secret-key-change-in-prod")
    DEBUG = _to_bool(os.getenv("FLASK_DEBUG"), True)
    PORT = int(os.getenv("PORT", "5000"))

    default_db_path = (BASE_DIR / "careconnect.db").as_posix()
    SQLALCHEMY_DATABASE_URI = os.getenv(
        "DATABASE_URL", f"sqlite:///{default_db_path}"
    )
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    CORS_ORIGINS = [
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS",
            "http://localhost:5000,http://127.0.0.1:5000,http://localhost:5173,http://127.0.0.1:5173",
        ).split(",")
        if origin.strip()
    ]
    DASHBOARD_URL = os.getenv("DASHBOARD_URL", "http://localhost:5000/dashboard")

    # AWS General
    USE_AWS = _to_bool(os.getenv("USE_AWS"), False)
    AWS_REGION = os.getenv("AWS_REGION", "us-east-1")
    AWS_ACCESS_KEY_ID = os.getenv("AWS_ACCESS_KEY_ID", "")
    AWS_SECRET_ACCESS_KEY = os.getenv("AWS_SECRET_ACCESS_KEY", "")
    AWS_SESSION_TOKEN = os.getenv("AWS_SESSION_TOKEN", "")

    # Amazon Bedrock
    BEDROCK_ENABLED = _to_bool(os.getenv("BEDROCK_ENABLED"), False)
    BEDROCK_MODEL_ID = os.getenv(
        "BEDROCK_MODEL_ID", "anthropic.claude-3-haiku-20240307-v1:0"
    )
    BEDROCK_TIMEOUT_SECONDS = int(os.getenv("BEDROCK_TIMEOUT_SECONDS", "8"))

    # Amazon Lex V2
    LEX_ENABLED = _to_bool(os.getenv("LEX_ENABLED"), False)
    LEX_BOT_ID = os.getenv("LEX_BOT_ID", "")
    LEX_BOT_ALIAS_ID = os.getenv("LEX_BOT_ALIAS_ID", "")
    LEX_LOCALE_ID = os.getenv("LEX_LOCALE_ID", "en_US")
    LEX_TIMEOUT_SECONDS = int(os.getenv("LEX_TIMEOUT_SECONDS", "6"))

    # SMTP Alerts
    SMTP_ENABLED = _to_bool(os.getenv("SMTP_ENABLED"), False)
    SMTP_HOST = os.getenv("SMTP_HOST", "")
    SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
    SMTP_USE_TLS = _to_bool(os.getenv("SMTP_USE_TLS"), True)
    SMTP_USERNAME = os.getenv("SMTP_USERNAME", "")
    SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "")
    SMTP_FROM_EMAIL = os.getenv("SMTP_FROM_EMAIL", "alerts@careconnect-demo.local")
    ALERT_RECIPIENT_EMAILS = [
        addr.strip()
        for addr in os.getenv("ALERT_RECIPIENT_EMAILS", "").split(",")
        if addr.strip()
    ]

    DEFAULT_COUNTRY = os.getenv("DEFAULT_COUNTRY", "IN").upper()
    CLINICAL_DISCLAIMER = (
        "CareConnect AI provides preliminary urgency suggestions and is not a "
        "substitute for professional medical assessment."
    )


class TestConfig(Config):
    TESTING = True
    DEBUG = False
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    USE_AWS = False
    BEDROCK_ENABLED = False
    LEX_ENABLED = False
    SMTP_ENABLED = False
