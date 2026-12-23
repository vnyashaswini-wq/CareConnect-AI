import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bot,
  Download,
  FileText,
  Loader2,
  MessageSquare,
  Stethoscope,
  User,
  X,
} from 'lucide-react';
import { careApi, extractApiError } from '../services/api';
import { useToast } from '../context/ToastContext';
import PriorityBadge from './PriorityBadge';
import ExplainablePanel from './ExplainablePanel';

export default function PatientDetailModal({ patientId, onClose, onUpdated }) {
  const { addToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [patient, setPatient] = useState(null);
  const [error, setError] = useState('');

  // Clinician review state
  const [clinicianName, setClinicianName] = useState('Dr. Priya Nair');
  const [notes, setNotes] = useState('');
  const [reviewedPriority, setReviewedPriority] = useState('YELLOW');
  const [reviewStatus, setReviewStatus] = useState('Reviewed');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!patientId) return;
    let active = true;
    setLoading(true);
    setError('');
    careApi
      .getPatient(patientId)
      .then((res) => {
        if (!active) return;
        setPatient(res.patient);
        const latest = res.patient.assessments?.[0];
        if (latest) {
          setReviewedPriority(latest.priority);
          setReviewStatus(latest.review_status === 'Pending Review' ? 'Reviewed' : latest.review_status);
        }
      })
      .catch((err) => {
        if (active) setError(extractApiError(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [patientId]);

  const latestAssessment = patient?.assessments?.[0];

  const handleSaveReview = async (e) => {
    e.preventDefault();
    if (!latestAssessment || !notes.trim()) {
      addToast('Please enter clinician notes before submitting.', 'warning');
      return;
    }
    setSubmitting(true);
    try {
      await careApi.createReview({
        assessment_id: latestAssessment.id,
        clinician_name: clinicianName.trim() || 'Dr. Demo Clinician',
        clinician_notes: notes.trim(),
        reviewed_priority: reviewedPriority,
        review_status: reviewStatus,
      });
      addToast('Clinician review saved and patient status updated.', 'success');
      setNotes('');
      const refreshed = await careApi.getPatient(patientId);
      setPatient(refreshed.patient);
      if (onUpdated) onUpdated();
    } catch (err) {
      addToast(extractApiError(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {patientId && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center p-3 sm:p-6 bg-slate-900/50 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.97 }}
            className="w-full max-w-4xl max-h-[90vh] rounded-[2rem] bg-white dark:bg-slate-900 border border-violet-200/80 dark:border-slate-700 shadow-2xl flex flex-col overflow-hidden"
            role="dialog"
            aria-modal="true"
          >
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-gradient-to-r from-[#EDE9FE] via-[#E0F2FE] to-[#FCE7F3] dark:from-slate-800 dark:via-slate-800 dark:to-slate-900 flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                    {patient?.name || 'Patient Details'}
                  </h3>
                  {patient && <PriorityBadge priority={patient.latest_priority} compact />}
                </div>
                {patient && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                    ID: {patient.patient_code} • Age: {patient.age} • Gender: {patient.gender} • Lang: {patient.preferred_language?.toUpperCase()}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                {latestAssessment && (
                  <a
                    href={careApi.downloadReportUrl(latestAssessment.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/80 dark:bg-slate-800 text-xs font-bold text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-slate-700 hover:bg-white transition"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Report
                  </a>
                )}
                <button
                  onClick={onClose}
                  className="p-2 rounded-xl bg-white/70 dark:bg-slate-800 hover:bg-white transition"
                  aria-label="Close modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {loading && (
                <div className="py-12 flex items-center justify-center gap-2 text-sm text-slate-500">
                  <Loader2 className="w-5 h-5 animate-spin text-violet-500" />
                  Loading patient record...
                </div>
              )}

              {error && (
                <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-700">
                  {error}
                </div>
              )}

              {!loading && patient && (
                <>
                  {/* Intake Summary */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="md:col-span-2 rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-4 border border-slate-200/70 dark:border-slate-700">
                      <div className="text-xs font-bold text-slate-500 mb-1 flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5" /> Reported Symptoms
                      </div>
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {patient.symptoms}
                      </p>
                      {patient.additional_info && (
                        <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5">
                          Additional notes: {patient.additional_info}
                        </p>
                      )}
                    </div>
                    <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-4 border border-slate-200/70 dark:border-slate-700 space-y-1.5 text-xs">
                      <div><strong>Duration:</strong> {patient.symptom_duration || 'Not stated'}</div>
                      <div><strong>Severity:</strong> {patient.symptom_severity || 'Not stated'}</div>
                      <div><strong>Conditions:</strong> {patient.existing_conditions || 'None reported'}</div>
                      {patient.location_note && <div><strong>Shared Location:</strong> {patient.location_note}</div>}
                      <div><strong>Status:</strong> {patient.latest_review_status}</div>
                    </div>
                  </div>

                  {/* Explainable AI Panel */}
                  {latestAssessment && <ExplainablePanel assessment={latestAssessment} />}

                  {/* Clinician Review Form */}
                  {latestAssessment && (
                    <form
                      onSubmit={handleSaveReview}
                      className="rounded-3xl border border-emerald-200/80 dark:border-emerald-900/70 bg-emerald-50/40 dark:bg-emerald-950/20 p-5 space-y-4"
                    >
                      <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
                        <Stethoscope className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        Record Clinician Decision &amp; Notes
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-xs font-semibold mb-1 text-slate-600 dark:text-slate-300">
                            Clinician Name
                          </label>
                          <input
                            type="text"
                            value={clinicianName}
                            onChange={(e) => setClinicianName(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:ring-2 focus:ring-violet-400 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold mb-1 text-slate-600 dark:text-slate-300">
                            Clinician Priority Decision
                          </label>
                          <select
                            value={reviewedPriority}
                            onChange={(e) => setReviewedPriority(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:ring-2 focus:ring-violet-400 focus:outline-none"
                          >
                            <option value="RED">RED – CRITICAL</option>
                            <option value="YELLOW">YELLOW – URGENT</option>
                            <option value="GREEN">GREEN – NON-URGENT</option>
                            <option value="GREY">GREY – NEEDS REVIEW</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold mb-1 text-slate-600 dark:text-slate-300">
                            Review Status
                          </label>
                          <select
                            value={reviewStatus}
                            onChange={(e) => setReviewStatus(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:ring-2 focus:ring-violet-400 focus:outline-none"
                          >
                            <option value="In Review">In Review</option>
                            <option value="Reviewed">Reviewed</option>
                            <option value="Escalated">Escalated</option>
                            <option value="Discharged">Discharged</option>
                          </select>
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1 text-slate-600 dark:text-slate-300">
                          Clinician Notes *
                        </label>
                        <textarea
                          rows={2}
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                          placeholder="Document clinical review, escalation action, or follow-up instructions..."
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:ring-2 focus:ring-violet-400 focus:outline-none"
                          required
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={submitting}
                        className="px-5 py-2.5 rounded-xl gradient-btn text-white text-sm font-bold disabled:opacity-50 transition inline-flex items-center gap-2"
                      >
                        {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                        Save Clinician Review
                      </button>

                      {/* Past reviews */}
                      {latestAssessment.reviews?.length > 0 && (
                        <div className="pt-3 border-t border-emerald-200/60 dark:border-emerald-900 space-y-2">
                          <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
                            Previous Review History
                          </div>
                          {latestAssessment.reviews.map((rev) => (
                            <div
                              key={rev.id}
                              className="rounded-xl bg-white/80 dark:bg-slate-800 p-3 text-xs border border-slate-200/60 dark:border-slate-700"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                                <span className="font-bold text-slate-800 dark:text-slate-100">
                                  {rev.clinician_name}
                                </span>
                                <div className="flex items-center gap-2">
                                  <PriorityBadge priority={rev.reviewed_priority} compact />
                                  <span className="text-slate-500">
                                    {new Date(rev.reviewed_at).toLocaleString()}
                                  </span>
                                </div>
                              </div>
                              <p className="text-slate-600 dark:text-slate-300">{rev.clinician_notes}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </form>
                  )}

                  {/* Conversation History */}
                  <div className="space-y-3">
                    <h4 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                      <MessageSquare className="w-4 h-4 text-violet-600" />
                      Conversation History ({patient.chat_sessions?.length || 0} sessions)
                    </h4>
                    {!patient.chat_sessions?.length ? (
                      <p className="text-xs text-slate-500 bg-slate-50 dark:bg-slate-800/60 rounded-2xl p-4">
                        No chatbot conversation history linked to this patient yet.
                      </p>
                    ) : (
                      patient.chat_sessions.map((sess) => (
                        <div
                          key={sess.session_id}
                          className="rounded-2xl border border-slate-200 dark:border-slate-700 p-4 space-y-2.5 bg-slate-50/60 dark:bg-slate-800/40"
                        >
                          <div className="text-[11px] font-bold text-slate-500">
                            Session {sess.session_id} • {sess.language?.toUpperCase()}
                          </div>
                          {sess.messages?.map((m) => (
                            <div key={m.id} className="flex items-start gap-2 text-xs">
                              {m.sender === 'patient' ? (
                                <User className="w-3.5 h-3.5 mt-0.5 text-violet-500 shrink-0" />
                              ) : (
                                <Bot className="w-3.5 h-3.5 mt-0.5 text-sky-500 shrink-0" />
                              )}
                              <div className="flex-1">
                                <span className="font-bold capitalize">{m.sender}: </span>
                                <span className="text-slate-700 dark:text-slate-200">{m.message}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      ))
                    )}
                  </div>
                </>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
