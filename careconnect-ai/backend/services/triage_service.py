"""Explainable triage classification service for CareConnect AI.

Priority Categories:
- RED    – CRITICAL      (potential emergency warning signs -> alert + escalation)
- YELLOW – URGENT        (prompt clinical assessment required)
- GREEN  – NON-URGENT    (lower apparent urgency with identifiable mild symptoms)
- GREY   – NEEDS REVIEW  (insufficient / unclear information -> manual clinician review)

Never outputs fabricated confidence scores or autonomous diagnoses.
"""

from __future__ import annotations

from typing import Any, Dict, List


PRIORITY_LABELS = {
    "RED": "RED – CRITICAL",
    "YELLOW": "YELLOW – URGENT",
    "GREEN": "GREEN – NON-URGENT",
    "GREY": "GREY – NEEDS REVIEW",
}


def classify_triage(
    analysis: Dict[str, Any],
    existing_conditions: str = "",
    age: int | None = None,
    current_priority: str | None = None,
) -> Dict[str, Any]:
    """Produce a deterministic, explainable triage recommendation.

    Safety rules:
    - Never returns GREEN simply because no keyword matched.
    - Never automatically downgrades a RED critical classification within an active case
      unless a clinician explicitly records a decision.
    """
    warning_signs: List[Dict[str, Any]] = analysis.get("warning_signs", [])
    urgent_signs: List[Dict[str, Any]] = analysis.get("urgent_signs", [])
    mild_signs: List[Dict[str, Any]] = analysis.get("mild_signs", [])
    negated: List[str] = analysis.get("negated_symptoms", [])
    duration: str = analysis.get("duration") or ""
    severity: str = analysis.get("severity") or ""
    has_severe_modifier: bool = bool(analysis.get("has_severe_modifier"))

    matched_rules: List[Dict[str, Any]] = []
    for item in warning_signs + urgent_signs + mild_signs:
        matched_rules.append(
            {
                "rule_id": item["id"],
                "label": item["label"],
                "tier": item["tier"],
                "category": item.get("category", "general"),
                "matched_phrase": item.get("matched_phrase", ""),
            }
        )

    # 1. CRITICAL warning signs always take absolute precedence
    if warning_signs:
        labels = [w["label"] for w in warning_signs]
        escalation_msgs = list(
            dict.fromkeys(w["escalation"] for w in warning_signs if w.get("escalation"))
        )
        reason = (
            f"Potential emergency warning sign(s) detected: {', '.join(labels)}."
        )
        if duration:
            reason += f" Reported duration: {duration}."
        if severity:
            reason += f" Reported severity: {severity}."
        if negated:
            reason += f" Denied/negated in text: {', '.join(negated)}."

        return {
            "priority": "RED",
            "priority_label": PRIORITY_LABELS["RED"],
            "classification_reason": reason,
            "recommended_escalation": (
                " ".join(escalation_msgs)
                if escalation_msgs
                else "Immediate emergency clinical evaluation is advised. Contact local emergency services."
            ),
            "warning_signs": labels,
            "matched_rules": matched_rules,
            "needs_alert": True,
        }

    # 2. Prevent silent auto-downgrade of an existing critical flag during multi-turn chat
    if current_priority == "RED":
        return {
            "priority": "RED",
            "priority_label": PRIORITY_LABELS["RED"],
            "classification_reason": (
                "Retained RED – CRITICAL status from earlier emergency warning signs. "
                "Critical alerts are never automatically downgraded without clinician review."
            ),
            "recommended_escalation": (
                "Maintain immediate escalation until a clinician explicitly reviews and updates the priority."
            ),
            "warning_signs": [w["label"] for w in warning_signs],
            "matched_rules": matched_rules,
            "needs_alert": False,
        }

    # 3. URGENT symptoms or severe modifier on non-urgent symptoms
    if urgent_signs or has_severe_modifier:
        labels = [u["label"] for u in urgent_signs]
        if has_severe_modifier:
            labels = labels + [m["label"] for m in mild_signs]
        reason = f"Symptoms suggesting prompt clinical assessment: {', '.join(labels)}."
        if has_severe_modifier and not urgent_signs:
            reason = (
                f"Reported symptoms ({', '.join(labels)}) were described with severe intensity, "
                "so urgency is escalated to YELLOW – URGENT."
            )
        if duration:
            reason += f" Duration: {duration}."
        if severity:
            reason += f" Severity: {severity}."
        if age is not None and (age >= 65 or age <= 5):
            reason += f" Patient age ({age}) warrants closer clinician attention."
        if existing_conditions and existing_conditions.strip().lower() not in {"none", "none reported", "n/a"}:
            reason += f" Existing condition context noted: {existing_conditions.strip()}."

        return {
            "priority": "YELLOW",
            "priority_label": PRIORITY_LABELS["YELLOW"],
            "classification_reason": reason,
            "recommended_escalation": (
                "Prompt clinician review recommended. Advise patient to seek immediate emergency care "
                "if symptoms worsen or red-flag signs develop."
            ),
            "warning_signs": [],
            "matched_rules": matched_rules,
            "needs_alert": False,
        }

    # 4. GREEN — NON-URGENT ONLY when identifiable mild symptoms exist without red flags
    if mild_signs:
        labels = [m["label"] for m in mild_signs]
        reason = (
            f"Identifiable lower-acuity symptom(s) without detected emergency warning signs: "
            f"{', '.join(labels)}."
        )
        if negated:
            reason += f" Patient explicitly denied: {', '.join(negated)}."
        if duration:
            reason += f" Reported duration: {duration}."
        if age is not None and (age >= 75 or age <= 2):
            return {
                "priority": "YELLOW",
                "priority_label": PRIORITY_LABELS["YELLOW"],
                "classification_reason": (
                    f"{reason} Elevated caution applied due to patient age ({age}); "
                    "recommending prompt clinician review."
                ),
                "recommended_escalation": "Prompt clinician review recommended due to patient age.",
                "warning_signs": [],
                "matched_rules": matched_rules,
                "needs_alert": False,
            }

        return {
            "priority": "GREEN",
            "priority_label": PRIORITY_LABELS["GREEN"],
            "classification_reason": reason,
            "recommended_escalation": (
                "Lower apparent urgency based on available information. Routine clinician review "
                "is still recommended; escalate immediately if new warning signs appear."
            ),
            "warning_signs": [],
            "matched_rules": matched_rules,
            "needs_alert": False,
        }

    # 5. GREY — NEEDS REVIEW (never default to low priority!)
    if negated and not mild_signs:
        reason = (
            f"Only negated symptom statement(s) were detected ({', '.join(negated)}), "
            "without enough positive symptom detail to determine urgency."
        )
    else:
        reason = (
            "Insufficient or unclear symptom information to safely classify urgency. "
            "CareConnect AI never assigns low priority merely because no keyword matched."
        )

    return {
        "priority": "GREY",
        "priority_label": PRIORITY_LABELS["GREY"],
        "classification_reason": reason,
        "recommended_escalation": (
            "Manual clinician assessment or follow-up clarifying questions required."
        ),
        "warning_signs": [],
        "matched_rules": matched_rules,
        "needs_alert": False,
    }
