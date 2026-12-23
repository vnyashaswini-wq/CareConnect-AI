import React from 'react';
import { Link } from 'react-router-dom';
import { Brain, Cloud, Lock, ShieldCheck, Stethoscope, ArrowRight } from 'lucide-react';

export default function AboutPage() {
  return (
    <div className="pastel-mesh min-h-screen py-12">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="text-center space-y-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-violet-100 dark:bg-violet-950 text-violet-700 dark:text-violet-300 text-xs font-bold">
            About CareConnect AI
          </span>
          <h1 className="text-4xl font-extrabold text-slate-900 dark:text-white">
            Clinician-First Triage Decision Support
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-300 max-w-2xl mx-auto leading-relaxed">
            CareConnect AI is a full-stack hackathon prototype designed to assist medical staff with
            structured symptom intake, deterministic emergency warning detection, and real-time triage
            coordination.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[
            {
              icon: ShieldCheck,
              title: 'Clinical Safety Rules',
              body: 'Every input passes through a deterministic, clinician-reviewable NLP ruleset before any generative model is consulted. Critical alerts are never silently downgraded, and missing data routes safely to GREY – Needs Clinician Review.',
            },
            {
              icon: Brain,
              title: 'Explainable AI — Zero Fake Scores',
              body: 'Instead of opaque diagnoses or fabricated confidence percentages, CareConnect AI shows exact matched phrases, detected symptoms, explicit negations, duration, and severity modifiers.',
            },
            {
              icon: Cloud,
              title: 'Optional AWS Bedrock & Lex V2',
              body: 'Connect Amazon Bedrock for multi-turn phrasing and Amazon Lex V2 for intent detection via environment variables — or run 100% locally in Local NLP Demo Mode with zero AWS credentials.',
            },
            {
              icon: Lock,
              title: 'Privacy & Honest Alerting',
              body: 'Only synthetic demo patient data is seeded. Identifiable patient fields are never sent to external AI prompts in demo mode, and SMTP status honestly reports Demo Mode or Failed when email delivery is unavailable.',
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div key={card.title} className="glass-card rounded-3xl p-6 space-y-3">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#EDE9FE] to-[#E0F2FE] dark:from-violet-950 dark:to-sky-950 flex items-center justify-center text-violet-600 dark:text-violet-300">
                  <Icon className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">{card.title}</h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{card.body}</p>
              </div>
            );
          })}
        </div>

        <div className="rounded-3xl border border-amber-200 dark:border-amber-900 bg-amber-50/80 dark:bg-amber-950/30 p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Stethoscope className="w-6 h-6 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-sm text-amber-950 dark:text-amber-100">
              <strong>Important Notice:</strong> CareConnect AI provides preliminary urgency suggestions
              and is not a substitute for professional medical assessment. It is not a certified medical device,
              does not diagnose diseases or prescribe treatments, and does not automatically contact emergency services.
            </div>
          </div>
          <Link
            to="/patient"
            className="shrink-0 inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl gradient-btn text-white text-xs font-bold"
          >
            Try Assessment <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
