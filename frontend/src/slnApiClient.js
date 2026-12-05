import axios from 'axios';

const apiUrl = (import.meta.env.VITE_API_URL || (
  import.meta.env.DEV
    ? 'http://localhost:5000'
    : 'https://sln-auto-finance.onrender.com'
)).replace(/\/api\/?$/, '').replace(/\/$/, '');

const sln = axios.create({
  baseURL: apiUrl,
  withCredentials: true,
});

const clearLocalSession = () => {
  clearTimeout(refreshTimer);
  refreshTimer = null;
  ['token', 'role', 'mobile', 'username'].forEach((key) => localStorage.removeItem(key));
};

let refreshPromise = null;
let refreshTimer = null;
let sessionRestorePromise = null;

const getTokenExpiry = (token) => {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const paddedPayload = payload.padEnd(Math.ceil(payload.length / 4) * 4, '=');
    const { exp } = JSON.parse(window.atob(paddedPayload));
    return Number.isFinite(exp) ? exp * 1000 : null;
  } catch {
    return null;
  }
};

const scheduleRefresh = (token) => {
  clearTimeout(refreshTimer);
  const expiresAt = getTokenExpiry(token);
  if (!expiresAt) return;

  const delay = Math.max(0, expiresAt - Date.now() - 60 * 1000);
  refreshTimer = setTimeout(() => {
    if (localStorage.getItem('token') !== token) return;
    refreshAccessToken().catch((error) => {
      console.error('Automatic token refresh failed:', error);
    });
  }, delay);
};

export const setAccessToken = (token) => {
  const expiresAt = getTokenExpiry(token);
  if (!expiresAt || expiresAt <= Date.now()) {
    throw new Error('Access token is missing, invalid, or expired');
  }
  localStorage.setItem('token', token);
  scheduleRefresh(token);
};

export const hasValidAccessToken = () => {
  const expiresAt = getTokenExpiry(localStorage.getItem('token') || '');
  return expiresAt !== null && expiresAt > Date.now();
};

export const restoreSession = () => {
  if (!sessionRestorePromise) {
    sessionRestorePromise = sln.get('/auth/me')
      .then(({ data }) => {
        if (typeof data.role !== 'string' || typeof data.mobile !== 'string') {
          throw new Error('Session response did not include user details');
        }
        localStorage.setItem('role', data.role);
        localStorage.setItem('mobile', data.mobile);
        if (data.username) localStorage.setItem('username', data.username);
        if (data.language) localStorage.setItem('language', data.language);
        return data;
      })
      .finally(() => {
        sessionRestorePromise = null;
      });
  }
  return sessionRestorePromise;
};

const refreshAccessToken = () => {
  if (!refreshPromise) {
    refreshPromise = sln.post('/auth/refresh', null, {
      headers: { 'X-Auth-Refresh': '1' },
    })
      .then(({ data }) => {
        if (typeof data.token !== 'string') {
          throw new Error('Refresh response did not include an access token');
        }
        setAccessToken(data.token);
        return data.token;
      })
      .catch((refreshError) => {
        clearLocalSession();
        if (window.location.pathname !== '/login') window.location.assign('/login');
        throw refreshError;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
};

scheduleRefresh(localStorage.getItem('token'));

// Configure request interceptor to append Authorization token
sln.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Refresh the access token once when concurrent requests receive an expired-token response.
sln.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const isAuthEndpoint = /\/auth\/(login|verify-register|refresh|logout)(?:$|\?)/.test(originalRequest?.url || '');
    if (error.response?.status !== 401 || !originalRequest || originalRequest._retry || isAuthEndpoint) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;
    try {
      const token = await refreshAccessToken();
      originalRequest.headers = originalRequest.headers || {};
      originalRequest.headers.Authorization = `Bearer ${token}`;
      return sln(originalRequest);
    } catch (refreshError) {
      return Promise.reject(refreshError);
    }
  }
);

export default sln;
