import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1',
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('scrollforge_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  // FormData precisa que o Axios defina Content-Type automaticamente (com boundary)
  if (config.data instanceof FormData) {
    delete config.headers['Content-Type'];
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const isAuthRequest = error.config?.url?.includes('/auth/login');
    if (error.response?.status === 401 && !isAuthRequest) {
      localStorage.removeItem('scrollforge_token');
      window.dispatchEvent(new Event('scrollforge:unauthorized'));
    }
    return Promise.reject(error);
  }
);
