import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

export const api = axios.create({
  baseURL: API_BASE,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export function extractApiError(error) {
  if (error?.response?.data?.error) {
    return error.response.data.error;
  }
  if (error?.message) {
    return error.message;
  }
  return 'Unable to reach the CareConnect AI server. Please verify the backend is running.';
}

export const careApi = {
  // Health & Settings
  getHealth: () => api.get('/api/health').then((r) => r.data),
  getSettingsStatus: () => api.get('/api/settings/status').then((r) => r.data),
  getEmergencyContacts: (country) =>
    api.get('/api/emergency-contacts', { params: country ? { country } : {} }).then((r) => r.data),
  getResources: () => api.get('/api/resources').then((r) => r.data),

  // Patients
  createPatient: (payload) => api.post('/api/patients', payload).then((r) => r.data),
  listPatients: (params = {}) => api.get('/api/patients', { params }).then((r) => r.data),
  getPatient: (id) => api.get(`/api/patients/${id}`).then((r) => r.data),

  // Assessments
  createAssessment: (payload) => api.post('/api/assessments', payload).then((r) => r.data),
  listAssessments: (params = {}) => api.get('/api/assessments', { params }).then((r) => r.data),
  getAssessment: (id) => api.get(`/api/assessments/${id}`).then((r) => r.data),
  downloadReportUrl: (id) => `${API_BASE}/api/assessments/${id}/report`,

  // Chat
  createChatSession: (payload = {}) => api.post('/api/chat/sessions', payload).then((r) => r.data),
  listChatSessions: () => api.get('/api/chat/sessions').then((r) => r.data),
  getChatSession: (id) => api.get(`/api/chat/sessions/${id}`).then((r) => r.data),
  sendChatMessage: (payload) => api.post('/api/chat', payload).then((r) => r.data),

  // Dashboard
  getDashboardStats: () => api.get('/api/dashboard/stats').then((r) => r.data),
  getDashboardAnalytics: () => api.get('/api/dashboard/analytics').then((r) => r.data),

  // Alerts
  listAlerts: (params = {}) => api.get('/api/alerts', { params }).then((r) => r.data),
  acknowledgeAlert: (id, acknowledged_by = 'On-Call Clinician') =>
    api.post(`/api/alerts/${id}/acknowledge`, { acknowledged_by }).then((r) => r.data),

  // Clinician Reviews
  createReview: (payload) => api.post('/api/reviews', payload).then((r) => r.data),
  getReviews: (assessmentId) => api.get(`/api/reviews/${assessmentId}`).then((r) => r.data),

  // Notifications
  listNotifications: () => api.get('/api/notifications').then((r) => r.data),
  markNotificationsRead: (id = null) =>
    api.post('/api/notifications/mark-read', id ? { id } : {}).then((r) => r.data),

  // Demo Scenarios
  listDemoScenarios: () => api.get('/api/demo/scenarios').then((r) => r.data),
  runDemoScenario: (id) => api.post(`/api/demo/run/${id}`).then((r) => r.data),
};
