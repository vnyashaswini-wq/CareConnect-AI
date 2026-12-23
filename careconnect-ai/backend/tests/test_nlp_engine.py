from services.nlp_engine import nlp_engine
from services.triage_service import classify_triage


def test_emergency_chest_pain_and_breathing():
    analysis = nlp_engine.analyze_text("I am experiencing severe chest pain and difficulty breathing.")
    triage = classify_triage(analysis)
    assert triage["priority"] == "RED"
    assert triage["needs_alert"] is True
    assert any("Chest pain" in w for w in triage["warning_signs"])
    assert any("Difficulty breathing" in w for w in triage["warning_signs"])


def test_typo_and_synonym_recognition():
    analysis = nlp_engine.analyze_text("Having chset pian and SOB since morning")
    triage = classify_triage(analysis)
    assert triage["priority"] == "RED"
    assert len(analysis["corrections_applied"]) >= 1
    assert "morning" in analysis["duration"].lower() or "since" in analysis["duration"].lower()


def test_negation_prevents_false_critical():
    analysis = nlp_engine.analyze_text("Mild cold and runny nose, no chest pain and no difficulty breathing.")
    triage = classify_triage(analysis)
    assert triage["priority"] == "GREEN"
    assert len(triage["warning_signs"]) == 0
    assert len(analysis["negated_symptoms"]) >= 1


def test_multi_turn_context_and_duration_followup():
    turn1 = nlp_engine.analyze_text("I am experiencing chest pain and difficulty breathing.")
    turn2 = nlp_engine.analyze_text("It started 20 minutes ago.", existing_context=turn1["context_state"])
    triage = classify_triage(turn2)
    assert triage["priority"] == "RED"
    assert "20 minutes ago" in turn2["duration"]
    reply, _ = nlp_engine.generate_contextual_reply(turn2, triage, language="en", alert_created=True)
    assert "previously reported" in reply.lower() or "emergency" in reply.lower()


def test_insufficient_info_returns_grey_not_green():
    analysis = nlp_engine.analyze_text("I feel kind of strange today")
    triage = classify_triage(analysis)
    assert triage["priority"] == "GREY"
    assert "Needs" in triage["priority_label"] or "REVIEW" in triage["priority_label"]


def test_multilingual_telugu_and_hindi_detection():
    te_analysis = nlp_engine.analyze_text("నాకు ఛాతీ నొప్పి మరియు శ్వాస తీసుకోవడంలో ఇబ్బంది ఉంది")
    te_triage = classify_triage(te_analysis)
    assert te_triage["priority"] == "RED"
    te_reply, te_note = nlp_engine.generate_contextual_reply(te_analysis, te_triage, language="te", alert_created=True)
    assert "తక్షణ" in te_reply
    assert te_note != ""

    hi_analysis = nlp_engine.analyze_text("मुझे सीने में दर्द और सांस लेने में तकलीफ हो रही है")
    hi_triage = classify_triage(hi_analysis)
    assert hi_triage["priority"] == "RED"
    hi_reply, hi_note = nlp_engine.generate_contextual_reply(hi_analysis, hi_triage, language="hi", alert_created=True)
    assert "आपातकालीन" in hi_reply
    assert hi_note != ""


def test_critical_not_auto_downgraded():
    followup = nlp_engine.analyze_text("I drank some water")
    triage = classify_triage(followup, current_priority="RED")
    assert triage["priority"] == "RED"
    assert "never automatically downgraded" in triage["classification_reason"].lower()


def test_urgent_high_fever():
    analysis = nlp_engine.analyze_text("High fever for 3 days with persistent vomiting")
    triage = classify_triage(analysis)
    assert triage["priority"] == "YELLOW"
    assert "3 days" in analysis["duration"]
