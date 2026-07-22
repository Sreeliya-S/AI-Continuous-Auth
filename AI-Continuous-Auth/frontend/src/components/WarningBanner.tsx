import React, { useState, useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface WarningBannerProps {
  warningCount: number;
  maxWarnings: number;
}

function WarningBanner({ warningCount, maxWarnings }: WarningBannerProps) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (warningCount > 0) {
      setVisible(true);
      const timer = setTimeout(() => {
        setVisible(false);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [warningCount]);

  if (warningCount === 0 || !visible) {
    return null;
  }

  const isSecondWarning = warningCount >= 2;
  const bgColor = isSecondWarning ? 'from-danger-600/20 to-danger-800/20' : 'from-warning-600/20 to-warning-800/20';
  const borderColor = isSecondWarning ? 'border-danger-500/30' : 'border-warning-500/30';
  const textColor = isSecondWarning ? 'text-danger-400' : 'text-warning-400';
  const iconColor = isSecondWarning ? 'text-danger-400' : 'text-warning-400';

  return (
    <div
      className={`animate-slide-in rounded-lg border ${borderColor} bg-gradient-to-r ${bgColor} p-4 mb-6`}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <AlertTriangle className={`w-5 h-5 ${iconColor}`} />
          <div>
            <p className={`font-semibold text-sm ${textColor}`}>
              Warning {warningCount} of {maxWarnings}
            </p>
            <p className="text-xs text-dark-300 mt-0.5">
              {isSecondWarning
                ? 'Your behavior deviates significantly. Identity verification required soon.'
                : 'Behavioral anomaly detected. Monitoring your session closely.'}
            </p>
          </div>
        </div>
        <button
          onClick={() => setVisible(false)}
          className="text-dark-400 hover:text-white transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

export default WarningBanner;
