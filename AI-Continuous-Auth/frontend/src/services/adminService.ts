import api from './api';
import { UserListItem, SuspiciousSession, AuthLog, BehaviorAnalytics, RiskAnalytics, SecurityIncident } from '../types';

export const adminService = {
  getUsers: async (): Promise<UserListItem[]> => {
    const response = await api.get<UserListItem[]>('/admin/users');
    return response.data;
  },

  getSuspiciousSessions: async (): Promise<SuspiciousSession[]> => {
    const response = await api.get<SuspiciousSession[]>('/admin/suspicious-sessions');
    return response.data;
  },

  getAuthLogs: async (): Promise<AuthLog[]> => {
    const response = await api.get<AuthLog[]>('/admin/auth-logs');
    return response.data;
  },

  getBehaviorAnalytics: async (): Promise<BehaviorAnalytics> => {
    const response = await api.get<BehaviorAnalytics>('/admin/behavior-analytics');
    return response.data;
  },

  getRiskAnalytics: async (): Promise<RiskAnalytics> => {
    const response = await api.get<RiskAnalytics>('/admin/risk-analytics');
    return response.data;
  },

  getIncidents: async (): Promise<SecurityIncident[]> => {
    const response = await api.get<SecurityIncident[]>('/admin/incidents');
    return response.data;
  },
};
