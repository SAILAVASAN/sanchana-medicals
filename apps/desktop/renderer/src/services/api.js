import axios from 'axios';

const isLocalBrowser =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

const API_BASE =
  import.meta.env.VITE_API_URL ||
  window?.electronAPI?.apiBaseUrl ||
  (isLocalBrowser ? 'http://127.0.0.1:4500/api' : '/api');

const api = axios.create({
  baseURL: API_BASE,
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('medishop_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && !err.config?.url?.includes('/auth/login')) {
      localStorage.removeItem('medishop_token');
      localStorage.removeItem('medishop_user');
      window.location.hash = '#/login';
    }
    return Promise.reject(err);
  }
);

export default api;
