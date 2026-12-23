import React from 'react';
import { Link } from 'react-router-dom';
import { Activity, ShieldCheck, Cloud, HeartPulse } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="no-print border-t border-violet-100 dark:border-slate-800 bg-white/70 dark:bg-slate-950/80 backdrop-blur-lg mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
        <div className="md:col-span-2 space-y-3">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-[#A78BFA] to-[#7DD3FC] flex items-center justify-center shadow">
              <Activity className="w-5 h-5 text-white" />
            </div>
            <span className="font-extrabold text-lg text-slate-900 dark:text-white">
              CareConnect <span className="text-violet-600 dark:text-violet-400">AI</span>
            </span>
          </Link>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md leading-relaxed">
            Intelligent patient triage and real-time emergency alerting platform powered by
            explainable clinical NLP rules, optional Amazon Bedrock &amp; Lex V2 integration, and a
            live clinician review dashboard.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-violet-100/80 text-violet-700 dark:bg-violet-950 dark:text-violet-300">
              <ShieldCheck className="w-3.5 h-3.5" /> Decision Support Only
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-sky-100/80 text-sky-700 dark:bg-sky-950 dark:text-sky-300">
              <Cloud className="w-3.5 h-3.5" /> AWS Optional + Local Fallback
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100/80 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
              <HeartPulse className="w-3.5 h-3.5" /> Synthetic Demo Data
            </span>
          </div>
        </div>

        <div>
          <h4 className="font-bold text-sm text-slate-900 dark:text-white mb-3">Platform</h4>
          <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
            <li><Link to="/" className="hover:text-violet-600 transition">Home</Link></li>
            <li><Link to="/patient" className="hover:text-violet-600 transition">Patient Portal</Link></li>
            <li><Link to="/dashboard" className="hover:text-violet-600 transition">Doctor Dashboard</Link></li>
            <li><Link to="/alerts" className="hover:text-violet-600 transition">Emergency Alerts</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="font-bold text-sm text-slate-900 dark:text-white mb-3">Safety &amp; Info</h4>
          <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
            <li><Link to="/about" className="hover:text-violet-600 transition">About Project</Link></li>
            <li><Link to="/dashboard?tab=settings" className="hover:text-violet-600 transition">AWS &amp; AI Mode Status</Link></li>
            <li><Link to="/dashboard?tab=analytics" className="hover:text-violet-600 transition">Analytics</Link></li>
            <li><Link to="/#demo-scenarios" className="hover:text-violet-600 transition">Demo Scenarios</Link></li>
          </ul>
        </div>
      </div>

      <div className="border-t border-violet-100/80 dark:border-slate-800/80 py-4 px-4 text-center text-xs text-slate-500 dark:text-slate-400">
        CareConnect AI provides preliminary urgency suggestions and is not a substitute for professional medical assessment.
        Does not diagnose diseases, prescribe medications, or automatically contact emergency services.
      </div>
    </footer>
  );
}
