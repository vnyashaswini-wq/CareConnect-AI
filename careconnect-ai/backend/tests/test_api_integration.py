from models import EmergencyAlert


def test_health_and_settings_endpoints(client):
    resp = client.get("/api/health")
    assert resp.status_code == 200
    data = resp.get_json()
    assert data["status"] == "healthy"
    assert data["database"] == "connected"

    settings = client.get("/api/settings/status").get_json()
    assert settings["ai"]["mode"] == "Local NLP Demo Mode"
    assert settings["clinical_safety"]["diagnoses_enabled"] is False
    assert settings["clinical_safety"]["emergency_services_auto_contacted"] is False


def test_patient_registration_validation_and_alert_creation(client):
    # Invalid input
    bad = client.post("/api/patients", json={"name": "", "age": "abc", "symptoms": ""})
    assert bad.status_code == 400
    assert "details" in bad.get_json()

    # Critical patient triggers alert automatically
    good = client.post(
        "/api/patients",
        json={
            "name": "Test Critical Patient",
            "age": 60,
            "gender": "Male",
            "symptoms": "Severe chest pain and difficulty breathing",
            "symptom_duration": "15 minutes",
            "symptom_severity": "severe",
            "preferred_language": "en",
        },
    )
    assert good.status_code == 201
    payload = good.get_json()
    assert payload["assessment"]["priority"] == "RED"
    assert payload["alert"] is not None
    assert payload["alert"]["email_status"] == "Demo Mode"

    # Acknowledge alert
    alert_id = payload["alert"]["id"]
    ack = client.post(f"/api/alerts/{alert_id}/acknowledge", json={"acknowledged_by": "Dr. Test"})
    assert ack.status_code == 200
    assert ack.get_json()["alert"]["status"] == "Acknowledged"

    # Report download
    assessment_id = payload["assessment"]["id"]
    rep = client.get(f"/api/assessments/{assessment_id}/report")
    assert rep.status_code == 200
    assert b"CareConnect AI" in rep.data
    assert b"Test Critical Patient" in rep.data


def test_alert_deduplication(client, app):
    res = client.post(
        "/api/patients",
        json={
            "name": "Dedup Patient",
            "age": 50,
            "symptoms": "Severe bleeding from deep wound",
        },
    )
    assert res.status_code == 201
    assessment_id = res.get_json()["assessment"]["id"]
    with app.app_context():
        count = EmergencyAlert.query.filter_by(assessment_id=assessment_id).count()
        assert count == 1


def test_multi_turn_chat_api(client):
    r1 = client.post(
        "/api/chat",
        json={"message": "I have chest pain and difficulty breathing.", "language": "en"},
    )
    assert r1.status_code == 200
    data1 = r1.get_json()
    sess_id = data1["session_id"]
    assert data1["triage"]["priority"] == "RED"
    assert data1["alert"] is not None

    r2 = client.post(
        "/api/chat",
        json={"session_id": sess_id, "message": "It started 20 minutes ago.", "language": "en"},
    )
    assert r2.status_code == 200
    data2 = r2.get_json()
    assert data2["triage"]["priority"] == "RED"
    assert "20 minutes ago" in data2["analysis"]["duration"]

    # Retrieve session transcript
    hist = client.get(f"/api/chat/sessions/{sess_id}")
    assert hist.status_code == 200
    assert len(hist.get_json()["session"]["messages"]) == 4


def test_clinician_review_and_dashboard_stats(client):
    p = client.post(
        "/api/patients",
        json={"name": "Review Patient", "age": 35, "symptoms": "High fever with chills"},
    ).get_json()
    assessment_id = p["assessment"]["id"]

    rev = client.post(
        "/api/reviews",
        json={
            "assessment_id": assessment_id,
            "clinician_name": "Dr. Tester",
            "clinician_notes": "Patient advised urgent lab work.",
            "reviewed_priority": "YELLOW",
            "review_status": "Reviewed",
        },
    )
    assert rev.status_code == 201
    assert rev.get_json()["assessment"]["review_status"] == "Reviewed"

    stats = client.get("/api/dashboard/stats").get_json()
    assert stats["total_patients"] == 1
    assert stats["urgent_patients"] == 1

    analytics = client.get("/api/dashboard/analytics").get_json()
    assert len(analytics["priority_distribution"]) == 4


def test_demo_scenarios_end_to_end(client):
    scenarios = client.get("/api/demo/scenarios").get_json()["scenarios"]
    assert len(scenarios) == 8

    # Scenario 6 simulates SMTP failure while keeping alert visible
    s6 = client.post("/api/demo/run/scenario-6")
    assert s6.status_code == 201
    data6 = s6.get_json()
    assert data6["assessment"]["priority"] == "RED"
    assert data6["alert"]["email_status"] == "Failed"

    # Scenario 8 incomplete information -> GREY
    s8 = client.post("/api/demo/run/scenario-8")
    assert s8.status_code == 201
    assert s8.get_json()["assessment"]["priority"] == "GREY"


def test_unified_frontend_and_api_routing(client):
    # Unknown API route must return JSON 404 (not SPA index.html)
    missing_api = client.get("/api/nonexistent-endpoint")
    assert missing_api.status_code == 404
    assert missing_api.is_json
    assert "error" in missing_api.get_json()

    # SPA routes must return 200 (serves frontend/dist/index.html when built)
    for route in ("/", "/patient", "/dashboard", "/alerts", "/about"):
        resp = client.get(route)
        assert resp.status_code == 200
        assert b"CareConnect AI" in resp.data
