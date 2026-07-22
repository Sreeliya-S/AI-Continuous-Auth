import React from 'react';
import { ShieldAlert, ShieldCheck, AlertTriangle, XCircle } from 'lucide-react';

interface RiskBadgeProps {
  level: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
}

const levelConfig = {
  LOW: {
    bg: 'bg-success-500/10',
    text: 'text-success-400',
    border: 'border-success-500/30',
    icon: ShieldCheck,
    pulse: false,
  },
  MEDIUM: {
    bg: 'bg-warning-500/10',
    text: 'text-warning-400',
    border: 'border-warning-500/30',
    icon: AlertTriangle,
    pulse: false,
  },
  HIGH: {
    bg: 'bg-orange-500/10',
    text: 'text-orange-400',
    border: 'border-orange-500/30',
    icon: ShieldAlert,
    pulse: true,
  },
  CRITICAL: {
    bg: 'bg-danger-500/10',
    text: 'text-danger-400',
    border: 'border-danger-500/30',
    icon: XCircle,
    pulse: true,
  },
};

function RiskBadge({ level }: RiskBadgeProps) {
  const config = levelConfig[level] || levelConfig.LOW;
  const Icon = config.icon;

  return (
    <div
      className={`inline-flex items-center space-x-2 px-4 py-2 rounded-lg border ${config.bg} ${config.text} ${config.border} ${
        config.pulse ? 'animate-pulse-slow' : ''
      }`}
    >
      <Icon className="w-5 h-5" />
      <span className="font-semibold text-sm uppercase tracking-wide">{level}</span>
    </div>
  );
}

export default RiskBadge;
