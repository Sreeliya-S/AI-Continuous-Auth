import React from 'react';

interface AdminStatsProps {
  totalUsers: number;
  activeSessions: number;
  suspiciousSessions: number;
  avgRiskLevel: string;
  totalAuthEvents: number;
}

function AdminStats({ totalUsers, activeSessions, suspiciousSessions, avgRiskLevel, totalAuthEvents }: AdminStatsProps) {
  const stats = [
    {
      label: 'Total Users',
      value: totalUsers,
      icon: '👥',
      color: 'text-primary-400',
      bgColor: 'bg-primary-500/10',
      borderColor: 'border-primary-500/20',
    },
    {
      label: 'Active Sessions',
      value: activeSessions,
      icon: '🖥️',
      color: 'text-success-400',
      bgColor: 'bg-success-500/10',
      borderColor: 'border-success-500/20',
    },
    {
      label: 'Suspicious Sessions',
      value: suspiciousSessions,
      icon: '⚠️',
      color: 'text-warning-400',
      bgColor: 'bg-warning-500/10',
      borderColor: 'border-warning-500/20',
    },
    {
      label: 'Avg Risk Level',
      value: avgRiskLevel,
      icon: '🛡️',
      color: 'text-orange-400',
      bgColor: 'bg-orange-500/10',
      borderColor: 'border-orange-500/20',
    },
    {
      label: 'Total Auth Events',
      value: totalAuthEvents,
      icon: '📊',
      color: 'text-cyan-400',
      bgColor: 'bg-cyan-500/10',
      borderColor: 'border-cyan-500/20',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
      {stats.map((stat) => (
        <div
          key={stat.label}
          className={`glass rounded-xl p-4 border ${stat.borderColor} transition-all hover:scale-[1.02]`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className={`text-2xl ${stat.bgColor} rounded-lg p-2`}>{stat.icon}</span>
          </div>
          <div className={`text-2xl font-bold ${stat.color}`}>{stat.value}</div>
          <div className="text-sm text-dark-400 mt-1">{stat.label}</div>
        </div>
      ))}
    </div>
  );
}

export default AdminStats;
