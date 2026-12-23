"""Custom rule-based clinical NLP engine for CareConnect AI.

Provides deterministic, explainable, clinician-reviewable symptom extraction,
negation detection, retraction tracking, synonym/typo normalization,
duration/severity extraction, multi-turn context accumulation, and multilingual
support (English, Telugu, Hindi).

Safety invariant:
- Never provides medical diagnoses, prescriptions, or medication dosages.
- Emergency warning sign detection always runs before any generative AI call.
- Insufficient information is never classified as low urgency.
"""

from __future__ import annotations

import json
import re
from difflib import get_close_matches
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from config import DATA_DIR


RULES_PATH = DATA_DIR / "clinical_rules.json"


def _load_rules() -> Dict[str, Any]:
    with open(RULES_PATH, "r", encoding="utf-8") as fh:
        return json.load(fh)


DURATION_PATTERNS = [
    r"(?:for|since|past|last|about|around)\s+(\d+\s*(?:min(?:ute)?s?|hr?s?|hours?|days?|weeks?|months?))",
    r"started\s+(\d+\s*(?:min(?:ute)?s?|hr?s?|hours?|days?|weeks?|months?)\s*ago)",
    r"(\d+\s*(?:min(?:ute)?s?|hr?s?|hours?|days?|weeks?|months?)\s*ago)",
    r"(since\s+(?:this\s+)?(?:morning|afternoon|evening|night|yesterday|last\s+night))",
    r"(today|yesterday|just\s+now|all\s+day|all\s+night)",
    r"(\d+\s*(?:నిమిషాలు|గంటలు|రోజులు|రోజులుగా))",
    r"(\d+\s*(?:मिनट|घंटे|घंटों|दिन|दिनों)\s*(?:से|पहले)?)",
]

GREETING_WORDS = {
    "hi", "hello", "hey", "namaste", "namaskaram", "good morning",
    "good afternoon", "good evening", "help", "start", "నమస్కారం", "नमस्ते",
}

VAGUE_PHRASES = {
    "not feeling well", "feeling unwell", "feel bad", "sick", "ill",
    "something is wrong", "unwell", "not good", "feeling off", "help me",
    "బాగోలేదు", "ठीक नहीं लग रहा", "तबीयत खराब",
}


class ClinicalNLPEngine:
    def __init__(self, rules_path: Optional[Path] = None):
        self.rules = _load_rules() if rules_path is None else json.loads(
            rules_path.read_text(encoding="utf-8")
        )
        self.synonyms: Dict[str, str] = self.rules.get("synonyms", {})
        self.typo_corrections: Dict[str, str] = self.rules.get("typo_corrections", {})
        self.negation_markers: List[str] = self.rules.get("negation_markers", [])
        self.severity_keywords: Dict[str, List[str]] = self.rules.get("severity_keywords", {})

        # Precompute vocabulary for light fuzzy matching on Latin words
        vocab = set(self.typo_corrections.values())
        for group_key in ("emergency_symptoms", "urgent_symptoms", "non_urgent_symptoms"):
            for rule in self.rules.get(group_key, []):
                for phrase in rule.get("phrases", []):
                    for token in re.findall(r"[a-z]+", phrase.lower()):
                        if len(token) >= 5:
                            vocab.add(token)
        self._vocab = sorted(vocab)

    def normalize_text(self, text: str) -> Tuple[str, List[str]]:
        """Lowercase, clean punctuation, apply typo corrections and synonyms."""
        if not text:
            return "", []
        normalized = text.lower().strip()
        # Preserve Indic scripts (Telugu U+0C00-0C7F, Devanagari U+0900-097F) and ASCII words/digits
        normalized = re.sub(r"[^\w\s\u0900-\u097F\u0C00-\u0C7F'/:-]", " ", normalized)
        normalized = re.sub(r"\s+", " ", normalized).strip()

        corrections_applied: List[str] = []
        tokens = normalized.split()
        repaired_tokens = []
        for tok in tokens:
            if tok in self.typo_corrections:
                fixed = self.typo_corrections[tok]
                corrections_applied.append(f"{tok} -> {fixed}")
                repaired_tokens.append(fixed)
            elif tok.isascii() and tok.isalpha() and len(tok) >= 6 and tok not in self._vocab:
                # Conservative fuzzy spelling correction (high cutoff to prevent false hits)
                matches = get_close_matches(tok, self._vocab, n=1, cutoff=0.86)
                if matches:
                    corrections_applied.append(f"{tok} -> {matches[0]}")
                    repaired_tokens.append(matches[0])
                else:
                    repaired_tokens.append(tok)
            else:
                repaired_tokens.append(tok)

        normalized = " ".join(repaired_tokens)

        # Apply synonym replacements on whole phrase boundaries
        for src, dst in self.synonyms.items():
            if src.isascii():
                pattern = re.compile(r"\b" + re.escape(src) + r"\b")
                if pattern.search(normalized):
                    normalized = pattern.sub(dst, normalized)
                    corrections_applied.append(f"{src} -> {dst}")
            elif src in normalized:
                normalized = normalized.replace(src, dst)
                corrections_applied.append(f"{src} -> {dst}")

        return re.sub(r"\s+", " ", normalized).strip(), corrections_applied

    def _split_clauses(self, text: str) -> List[str]:
        """Split a sentence into short clauses so negation scope stays accurate."""
        # Keep original clause separators before stripping punctuation
        raw = text.lower().strip()
        parts = re.split(r"[.;!?\n]+|\b(?:but|however|although|except|while)\b", raw)
        return [p.strip() for p in parts if p.strip()]

    def _is_phrase_negated(self, clause_norm: str, match_start: int, match_end: int) -> bool:
        """Detect negation immediately preceding or trailing a symptom phrase."""
        prefix = clause_norm[:match_start].strip()
        suffix = clause_norm[match_end:].strip()

        # Check up to ~40 chars before the match for negation markers
        window_pre = f"{prefix[-42:]} "
        for marker in self.negation_markers:
            if marker.isascii():
                if marker in window_pre:
                    # Handle list negation like "no chest pain or breathing trouble"
                    return True
            else:
                # Indic scripts often place negation right after the symptom phrase
                if marker in suffix[:24] or marker in window_pre:
                    return True

        # Check short trailing denial like "chest pain is gone" / "no longer"
        if re.match(r"^(?:has\s+)?(?:stopped|resolved|gone|subsided|no\s+more)", suffix):
            return True
        if re.search(r"\b(?:is|are|am)\s+fine\b", suffix[:18]):
            return True
        return False

    def extract_duration(self, text: str) -> Optional[str]:
        lowered = (text or "").lower()
        for pat in DURATION_PATTERNS:
            m = re.search(pat, lowered)
            if m:
                return m.group(1).strip()
        return None

    def extract_severity(self, text: str, explicit_severity: Optional[str] = None) -> Optional[str]:
        if explicit_severity:
            exp = explicit_severity.strip().lower()
            if exp in {"severe", "high", "critical"}:
                return "severe"
            if exp in {"moderate", "medium"}:
                return "moderate"
            if exp in {"mild", "low"}:
                return "mild"

        norm, _ = self.normalize_text(text)
        # Pain scale e.g. "9/10" or "pain is 8 out of 10"
        scale = re.search(r"\b(\d{1,2})\s*(?:/|out of)\s*10\b", norm)
        if scale:
            score = int(scale.group(1))
            if score >= 8:
                return "severe"
            if score >= 4:
                return "moderate"
            if score >= 1:
                return "mild"

        for level in ("severe", "moderate", "mild"):
            for kw in self.severity_keywords.get(level, []):
                if kw.isascii():
                    if re.search(r"\b" + re.escape(kw) + r"\b", norm):
                        return level
                elif kw in norm:
                    return level
        return None

    def _match_phrase(self, clause_norm: str, phrase: str) -> Optional[Tuple[int, int]]:
        if phrase.isascii():
            pat = re.compile(r"\b" + re.escape(phrase) + r"\b")
            m = pat.search(clause_norm)
            return (m.start(), m.end()) if m else None
        idx = clause_norm.find(phrase)
        return (idx, idx + len(phrase)) if idx != -1 else None

    def analyze_text(
        self,
        text: str,
        explicit_duration: Optional[str] = None,
        explicit_severity: Optional[str] = None,
        existing_context: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        """Run NLP extraction on a single text with optional multi-turn context."""
        ctx = dict(existing_context or {})
        prior_active: Dict[str, Dict[str, Any]] = dict(ctx.get("active_symptoms", {}))
        prior_negated: Dict[str, str] = dict(ctx.get("negated_symptoms", {}))

        clauses = self._split_clauses(text or "")
        all_corrections: List[str] = []
        turn_active: Dict[str, Dict[str, Any]] = {}
        turn_negated: Dict[str, str] = {}

        # Scan in order: emergency -> urgent -> non_urgent
        groups = [
            ("emergency_symptoms", "critical"),
            ("urgent_symptoms", "urgent"),
            ("non_urgent_symptoms", "non_urgent"),
        ]

        for clause in clauses:
            clause_norm, corrections = self.normalize_text(clause)
            all_corrections.extend(corrections)
            if not clause_norm:
                continue

            for group_key, tier in groups:
                for rule in self.rules.get(group_key, []):
                    rule_id = rule["id"]
                    for phrase in rule.get("phrases", []):
                        span = self._match_phrase(clause_norm, phrase.lower())
                        if not span:
                            continue
                        is_neg = self._is_phrase_negated(clause_norm, span[0], span[1])
                        if is_neg:
                            turn_negated[rule_id] = rule["label"]
                            # Retract from active symptoms if negated in this turn
                            prior_active.pop(rule_id, None)
                            turn_active.pop(rule_id, None)
                            prior_negated[rule_id] = rule["label"]
                        else:
                            # If explicitly affirmed, override any earlier negation
                            prior_negated.pop(rule_id, None)
                            turn_negated.pop(rule_id, None)
                            entry = {
                                "id": rule_id,
                                "label": rule["label"],
                                "category": rule.get("category", "general"),
                                "tier": tier,
                                "matched_phrase": phrase,
                                "escalation": rule.get("escalation", ""),
                            }
                            turn_active[rule_id] = entry
                            prior_active[rule_id] = entry
                        break  # Avoid double-counting same rule inside same clause

        # Avoid keeping redundant mild duplicate if urgent/emergency version of same area exists
        if "high_fever" in prior_active and "mild_fever" in prior_active:
            prior_active.pop("mild_fever", None)
        if "severe_headache" in prior_active and "mild_headache" in prior_active:
            prior_active.pop("mild_headache", None)
        if "difficulty_breathing" in prior_active and "moderate_breathing" in prior_active:
            prior_active.pop("moderate_breathing", None)

        duration = (explicit_duration or "").strip() or self.extract_duration(text or "") or ctx.get("duration")
        severity = self.extract_severity(text or "", explicit_severity) or ctx.get("severity")

        full_norm, _ = self.normalize_text(text or "")
        is_greeting = (
            full_norm in GREETING_WORDS
            or (len(full_norm.split()) <= 3 and any(g == full_norm for g in GREETING_WORDS))
        ) and not turn_active and not turn_negated

        is_vague = (
            not prior_active
            and not turn_active
            and any(vp in full_norm for vp in VAGUE_PHRASES)
        )

        # Build lists
        warning_signs = [
            v for v in prior_active.values() if v.get("tier") == "critical"
        ]
        urgent_signs = [
            v for v in prior_active.values() if v.get("tier") == "urgent"
        ]
        mild_signs = [
            v for v in prior_active.values() if v.get("tier") == "non_urgent"
        ]

        # Upgrade mild symptom to urgent if patient explicitly specifies severe severity
        # (unless it's already critical)
        has_severe_modifier = severity == "severe" and bool(mild_signs) and not warning_signs

        new_context = {
            "active_symptoms": prior_active,
            "negated_symptoms": prior_negated,
            "duration": duration,
            "severity": severity,
            "turn_count": int(ctx.get("turn_count", 0)) + 1,
        }

        return {
            "normalized_text": full_norm,
            "corrections_applied": list(dict.fromkeys(all_corrections)),
            "detected_symptoms": [v["label"] for v in prior_active.values()],
            "detected_symptom_details": list(prior_active.values()),
            "negated_symptoms": list(prior_negated.values()),
            "warning_signs": warning_signs,
            "urgent_signs": urgent_signs,
            "mild_signs": mild_signs,
            "has_severe_modifier": has_severe_modifier,
            "duration": duration or "",
            "severity": severity or "",
            "is_greeting": is_greeting,
            "is_vague": is_vague,
            "turn_new_symptoms": [v["label"] for v in turn_active.values()],
            "turn_negated_symptoms": list(turn_negated.values()),
            "context_state": new_context,
        }

    def generate_contextual_reply(
        self,
        analysis: Dict[str, Any],
        triage_result: Dict[str, Any],
        language: str = "en",
        alert_created: bool = False,
    ) -> Tuple[str, str]:
        """Generate a safe, empathetic, localized conversational response.

        Returns (reply_text, translation_note).
        """
        lang = (language or "en").lower()
        if lang not in {"en", "te", "hi"}:
            lang = "en"

        priority = triage_result["priority"]
        detected = analysis.get("detected_symptoms", [])
        negated = analysis.get("negated_symptoms", [])
        duration = analysis.get("duration") or ""
        severity = analysis.get("severity") or ""
        warning_labels = [w["label"] for w in analysis.get("warning_signs", [])]

        translation_note = (
            ""
            if lang == "en"
            else "Using built-in localized response templates (no external translation API configured)."
        )

        # Follow-up only (e.g., "It started 20 minutes ago") referring to prior context
        has_context_followup = (
            not analysis.get("turn_new_symptoms")
            and not analysis.get("turn_negated_symptoms")
            and bool(detected)
            and (bool(duration) or bool(severity))
        )

        # Greeting
        if analysis.get("is_greeting"):
            replies = {
                "en": (
                    "Hello! I am CareConnect Assistant. Please describe your symptoms in your own words "
                    "(including when they started and how severe they feel). I can share preliminary "
                    "urgency guidance for clinician review."
                ),
                "te": (
                    "నమస్కారం! నేను CareConnect Assistant. దయచేసి మీ లక్షణాలను (ఎప్పుడు ప్రారంభమయ్యాయి, "
                    "ఎంత తీవ్రంగా ఉన్నాయి) వివరించండి. నేను వైద్య సిబ్బంది సమీక్ష కోసం ప్రాథమిక సూచనలు అందిస్తాను."
                ),
                "hi": (
                    "नमस्ते! मैं CareConnect Assistant हूँ। कृपया अपने लक्षणों के बारे में बताएं "
                    "(वे कब शुरू हुए और कितने गंभीर हैं)। मैं चिकित्सकीय समीक्षा के लिए प्रारंभिक मार्गदर्शन दूँगा।"
                ),
            }
            return replies[lang], translation_note

        # CRITICAL PRIORITY — Always lead with immediate emergency warning
        if priority == "RED":
            signs_str = ", ".join(warning_labels) if warning_labels else ", ".join(detected)
            if lang == "te":
                base = (
                    f"ఈ లక్షణాలు ({signs_str}) తక్షణ వైద్య సహాయం అవసరం కావచ్చు. దయచేసి వెంటనే మీ "
                    "స్థానిక అత్యవసర సేవలను సంప్రదించండి."
                )
                if alert_created:
                    base += " వైద్య బృందానికి ప్రాధాన్యతా హెచ్చరిక (Priority Alert) సృష్టించబడింది."
                if duration or severity:
                    base += f" నమోదు చేసిన వివరాలు: {', '.join(x for x in [duration, severity] if x)}."
                base += " గమనిక: ఈ ప్లాట్‌ఫారమ్ స్వయంచాలకంగా అత్యవసర సేవలకు కాల్ చేయదు."
                return base, translation_note

            if lang == "hi":
                base = (
                    f"इन लक्षणों ({signs_str}) के लिए तत्काल चिकित्सा सहायता की आवश्यकता हो सकती है। "
                    "कृपया अभी स्थानीय आपातकालीन सेवाओं से संपर्क करें।"
                )
                if alert_created:
                    base += " चिकित्सा टीम के लिए प्राथमिकता अलर्ट (Priority Alert) बना दिया गया है।"
                if duration or severity:
                    base += f" दर्ज विवरण: {', '.join(x for x in [duration, severity] if x)}."
                base += " नोट: यह प्लेटफ़ॉर्म स्वचालित रूप से आपातकालीन सेवाओं को कॉल नहीं करता है।"
                return base, translation_note

            if has_context_followup:
                detail_bits = []
                if duration:
                    detail_bits.append(f"duration: {duration}")
                if severity:
                    detail_bits.append(f"severity: {severity}")
                return (
                    f"Thank you — I have updated your previously reported symptoms ({signs_str}) "
                    f"with {', '.join(detail_bits)}. Because these symptoms may indicate a medical "
                    "emergency, please contact local emergency services immediately if you have not already. "
                    "Note: CareConnect AI does not automatically contact emergency services.",
                    translation_note,
                )

            alert_line = (
                " A priority alert has been created for the medical team."
                if alert_created
                else " This conversation is flagged as high priority for clinician review."
            )
            return (
                f"These symptoms ({signs_str}) may require immediate medical attention. "
                f"Please contact local emergency services now.{alert_line} "
                "Please note: CareConnect AI does not automatically call emergency services "
                "and is not a substitute for professional medical assessment.",
                translation_note,
            )

        # URGENT PRIORITY
        if priority == "YELLOW":
            sym_str = ", ".join(detected)
            if lang == "te":
                return (
                    f"మీరు తెలిపిన లక్షణాలు ({sym_str}) త్వరగా వైద్యుని సమీక్ష అవసరం కావచ్చు. "
                    "దయచేసి వైద్య నిపుణుడిని సంప్రదించండి. లక్షణాలు తీవ్రమైతే వెంటనే అత్యవసర సేవలను సంప్రదించండి.",
                    translation_note,
                )
            if lang == "hi":
                return (
                    f"आपके लक्षणों ({sym_str}) के लिए शीघ्र चिकित्सकीय मूल्यांकन आवश्यक हो सकता है। "
                    "कृपया डॉक्टर से संपर्क करें। यदि लक्षण बढ़ जाएं तो तुरंत आपातकालीन सेवाओं को कॉल करें।",
                    translation_note,
                )
            follow_extra = (
                f" Noted duration: {duration}." if duration else " How long have these symptoms been present?"
            )
            return (
                f"Based on your reported symptoms ({sym_str}), a prompt clinical assessment is recommended "
                f"(Suggested Priority: YELLOW – Urgent).{follow_extra} "
                "If your symptoms worsen or you develop chest pain, trouble breathing, or severe weakness, "
                "seek emergency care immediately.",
                translation_note,
            )

        # GREEN — NON-URGENT
        if priority == "GREEN":
            sym_str = ", ".join(detected)
            neg_note = ""
            if negated:
                neg_note = f" I also noted that you do not have: {', '.join(negated)}."
            if lang == "te":
                return (
                    f"మీరు వివరించిన లక్షణాలు ({sym_str}) ప్రస్తుతం తక్కువ అత్యవసరతను సూచిస్తున్నాయి, "
                    "కానీ వైద్యుని సమీక్ష సిఫార్సు చేయబడుతోంది. లక్షణాలు పెరిగితే తక్షణ వైద్య సహాయం పొందండి.",
                    translation_note,
                )
            if lang == "hi":
                return (
                    f"आपके बताए गए लक्षण ({sym_str}) फिलहाल कम तात्कालिकता दर्शाते हैं, "
                    "फिर भी चिकित्सक की समीक्षा की सलाह दी जाती है। यदि लक्षण बिगड़ते हैं तो तुरंत आपातकालीन मदद लें।",
                    translation_note,
                )
            return (
                f"Thank you for sharing your symptoms ({sym_str}).{neg_note} "
                "Based on the available information, no emergency warning signs were identified "
                "(Suggested Priority: GREEN – Non-Urgent, clinician review recommended). "
                "Please monitor how you feel and seek prompt care if anything worsens. "
                "How long have you experienced these symptoms?",
                translation_note,
            )

        # GREY — NEEDS CLINICIAN REVIEW
        if lang == "te":
            return (
                "ప్రస్తుతం ఉన్న సమాచారం ఆధారంగా స్పష్టమైన ప్రాధాన్యత నిర్ణయించలేము (వైద్య సమీక్ష అవసరం). "
                "దయచేసి మీ ప్రధాన లక్షణం, అది ఎప్పుడు ప్రారంభమైంది మరియు తీవ్రత గురించి మరిన్ని వివరాలు ఇవ్వండి.",
                translation_note,
            )
        if lang == "hi":
            return (
                "उपलब्ध जानकारी पर्याप्त स्पष्ट नहीं है, इसलिए इसे चिकित्सक की समीक्षा के लिए चिह्नित किया गया है। "
                "कृपया अपने मुख्य लक्षण, वे कब शुरू हुए, और गंभीरता के बारे में थोड़ा और बताएं।",
                translation_note,
            )
        return (
            "I do not have enough specific symptom information to suggest a lower urgency level, "
            "so I am flagging this as Needs Clinician Review (GREY). "
            "Could you tell me your main symptoms, when they started, and whether they feel mild, moderate, or severe?",
            translation_note,
        )


nlp_engine = ClinicalNLPEngine()
