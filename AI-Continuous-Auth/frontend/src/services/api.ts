import axios from 'axios';

// In development Vite proxies /api to FastAPI. In production (e.g. Vercel) set
// VITE_API_URL to the backend's address, e.g. https://bioauth-api.onrender.com
const API_ORIGIN = ((import.meta.env.VITE_API_URL as string | undefined) || '').replace(/\/+$/, '');

const api = axios.create({
  baseURL: `${API_ORIGIN}/api`,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      localStorage.removeItem('sessionVerified');
      localStorage.removeItem('sessionVerifiedAt');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default api;
