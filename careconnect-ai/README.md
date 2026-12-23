# CareConnect AI – Intelligent Patient Triage and Emergency Alert Platform

> **Clinical Safety Notice:** CareConnect AI provides preliminary urgency suggestions and is not a substitute for professional medical assessment. This repository is a **hackathon decision-support prototype** using synthetic patient data. It does **not** diagnose diseases, prescribe medications, or automatically contact emergency services.

---

## ✨ Key Features

- **Beautiful Pastel Healthcare UI** — Soft lavender (`#C4B5FD`), purple (`#A78BFA`), blue (`#BAE6FD`), mint (`#A7F3D0`), pink (`#FBCFE8`), and peach (`#FED7AA`) theme with glassmorphism, smooth Framer Motion transitions, and **Dark / Light Mode**.
- **Patient Portal** — Validated registration form, unique Patient ID generation, optional voice symptom input (Web Speech API), explicit opt-in location sharing, instant explainable assessment result, downloadable assessment report, and patient history.
- **CareConnect Assistant (AI Chatbot)** — Floating expandable multi-turn chatbot supporting **English, Telugu (తెలుగు), and Hindi (हिन्दी)**, suggested symptom chips, voice input, typing indicator, avatars, timestamps, clear conversation, and local intent fallback.
- **Custom Rule-Based Clinical NLP Engine** — Lowercase/text normalization, synonym recognition, spelling typo correction, negation & retraction tracking, duration/severity extraction, multi-turn context accumulation, and configurable clinician-reviewable rules (`backend/data/clinical_rules.json`).
- **Explainable Triage Classification** — `RED – CRITICAL`, `YELLOW – URGENT`, `GREEN – NON-URGENT`, and `GREY – NEEDS REVIEW`. Zero fabricated confidence percentages; insufficient information never defaults to low priority; critical flags are never auto-downgraded.
- **Doctor Dashboard** — Collapsible pastel lavender sidebar with **Overview, Patient Queue, Emergency Alerts, Patient Records, Chat Sessions, Analytics (Recharts), Notifications, and Settings**, plus clearly labelled simulated hospital resource capacity cards.
- **Real-Time Emergency Alerts** — Deduplicated alert records, Flask-SocketIO live push notifications, honest SMTP email delivery tracking (`Sent`, `Failed`, `Demo Mode`), and clinician acknowledgement audit trail.
- **Optional AWS Integration** — Ready-to-configure **Amazon Bedrock** (`bedrock_service.py`) and **Amazon Lex V2** (`lex_service.py`) with automatic **Local NLP Demo Mode** fallback when AWS is unconfigured or unavailable.
- **One-Click Demo Mode** — Pre-seeded with **12 fictional patients** plus **8 interactive Demo Scenarios** executable from the homepage.

---

## 📁 Project Structure

```
careconnect-ai/
├── frontend/                 # React 18 + Vite + Tailwind CSS + Recharts + Framer Motion
│   ├── src/
│   │   ├── components/       # Navbar, Footer, ChatbotWidget, ExplainablePanel, PatientDetailModal, etc.
│   │   ├── pages/            # LandingPage, PatientPortal, AssessmentResult, DoctorDashboard, AlertsPage, AboutPage
│   │   ├── context/          # ThemeContext, ToastContext, LanguageContext, RealtimeContext
│   │   ├── hooks/            # useSpeechRecognition
│   │   └── services/         # api.js (Axios client)
│   └── package.json
├── backend/                  # Python + Flask + SQLAlchemy + Flask-SocketIO
│   ├── app.py
│   ├── config.py
│   ├── models.py
│   ├── seed.py               # Idempotent 12-patient fictional dataset seeder
│   ├── routes/               # REST API blueprints
│   ├── services/             # nlp_engine, triage_service, bedrock_service, lex_service, email_service, alert_service
│   ├── data/                 # clinical_rules.json, demo_scenarios.json, emergency_contacts.json, hospital_resources.json
│   └── tests/                # Pytest unit & integration tests
├── start.bat                 # Windows one-click launcher
└── start.sh                  # macOS / Linux one-click launcher
```

---

## 🚀 Quick Start (Unified Frontend + Backend on Port 5000)

CareConnect AI serves **both** the React UI and Flask REST/Socket.IO API from a **single unified server** (`http://localhost:5000`).

### Option A: One-Click Launcher
- **Windows:** Double-click `start.bat` (or run `.\start.bat` in PowerShell)
- **macOS / Linux:** `chmod +x start.sh && ./start.sh`

Both launchers build `frontend/dist` automatically if missing, seed the SQLite database if empty, and launch the unified server on `http://localhost:5000`.

### Option B: Manual Setup

**1. Build the Frontend (`frontend/dist`)**
```bash
cd frontend
npm install
npm run build
```

**2. Run the Unified Flask Server (UI + API + Socket.IO)**
```bash
cd backend
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS / Linux:
source .venv/bin/activate

pip install -r requirements.txt
python seed.py
python app.py
```
Open **`http://localhost:5000`** (health check: `GET http://localhost:5000/api/health`).

*(Optional UI hot-reload dev mode: keep `python app.py` running and run `npm run dev` inside `frontend/` to develop on `http://localhost:5173` proxied to port `5000`.)*

---

## ☁️ Optional AWS Integration

CareConnect AI works fully offline in **Local NLP Demo Mode**. To connect live AWS services, copy `backend/.env.example` to `backend/.env` and fill in the desired flags:

### Amazon Bedrock Configuration
```env
USE_AWS=true
AWS_REGION=us-east-1
BEDROCK_ENABLED=true
BEDROCK_MODEL_ID=anthropic.claude-3-haiku-20240307-v1:0
BEDROCK_TIMEOUT_SECONDS=8
```
- Uses `boto3` (`bedrock-runtime`).
- Provide credentials via standard AWS IAM roles, SSO, `~/.aws/credentials`, or `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY`.
- Emergency warning rules **always** run before Bedrock and override any generative output.
- Identifiable patient fields (name, contact number, patient code) are excluded from Bedrock prompts.

### Amazon Lex V2 Bot Configuration
```env
LEX_ENABLED=true
LEX_BOT_ID=YOUR_BOT_ID
LEX_BOT_ALIAS_ID=YOUR_ALIAS_ID
LEX_LOCALE_ID=en_US
LEX_TIMEOUT_SECONDS=6
```
Create a Lex V2 bot with the following **8 intents** (matching `backend/services/lex_service.py`):
1. `StartAssessment` — sample utterances: `"start assessment"`, `"begin triage"`, `"hi"`
2. `ProvideSymptoms` — sample utterances: `"I have fever"`, `"my head hurts"`
3. `ProvideDuration` — slot: `duration` (`AMAZON.Duration` or `AMAZON.FreeFormInput`), e.g. `"started 20 minutes ago"`
4. `ProvideSeverity` — slot: `severity`, e.g. `"it feels severe"`
5. `EmergencyWarning` — sample utterances: `"chest pain"`, `"cannot breathe"`, `"severe bleeding"`
6. `ProvidePatientDetails` — e.g. `"my name is..."`, `"I am 45 years old"`
7. `EndConversation` — e.g. `"thank you"`, `"goodbye"`, `"end chat"`
8. `GeneralHelp` — e.g. `"help"`, `"what can you do"`

When Lex V2 is unavailable or unconfigured, CareConnect AI automatically falls back to deterministic local intent mapping.

---

## 📧 SMTP Email Alert Configuration (Optional)
```env
SMTP_ENABLED=true
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USE_TLS=true
SMTP_USERNAME=your-email@example.com
SMTP_PASSWORD=your-app-password
SMTP_FROM_EMAIL=alerts@yourdomain.com
ALERT_RECIPIENT_EMAILS=oncall@yourdomain.com
```
- Never commit `.env` files to source control.
- When SMTP is disabled, alerts honestly record `email_status = "Demo Mode"`.
- When SMTP fails, alerts remain visible in the dashboard with `email_status = "Failed"` and the error reason recorded.

---

## 🧪 Running Tests

**Backend (Pytest)**
```bash
cd backend
.venv\Scripts\pytest -v
```

**Frontend (Vitest + Production Build)**
```bash
cd frontend
npm test
npm run build
```

---

## 🔒 Clinical Safety & Privacy Notes

- Synthetic patient data only; do not enter real Protected Health Information (PHI).
- Every triage suggestion requires review by a qualified healthcare professional.
- `GREY – NEEDS REVIEW` is returned whenever symptom details are insufficient.
- Critical (`RED`) alerts are never silently downgraded without an explicit clinician review submission.
- Emergency service numbers shown in the UI are informational only; CareConnect AI does not place emergency calls automatically.
