import React from 'react';
import { motion } from 'framer-motion';
import { Activity, BellRing, HeartPulse, MessageSquareHeart, ShieldCheck } from 'lucide-react';

export default function HeroIllustration() {
  return (
    <div className="relative w-full max-w-lg mx-auto py-6">
      {/* Soft pastel halo blobs */}
      <div className="absolute -top-6 -left-6 w-52 h-52 rounded-full bg-[#C4B5FD]/50 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-8 -right-4 w-56 h-56 rounded-full bg-[#BAE6FD]/60 blur-3xl pointer-events-none" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 rounded-full bg-[#FBCFE8]/40 blur-3xl pointer-events-none" />

      {/* Main glass preview card */}
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="relative glass-card rounded-[2rem] p-6 space-y-5"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#A78BFA] to-[#7DD3FC] flex items-center justify-center shadow">
              <HeartPulse className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">Live Triage Feed</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Real-time NLP Safety Check</div>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Monitoring
          </span>
        </div>

        {/* Simulated pulse waveform SVG */}
        <div className="rounded-2xl bg-gradient-to-r from-[#EDE9FE]/80 via-[#E0F2FE]/80 to-[#D1FAE5]/70 dark:from-slate-800 dark:via-slate-800/80 dark:to-slate-800 p-4 border border-white/60 dark:border-slate-700">
          <svg viewBox="0 0 360 72" className="w-full h-16" fill="none">
            <defs>
              <linearGradient id="pulseGrad" x1="0" y1="0" x2="360" y2="0" gradientUnits="userSpaceOnUse">
                <stop stopColor="#8B5CF6" />
                <stop offset="0.5" stopColor="#0EA5E9" />
                <stop offset="1" stopColor="#10B981" />
              </linearGradient>
            </defs>
            <motion.path
              d="M0 38 H65 L80 38 L92 16 L108 58 L124 8 L138 50 L150 38 H215 L230 38 L242 22 L256 54 L270 12 L284 46 L296 38 H360"
              stroke="url(#pulseGrad)"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0.2, opacity: 0.5 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 2.2, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut' }}
            />
          </svg>
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 dark:text-slate-300 mt-1">
            <span>Emergency Rules Run First</span>
            <span className="text-violet-600 dark:text-violet-300">Explainable Output</span>
          </div>
        </div>

        {/* Sample triage queue rows */}
        <div className="space-y-2.5">
          {[
            { name: 'Chest pain & SOB', code: 'RED', bg: 'bg-rose-50/90 border-rose-200/80 dark:bg-rose-950/40 dark:border-rose-900', pill: 'bg-rose-500 text-white' },
            { name: 'Persistent high fever', code: 'YELLOW', bg: 'bg-amber-50/90 border-amber-200/80 dark:bg-amber-950/40 dark:border-amber-900', pill: 'bg-amber-500 text-white' },
            { name: 'Mild cold symptoms', code: 'GREEN', bg: 'bg-emerald-50/90 border-emerald-200/80 dark:bg-emerald-950/40 dark:border-emerald-900', pill: 'bg-emerald-500 text-white' },
            { name: 'Unclear intake note', code: 'GREY', bg: 'bg-slate-50/90 border-slate-200/80 dark:bg-slate-800/70 dark:border-slate-700', pill: 'bg-slate-500 text-white' },
          ].map((row, idx) => (
            <div
              key={row.code}
              className={`flex items-center justify-between px-3.5 py-2.5 rounded-2xl border ${row.bg}`}
            >
              <div className="flex items-center gap-2.5">
                <span className="text-xs font-bold text-slate-400">0{idx + 1}</span>
                <span className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100">
                  {row.name}
                </span>
              </div>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider ${row.pill}`}>
                {row.code}
              </span>
            </div>
          ))}
        </div>
      </motion.div>

      {/* Floating icons */}
      <motion.div
        animate={{ y: [0, -8, 0] }}
        transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
        className="hidden sm:flex absolute -top-2 -right-4 glass-card rounded-2xl px-3.5 py-2.5 items-center gap-2 shadow-lg"
      >
        <div className="p-1.5 rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-300">
          <BellRing className="w-4 h-4" />
        </div>
        <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
          Instant Alert
        </div>
      </motion.div>

      <motion.div
        animate={{ y: [0, 8, 0] }}
        transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
        className="hidden sm:flex absolute -bottom-2 -left-6 glass-card rounded-2xl px-3.5 py-2.5 items-center gap-2 shadow-lg"
      >
        <div className="p-1.5 rounded-xl bg-violet-100 text-violet-600 dark:bg-violet-950 dark:text-violet-300">
          <MessageSquareHeart className="w-4 h-4" />
        </div>
        <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
          EN • తెలుగు • हिन्दी
        </div>
      </motion.div>

      <motion.div
        animate={{ y: [0, -6, 0] }}
        transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
        className="hidden md:flex absolute top-24 -left-8 glass-card rounded-2xl p-2.5 shadow-lg"
      >
        <ShieldCheck className="w-5 h-5 text-emerald-500" />
      </motion.div>

      <motion.div
        animate={{ y: [0, 6, 0] }}
        transition={{ duration: 3.8, repeat: Infinity, ease: 'easeInOut' }}
        className="hidden md:flex absolute bottom-20 -right-7 glass-card rounded-2xl p-2.5 shadow-lg"
      >
        <Activity className="w-5 h-5 text-sky-500" />
      </motion.div>
    </div>
  );
}
