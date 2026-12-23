import React from 'react';
import { AlertTriangle, CheckCircle2, Clock, Gauge, Info, ShieldAlert, XCircle } from 'lucide-react';
import PriorityBadge from './PriorityBadge';

export default function ExplainablePanel({ assessment }) {
  if (!assessment) return null;

  const detected = assessment.detected_symptoms || [];
  const negated = assessment.negated_symptoms || [];
  const warningSigns = assessment.warning_signs || [];
  const rules = assessment.matched_rules || [];

  return (
    <div className="rounded-3xl border border-violet-200/80 dark:border-slate-700 bg-gradient-to-br from-[#F5F3FF]/90 via-white/90 to-[#F0F9FF]/90 dark:from-slate-900 dark:via-slate-900 dark:to-slate-800/80 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Info className="w-4 h-4 text-violet-600 dark:text-violet-400" />
            Explainable Triage Rationale
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            No fabricated confidence percentages • Rule-based decision support for clinician review
          </p>
        </div>
        <PriorityBadge priority={assessment.priority} />
      </div>

      {/* Reason */}
      <div className="rounded-2xl bg-white/80 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700 p-3.5 text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
        <span className="font-bold text-slate-900 dark:text-white">Why this suggestion: </span>
        {assessment.classification_reason}
      </div>

      {/* Warning signs */}
      {warningSigns.length > 0 && (
        <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 p-3.5">
          <div className="flex items-center gap-2 text-xs font-bold text-rose-800 dark:text-rose-200 mb-2">
            <AlertTriangle className="w-4 h-4" />
            Triggered Emergency Warning Signs
          </div>
          <div className="flex flex-wrap gap-1.5">
            {warningSigns.map((sign) => (
              <span
                key={sign}
                className="px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 dark:bg-rose-900/70 dark:text-rose-100"
              >
                {sign}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Detected & Negated */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-2xl bg-white/80 dark:bg-slate-800/70 border border-slate-200/60 dark:border-slate-700 p-3.5">
          <div className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 mb-2">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
            Detected Symptoms ({detected.length})
          </div>
          {detected.length === 0 ? (
            <p className="text-xs text-slate-500">No specific symptom keywords matched.</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {detected.map((s) => (
                <span
                  key={s}
                  className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-violet-100/80 text-violet-800 dark:bg-violet-950 dark:text-violet-200"
                >
                  {s}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-white/80 dark:bg-slate-800/70 border border-slate-200/60 dark:border-slate-700 p-3.5">
          <div className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 mb-2">
            <XCircle className="w-3.5 h-3.5 text-slate-500" />
            Negated / Denied ({negated.length})
          </div>
          {negated.length === 0 ? (
            <p className="text-xs text-slate-500">No explicit denials detected.</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {negated.map((s) => (
                <span
                  key={s}
                  className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-200/70 text-slate-700 dark:bg-slate-700 dark:text-slate-200 line-through"
                >
                  {s}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Matched phrases table */}
      {rules.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-slate-600 dark:text-slate-400">
            Matched Clinician-Reviewable Rules
          </div>
          <div className="flex flex-wrap gap-1.5">
            {rules.map((r, idx) => (
              <span
                key={`${r.rule_id}-${idx}`}
                className="text-[11px] px-2.5 py-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
              >
                <span className="font-bold">{r.label}</span>
                {r.matched_phrase ? ` ← "${r.matched_phrase}"` : ''}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Duration & Severity metadata */}
      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-400 pt-1">
        <span className="inline-flex items-center gap-1">
          <Clock className="w-3.5 h-3.5 text-sky-500" />
          Duration: <strong className="text-slate-800 dark:text-slate-200">{assessment.duration_extracted || 'Not specified'}</strong>
        </span>
        <span className="inline-flex items-center gap-1">
          <Gauge className="w-3.5 h-3.5 text-amber-500" />
          Severity: <strong className="text-slate-800 dark:text-slate-200">{assessment.severity_extracted || 'Not specified'}</strong>
        </span>
        <span className="inline-flex items-center gap-1">
          <ShieldAlert className="w-3.5 h-3.5 text-violet-500" />
          Engine: <strong className="text-slate-800 dark:text-slate-200">{assessment.ai_mode || 'Local NLP Demo Mode'}</strong>
        </span>
      </div>

      {/* Recommended Escalation */}
      <div className="rounded-2xl bg-sky-50/80 dark:bg-sky-950/40 border border-sky-200/70 dark:border-sky-900 p-3 text-xs text-sky-900 dark:text-sky-100">
        <strong>Recommended Escalation:</strong> {assessment.recommended_escalation}
      </div>
    </div>
  );
}
