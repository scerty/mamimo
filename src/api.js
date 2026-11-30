const DEFAULT_API_BASE_URL = import.meta.env.PROD
  ? 'https://mam-api.scerty.com/api'
  : 'http://localhost:8000/api';
const configuredApiBaseUrl = import.meta.env.VITE_API_BASE_URL;
const isLocalProductionApiUrl =
  import.meta.env.PROD &&
  /https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/.test(configuredApiBaseUrl || '');
const API_BASE_URL =
  isLocalProductionApiUrl || !configuredApiBaseUrl
    ? DEFAULT_API_BASE_URL
    : configuredApiBaseUrl;

export const GOOGLE_CLIENT_ID =
  import.meta.env.VITE_GOOGLE_CLIENT_ID || 'YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com';

export const DEMO_MODE =
  import.meta.env.VITE_DEMO_MODE === 'true' ||
  (import.meta.env.DEV && import.meta.env.VITE_DEMO_MODE !== 'false');

export function isGoogleConfigured() {
  return !GOOGLE_CLIENT_ID.startsWith('YOUR_');
}

async function request(path, options = {}) {
  const token = localStorage.getItem('mamimo_token');
  const headers = {
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Token ${token}` } : {}),
    ...options.headers,
  };
  const response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const validationMessage = Object.values(body)
      .flat()
      .find((value) => typeof value === 'string');
    const error = new Error(
      body.detail || validationMessage || 'Die Anfrage konnte nicht ausgeführt werden.',
    );
    error.data = body;
    error.status = response.status;
    throw error;
  }
  return response.status === 204 ? null : response.json();
}

export const api = {
  getMeals: () => request('/meals/'),
  googleLogin: (credential) =>
    request('/auth/google/', {
      method: 'POST',
      body: JSON.stringify({ credential }),
    }),
  demoLogin: (role) =>
    request('/auth/demo/', {
      method: 'POST',
      body: JSON.stringify({ role }),
    }),
  getCurrentUser: () => request('/auth/me/'),
  getOrders: () => request('/orders/'),
  createOrder: (payload) =>
    request('/orders/', { method: 'POST', body: JSON.stringify(payload) }),
  decideOrder: (id, decision, chefNote, fulfillmentAt) =>
    request(`/orders/${id}/${decision}/`, {
      method: 'POST',
      body: JSON.stringify({ chef_note: chefNote, fulfillment_at: fulfillmentAt }),
    }),
  getGiftCards: () => request('/gift-cards/'),
  getMyGiftCards: () => request('/gift-cards/mine/'),
  validateGiftCard: (code) =>
    request('/gift-cards/validate/', {
      method: 'POST',
      body: JSON.stringify({ code }),
    }),
  createGiftCards: (payload) =>
    request('/gift-cards/', { method: 'POST', body: JSON.stringify(payload) }),
  updateGiftCard: (id, payload) =>
    request(`/gift-cards/${id}/`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteGiftCard: (id) =>
    request(`/gift-cards/${id}/`, { method: 'DELETE' }),
  getNotifications: () => request('/notifications/'),
  markNotificationRead: (id) =>
    request(`/notifications/${id}/mark_read/`, { method: 'POST', body: '{}' }),
  markAllNotificationsRead: () =>
    request('/notifications/mark_all_read/', { method: 'POST', body: '{}' }),
};
