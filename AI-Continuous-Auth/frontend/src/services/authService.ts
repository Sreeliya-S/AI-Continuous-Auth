import api from './api';
import { TokenResponse, User } from '../types';

interface RegisterData {
  name: string;
  email: string;
  password: string;
}

interface LoginData {
  email: string;
  password: string;
}

export const authService = {
  register: async (data: RegisterData): Promise<TokenResponse> => {
    const response = await api.post<TokenResponse>('/auth/register', data);
    return response.data;
  },

  login: async (data: LoginData): Promise<TokenResponse> => {
    const response = await api.post<TokenResponse>('/auth/login', data);
    return response.data;
  },

  logout: (): void => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('sessionVerified');
    localStorage.removeItem('sessionVerifiedAt');
    window.location.href = '/login';
  },

  getProfile: async (): Promise<User> => {
    const response = await api.get<User>('/auth/me');
    return response.data;
  },

  saveTypingBaseline: async (typingSpeed: number): Promise<{ baseline: number }> => {
    const response = await api.post('/auth/typing-baseline', { typing_speed: typingSpeed });
    return response.data;
  },

  checkTypingSpeed: async (currentSpeed: number): Promise<{
    baseline: number;
    current: number;
    deviation_percent: number;
    within_threshold: boolean;
    risk_level: string;
    message: string;
  }> => {
    const response = await api.post('/auth/check-speed', { current_speed: currentSpeed });
    return response.data;
  },
};
