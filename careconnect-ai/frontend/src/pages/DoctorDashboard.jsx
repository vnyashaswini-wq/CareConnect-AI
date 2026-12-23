import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  BedDouble,
  Bell,
  BellRing,
  Bot,
  CheckCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cloud,
  Download,
  Eye,
  FileText,
  LayoutDashboard,
  Mail,
  MessageSquare,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { careApi, extractApiError } from '../services/api';
import { useRealtime } from '../context/RealtimeContext';
import { useToast } from '../context/ToastContext';
import PriorityBadge from '../components/PriorityBadge';
import PatientDetailModal from '../components/PatientDetailModal';
import ConfirmDialog from '../components/ConfirmDialog';
import { SkeletonCard, SkeletonRows } from '../components/LoadingSkeleton';

const NAV_TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'queue', label: 'Patient Queue', icon: Users },
  { id: 'alerts', label: 'Emergency Alerts', icon: BellRing },
  { id: 'records', label: 'Patient Records', icon: FileText },
  { id: 'chats', label: 'Chat Sessions', icon: MessageSquare },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function DoctorDashboard() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') || 'overview';
  const [activeTab, setActiveTab] = useState(
    NAV_TABS.some((t) => t.id === initialTab) ? initialTab : 'overview'
  );
  const [collapsed, setCollapsed] = useState(false);

  const { lastUpdateTs, notifications, unreadCount, markAllRead, triggerManualRefresh } = useRealtime();
  const { addToast } = useToast();

  // Real DB states
  const [stats, setStats] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [patients, setPatients] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [resources, setResources] = useState(null);
  const [settingsInfo, setSettingsInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Queue filters
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [reviewFilter, setReviewFilter] = useState('all');
  const [sortBy, setSortBy] = useState('priority');

  // Modals
  const [selectedPatientId, setSelectedPatientId] = useState(null);
  const [selectedChat, setSelectedChat] = useState(null);
  const [ackTarget, setAckTarget] = useState(null);

  const switchTab = (tabId) => {
    setActiveTab(tabId);
    setSearchParams({ tab: tabId });
  };

  useEffect(() => {
    const paramTab = searchParams.get('tab');
    if (paramTab && NAV_TABS.some((t) => t.id === paramTab)) {
      setActiveTab(paramTab);
    }
  }, [searchParams]);

  const fetchAll = useCallback(async () => {
    setError('');
    try {
      const [sData, aData, pData, alData, chData, resData, setData] = await Promise.all([
        careApi.getDashboardStats(),
        careApi.getDashboardAnalytics(),
        careApi.listPatients({
          search: search.trim() || undefined,
          priority: priorityFilter,
          review_status: reviewFilter,
          sort: sortBy,
        }),
        careApi.listAlerts(),
        careApi.listChatSessions(),
        careApi.getResources(),
        careApi.getSettingsStatus(),
      ]);
      setStats(sData);
      setAnalytics(aData);
      setPatients(pData.patients || []);
      setAlerts(alData.alerts || []);
      setSessions(chData.sessions || []);
      setResources(resData);
      setSettingsInfo(setData);
      if (chData.sessions?.length) {
        setSelectedChat((prev) => prev || chData.sessions[0]);
      }
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [priorityFilter, reviewFilter, search, sortBy]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll, lastUpdateTs]);

  // Also auto-refresh when navigating straight to ?assessment=<id> from email alert links
  useEffect(() => {
    const assessmentParam = searchParams.get('assessment');
    if (assessmentParam && patients.length > 0) {
      const match = patients.find(
        (p) => String(p.latest_assessment_id) === String(assessmentParam)
      );
      if (match) {
        setSelectedPatientId(match.id);
      }
    }
  }, [searchParams, patients]);

  const handleAck = async (alert) => {
    try {
      await careApi.acknowledgeAlert(alert.id, 'On-Call Clinician');
      addToast(`Alert ${alert.alert_code} acknowledged.`, 'success');
      setAckTarget(null);
      fetchAll();
    } catch (err) {
      addToast(extractApiError(err), 'error');
    }
  };

  const statCards = stats
    ? [
        { label: 'Total Patients', value: stats.total_patients, icon: Users, tone: 'from-[#EDE9FE] to-[#F5F3FF] text-violet-700 dark:from-violet-950/70 dark:to-slate-900 dark:text-violet-300' },
        { label: 'Critical Patients', value: stats.critical_patients, icon: AlertTriangle, tone: 'from-[#FFE4E6] to-[#FFF1F2] text-rose-700 dark:from-rose-950/70 dark:to-slate-900 dark:text-rose-300' },
        { label: 'Urgent Patients', value: stats.urgent_patients, icon: Clock, tone: 'from-[#FEF3C7] to-[#FFFBEB] text-amber-700 dark:from-amber-950/70 dark:to-slate-900 dark:text-amber-300' },
        { label: 'Non-Urgent', value: stats.non_urgent_patients, icon: CheckCircle2, tone: 'from-[#D1FAE5] to-[#ECFDF5] text-emerald-700 dark:from-emerald-950/70 dark:to-slate-900 dark:text-emerald-300' },
        { label: 'Pending Reviews', value: stats.pending_reviews, icon: Activity, tone: 'from-[#E0F2FE] to-[#F0F9FF] text-sky-700 dark:from-sky-950/70 dark:to-slate-900 dark:text-sky-300' },
        { label: 'Active Alerts', value: stats.active_alerts, icon: BellRing, tone: 'from-[#FCE7F3] to-[#FDF2F8] text-pink-700 dark:from-pink-950/70 dark:to-slate-900 dark:text-pink-300' },
      ]
    : [];

  return (
    <div className="min-h-[calc(100vh-100px)] flex bg-[#F8FAFC] dark:bg-slate-950">
      {/* Pastel Lavender Collapsible Sidebar */}
      <aside
        className={`hidden md:flex flex-col shrink-0 border-r border-violet-200/70 dark:border-slate-800 bg-gradient-to-b from-[#EDE9FE] via-[#F5F3FF] to-[#E0F2FE]/60 dark:from-slate-900 dark:via-slate-900 dark:to-slate-950 transition-all duration-200 ${
          collapsed ? 'w-[74px]' : 'w-64'
        }`}
      >
        <div className="p-4 flex items-center justify-between border-b border-violet-200/60 dark:border-slate-800">
          {!collapsed && (
            <div className="text-xs font-extrabold uppercase tracking-wider text-violet-800 dark:text-violet-300">
              Clinician Console
            </div>
          )}
          <button
            onClick={() => setCollapsed((c) => !c)}
            className="p-1.5 rounded-xl bg-white/80 dark:bg-slate-800 text-violet-700 dark:text-violet-300 hover:bg-white shadow-sm"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>
        <nav className="p-3 space-y-1.5 flex-1">
          {NAV_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            const badge =
              tab.id === 'alerts' && stats?.active_alerts > 0
                ? stats.active_alerts
                : tab.id === 'notifications' && unreadCount > 0
                ? unreadCount
                : 0;
            return (
              <button
                key={tab.id}
                onClick={() => switchTab(tab.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl text-sm font-bold transition ${
                  active
                    ? 'bg-white dark:bg-slate-800 text-violet-700 dark:text-violet-300 shadow-soft'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-800/50'
                }`}
                title={collapsed ? tab.label : undefined}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!collapsed && <span className="flex-1 text-left truncate">{tab.label}</span>}
                {!collapsed && badge > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-500 text-white">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 space-y-6">
        {/* Mobile Tab Strip */}
        <div className="md:hidden flex gap-1.5 overflow-x-auto pb-2">
          {NAV_TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => switchTab(tab.id)}
              className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                activeTab === tab.id
                  ? 'bg-violet-600 text-white'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
              {NAV_TABS.find((t) => t.id === activeTab)?.label}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Live SQLite metrics • Critical cases pinned first • Auto-refresh enabled
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/patient"
              className="px-4 py-2 rounded-xl gradient-btn text-white text-xs font-bold shadow"
            >
              + New Patient Intake
            </Link>
            <button
              onClick={() => {
                triggerManualRefresh();
                fetchAll();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold hover:bg-violet-50 transition"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-700">
            Unable to load dashboard data: {error}
          </div>
        )}

        {/* OVERVIEW TAB */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {loading ? (
              <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
                {Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} />)}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-4">
                {statCards.map((c) => {
                  const Icon = c.icon;
                  return (
                    <div
                      key={c.label}
                      className={`rounded-3xl p-4 border border-white/80 dark:border-slate-800 shadow-soft bg-gradient-to-br ${c.tone}`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <Icon className="w-4 h-4 opacity-80" />
                      </div>
                      <div className="text-3xl font-extrabold">{c.value}</div>
                      <div className="text-[11px] font-bold opacity-80 mt-0.5">{c.label}</div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Quick Priority Queue + Charts */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
              <div className="xl:col-span-7 glass-card rounded-3xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                    Priority Distribution (Live DB)
                  </h2>
                  <button
                    onClick={() => switchTab('analytics')}
                    className="text-xs font-bold text-violet-600 hover:underline"
                  >
                    Full Analytics →
                  </button>
                </div>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics?.priority_distribution || []}>
                      <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                      <XAxis dataKey="priority" tick={{ fontSize: 12 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Bar dataKey="value" radius={[12, 12, 0, 0]}>
                        {(analytics?.priority_distribution || []).map((entry) => (
                          <Cell key={entry.priority} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Demo Hospital Resource Overview */}
              <div className="xl:col-span-5 glass-card rounded-3xl p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                    <BedDouble className="w-4 h-4 text-sky-600" />
                    Hospital Resources
                  </h2>
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200">
                    DEMO DATA
                  </span>
                </div>
                <p className="text-[11px] text-slate-500">
                  {resources?.label || 'Simulated demo capacity values (not live hospital telemetry).'}
                </p>
                <div className="space-y-3 pt-1">
                  {(resources?.departments || []).map((dept) => {
                    const pct = Math.round((dept.occupied_beds / dept.total_beds) * 100);
                    return (
                      <div key={dept.name} className="space-y-1">
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span>{dept.name}</span>
                          <span className="text-slate-500">
                            {dept.occupied_beds}/{dept.total_beds} beds ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              pct >= 75 ? 'bg-rose-400' : pct >= 60 ? 'bg-amber-400' : 'bg-emerald-400'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="grid grid-cols-2 gap-2 pt-2">
                  {(resources?.equipment || []).map((eq) => (
                    <div
                      key={eq.name}
                      className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-2.5 border border-slate-200/60 dark:border-slate-700 text-xs"
                    >
                      <div className="text-slate-500 text-[10px]">{eq.name}</div>
                      <div className="font-extrabold text-slate-800 dark:text-slate-100">
                        {eq.available} / {eq.total} ready
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Top Critical & Urgent Queue Preview */}
            <div className="glass-card rounded-3xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Top Priority Queue
                </h2>
                <button
                  onClick={() => switchTab('queue')}
                  className="text-xs font-bold text-violet-600 hover:underline"
                >
                  Manage Full Queue →
                </button>
              </div>
              <PatientTable
                patients={patients.slice(0, 6)}
                onView={(id) => setSelectedPatientId(id)}
              />
            </div>
          </div>
        )}

        {/* PATIENT QUEUE TAB */}
        {(activeTab === 'queue' || activeTab === 'records') && (
          <div className="glass-card rounded-3xl p-5 space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by patient name, ID, or symptom..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:ring-2 focus:ring-violet-400 focus:outline-none"
                />
              </div>
              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-bold"
                aria-label="Filter by priority"
              >
                <option value="ALL">All Priorities</option>
                <option value="RED">Critical (RED)</option>
                <option value="YELLOW">Urgent (YELLOW)</option>
                <option value="GREY">Needs Review (GREY)</option>
                <option value="GREEN">Non-Urgent (GREEN)</option>
              </select>
              <select
                value={reviewFilter}
                onChange={(e) => setReviewFilter(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-bold"
                aria-label="Filter by review status"
              >
                <option value="all">All Statuses</option>
                <option value="pending review">Pending Review</option>
                <option value="in review">In Review</option>
                <option value="reviewed">Reviewed</option>
                <option value="escalated">Escalated</option>
              </select>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-bold"
                aria-label="Sort patients"
              >
                <option value="priority">Sort: Critical First</option>
                <option value="newest">Sort: Newest Arrival</option>
                <option value="oldest">Sort: Oldest Arrival</option>
              </select>
            </div>

            {loading ? (
              <SkeletonRows rows={6} />
            ) : (
              <PatientTable
                patients={patients}
                onView={(id) => setSelectedPatientId(id)}
              />
            )}
          </div>
        )}

        {/* EMERGENCY ALERTS TAB */}
        {activeTab === 'alerts' && (
          <div className="space-y-4">
            {alerts.length === 0 ? (
              <div className="glass-card rounded-3xl p-10 text-center text-sm text-slate-500">
                No emergency alerts recorded yet.
              </div>
            ) : (
              alerts.map((alert) => (
                <div
                  key={alert.id}
                  className={`rounded-3xl border p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                    alert.status === 'Active'
                      ? 'bg-rose-50/90 border-rose-300 dark:bg-rose-950/40 dark:border-rose-800'
                      : 'glass-card'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-extrabold">{alert.alert_code}</span>
                      <PriorityBadge priority={alert.priority} compact />
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white/80 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                        Status: {alert.status}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200">
                        <Mail className="w-3 h-3" /> Email: {alert.email_status}
                      </span>
                    </div>
                    <div className="font-extrabold text-sm text-slate-900 dark:text-white">
                      {alert.patient_name} ({alert.patient_code})
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300">
                      {(alert.warning_signs || []).join(', ') || alert.alert_reason}
                    </div>
                    {alert.email_error && (
                      <div className="text-[11px] text-amber-800 dark:text-amber-300">
                        {alert.email_error}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => setSelectedPatientId(alert.patient_id)}
                      className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                    >
                      Inspect Patient
                    </button>
                    {alert.status === 'Active' && (
                      <button
                        onClick={() => setAckTarget(alert)}
                        className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
                      >
                        Acknowledge
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* CHAT SESSIONS TAB */}
        {activeTab === 'chats' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-4 glass-card rounded-3xl p-4 space-y-2 max-h-[600px] overflow-y-auto">
              <div className="text-xs font-extrabold uppercase text-slate-500 px-2 pb-1">
                Sessions ({sessions.length})
              </div>
              {sessions.length === 0 ? (
                <p className="text-xs text-slate-500 p-3">No chat sessions yet.</p>
              ) : (
                sessions.map((s) => (
                  <button
                    key={s.session_id}
                    onClick={() => setSelectedChat(s)}
                    className={`w-full text-left p-3 rounded-2xl border transition ${
                      selectedChat?.session_id === s.session_id
                        ? 'bg-violet-100/80 border-violet-300 dark:bg-violet-950/60 dark:border-violet-700'
                        : 'bg-white/60 border-slate-200/60 dark:bg-slate-800/60 dark:border-slate-700 hover:bg-violet-50'
                    }`}
                  >
                    <div className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                      {s.patient_name}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono truncate">{s.session_id}</div>
                    <div className="text-[10px] text-slate-400 mt-1">
                      {s.message_count} messages • {s.language?.toUpperCase()}
                    </div>
                  </button>
                ))
              )}
            </div>

            <div className="lg:col-span-8 glass-card rounded-3xl p-5 space-y-3 max-h-[600px] overflow-y-auto">
              {!selectedChat ? (
                <div className="py-12 text-center text-sm text-slate-500">
                  Select a chat session to inspect its full transcript.
                </div>
              ) : (
                <>
                  <div className="border-b border-slate-200 dark:border-slate-800 pb-3 flex items-center justify-between">
                    <div>
                      <div className="text-sm font-extrabold">{selectedChat.patient_name}</div>
                      <div className="text-xs text-slate-500 font-mono">{selectedChat.session_id}</div>
                    </div>
                    {selectedChat.patient_id && (
                      <button
                        onClick={() => setSelectedPatientId(selectedChat.patient_id)}
                        className="text-xs font-bold text-violet-600 hover:underline"
                      >
                        Open Patient Record
                      </button>
                    )}
                  </div>
                  <div className="space-y-3">
                    {(selectedChat.messages || []).map((m) => (
                      <div
                        key={m.id}
                        className={`p-3 rounded-2xl text-sm flex items-start gap-2.5 ${
                          m.sender === 'patient'
                            ? 'bg-violet-50 dark:bg-violet-950/40'
                            : 'bg-slate-50 dark:bg-slate-800/70'
                        }`}
                      >
                        {m.sender === 'assistant' ? (
                          <Bot className="w-4 h-4 text-sky-500 mt-0.5 shrink-0" />
                        ) : (
                          <Users className="w-4 h-4 text-violet-500 mt-0.5 shrink-0" />
                        )}
                        <div className="flex-1 space-y-1">
                          <div className="flex items-center justify-between text-[11px] font-bold capitalize text-slate-500">
                            <span>{m.sender}</span>
                            <span>{new Date(m.timestamp).toLocaleTimeString()}</span>
                          </div>
                          <p className="text-slate-800 dark:text-slate-100">{m.message}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* ANALYTICS TAB */}
        {activeTab === 'analytics' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="glass-card rounded-3xl p-5">
              <h3 className="text-sm font-extrabold mb-4">Patients by Priority</h3>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={analytics?.priority_distribution || []}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={90}
                      paddingAngle={3}
                    >
                      {(analytics?.priority_distribution || []).map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="glass-card rounded-3xl p-5">
              <h3 className="text-sm font-extrabold mb-4">Daily Patient Registrations</h3>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={analytics?.daily_registrations || []}>
                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Line type="monotone" dataKey="patients" stroke="#8B5CF6" strokeWidth={3} dot={{ r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="glass-card rounded-3xl p-5">
              <h3 className="text-sm font-extrabold mb-4">Emergency Alert Trends</h3>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics?.alert_trends || []}>
                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="active" fill="#EF4444" name="Active" radius={[8, 8, 0, 0]} />
                    <Bar dataKey="acknowledged" fill="#10B981" name="Acknowledged" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="glass-card rounded-3xl p-5">
              <h3 className="text-sm font-extrabold mb-4">Clinician Review Status</h3>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics?.review_status || []}>
                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="value" fill="#38BDF8" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        {/* NOTIFICATIONS TAB */}
        {activeTab === 'notifications' && (
          <div className="glass-card rounded-3xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold">
                Notification History ({unreadCount} unread)
              </h2>
              {unreadCount > 0 && (
                <button
                  onClick={markAllRead}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-violet-100 text-violet-700 text-xs font-bold"
                >
                  <CheckCheck className="w-3.5 h-3.5" /> Mark All Read
                </button>
              )}
            </div>
            <div className="space-y-2.5">
              {notifications.length === 0 ? (
                <p className="text-sm text-slate-500 py-6 text-center">No notifications logged.</p>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`rounded-2xl border p-4 flex items-start justify-between gap-3 ${
                      !n.is_read
                        ? 'bg-violet-50/70 border-violet-200 dark:bg-violet-950/30 dark:border-violet-800'
                        : 'bg-white/60 border-slate-200/70 dark:bg-slate-800/40 dark:border-slate-700'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="text-sm font-bold text-slate-900 dark:text-white">{n.title}</div>
                      <div className="text-xs text-slate-600 dark:text-slate-300">{n.message}</div>
                      <div className="text-[11px] text-slate-400">
                        {n.delivery_status} • {new Date(n.created_at).toLocaleString()}
                      </div>
                    </div>
                    {!n.is_read && (
                      <span className="shrink-0 w-2.5 h-2.5 rounded-full bg-rose-500 mt-1.5" />
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* SETTINGS TAB */}
        {activeTab === 'settings' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="glass-card rounded-3xl p-6 space-y-4">
              <div className="flex items-center gap-2 text-base font-extrabold">
                <Cloud className="w-5 h-5 text-violet-600" />
                Active AI &amp; AWS Integration Status
              </div>
              {settingsInfo && (
                <div className="space-y-3 text-sm">
                  <div className="rounded-2xl bg-violet-50/70 dark:bg-slate-800 p-4 border border-violet-200/60 dark:border-slate-700">
                    <div className="text-xs text-slate-500 font-bold">Conversational AI Mode</div>
                    <div className="text-lg font-extrabold text-violet-700 dark:text-violet-300">
                      {settingsInfo.ai.mode}
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                      Region: {settingsInfo.ai.region} • Model: {settingsInfo.ai.model_id}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-sky-50/70 dark:bg-slate-800 p-4 border border-sky-200/60 dark:border-slate-700">
                    <div className="text-xs text-slate-500 font-bold">Amazon Lex V2 Intent Engine</div>
                    <div className="text-lg font-extrabold text-sky-700 dark:text-sky-300">
                      {settingsInfo.lex.mode}
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                      Locale: {settingsInfo.lex.locale_id} • {settingsInfo.lex.supported_intents?.length} supported intents
                    </div>
                  </div>
                  <div className="rounded-2xl bg-emerald-50/70 dark:bg-slate-800 p-4 border border-emerald-200/60 dark:border-slate-700">
                    <div className="text-xs text-slate-500 font-bold">SMTP Email Alerts</div>
                    <div className="text-lg font-extrabold text-emerald-700 dark:text-emerald-300">
                      {settingsInfo.email.mode}
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                      Host: {settingsInfo.email.host} • Recipients: {settingsInfo.email.recipient_count}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="glass-card rounded-3xl p-6 space-y-4">
              <div className="flex items-center gap-2 text-base font-extrabold">
                <ShieldCheck className="w-5 h-5 text-emerald-600" />
                Clinical Safety Guardrails
              </div>
              <div className="space-y-2.5 text-sm">
                {[
                  ['Autonomous Medical Diagnosis', 'Disabled'],
                  ['Medication Prescriptions / Dosages', 'Disabled'],
                  ['Auto-Downgrade of Critical Alerts', 'Disabled'],
                  ['Auto-Contacting Emergency Services', 'Disabled'],
                  ['PII Sent to External AI in Demo', 'Disabled'],
                ].map(([label, val]) => (
                  <div
                    key={label}
                    className="flex items-center justify-between px-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700"
                  >
                    <span className="font-medium text-xs sm:text-sm">{label}</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200 text-xs font-bold">
                      {val}
                    </span>
                  </div>
                ))}
              </div>
              <p className="text-xs text-slate-500 leading-relaxed pt-1">
                To enable Amazon Bedrock, Amazon Lex V2, or live SMTP email alerts, configure the
                environment variables in <code>backend/.env</code> (see <code>backend/.env.example</code> and <code>README.md</code>).
              </p>
            </div>
          </div>
        )}
      </main>

      <PatientDetailModal
        patientId={selectedPatientId}
        onClose={() => setSelectedPatientId(null)}
        onUpdated={fetchAll}
      />

      <ConfirmDialog
        open={Boolean(ackTarget)}
        title="Acknowledge Emergency Alert"
        message={
          ackTarget
            ? `Mark emergency alert ${ackTarget.alert_code} for ${ackTarget.patient_name} as acknowledged by on-call staff?`
            : ''
        }
        confirmLabel="Acknowledge"
        variant="danger"
        onConfirm={() => ackTarget && handleAck(ackTarget)}
        onCancel={() => setAckTarget(null)}
      />
    </div>
  );
}

function PatientTable({ patients, onView }) {
  if (!patients.length) {
    return (
      <div className="py-10 text-center text-sm text-slate-500">
        No patients match the selected filters.
      </div>
    );
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-slate-200 dark:border-slate-700 text-[11px] uppercase tracking-wider text-slate-500">
            <th className="py-3 pr-3">Patient ID</th>
            <th className="py-3 pr-3">Patient Name</th>
            <th className="py-3 pr-3">Age</th>
            <th className="py-3 pr-3">Symptoms</th>
            <th className="py-3 pr-3">Priority</th>
            <th className="py-3 pr-3">Arrival Time</th>
            <th className="py-3 pr-3">Review Status</th>
            <th className="py-3 text-right">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {patients.map((p) => {
            const isCrit = p.latest_priority === 'RED';
            return (
              <tr
                key={p.id}
                className={`transition ${
                  isCrit
                    ? 'bg-rose-50/70 hover:bg-rose-100/70 dark:bg-rose-950/25 dark:hover:bg-rose-950/40'
                    : 'hover:bg-violet-50/40 dark:hover:bg-slate-800/40'
                }`}
              >
                <td className="py-3 pr-3 font-mono text-xs font-bold whitespace-nowrap">{p.patient_code}</td>
                <td className="py-3 pr-3 font-bold text-slate-900 dark:text-white whitespace-nowrap">{p.name}</td>
                <td className="py-3 pr-3 text-xs">{p.age}</td>
                <td className="py-3 pr-3 text-xs text-slate-600 dark:text-slate-300 max-w-xs truncate">
                  {p.symptoms}
                </td>
                <td className="py-3 pr-3">
                  <PriorityBadge priority={p.latest_priority} compact />
                </td>
                <td className="py-3 pr-3 text-xs whitespace-nowrap text-slate-500">
                  {p.created_at
                    ? new Date(p.created_at).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : '-'}
                </td>
                <td className="py-3 pr-3 text-xs font-semibold whitespace-nowrap">{p.latest_review_status}</td>
                <td className="py-3 text-right whitespace-nowrap">
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      onClick={() => onView(p.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-violet-100 hover:bg-violet-200 dark:bg-violet-950 dark:hover:bg-violet-900 text-violet-800 dark:text-violet-200 text-xs font-bold transition"
                    >
                      <Eye className="w-3.5 h-3.5" /> View
                    </button>
                    {p.latest_assessment_id && (
                      <a
                        href={careApi.downloadReportUrl(p.latest_assessment_id)}
                        className="p-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 transition"
                        title="Download report"
                        aria-label={`Download report for ${p.name}`}
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
