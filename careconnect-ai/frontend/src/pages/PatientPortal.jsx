import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Download,
  Loader2,
  MapPin,
  Mic,
  MicOff,
  PhoneCall,
  UserPlus,
} from 'lucide-react';
import { careApi, extractApiError } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';
import PriorityBadge from '../components/PriorityBadge';
import ExplainablePanel from '../components/ExplainablePanel';

const INITIAL_FORM = {
  name: '',
  age: '',
  gender: 'Prefer not to say',
  contact_number: '',
  symptoms: '',
  symptom_duration: '',
  symptom_severity: 'moderate',
  existing_conditions: '',
  additional_info: '',
  preferred_language: 'en',
  location_permission: false,
  location_note: '',
};

export default function PatientPortal() {
  const { language } = useLanguage();
  const { addToast } = useToast();

  const [form, setForm] = useState({ ...INITIAL_FORM, preferred_language: language });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [emergencyInfo, setEmergencyInfo] = useState(null);
  const [country, setCountry] = useState('IN');
  const [locating, setLocating] = useState(false);

  const handleVoiceSymptom = useCallback((transcript) => {
    setForm((prev) => ({
      ...prev,
      symptoms: prev.symptoms ? `${prev.symptoms} ${transcript}` : transcript,
    }));
  }, []);

  const { isSupported: voiceSupported, isListening, error: voiceErr, startListening, stopListening } =
    useSpeechRecognition(form.preferred_language, handleVoiceSymptom);

  useEffect(() => {
    if (voiceErr) addToast(voiceErr, 'warning');
  }, [voiceErr, addToast]);

  const loadHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const res = await careApi.listPatients({ sort: 'newest' });
      setHistory((res.patients || []).slice(0, 8));
    } catch {
      setHistory([]);
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    careApi
      .getEmergencyContacts(country)
      .then((res) => setEmergencyInfo(res.selected))
      .catch(() => setEmergencyInfo(null));
  }, [country]);

  const validate = () => {
    const errs = {};
    if (!form.name.trim() || form.name.trim().length < 2) {
      errs.name = 'Please enter patient name (at least 2 characters).';
    }
    const ageNum = Number(form.age);
    if (form.age === '' || Number.isNaN(ageNum) || ageNum < 0 || ageNum > 125) {
      errs.age = 'Please enter a valid age between 0 and 125.';
    }
    if (!form.symptoms.trim() || form.symptoms.trim().length < 3) {
      errs.symptoms = 'Please describe your primary symptoms.';
    }
    if (!form.symptom_duration.trim()) {
      errs.symptom_duration = 'Please specify how long symptoms have lasted (e.g., 20 minutes, 2 days).';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleRequestLocation = () => {
    if (!navigator.geolocation) {
      addToast('Geolocation is not supported in this browser.', 'warning');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const note = `${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)} (user-consented)`;
        setForm((prev) => ({ ...prev, location_permission: true, location_note: note }));
        setLocating(false);
        addToast('Location attached with your explicit consent.', 'info');
      },
      () => {
        setLocating(false);
        addToast('Location permission declined — continuing without location.', 'warning');
      }
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) {
      addToast('Please fix the highlighted fields.', 'warning');
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        age: Number(form.age),
        auto_assess: true,
        is_demo: true,
      };
      const res = await careApi.createPatient(payload);
      setResult(res);
      addToast(
        res.alert
          ? `Assessment complete: CRITICAL alert (${res.alert.alert_code}) generated.`
          : `Assessment submitted for ${res.patient.patient_code}.`,
        res.alert ? 'error' : 'success',
        6000
      );
      loadHistory();
      setForm({ ...INITIAL_FORM, preferred_language: language });
      setErrors({});
    } catch (err) {
      addToast(extractApiError(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemoSample = () => {
    setForm({
      ...INITIAL_FORM,
      name: 'Demo Patient – Kiran Rao',
      age: '47',
      gender: 'Male',
      contact_number: '+91-90000-12345',
      symptoms: 'High fever with chills and persistent vomiting',
      symptom_duration: '2 days',
      symptom_severity: 'moderate',
      existing_conditions: 'None reported',
      additional_info: 'Synthetic demo intake submission',
      preferred_language: language,
    });
    setErrors({});
  };

  return (
    <div className="pastel-mesh min-h-screen py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/80 dark:bg-slate-900 border border-violet-200 dark:border-slate-700 text-xs font-bold text-violet-700 dark:text-violet-300">
              <UserPlus className="w-3.5 h-3.5" /> Synthetic Demo Patient Portal
            </span>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white">
              Patient Registration &amp; Symptom Assessment
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
              Submit fictional patient details for preliminary NLP-assisted urgency triage. Fields marked * are required.
            </p>
          </div>
          <button
            type="button"
            onClick={fillDemoSample}
            className="px-4 py-2.5 rounded-xl bg-white/90 dark:bg-slate-900 border border-violet-200 dark:border-slate-700 text-xs font-bold text-violet-700 dark:text-violet-300 hover:bg-violet-50 transition shadow-sm"
          >
            Fill Fictional Demo Data
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7">
          {/* Registration Form */}
          <form onSubmit={handleSubmit} className="lg:col-span-7 glass-card rounded-[2rem] p-6 sm:p-8 space-y-5" noValidate>
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              Patient Intake Details
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5 text-slate-700 dark:text-slate-300">
                  Patient Name *
                </label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g., Aarav Mehta (demo)"
                  className={`w-full rounded-xl border bg-white/90 dark:bg-slate-800 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400 ${
                    errors.name ? 'border-rose-400' : 'border-slate-200 dark:border-slate-700'
                  }`}
                />
                {errors.name && <p className="text-xs text-rose-600 mt-1">{errors.name}</p>}
              </div>

              <div>
                <label className="block text-xs font-bold mb-1.5 text-slate-700 dark:text-slate-300">
                  Age *
                </label>
                <input
                  type="number"
                  min="0"
                  max="125"
                  value={form.age}
                  onChange={(e) => setForm({ ...form, age: e.target.value })}
                  placeholder="e.g., 42"
                  className={`w-full rounded-xl border bg-white/90 dark:bg-slate-800 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400 ${
                    errors.age ? 'border-rose-400' : 'border-slate-200 dark:border-slate-700'
                  }`}
                />
                {errors.age && <p className="text-xs text-rose-600 mt-1">{errors.age}</p>}
              </div>

              <div>
                <label className="block text-xs font-bold mb-1.5 text-slate-700 dark:text-slate-300">
                  Gender (optional)
                </label>
                <select
                  value={form.gender}
                  onChange={(e) => setForm({ ...form, gender: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-800 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
                >
                  <option>Prefer not to say</option>
                  <option>Female</option>
                  <option>Male</option>
                  <option>Non-binary</option>
                  <option>Other</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1.5 text-slate-700 dark:text-slate-300">
                  Contact Number (optional for demo)
                </label>
                <input
                  type="tel"
                  value={form.contact_number}
                  onChange={(e) => setForm({ ...form, contact_number: e.target.value })}
                  placeholder="+91-90000-00000 (demo)"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-800 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Primary Symptoms *
                </label>
                {voiceSupported && (
                  <button
                    type="button"
                    onClick={isListening ? stopListening : startListening}
                    className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full border transition ${
                      isListening
                        ? 'bg-rose-500 text-white border-rose-500 animate-pulse'
                        : 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-slate-800 dark:text-violet-300 dark:border-slate-700'
                    }`}
                  >
                    {isListening ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3" />}
                    {isListening ? 'Stop Voice' : 'Voice Input'}
                  </button>
                )}
              </div>
              <textarea
                rows={3}
                value={form.symptoms}
                onChange={(e) => setForm({ ...form, symptoms: e.target.value })}
                placeholder="Describe symptoms in plain language (English, తెలుగు, or हिन्दी)..."
                className={`w-full rounded-xl border bg-white/90 dark:bg-slate-800 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400 ${
                  errors.symptoms ? 'border-rose-400' : 'border-slate-200 dark:border-slate-700'
                }`}
              />
              {errors.symptoms && <p className="text-xs text-rose-600 mt-1">{errors.symptoms}</p>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5 text-slate-700 dark:text-slate-300">
                  Symptom Duration *
                </label>
                <input
                  type="text"
                  value={form.symptom_duration}
                  onChange={(e) => setForm({ ...form, symptom_duration: e.target.value })}
                  placeholder="e.g., 20 minutes, 3 days"
                  className={`w-full rounded-xl border bg-white/90 dark:bg-slate-800 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400 ${
                    errors.symptom_duration ? 'border-rose-400' : 'border-slate-200 dark:border-slate-700'
                  }`}
                />
                {errors.symptom_duration && (
                  <p className="text-xs text-rose-600 mt-1">{errors.symptom_duration}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold mb-1.5 text-slate-700 dark:text-slate-300">
                  Symptom Severity
                </label>
                <select
                  value={form.symptom_severity}
                  onChange={(e) => setForm({ ...form, symptom_severity: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-800 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
                >
                  <option value="mild">Mild</option>
                  <option value="moderate">Moderate</option>
                  <option value="severe">Severe</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1.5 text-slate-700 dark:text-slate-300">
                  Preferred Language
                </label>
                <select
                  value={form.preferred_language}
                  onChange={(e) => setForm({ ...form, preferred_language: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-800 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
                >
                  <option value="en">English</option>
                  <option value="te">తెలుగు (Telugu)</option>
                  <option value="hi">हिन्दी (Hindi)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1.5 text-slate-700 dark:text-slate-300">
                Existing Medical Conditions (optional)
              </label>
              <input
                type="text"
                value={form.existing_conditions}
                onChange={(e) => setForm({ ...form, existing_conditions: e.target.value })}
                placeholder="e.g., Hypertension, Diabetes, Asthma"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-800 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
              />
            </div>

            <div>
              <label className="block text-xs font-bold mb-1.5 text-slate-700 dark:text-slate-300">
                Additional Information (optional)
              </label>
              <textarea
                rows={2}
                value={form.additional_info}
                onChange={(e) => setForm({ ...form, additional_info: e.target.value })}
                placeholder="Any extra context for the reviewing clinician..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-800 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
              />
            </div>

            {/* Optional Explicit Location Sharing */}
            <div className="rounded-2xl bg-sky-50/70 dark:bg-slate-800/70 border border-sky-200/70 dark:border-slate-700 p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-700 dark:text-slate-300 flex items-start gap-2">
                <MapPin className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">Optional Location Sharing (Explicit Consent Only)</div>
                  <div className="text-[11px] opacity-80">
                    {form.location_note
                      ? `Attached: ${form.location_note}`
                      : 'Location is never shared automatically.'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleRequestLocation}
                disabled={locating}
                className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-700 border border-sky-200 dark:border-slate-600 text-xs font-bold text-sky-700 dark:text-sky-200 hover:bg-sky-50 transition"
              >
                {locating ? 'Requesting...' : form.location_note ? 'Update Location' : 'Share Location'}
              </button>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-2xl gradient-btn text-white font-bold text-sm shadow-lg flex items-center justify-center gap-2 disabled:opacity-60 transition"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Analyzing Symptoms &amp; Creating Assessment...
                </>
              ) : (
                'Submit Assessment'
              )}
            </button>
          </form>

          {/* Right Column: Live Result + Emergency Contact Card */}
          <div className="lg:col-span-5 space-y-6">
            {result ? (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className="glass-card rounded-[2rem] p-6 space-y-4 border-2 border-violet-300/70 dark:border-violet-800"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="w-4 h-4" />
                      Assessment Submitted Successfully
                    </div>
                    <h3 className="text-xl font-extrabold text-slate-900 dark:text-white mt-1">
                      {result.patient.name}
                    </h3>
                    <p className="text-xs text-slate-500">Patient ID: <strong>{result.patient.patient_code}</strong></p>
                  </div>
                  <PriorityBadge priority={result.assessment.priority} compact />
                </div>

                {result.alert && (
                  <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 p-3.5 text-xs text-rose-900 dark:text-rose-100 space-y-1">
                    <div className="font-bold flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4" />
                      Emergency Alert Created: {result.alert.alert_code}
                    </div>
                    <div>Email Delivery Status: <strong>{result.alert.email_status}</strong></div>
                    <div className="opacity-85">CareConnect AI does not automatically contact emergency services.</div>
                  </div>
                )}

                <ExplainablePanel assessment={result.assessment} />

                <div className="flex flex-wrap gap-2">
                  <Link
                    to={`/assessments/${result.assessment.id}`}
                    className="flex-1 text-center px-4 py-2.5 rounded-xl gradient-btn text-white text-xs font-bold"
                  >
                    Full Result Page
                  </Link>
                  <a
                    href={careApi.downloadReportUrl(result.assessment.id)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                  >
                    <Download className="w-3.5 h-3.5" /> Report
                  </a>
                </div>
              </motion.div>
            ) : (
              <div className="glass-card rounded-[2rem] p-6 space-y-3 text-center">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-violet-100 dark:bg-violet-950 flex items-center justify-center text-violet-600 dark:text-violet-300">
                  <ClipboardList className="w-6 h-6" />
                </div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Instant Assessment Preview
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  After submitting the form, you will see the unique Patient ID, colour-coded triage
                  suggestion, explainable rule triggers, and downloadable assessment report right here.
                </p>
              </div>
            )}

            {/* Country Emergency Contacts */}
            <div className="glass-card rounded-[2rem] p-6 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
                  <PhoneCall className="w-4 h-4 text-rose-500" />
                  Emergency Contacts
                </div>
                <select
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs font-bold"
                  aria-label="Emergency contact country"
                >
                  <option value="IN">India</option>
                  <option value="US">United States</option>
                  <option value="UK">United Kingdom</option>
                  <option value="AU">Australia</option>
                  <option value="CA">Canada</option>
                  <option value="EU">EU</option>
                </select>
              </div>
              {emergencyInfo && (
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/40 p-3 border border-rose-200/70 dark:border-rose-900">
                    <div className="text-slate-500 dark:text-slate-400">Emergency</div>
                    <div className="text-xl font-extrabold text-rose-600 dark:text-rose-300">{emergencyInfo.emergency}</div>
                  </div>
                  <div className="rounded-2xl bg-sky-50 dark:bg-sky-950/40 p-3 border border-sky-200/70 dark:border-sky-900">
                    <div className="text-slate-500 dark:text-slate-400">Ambulance</div>
                    <div className="text-xl font-extrabold text-sky-600 dark:text-sky-300">{emergencyInfo.ambulance}</div>
                  </div>
                  <div className="col-span-2 text-[11px] text-slate-600 dark:text-slate-400">
                    {emergencyInfo.note}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Assessment History */}
        <div className="glass-card rounded-[2rem] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              Recent Patient Assessments
            </h2>
            <Link to="/dashboard?tab=queue" className="text-xs font-bold text-violet-600 dark:text-violet-400 hover:underline">
              Open Full Queue →
            </Link>
          </div>

          {loadingHistory ? (
            <div className="text-sm text-slate-500 py-4">Loading history...</div>
          ) : history.length === 0 ? (
            <div className="text-sm text-slate-500 py-4">No assessments recorded yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-xs uppercase text-slate-500">
                    <th className="py-2.5 pr-4">Patient ID</th>
                    <th className="py-2.5 pr-4">Name</th>
                    <th className="py-2.5 pr-4">Symptoms</th>
                    <th className="py-2.5 pr-4">Priority</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {history.map((p) => (
                    <tr key={p.id} className="hover:bg-violet-50/40 dark:hover:bg-slate-800/40">
                      <td className="py-3 pr-4 font-mono text-xs font-bold">{p.patient_code}</td>
                      <td className="py-3 pr-4 font-semibold">{p.name}</td>
                      <td className="py-3 pr-4 text-xs text-slate-600 dark:text-slate-300 max-w-xs truncate">
                        {p.symptoms}
                      </td>
                      <td className="py-3 pr-4">
                        <PriorityBadge priority={p.latest_priority} compact />
                      </td>
                      <td className="py-3 pr-4 text-xs">{p.latest_review_status}</td>
                      <td className="py-3">
                        {p.latest_assessment_id && (
                          <Link
                            to={`/assessments/${p.latest_assessment_id}`}
                            className="text-xs font-bold text-violet-600 dark:text-violet-400 hover:underline"
                          >
                            View Result
                          </Link>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
