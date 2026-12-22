import api from './api';
import { BehaviorCapture, BehaviorVerifyResponse, DashboardData, BehaviorLog, ModalityCheck } from '../types';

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

  checkModalities: async (current: {
    hold_time: number | null;
    mouse_speed: number | null;
    click_duration: number | null;
    scroll_speed: number | null;
  }): Promise<{ has_baseline: boolean; checks: ModalityCheck[] }> => {
    const response = await api.post('/behavior/check-modalities', current);
    return response.data;
  },

  getStatus: async (): Promise<{
    has_profile: boolean;
    calibrated: boolean;
    adapt_count: number;
    calibration_seconds: number;
  }> => {
    const response = await api.get('/behavior/status');
    return response.data;
  },

  calibrate: async (
    captures: BehaviorCapture[],
    typingSpeeds: number[],
  ): Promise<{ samples_added: number; typing_baseline: number | null }> => {
    const response = await api.post('/behavior/calibrate', { captures, typing_speeds: typingSpeeds });
    return response.data;
  },

  adapt: async (current: Record<string, number | null>): Promise<{ updated: string[]; adapt_count: number }> => {
    const response = await api.post('/behavior/adapt', current);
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
