import api from './api';
import { SecurityQuestion, SecurityAnswer } from '../types';

export const securityService = {
  getQuestions: async (): Promise<SecurityQuestion[]> => {
    const response = await api.get<SecurityQuestion[]>('/security/questions');
    return response.data;
  },

  submitAnswers: async (answers: SecurityAnswer[]): Promise<{ message: string }> => {
    const response = await api.post<{ message: string }>('/security/answers', { answers });
    return response.data;
  },

  verifyAnswer: async (data: { question_id: number; answer: string }): Promise<{ verified: boolean }> => {
    const response = await api.post<{ verified: boolean }>('/security/verify', data);
    return response.data;
  },

  getMyQuestions: async (): Promise<SecurityQuestion[]> => {
    const response = await api.get<SecurityQuestion[]>('/security/my-questions');
    return response.data;
  },
};
