import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Activity,
  Globe,
  Menu,
  Moon,
  Sun,
  X,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { useRealtime } from '../context/RealtimeContext';
import NotificationBell from './NotificationBell';
import SafetyBanner from './SafetyBanner';

export default function Navbar() {
  const { darkMode, toggleTheme } = useTheme();
  const { language, changeLanguage } = useLanguage();
  const { apiOnline, connected } = useRealtime();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { label: 'Home', to: '/' },
    { label: 'Features', to: '/#features' },
    { label: 'How It Works', to: '/#how-it-works' },
    { label: 'Patient Portal', to: '/patient' },
    { label: 'Doctor Dashboard', to: '/dashboard' },
    { label: 'Emergency Alerts', to: '/alerts' },
    { label: 'About', to: '/about' },
  ];

  const isActive = (to) => {
    if (to === '/') return location.pathname === '/' && !location.hash;
    if (to.startsWith('/#')) return location.pathname === '/' && location.hash === to.slice(1);
    return location.pathname.startsWith(to);
  };

  return (
    <header className="sticky top-0 z-50 no-print">
      <SafetyBanner />
      <nav className="backdrop-blur-xl bg-white/80 dark:bg-slate-950/80 border-b border-violet-100/80 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2.5 shrink-0 group">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#A78BFA] via-[#818CF8] to-[#7DD3FC] flex items-center justify-center shadow-md group-hover:scale-105 transition">
              <Activity className="w-5 h-5 text-white" />
            </div>
            <div className="leading-tight">
              <div className="font-extrabold text-base tracking-tight text-slate-900 dark:text-white">
                CareConnect <span className="text-violet-600 dark:text-violet-400">AI</span>
              </div>
              <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400 hidden sm:block">
                Intelligent Triage Platform
              </div>
            </div>
          </Link>

          {/* Desktop Links */}
          <div className="hidden lg:flex items-center gap-1">
            {navItems.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                onClick={() => {
                  if (item.to.startsWith('/#')) {
                    const id = item.to.slice(2);
                    setTimeout(() => {
                      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
                    }, 50);
                  }
                }}
                className={`px-3 py-1.5 rounded-xl text-sm font-semibold transition whitespace-nowrap ${
                  isActive(item.to)
                    ? 'bg-violet-100/80 text-violet-700 dark:bg-violet-950/70 dark:text-violet-300'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-violet-50 dark:hover:bg-slate-800/70'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-2">
            {/* System status indicator */}
            <div
              className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-900"
              title={`API: ${apiOnline ? 'Online' : 'Offline'} | Live Socket: ${connected ? 'Connected' : 'Polling'}`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  apiOnline === null
                    ? 'bg-amber-400'
                    : apiOnline
                    ? 'bg-emerald-500 animate-pulse'
                    : 'bg-rose-500'
                }`}
              />
              <span className="text-slate-600 dark:text-slate-300">
                {apiOnline === null ? 'Sync' : apiOnline ? (connected ? 'Live' : 'Online') : 'Offline'}
              </span>
            </div>

            {/* Language Selector */}
            <div className="hidden sm:flex items-center gap-1 px-2 py-1.5 rounded-xl bg-white/70 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700">
              <Globe className="w-3.5 h-3.5 text-violet-500" />
              <select
                value={language}
                onChange={(e) => changeLanguage(e.target.value)}
                className="bg-transparent text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
                aria-label="Select language"
              >
                <option value="en">EN</option>
                <option value="te">తెలుగు</option>
                <option value="hi">हिन्दी</option>
              </select>
            </div>

            <NotificationBell />

            <button
              onClick={toggleTheme}
              className="p-2 rounded-xl bg-white/70 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 hover:bg-violet-50 dark:hover:bg-slate-700 transition"
              aria-label="Toggle dark or light mode"
            >
              {darkMode ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-violet-600" />
              )}
            </button>

            <button
              onClick={() => setMobileOpen((o) => !o)}
              className="lg:hidden p-2 rounded-xl bg-white/70 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              aria-label="Toggle menu"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileOpen && (
          <div className="lg:hidden border-t border-slate-200/80 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 px-4 py-3 space-y-1">
            {navItems.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                onClick={() => {
                  setMobileOpen(false);
                  if (item.to.startsWith('/#')) {
                    const id = item.to.slice(2);
                    setTimeout(() => {
                      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
                    }, 60);
                  }
                }}
                className={`block px-3 py-2 rounded-xl text-sm font-semibold ${
                  isActive(item.to)
                    ? 'bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-violet-50 dark:hover:bg-slate-800'
                }`}
              >
                {item.label}
              </Link>
            ))}
            <div className="pt-2 flex items-center gap-2 border-t border-slate-100 dark:border-slate-800">
              <Globe className="w-4 h-4 text-violet-500" />
              <select
                value={language}
                onChange={(e) => changeLanguage(e.target.value)}
                className="bg-transparent text-sm font-semibold text-slate-700 dark:text-slate-200 focus:outline-none"
                aria-label="Select mobile language"
              >
                <option value="en">English</option>
                <option value="te">తెలుగు (Telugu)</option>
                <option value="hi">हिन्दी (Hindi)</option>
              </select>
            </div>
          </div>
        )}
      </nav>
    </header>
  );
}
