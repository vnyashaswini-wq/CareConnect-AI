import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Download, Loader2, Printer } from 'lucide-react';
import { careApi, extractApiError } from '../services/api';
import PriorityBadge from '../components/PriorityBadge';
import ExplainablePanel from '../components/ExplainablePanel';

export default function AssessmentResult() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    careApi
      .getAssessment(id)
      .then((res) => setData(res.assessment))
      .catch((err) => setError(extractApiError(err)))
      .finally(() => setLoading(false));
  }, [id]);

  return (
    <div className="pastel-mesh min-h-screen py-10">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 no-print">
          <Link
            to="/patient"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-violet-700 dark:text-violet-300 hover:underline"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Patient Portal
          </Link>
          {data && (
            <div className="flex items-center gap-2">
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
              >
                <Printer className="w-3.5 h-3.5" /> Print
              </button>
              <a
                href={careApi.downloadReportUrl(data.id)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl gradient-btn text-white text-xs font-bold"
              >
                <Download className="w-3.5 h-3.5" /> Download Report
              </a>
            </div>
          )}
        </div>

        {loading && (
          <div className="glass-card rounded-3xl p-12 flex items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="w-5 h-5 animate-spin text-violet-500" /> Loading assessment...
          </div>
        )}

        {error && (
          <div className="rounded-3xl bg-rose-50 border border-rose-200 p-6 text-rose-800 text-sm">
            {error}
          </div>
        )}

        {data && (
          <div className="glass-card rounded-[2rem] p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200/70 dark:border-slate-800 pb-5">
              <div>
                <div className="text-xs font-bold text-slate-500">
                  Patient ID: {data.patient?.patient_code} • Assessment #{data.id}
                </div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-1">
                  {data.patient?.name}
                </h1>
                <div className="text-xs text-slate-500 mt-1">
                  Age: {data.patient?.age} • Gender: {data.patient?.gender} • Timestamp: {new Date(data.created_at).toLocaleString()}
                </div>
              </div>
              <div className="text-right space-y-2">
                <PriorityBadge priority={data.priority} />
                <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Review Status: {data.review_status}
                </div>
              </div>
            </div>

            {data.alert && (
              <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 p-4 text-sm text-rose-900 dark:text-rose-100 space-y-1">
                <div className="font-extrabold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" />
                  Emergency Alert: {data.alert.alert_code} ({data.alert.status})
                </div>
                <div className="text-xs">
                  Email Delivery Status: <strong>{data.alert.email_status}</strong>
                  {data.alert.email_error ? ` — ${data.alert.email_error}` : ''}
                </div>
                <div className="text-xs opacity-80">
                  Note: CareConnect AI does not automatically contact emergency services.
                </div>
              </div>
            )}

            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700 p-4">
              <div className="text-xs font-bold text-slate-500 mb-1">Reported Symptoms</div>
              <p className="text-sm text-slate-900 dark:text-slate-100">{data.patient?.symptoms}</p>
            </div>

            <ExplainablePanel assessment={data} />

            {data.reviews?.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">Clinician Reviews</h3>
                {data.reviews.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900 p-4 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <strong>{r.clinician_name}</strong>
                      <PriorityBadge priority={r.reviewed_priority} compact />
                    </div>
                    <p className="text-slate-700 dark:text-slate-200">{r.clinician_notes}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
