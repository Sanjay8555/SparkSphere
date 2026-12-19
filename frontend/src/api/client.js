/**
 * Centralized Axios API client with JWT interceptor and clean error extraction.
 */
import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
  baseURL: API_URL,
  timeout: 60000,
});

// Attach stored JWT token to every outgoing request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('sparksphere_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Normalize API errors into a user-friendly message
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !error.config.url?.includes('/auth/login')) {
      // Clear stale token if server rejected auth
      const hasToken = Boolean(localStorage.getItem('sparksphere_token'));
      if (hasToken && error.response?.data?.message?.toLowerCase().includes('expired')) {
        localStorage.removeItem('sparksphere_token');
        window.dispatchEvent(new Event('sparksphere:auth-expired'));
      }
    }
    const message =
      error.response?.data?.message ||
      error.message ||
      'Something went wrong. Please try again.';
    return Promise.reject(new Error(message));
  }
);

export function getApiUrl() {
  return API_URL;
}

export default api;
