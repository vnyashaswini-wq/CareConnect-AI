import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, BellRing, CheckCircle2, Mail, RefreshCw, ShieldAlert } from 'lucide-react';
import { careApi, extractApiError } from '../services/api';
import { useRealtime } from '../context/RealtimeContext';
import { useToast } from '../context/ToastContext';
import PriorityBadge from '../components/PriorityBadge';
import ConfirmDialog from '../components/ConfirmDialog';
import { SkeletonRows } from '../components/LoadingSkeleton';

export default function AlertsPage() {
  const { lastUpdateTs, triggerManualRefresh } = useRealtime();
  const { addToast } = useToast();
  const [alerts, setAlerts] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirmAlert, setConfirmAlert] = useState(null);

  const loadAlerts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await careApi.listAlerts(filter === 'all' ? {} : { status: filter });
      setAlerts(res.alerts || []);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts, lastUpdateTs]);

  const handleAcknowledge = async (alert) => {
    try {
      await careApi.acknowledgeAlert(alert.id, 'On-Call Clinician');
      addToast(`Alert ${alert.alert_code} acknowledged.`, 'success');
      setConfirmAlert(null);
      loadAlerts();
    } catch (err) {
      addToast(extractApiError(err), 'error');
    }
  };

  return (
    <div className="pastel-mesh min-h-screen py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-200 text-xs font-bold">
              <BellRing className="w-3.5 h-3.5" /> Real-Time Emergency Escalation Log
            </span>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white">
              Emergency Alerts
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              CareConnect AI does <strong>not</strong> automatically contact emergency services. Staff must verify and act on every alert.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex rounded-xl bg-white/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-1 text-xs font-bold">
              {['all', 'active', 'acknowledged'].map((f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`px-3 py-1.5 rounded-lg capitalize transition ${
                    filter === f
                      ? 'bg-violet-600 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-violet-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
            <button
              onClick={triggerManualRefresh}
              className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-violet-50"
              aria-label="Refresh alerts"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-700">
            {error}
          </div>
        )}

        {loading ? (
          <SkeletonRows rows={4} />
        ) : alerts.length === 0 ? (
          <div className="glass-card rounded-3xl p-12 text-center space-y-2">
            <ShieldAlert className="w-10 h-10 text-emerald-500 mx-auto" />
            <h3 className="font-bold text-slate-900 dark:text-white">No matching emergency alerts</h3>
            <p className="text-sm text-slate-500">Run Scenario 1 or Scenario 6 from the homepage to test alert creation.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {alerts.map((alert) => (
              <div
                key={alert.id}
                className={`rounded-3xl border p-5 sm:p-6 shadow-soft flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                  alert.status === 'Active'
                    ? 'bg-rose-50/90 border-rose-300 dark:bg-rose-950/40 dark:border-rose-800'
                    : 'glass-card'
                }`}
              >
                <div className="space-y-2 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-extrabold px-2.5 py-1 rounded-lg bg-white/90 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                      {alert.alert_code}
                    </span>
                    <PriorityBadge priority={alert.priority} compact />
                    <span
                      className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                        alert.status === 'Active'
                          ? 'bg-rose-600 text-white'
                          : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'
                      }`}
                    >
                      {alert.status}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                        alert.email_status === 'Sent'
                          ? 'bg-emerald-100 text-emerald-800'
                          : alert.email_status === 'Failed'
                          ? 'bg-amber-200 text-amber-900 dark:bg-amber-950 dark:text-amber-200'
                          : 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200'
                      }`}
                    >
                      <Mail className="w-3 h-3" /> Email: {alert.email_status}
                    </span>
                  </div>

                  <div className="text-base font-extrabold text-slate-900 dark:text-white">
                    {alert.patient_name}{' '}
                    <span className="text-xs font-mono text-slate-500">({alert.patient_code})</span>
                  </div>

                  <div className="text-xs text-slate-700 dark:text-slate-300 flex flex-wrap gap-1.5 items-center">
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                    <strong>Warning signs:</strong>
                    {(alert.warning_signs || []).join(', ') || alert.alert_reason}
                  </div>

                  {alert.email_error && (
                    <div className="text-[11px] text-amber-800 dark:text-amber-300">
                      Delivery note: {alert.email_error}
                    </div>
                  )}

                  <div className="text-[11px] text-slate-500">
                    Created: {new Date(alert.created_at).toLocaleString()}
                    {alert.acknowledged_at && (
                      <> • Acknowledged by <strong>{alert.acknowledged_by}</strong> at {new Date(alert.acknowledged_at).toLocaleString()}</>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Link
                    to={`/assessments/${alert.assessment_id}`}
                    className="px-4 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold hover:bg-violet-50 transition"
                  >
                    View Assessment
                  </Link>
                  {alert.status === 'Active' ? (
                    <button
                      onClick={() => setConfirmAlert(alert)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow transition"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Acknowledge Alert
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 dark:text-emerald-300 px-3">
                      <CheckCircle2 className="w-4 h-4" /> Acknowledged
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(confirmAlert)}
        title="Acknowledge Emergency Alert"
        message={
          confirmAlert
            ? `Confirm that medical staff have reviewed alert ${confirmAlert.alert_code} for ${confirmAlert.patient_name}. This records your acknowledgement timestamp in the audit trail.`
            : ''
        }
        confirmLabel="Acknowledge"
        variant="danger"
        onConfirm={() => confirmAlert && handleAcknowledge(confirmAlert)}
        onCancel={() => setConfirmAlert(null)}
      />
    </div>
  );
}
