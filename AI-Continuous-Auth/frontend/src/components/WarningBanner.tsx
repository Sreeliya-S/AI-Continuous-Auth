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
  const accent = isSecondWarning ? 'bg-danger-500' : 'bg-warning-500';
  const borderColor = isSecondWarning ? 'border-danger-500/30' : 'border-warning-500/30';
  const textColor = isSecondWarning ? 'text-danger-400' : 'text-warning-400';
  const iconBg = isSecondWarning ? 'bg-danger-500/15' : 'bg-warning-500/15';

  return (
    <div className={`animate-slide-in relative overflow-hidden rounded-xl border ${borderColor} glass p-4 pl-5 mb-6`}>
      <div className={`absolute left-0 top-0 bottom-0 w-1 ${accent}`} />
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className={`w-9 h-9 flex-none rounded-xl flex items-center justify-center ${iconBg}`}>
            <AlertTriangle className={`w-5 h-5 ${textColor}`} />
          </div>
          <div className="min-w-0">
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
        <div className="flex items-center gap-4">
          <div className="hidden sm:flex gap-1 w-24">
            {Array.from({ length: maxWarnings }, (_, i) => (
              <div key={i} className={`h-1.5 flex-1 rounded-full ${i < warningCount ? accent : 'bg-dark-700'}`} />
            ))}
          </div>
          <button
            onClick={() => setVisible(false)}
            className="text-dark-400 hover:text-white transition-colors"
            aria-label="Dismiss"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

export default WarningBanner;
