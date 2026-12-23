import React, { useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck, AlertTriangle, Mail } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useRealtime } from '../context/RealtimeContext';

export default function NotificationBell() {
  const { notifications, unreadCount, markAllRead } = useRealtime();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const onClickOutside = (e) => {
      if (ref.current && !ref.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="relative p-2 rounded-xl bg-white/70 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 hover:bg-violet-50 dark:hover:bg-slate-700 transition"
        aria-label={`Notifications (${unreadCount} unread)`}
      >
        <Bell className="w-4 h-4 text-slate-700 dark:text-slate-200" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center shadow-sm">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden z-50">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-slate-800 bg-violet-50/60 dark:bg-slate-800/60">
            <span className="text-sm font-bold text-slate-800 dark:text-slate-100">
              Notifications ({unreadCount})
            </span>
            {unreadCount > 0 && (
              <button
                onClick={markAllRead}
                className="inline-flex items-center gap-1 text-xs font-semibold text-violet-600 dark:text-violet-300 hover:underline"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Mark all read
              </button>
            )}
          </div>
          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {notifications.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500">
                No notifications yet.
              </div>
            ) : (
              notifications.slice(0, 10).map((n) => (
                <button
                  key={n.id}
                  onClick={() => {
                    setOpen(false);
                    navigate('/alerts');
                  }}
                  className={`w-full text-left px-4 py-3 hover:bg-violet-50/40 dark:hover:bg-slate-800/60 transition flex items-start gap-3 ${
                    !n.is_read ? 'bg-violet-50/50 dark:bg-violet-950/20' : ''
                  }`}
                >
                  <div
                    className={`p-2 rounded-xl shrink-0 mt-0.5 ${
                      n.notification_type === 'emergency_alert'
                        ? 'bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-300'
                        : 'bg-sky-100 text-sky-600 dark:bg-sky-950 dark:text-sky-300'
                    }`}
                  >
                    {n.notification_type === 'emergency_alert' ? (
                      <AlertTriangle className="w-3.5 h-3.5" />
                    ) : (
                      <Mail className="w-3.5 h-3.5" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                      {n.title}
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 mt-0.5">
                      {n.message}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-1 flex items-center justify-between">
                      <span>{n.delivery_status}</span>
                      <span>{n.created_at ? new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}</span>
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
          <button
            onClick={() => {
              setOpen(false);
              navigate('/dashboard?tab=notifications');
            }}
            className="w-full py-2.5 text-xs font-semibold text-violet-600 dark:text-violet-300 hover:bg-violet-50 dark:hover:bg-slate-800 border-t border-slate-100 dark:border-slate-800"
          >
            View all in Dashboard
          </button>
        </div>
      )}
    </div>
  );
}
