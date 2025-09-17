import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:3000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor
api.interceptors.request.use(
  (config) => {
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor
api.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    console.error('API Error:', error);
    return Promise.reject(error);
  }
);

export const analyticsApi = {
  // Health checks
  getHealth: () => api.get('/health'),

  // Real-time analytics
  getRealtimeMetrics: (siteId, timeRange = '24h') =>
    api.get(`/analytics/realtime/${siteId}?time_range=${timeRange}`),

  // Dashboard data
  getDashboardData: (siteId, timeRange = '24h') =>
    api.get(`/analytics/dashboard/${siteId}?time_range=${timeRange}`),

  // Top pages
  getTopPages: (siteId, timeRange = '24h', limit = 10) =>
    api.get(`/analytics/top-pages/${siteId}?time_range=${timeRange}&limit=${limit}`),

  // Funnel analysis
  getFunnelAnalysis: (siteId, steps, timeRange = '24h') =>
    api.post(`/analytics/funnel/${siteId}?time_range=${timeRange}`, { steps }),

  // User journey
  getUserJourney: (userId, siteId) =>
    api.get(`/analytics/user-journey/${userId}?site_id=${siteId}`),

  // Search events
  searchEvents: (params) =>
    api.get('/analytics/search', { params }),

  // Submit events (for testing)
  submitEvents: (events) =>
    api.post('/events', { events }),

  submitSingleEvent: (event) =>
    api.post('/events/single', event),
};

export default api;