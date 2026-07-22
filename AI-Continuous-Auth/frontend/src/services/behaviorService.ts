import api from './api';
import { BehaviorCapture, BehaviorVerifyResponse, DashboardData, BehaviorLog } from '../types';

export const behaviorService = {
  enroll: async (data: BehaviorCapture[]): Promise<{ message: string }> => {
    const response = await api.post<{ message: string }>('/behavior/enroll', data);
    return response.data;
  },

  capture: async (data: BehaviorCapture): Promise<{ message: string }> => {
    const response = await api.post<{ message: string }>('/behavior/capture', data);
    return response.data;
  },

  verify: async (data: BehaviorCapture): Promise<BehaviorVerifyResponse> => {
    const response = await api.post<BehaviorVerifyResponse>('/behavior/verify', data);
    return response.data;
  },

  getProfile: async (): Promise<BehaviorCapture> => {
    const response = await api.get<BehaviorCapture>('/behavior/profile');
    return response.data;
  },

  getLogs: async (): Promise<BehaviorLog[]> => {
    const response = await api.get<BehaviorLog[]>('/behavior/logs');
    return response.data;
  },

  getAnalytics: async (): Promise<DashboardData> => {
    const response = await api.get<DashboardData>('/behavior/analytics');
    return response.data;
  },
};
