import api from './api';
import { DashboardData, AdminDashboardData } from '../types';

export const dashboardService = {
  getDashboard: async (): Promise<DashboardData> => {
    const response = await api.get<DashboardData>('/dashboard');
    return response.data;
  },

  getAdminDashboard: async (): Promise<AdminDashboardData> => {
    const response = await api.get<AdminDashboardData>('/dashboard/admin');
    return response.data;
  },
};
