import React from 'react';

const CONFIG = {
  RED: {
    label: 'RED – CRITICAL',
    short: 'CRITICAL',
    classes:
      'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/70 dark:text-rose-200 dark:border-rose-800',
    dot: 'bg-rose-500 animate-pulse',
  },
  YELLOW: {
    label: 'YELLOW – URGENT',
    short: 'URGENT',
    classes:
      'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/70 dark:text-amber-200 dark:border-amber-800',
    dot: 'bg-amber-500',
  },
  GREEN: {
    label: 'GREEN – NON-URGENT',
    short: 'NON-URGENT',
    classes:
      'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/70 dark:text-emerald-200 dark:border-emerald-800',
    dot: 'bg-emerald-500',
  },
  GREY: {
    label: 'GREY – NEEDS REVIEW',
    short: 'NEEDS REVIEW',
    classes:
      'bg-slate-200/80 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700',
    dot: 'bg-slate-500',
  },
};

export default function PriorityBadge({ priority = 'GREY', compact = false, className = '' }) {
  const key = (priority || 'GREY').toUpperCase();
  const cfg = CONFIG[key] || CONFIG.GREY;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold tracking-wide whitespace-nowrap ${
        compact ? 'px-2.5 py-0.5 text-[11px]' : 'px-3 py-1 text-xs'
      } ${cfg.classes} ${className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {compact ? cfg.short : cfg.label}
    </span>
  );
}
