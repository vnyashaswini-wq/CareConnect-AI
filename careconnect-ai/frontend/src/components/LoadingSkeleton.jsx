import React from 'react';

export function SkeletonCard({ className = '' }) {
  return (
    <div className={`glass-card rounded-3xl p-5 animate-pulse ${className}`}>
      <div className="h-3.5 w-24 rounded-full bg-violet-200/70 dark:bg-slate-700 mb-3" />
      <div className="h-8 w-16 rounded-lg bg-slate-200/80 dark:bg-slate-700 mb-2" />
      <div className="h-2.5 w-32 rounded-full bg-slate-100 dark:bg-slate-800" />
    </div>
  );
}

export function SkeletonRows({ rows = 5 }) {
  return (
    <div className="space-y-3 animate-pulse">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-12 w-full rounded-2xl bg-slate-100/90 dark:bg-slate-800/70"
        />
      ))}
    </div>
  );
}
