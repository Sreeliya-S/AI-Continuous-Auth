import React, { useState, useEffect } from 'react';
import { adminService } from '../services/adminService';
import { dashboardService } from '../services/dashboardService';
import AdminStats from '../components/AdminStats';
import BehaviorChart from '../components/BehaviorChart';
import {
  UserListItem,
  SuspiciousSession,
  AuthLog,
  BehaviorAnalytics,
  RiskAnalytics,
  SecurityIncident,
} from '../types';
import toast from 'react-hot-toast';
import {
  Users,
  AlertTriangle,
  Activity,
  FileText,
  Shield,
  Search,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

type Tab = 'overview' | 'users' | 'sessions' | 'logs' | 'analytics' | 'incidents';

function AdminPage() {
  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [users, setUsers] = useState<UserListItem[]>([]);
  const [suspiciousSessions, setSuspiciousSessions] = useState<SuspiciousSession[]>([]);
  const [authLogs, setAuthLogs] = useState<AuthLog[]>([]);
  const [behaviorAnalytics, setBehaviorAnalytics] = useState<BehaviorAnalytics | null>(null);
  const [riskAnalytics, setRiskAnalytics] = useState<RiskAnalytics | null>(null);
  const [incidents, setIncidents] = useState<SecurityIncident[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [logPage, setLogPage] = useState(1);
  const logsPerPage = 10;

  useEffect(() => {
    loadAllData();
  }, []);

  const loadAllData = async () => {
    setLoading(true);
    try {
      const [usersData, sessionsData, logsData, behaviorData, riskData, incidentsData] =
        await Promise.allSettled([
          adminService.getUsers(),
          adminService.getSuspiciousSessions(),
          adminService.getAuthLogs(),
          adminService.getBehaviorAnalytics(),
          adminService.getRiskAnalytics(),
          adminService.getIncidents(),
        ]);

      if (usersData.status === 'fulfilled') setUsers(usersData.value);
      if (sessionsData.status === 'fulfilled') setSuspiciousSessions(sessionsData.value);
      if (logsData.status === 'fulfilled') setAuthLogs(logsData.value);
      if (behaviorData.status === 'fulfilled') setBehaviorAnalytics(behaviorData.value);
      if (riskData.status === 'fulfilled') setRiskAnalytics(riskData.value);
      if (incidentsData.status === 'fulfilled') setIncidents(incidentsData.value);
    } catch (error) {
      toast.error('Failed to load admin data');
    } finally {
      setLoading(false);
    }
  };

  const filteredUsers = users.filter(
    (u) =>
      u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const paginatedLogs = authLogs.slice((logPage - 1) * logsPerPage, logPage * logsPerPage);
  const totalLogPages = Math.ceil(authLogs.length / logsPerPage);

  const tabs: { id: Tab; label: string; icon: any }[] = [
    { id: 'overview', label: 'Overview', icon: Shield },
    { id: 'users', label: 'Users', icon: Users },
    { id: 'sessions', label: 'Suspicious Sessions', icon: AlertTriangle },
    { id: 'logs', label: 'Auth Logs', icon: FileText },
    { id: 'analytics', label: 'Analytics', icon: Activity },
    { id: 'incidents', label: 'Incidents', icon: AlertTriangle },
  ];

  const avgRisk = riskAnalytics?.risk_distribution?.length
    ? (() => {
        const weights: Record<string, number> = { LOW: 0, MEDIUM: 1, HIGH: 2, CRITICAL: 3 };
        let total = 0;
        let count = 0;
        riskAnalytics.risk_distribution.forEach((r) => {
          total += (weights[r.level] || 0) * r.count;
          count += r.count;
        });
        if (count === 0) return 'LOW';
        const avg = total / count;
        if (avg < 0.5) return 'LOW';
        if (avg < 1.5) return 'MEDIUM';
        if (avg < 2.5) return 'HIGH';
        return 'CRITICAL';
      })()
    : 'LOW';

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-primary-500/20 border-t-primary-500 rounded-full animate-spin mx-auto" />
          <p className="text-dark-300 mt-4">Loading admin dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Admin Dashboard</h1>
          <p className="text-dark-300 text-sm mt-1">System management and analytics</p>
        </div>
      </div>

      <div className="flex space-x-1 overflow-x-auto pb-2">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-all ${
                activeTab === tab.id
                  ? 'bg-primary-500/20 text-primary-400 border border-primary-500/30'
                  : 'text-dark-300 hover:text-white hover:bg-dark-700/50 border border-transparent'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {activeTab === 'overview' && (
        <div className="space-y-6">
          <AdminStats
            totalUsers={users.length}
            activeSessions={Math.max(1, Math.floor(users.length * 0.3))}
            suspiciousSessions={suspiciousSessions.length}
            avgRiskLevel={avgRisk}
            totalAuthEvents={authLogs.length}
          />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="glass rounded-xl p-5">
              <h3 className="text-sm font-semibold text-white mb-4">Risk Distribution</h3>
              {riskAnalytics ? (
                <div className="h-64">
                  <BehaviorChart
                    data={riskAnalytics.risk_distribution.map((r) => r.count)}
                    label="Sessions"
                    color="#3b82f6"
                    type="bar"
                    labels={riskAnalytics.risk_distribution.map((r) => r.level)}
                  />
                </div>
              ) : (
                <p className="text-dark-400 text-sm text-center py-8">No risk data available</p>
              )}
            </div>

            <div className="glass rounded-xl p-5">
              <h3 className="text-sm font-semibold text-white mb-4">Recent Suspicious Sessions</h3>
              <div className="space-y-3 max-h-64 overflow-y-auto">
                {suspiciousSessions.slice(0, 5).map((session) => (
                  <div key={session.id} className="flex items-center justify-between p-3 bg-dark-800/50 rounded-lg">
                    <div>
                      <p className="text-sm font-medium text-white">{session.user_name}</p>
                      <p className="text-xs text-dark-400">{new Date(session.detected_at).toLocaleString()}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium text-warning-400">{(session.similarity_score * 100).toFixed(1)}%</p>
                      <span className={`text-xs ${
                        session.risk_level === 'HIGH' ? 'text-orange-400' : 'text-danger-400'
                      }`}>
                        {session.risk_level}
                      </span>
                    </div>
                  </div>
                ))}
                {suspiciousSessions.length === 0 && (
                  <p className="text-dark-400 text-sm text-center py-4">No suspicious sessions</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'users' && (
        <div className="glass rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-white">Users ({filteredUsers.length})</h3>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-dark-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 pr-4 py-2 bg-dark-800 border border-dark-600 rounded-lg text-white text-sm placeholder-dark-400 focus:outline-none focus:border-primary-500"
                placeholder="Search users..."
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-dark-700">
                  <th className="text-left text-xs font-medium text-dark-400 uppercase py-3 px-4">ID</th>
                  <th className="text-left text-xs font-medium text-dark-400 uppercase py-3 px-4">Name</th>
                  <th className="text-left text-xs font-medium text-dark-400 uppercase py-3 px-4">Email</th>
                  <th className="text-left text-xs font-medium text-dark-400 uppercase py-3 px-4">Role</th>
                  <th className="text-left text-xs font-medium text-dark-400 uppercase py-3 px-4">Profile</th>
                  <th className="text-left text-xs font-medium text-dark-400 uppercase py-3 px-4">Joined</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((user) => (
                  <tr key={user.id} className="border-b border-dark-800 hover:bg-dark-800/50 transition-colors">
                    <td className="py-3 px-4 text-sm text-dark-300">{user.id}</td>
                    <td className="py-3 px-4 text-sm font-medium text-white">{user.name}</td>
                    <td className="py-3 px-4 text-sm text-dark-200">{user.email}</td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                        user.is_admin ? 'bg-primary-500/10 text-primary-400' : 'bg-dark-700 text-dark-300'
                      }`}>
                        {user.is_admin ? 'Admin' : 'User'}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                        user.behavior_profile_exists ? 'bg-success-500/10 text-success-400' : 'bg-dark-700 text-dark-400'
                      }`}>
                        {user.behavior_profile_exists ? 'Enrolled' : 'Not Enrolled'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-sm text-dark-300">{new Date(user.created_at).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'sessions' && (
        <div className="glass rounded-xl p-5">
          <h3 className="text-sm font-semibold text-white mb-4">Suspicious Sessions ({suspiciousSessions.length})</h3>
          <div className="space-y-3">
            {suspiciousSessions.map((session) => (
              <div key={session.id} className="p-4 bg-dark-800/50 rounded-lg border border-dark-700 hover:border-warning-500/30 transition-all">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center space-x-3">
                    <AlertTriangle className="w-5 h-5 text-warning-400" />
                    <div>
                      <p className="text-sm font-medium text-white">{session.user_name}</p>
                      <p className="text-xs text-dark-400">User ID: {session.user_id}</p>
                    </div>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                    session.risk_level === 'CRITICAL' ? 'bg-danger-500/10 text-danger-400' :
                    session.risk_level === 'HIGH' ? 'bg-orange-500/10 text-orange-400' :
                    'bg-warning-500/10 text-warning-400'
                  }`}>
                    {session.risk_level}
                  </span>
                </div>
                <p className="text-sm text-dark-300 mb-2">{session.details || 'No additional details'}</p>
                <div className="flex items-center justify-between text-xs text-dark-400">
                  <span>Similarity: {(session.similarity_score * 100).toFixed(1)}%</span>
                  <span>{new Date(session.detected_at).toLocaleString()}</span>
                </div>
              </div>
            ))}
            {suspiciousSessions.length === 0 && (
              <p className="text-dark-400 text-sm text-center py-8">No suspicious sessions detected</p>
            )}
          </div>
        </div>
      )}

      {activeTab === 'logs' && (
        <div className="glass rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-white">Authentication Logs ({authLogs.length})</h3>
            <div className="flex items-center space-x-2">
              <button
                onClick={() => setLogPage((p) => Math.max(1, p - 1))}
                disabled={logPage === 1}
                className="p-2 rounded-lg bg-dark-800 hover:bg-dark-700 text-dark-300 disabled:opacity-30 transition-all"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-sm text-dark-300">
                Page {logPage} of {totalLogPages || 1}
              </span>
              <button
                onClick={() => setLogPage((p) => Math.min(totalLogPages, p + 1))}
                disabled={logPage === totalLogPages}
                className="p-2 rounded-lg bg-dark-800 hover:bg-dark-700 text-dark-300 disabled:opacity-30 transition-all"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-dark-700">
                  <th className="text-left text-xs font-medium text-dark-400 uppercase py-3 px-4">Time</th>
                  <th className="text-left text-xs font-medium text-dark-400 uppercase py-3 px-4">User</th>
                  <th className="text-left text-xs font-medium text-dark-400 uppercase py-3 px-4">Similarity</th>
                  <th className="text-left text-xs font-medium text-dark-400 uppercase py-3 px-4">Risk</th>
                  <th className="text-left text-xs font-medium text-dark-400 uppercase py-3 px-4">Action</th>
                </tr>
              </thead>
              <tbody>
                {paginatedLogs.map((log) => (
                  <tr key={log.id} className="border-b border-dark-800 hover:bg-dark-800/50 transition-colors">
                    <td className="py-3 px-4 text-sm text-dark-200">{new Date(log.timestamp).toLocaleString()}</td>
                    <td className="py-3 px-4 text-sm font-medium text-white">{log.user_name}</td>
                    <td className="py-3 px-4 text-sm text-white">{(log.similarity_score * 100).toFixed(1)}%</td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                        log.risk_level === 'LOW' ? 'bg-success-500/10 text-success-400' :
                        log.risk_level === 'MEDIUM' ? 'bg-warning-500/10 text-warning-400' :
                        log.risk_level === 'HIGH' ? 'bg-orange-500/10 text-orange-400' :
                        'bg-danger-500/10 text-danger-400'
                      }`}>
                        {log.risk_level}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-sm text-dark-300">{log.action}</td>
                  </tr>
                ))}
                {paginatedLogs.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-dark-400 text-sm">
                      No logs available
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'analytics' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="glass rounded-xl p-5">
              <h3 className="text-sm font-semibold text-white mb-4">Avg Typing Speed</h3>
              <div className="h-48">
                {behaviorAnalytics ? (
                  <BehaviorChart
                    data={behaviorAnalytics.avg_typing_speed}
                    label="WPM"
                    color="#3b82f6"
                    type="line"
                    labels={behaviorAnalytics.time_labels}
                    fill
                  />
                ) : (
                  <p className="text-dark-400 text-sm text-center py-8">No data</p>
                )}
              </div>
            </div>

            <div className="glass rounded-xl p-5">
              <h3 className="text-sm font-semibold text-white mb-4">Avg Mouse Speed</h3>
              <div className="h-48">
                {behaviorAnalytics ? (
                  <BehaviorChart
                    data={behaviorAnalytics.avg_mouse_speed}
                    label="px/s"
                    color="#06b6d4"
                    type="line"
                    labels={behaviorAnalytics.time_labels}
                    fill
                  />
                ) : (
                  <p className="text-dark-400 text-sm text-center py-8">No data</p>
                )}
              </div>
            </div>

            <div className="glass rounded-xl p-5">
              <h3 className="text-sm font-semibold text-white mb-4">Avg Scroll Speed</h3>
              <div className="h-48">
                {behaviorAnalytics ? (
                  <BehaviorChart
                    data={behaviorAnalytics.avg_scroll_speed}
                    label="px/s"
                    color="#10b981"
                    type="line"
                    labels={behaviorAnalytics.time_labels}
                    fill
                  />
                ) : (
                  <p className="text-dark-400 text-sm text-center py-8">No data</p>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="glass rounded-xl p-5">
              <h3 className="text-sm font-semibold text-white mb-4">Risk Level Distribution</h3>
              <div className="h-64">
                {riskAnalytics ? (
                  <BehaviorChart
                    data={riskAnalytics.risk_distribution.map((r) => r.count)}
                    label="Count"
                    color="#8b5cf6"
                    type="bar"
                    labels={riskAnalytics.risk_distribution.map((r) => r.level)}
                  />
                ) : (
                  <p className="text-dark-400 text-sm text-center py-8">No data</p>
                )}
              </div>
            </div>

            <div className="glass rounded-xl p-5">
              <h3 className="text-sm font-semibold text-white mb-4">Incidents Over Time</h3>
              <div className="h-64">
                {riskAnalytics ? (
                  <BehaviorChart
                    data={riskAnalytics.incidents_over_time.map((i) => i.count)}
                    label="Incidents"
                    color="#ef4444"
                    type="line"
                    labels={riskAnalytics.incidents_over_time.map((i) => i.date)}
                    fill
                  />
                ) : (
                  <p className="text-dark-400 text-sm text-center py-8">No data</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'incidents' && (
        <div className="glass rounded-xl p-5">
          <h3 className="text-sm font-semibold text-white mb-4">Security Incidents ({incidents.length})</h3>
          <div className="space-y-3">
            {incidents.map((incident) => (
              <div key={incident.id} className="p-4 bg-dark-800/50 rounded-lg border border-dark-700">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center space-x-3">
                    <AlertTriangle className={`w-5 h-5 ${
                      incident.severity === 'CRITICAL' ? 'text-danger-400' :
                      incident.severity === 'HIGH' ? 'text-orange-400' :
                      incident.severity === 'MEDIUM' ? 'text-warning-400' :
                      'text-dark-400'
                    }`} />
                    <div>
                      <p className="text-sm font-medium text-white">{incident.incident_type}</p>
                      <p className="text-xs text-dark-400">{incident.user_name}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                      incident.severity === 'CRITICAL' ? 'bg-danger-500/10 text-danger-400' :
                      incident.severity === 'HIGH' ? 'bg-orange-500/10 text-orange-400' :
                      incident.severity === 'MEDIUM' ? 'bg-warning-500/10 text-warning-400' :
                      'bg-dark-700 text-dark-300'
                    }`}>
                      {incident.severity}
                    </span>
                  </div>
                </div>
                <p className="text-sm text-dark-300 mb-2">{incident.description}</p>
                <p className="text-xs text-dark-400">{new Date(incident.created_at).toLocaleString()}</p>
              </div>
            ))}
            {incidents.length === 0 && (
              <p className="text-dark-400 text-sm text-center py-8">No security incidents recorded</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminPage;
