import React from 'react';
import { AuthLog } from '../types';

interface SessionTimelineProps {
  logs: AuthLog[];
}

function SessionTimeline({ logs }: SessionTimelineProps) {
  const getRiskColor = (level: string) => {
    switch (level?.toUpperCase()) {
      case 'LOW':
        return 'bg-success-400';
      case 'MEDIUM':
        return 'bg-warning-400';
      case 'HIGH':
        return 'bg-orange-400';
      case 'CRITICAL':
        return 'bg-danger-400';
      default:
        return 'bg-dark-400';
    }
  };

  const getActionColor = (action: string) => {
    if (action?.toLowerCase().includes('block')) return 'text-danger-400';
    if (action?.toLowerCase().includes('warn')) return 'text-warning-400';
    return 'text-success-400';
  };

  return (
    <div className="space-y-3 max-h-[500px] overflow-y-auto pr-2">
      {logs.length === 0 ? (
        <p className="text-dark-400 text-sm text-center py-8">No authentication events yet</p>
      ) : (
        logs.map((log, index) => (
          <div key={log.id || index} className="flex items-start space-x-4 relative">
            <div className="flex flex-col items-center">
              <div className={`w-3 h-3 rounded-full ${getRiskColor(log.risk_level)} shrink-0`} />
              {index < logs.length - 1 && (
                <div className="w-0.5 h-full bg-dark-700 absolute top-3" />
              )}
            </div>
            <div className="flex-1 pb-4">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-sm font-medium text-white">{log.user_name || 'System'}</span>
                  <span className="text-xs text-dark-400 ml-2">
                    {new Date(log.timestamp).toLocaleTimeString()}
                  </span>
                </div>
                <span className={`text-xs font-medium ${getActionColor(log.action)}`}>
                  {log.action}
                </span>
              </div>
              <div className="mt-1 flex items-center space-x-4 text-xs text-dark-300">
                <span>Similarity: {(log.similarity_score * 100).toFixed(1)}%</span>
                <span className={`px-2 py-0.5 rounded-full text-xs ${
                  log.risk_level === 'LOW' ? 'bg-success-500/10 text-success-400' :
                  log.risk_level === 'MEDIUM' ? 'bg-warning-500/10 text-warning-400' :
                  log.risk_level === 'HIGH' ? 'bg-orange-500/10 text-orange-400' :
                  'bg-danger-500/10 text-danger-400'
                }`}>
                  {log.risk_level}
                </span>
              </div>
            </div>
          </div>
        ))
      )}
    </div>
  );
}

export default SessionTimeline;
