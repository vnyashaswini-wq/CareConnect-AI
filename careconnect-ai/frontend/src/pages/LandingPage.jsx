import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  BellRing,
  Bot,
  Brain,
  CheckCircle2,
  Cloud,
  FileHeart,
  Globe,
  LayoutDashboard,
  Loader2,
  MessageSquareHeart,
  Play,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Zap,
} from 'lucide-react';
import HeroIllustration from '../components/HeroIllustration';
import PriorityBadge from '../components/PriorityBadge';
import { careApi, extractApiError } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';

const FEATURES = [
  {
    icon: Brain,
    title: 'AI Symptom Assessment',
    desc: 'Natural-language extraction of symptoms, duration, severity, typos, synonyms, and explicit negations.',
    bg: 'from-[#EDE9FE] to-[#F5F3FF] dark:from-violet-950/60 dark:to-slate-900',
    iconColor: 'text-violet-600 dark:text-violet-300',
  },
  {
    icon: Activity,
    title: 'Intelligent Patient Triage',
    desc: 'Explainable RED, YELLOW, GREEN, and GREY priority suggestions — never fabricated confidence percentages.',
    bg: 'from-[#E0F2FE] to-[#F0F9FF] dark:from-sky-950/60 dark:to-slate-900',
    iconColor: 'text-sky-600 dark:text-sky-300',
  },
  {
    icon: BellRing,
    title: 'Emergency Alerts',
    desc: 'Automated priority alert creation, deduplication, real-time SocketIO push, and honest SMTP status tracking.',
    bg: 'from-[#FCE7F3] to-[#FFF1F2] dark:from-pink-950/60 dark:to-slate-900',
    iconColor: 'text-rose-600 dark:text-rose-300',
  },
  {
    icon: LayoutDashboard,
    title: 'Doctor Dashboard',
    desc: 'Real-time queue sorting critical patients first, analytics charts, clinician notes, and alert acknowledgement.',
    bg: 'from-[#D1FAE5] to-[#ECFDF5] dark:from-emerald-950/60 dark:to-slate-900',
    iconColor: 'text-emerald-600 dark:text-emerald-300',
  },
  {
    icon: MessageSquareHeart,
    title: 'Conversational AI',
    desc: 'Multi-turn CareConnect Assistant that remembers previous symptoms, supports voice input, and flags red flags first.',
    bg: 'from-[#FFEDD5] to-[#FFF7ED] dark:from-orange-950/60 dark:to-slate-900',
    iconColor: 'text-orange-600 dark:text-orange-300',
  },
  {
    icon: FileHeart,
    title: 'Patient Records',
    desc: 'SQLite-backed patient registration, full assessment history, conversation transcripts, and downloadable reports.',
    bg: 'from-[#EDE9FE] to-[#E0F2FE] dark:from-indigo-950/60 dark:to-slate-900',
    iconColor: 'text-indigo-600 dark:text-indigo-300',
  },
  {
    icon: Globe,
    title: 'Multilingual Support',
    desc: 'Accessible patient intake and chatbot conversations across English, Telugu (తెలుగు), and Hindi (हिन्दी).',
    bg: 'from-[#E0F2FE] to-[#D1FAE5] dark:from-teal-950/60 dark:to-slate-900',
    iconColor: 'text-teal-600 dark:text-teal-300',
  },
  {
    icon: Cloud,
    title: 'Cloud Integration',
    desc: 'Optional Amazon Bedrock & Amazon Lex V2 modules with seamless Local NLP Demo Mode fallback.',
    bg: 'from-[#FCE7F3] to-[#EDE9FE] dark:from-fuchsia-950/60 dark:to-slate-900',
    iconColor: 'text-fuchsia-600 dark:text-fuchsia-300',
  },
];

const STEPS = [
  { step: '01', title: 'Patient Intake or Chat', desc: 'Patient submits symptoms via the structured portal or multi-turn voice/text chatbot.' },
  { step: '02', title: 'Safety NLP Analysis', desc: 'Deterministic clinical rules detect red flags, negation, duration, and severity before any AI call.' },
  { step: '03', title: 'Explainable Triage', desc: 'System suggests RED, YELLOW, GREEN, or GREY priority with clear rule-level rationale.' },
  { step: '04', title: 'Alert & Doctor Review', desc: 'Critical alerts hit the live dashboard & email pipeline immediately for clinician decision-making.' },
];

const TECH_STACK = [
  'React 18 + Vite',
  'Tailwind CSS',
  'Framer Motion',
  'Recharts',
  'Python + Flask',
  'Flask-SocketIO',
  'SQLAlchemy + SQLite',
  'Custom Clinical NLP',
  'Amazon Bedrock',
  'Amazon Lex V2',
  'AWS Boto3',
  'SMTP Notifications',
  'Pytest + Vitest',
];

export default function LandingPage({ onOpenChat }) {
  const { t } = useLanguage();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const [scenarios, setScenarios] = useState([]);
  const [runningId, setRunningId] = useState(null);
  const [lastResult, setLastResult] = useState(null);

  useEffect(() => {
    careApi
      .listDemoScenarios()
      .then((res) => setScenarios(res.scenarios || []))
      .catch(() => setScenarios([]));
  }, []);

  const handleRunScenario = async (scenario) => {
    setRunningId(scenario.id);
    try {
      const res = await careApi.runDemoScenario(scenario.id);
      setLastResult(res);
      addToast(
        `Scenario ${scenario.number} executed: ${res.patient.name} → ${res.assessment.priority}`,
        res.assessment.priority === 'RED' ? 'error' : 'success',
        6000
      );
    } catch (err) {
      addToast(extractApiError(err), 'error');
    } finally {
      setRunningId(null);
    }
  };

  return (
    <div className="pastel-mesh">
      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-12 pb-16 lg:pt-20 lg:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="lg:col-span-6 space-y-6"
          >
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/80 dark:bg-slate-900/80 border border-violet-200/80 dark:border-violet-800/70 shadow-sm text-xs font-bold text-violet-700 dark:text-violet-300">
              <Sparkles className="w-3.5 h-3.5" />
              Clinical Decision-Support Prototype • Local Demo Ready
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.08]">
              {t.heroTitleTop}
              <br />
              <span className="bg-gradient-to-r from-[#7C3AED] via-[#4F46E5] to-[#0284C7] bg-clip-text text-transparent">
                {t.heroTitleBottom}
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-xl leading-relaxed">
              {t.heroSubtitle}
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <Link
                to="/patient"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl gradient-btn text-white font-bold text-sm shadow-lg shadow-violet-500/20 hover:scale-[1.02] transition"
              >
                {t.ctaStart}
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-white/90 dark:bg-slate-900/90 text-slate-800 dark:text-white font-bold text-sm border border-violet-200 dark:border-slate-700 shadow-soft hover:bg-violet-50 dark:hover:bg-slate-800 transition"
              >
                <LayoutDashboard className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                {t.ctaDashboard}
              </Link>
              <button
                onClick={onOpenChat}
                className="inline-flex items-center gap-2 px-4 py-3.5 rounded-2xl text-sm font-bold text-violet-700 dark:text-violet-300 hover:bg-violet-100/60 dark:hover:bg-slate-800/60 transition"
              >
                <Bot className="w-4 h-4" />
                Try Chatbot
              </button>
            </div>

            <div className="flex flex-wrap gap-5 pt-4 text-xs font-semibold text-slate-600 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" /> No Paid AWS Needed
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-violet-500" /> Real-time Alerts
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-sky-500" /> Clinician-First Safety
              </span>
            </div>
          </motion.div>

          <div className="lg:col-span-6">
            <HeroIllustration />
          </div>
        </div>
      </section>

      {/* Feature Cards */}
      <section id="features" className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <div className="text-center max-w-2xl mx-auto mb-12 space-y-3">
          <span className="text-xs font-bold uppercase tracking-widest text-violet-600 dark:text-violet-400">
            Platform Capabilities
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white">
            Designed for safer, faster intake coordination
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
            Every feature connects end-to-end with the Flask API, SQLite database, real-time SocketIO server, and optional AWS services.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {FEATURES.map((feat, idx) => {
            const Icon = feat.icon;
            return (
              <motion.div
                key={feat.title}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.04 }}
                whileHover={{ y: -4 }}
                className={`rounded-3xl p-5 border border-white/80 dark:border-slate-800 shadow-soft bg-gradient-to-br ${feat.bg} space-y-3`}
              >
                <div className={`w-11 h-11 rounded-2xl bg-white/90 dark:bg-slate-800 flex items-center justify-center shadow-sm ${feat.iconColor}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">{feat.title}</h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {feat.desc}
                </p>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <div className="glass-card rounded-[2.5rem] p-8 sm:p-12">
          <div className="text-center max-w-2xl mx-auto mb-10 space-y-2">
            <span className="text-xs font-bold uppercase tracking-widest text-sky-600 dark:text-sky-400">
              Clinical Workflow
            </span>
            <h2 className="text-3xl font-extrabold text-slate-900 dark:text-white">How CareConnect AI Works</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {STEPS.map((s) => (
              <div
                key={s.step}
                className="relative rounded-3xl bg-white/80 dark:bg-slate-800/70 border border-violet-100 dark:border-slate-700 p-5 space-y-2"
              >
                <div className="inline-flex items-center justify-center w-10 h-10 rounded-2xl bg-gradient-to-br from-[#C4B5FD] to-[#BAE6FD] text-slate-900 font-extrabold text-sm">
                  {s.step}
                </div>
                <h3 className="font-bold text-slate-900 dark:text-white text-base">{s.title}</h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {s.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Emergency Alert Demonstration */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        <div className="rounded-[2.25rem] border border-rose-200/80 dark:border-rose-900/70 bg-gradient-to-r from-[#FFF1F2] via-[#FCE7F3]/70 to-[#EDE9FE]/80 dark:from-rose-950/40 dark:via-slate-900 dark:to-violet-950/40 p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-200 text-xs font-bold">
              <ShieldAlert className="w-3.5 h-3.5" /> Priority Safety Override
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
              Emergency detection always runs before generative AI
            </h2>
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              When potential red-flag signs such as chest pain, difficulty breathing, stroke warning signs,
              severe bleeding, seizures, or anaphylaxis are detected, CareConnect AI immediately flags
              <strong> RED – CRITICAL</strong>, creates a deduplicated emergency alert, pushes a live
              notification to the Doctor Dashboard, and logs honest email delivery status.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to="/alerts"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold shadow transition"
              >
                <BellRing className="w-4 h-4" />
                Inspect Emergency Alerts
              </Link>
              <button
                onClick={onOpenChat}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/90 dark:bg-slate-800 border border-rose-200 dark:border-slate-700 text-sm font-bold text-slate-800 dark:text-white hover:bg-rose-50 transition"
              >
                Test in Chatbot
              </button>
            </div>
          </div>
          <div className="lg:col-span-5 glass-card rounded-3xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500">Sample Alert Card</span>
              <PriorityBadge priority="RED" compact />
            </div>
            <div className="text-sm font-extrabold text-slate-900 dark:text-white">
              “Chest pain and difficulty breathing — started 20 min ago”
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
              <div>• <strong>Triggered rules:</strong> Chest pain / pressure, Difficulty breathing</div>
              <div>• <strong>Dashboard push:</strong> Instant SocketIO alert</div>
              <div>• <strong>Email status:</strong> Demo Mode (honest status tracking)</div>
              <div>• <strong>Auto-downgrade:</strong> Disabled (clinician review required)</div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Demo Scenarios */}
      <section id="demo-scenarios" className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-widest text-violet-600 dark:text-violet-400">
              One-Click Hackathon Demo Mode
            </span>
            <h2 className="text-3xl font-extrabold text-slate-900 dark:text-white">
              Interactive Demo Scenarios (8)
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
              Execute realistic fictional scenarios directly against the live backend database, NLP engine,
              multi-turn tracker, AWS fallback, and SMTP failure handler.
            </p>
          </div>
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-violet-700 dark:text-violet-300 hover:underline"
          >
            View results in Doctor Dashboard <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {scenarios.map((sc) => (
            <div
              key={sc.id}
              className="glass-card rounded-3xl p-5 flex flex-col justify-between gap-4 hover:shadow-lg transition"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300">
                    Scenario {sc.number}
                  </span>
                  <PriorityBadge priority={sc.expected_priority} compact />
                </div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">{sc.title}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {sc.description}
                </p>
              </div>
              <button
                onClick={() => handleRunScenario(sc)}
                disabled={runningId === sc.id}
                className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-[#EDE9FE] to-[#E0F2FE] hover:from-[#DDD6FE] hover:to-[#BAE6FD] dark:from-violet-950 dark:to-sky-950 dark:hover:from-violet-900 dark:hover:to-sky-900 text-violet-900 dark:text-violet-100 text-xs font-bold transition disabled:opacity-60"
              >
                {runningId === sc.id ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Play className="w-3.5 h-3.5" />
                )}
                Run Demo Scenario
              </button>
            </div>
          ))}
        </div>

        {/* Inline Scenario Result Banner */}
        {lastResult && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-6 glass-card rounded-3xl p-5 border border-violet-300/80 dark:border-violet-800 flex flex-wrap items-center justify-between gap-4"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <Zap className="w-4 h-4 text-violet-600" />
                <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Scenario {lastResult.scenario.number} Result: {lastResult.patient.name} ({lastResult.patient.patient_code})
                </span>
                <PriorityBadge priority={lastResult.assessment.priority} compact />
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {lastResult.assessment.classification_reason}
                {lastResult.alert && (
                  <> • Alert <strong>{lastResult.alert.alert_code}</strong> • Email: <strong>{lastResult.alert.email_status}</strong></>
                )}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => navigate(`/assessments/${lastResult.assessment.id}`)}
                className="px-4 py-2 rounded-xl gradient-btn text-white text-xs font-bold"
              >
                Open Assessment
              </button>
              <button
                onClick={() => navigate('/dashboard')}
                className="px-4 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
              >
                Go to Queue
              </button>
            </div>
          </motion.div>
        )}
      </section>

      {/* Objectives & Tech Stack */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card rounded-3xl p-7 space-y-4">
          <div className="flex items-center gap-2 text-violet-700 dark:text-violet-300 font-bold text-sm">
            <Stethoscope className="w-4 h-4" /> Project Objectives
          </div>
          <h3 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            Built around clinical safety &amp; transparency
          </h3>
          <ul className="space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
            {[
              'Reduce manual patient intake workload with structured + conversational collection.',
              'Flag potential life-threatening warning signs immediately before generative AI.',
              'Maintain full audit trails of alerts, email delivery states, and clinician overrides.',
              'Provide zero-cost local demo mode alongside optional Amazon Bedrock & Lex V2.',
            ].map((obj) => (
              <li key={obj} className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" />
                <span>{obj}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="glass-card rounded-3xl p-7 space-y-4">
          <div className="flex items-center gap-2 text-sky-700 dark:text-sky-300 font-bold text-sm">
            <Cloud className="w-4 h-4" /> Technology Stack
          </div>
          <h3 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            Modern full-stack healthcare architecture
          </h3>
          <div className="flex flex-wrap gap-2 pt-1">
            {TECH_STACK.map((tech) => (
              <span
                key={tech}
                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-gradient-to-r from-[#EDE9FE]/90 to-[#E0F2FE]/90 dark:from-slate-800 dark:to-slate-800 border border-violet-200/70 dark:border-slate-700 text-slate-800 dark:text-slate-200"
              >
                {tech}
              </span>
            ))}
          </div>
          <div className="pt-2">
            <Link to="/about" className="text-sm font-bold text-violet-600 dark:text-violet-400 hover:underline inline-flex items-center gap-1">
              Read full architecture &amp; safety notes <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
