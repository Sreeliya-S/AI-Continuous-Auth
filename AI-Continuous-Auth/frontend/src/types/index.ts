export interface User {
  id: number;
  name: string;
  email: string;
  is_admin: boolean;
  created_at: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface KeyboardData {
  typing_speed: number;
  hold_time: number;
  flight_time: number;
  digraph_time: number;
  trigraph_time: number;
  error_rate: number;
  backspace_ratio: number;
}

export interface MouseData {
  speed: number;
  acceleration: number;
  click_duration: number;
  cursor_curvature: number;
  idle_time: number;
  travel_distance: number;
}

export interface ScrollData {
  speed: number;
  distance: number;
  pause_duration: number;
  frequency: number;
}

export interface BehaviorCapture {
  keyboard: KeyboardData;
  mouse: MouseData;
  scroll: ScrollData;
}

export interface BehaviorVerifyResponse {
  similarity_score: number;
  confidence_score: number;
  risk_level: string;
  verified: boolean;
}

export interface SecurityQuestion {
  id: number;
  question_text: string;
}

export interface SecurityAnswer {
  question_id: number;
  answer: string;
}

export interface DashboardData {
  similarity_score: number;
  trust_level: string;
  risk_level: string;
  warning_count: number;
  recent_logs: BehaviorLog[];
  typing_metrics: KeyboardData;
  mouse_metrics: MouseData;
  scroll_metrics: ScrollData;
}

export interface BehaviorLog {
  id: number;
  typing_speed: number;
  mouse_speed: number;
  scroll_speed: number;
  similarity_score: number;
  risk_level: string;
  timestamp: string;
}

export interface AdminDashboardData {
  users: UserListItem[];
  suspicious_sessions: SuspiciousSession[];
  auth_logs: AuthLog[];
  behavior_analytics: BehaviorAnalytics;
  risk_analytics: RiskAnalytics;
}

export interface UserListItem {
  id: number;
  name: string;
  email: string;
  is_admin: boolean;
  created_at: string;
  behavior_profile_exists: boolean;
}

export interface SuspiciousSession {
  id: number;
  user_id: number;
  user_name: string;
  similarity_score: number;
  risk_level: string;
  detected_at: string;
  details: string;
}

export interface AuthLog {
  id: number;
  user_id: number;
  user_name: string;
  similarity_score: number;
  risk_level: string;
  action: string;
  timestamp: string;
}

export interface BehaviorAnalytics {
  avg_typing_speed: number[];
  avg_mouse_speed: number[];
  avg_scroll_speed: number[];
  time_labels: string[];
}

export interface RiskAnalytics {
  risk_distribution: { level: string; count: number }[];
  incidents_over_time: { date: string; count: number }[];
}

export interface SecurityIncident {
  id: number;
  user_id: number;
  user_name: string;
  incident_type: string;
  description: string;
  severity: string;
  created_at: string;
}

export interface ModalityCheck {
  modality: 'hold_time' | 'mouse_speed' | 'click_duration' | 'scroll_speed';
  label: string;
  unit: string;
  baseline: number;
  current: number;
  ratio: number;
  tolerance: number;
  deviation_percent: number;
  within_threshold: boolean;
  risk_level: string;
  message: string;
}
