import React from 'react';
import { ShieldAlert } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export default function SafetyBanner({ compact = false }) {
  const { t } = useLanguage();
  return (
    <div
      className={`w-full border-b border-violet-200/70 dark:border-violet-900/50 bg-gradient-to-r from-[#EDE9FE]/90 via-[#E0F2FE]/90 to-[#FCE7F3]/90 dark:from-violet-950/70 dark:via-slate-900/80 dark:to-pink-950/50 text-slate-800 dark:text-slate-200 ${
        compact ? 'py-1.5 px-3 text-[11px]' : 'py-2 px-4 text-xs'
      }`}
    >
      <div className="max-w-7xl mx-auto flex items-center justify-center gap-2 text-center font-medium">
        <ShieldAlert className="w-3.5 h-3.5 text-violet-600 dark:text-violet-300 shrink-0" />
        <span>
          {t.safetyNotice} <span className="hidden sm:inline opacity-75">• Prototype using synthetic demo data. Does not automatically contact emergency services.</span>
        </span>
      </div>
    </div>
  );
}
