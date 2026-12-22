import React from 'react';
import toast, { Toast } from 'react-hot-toast';
import { AlertTriangle, ShieldAlert, X } from 'lucide-react';

interface AlertToastProps {
  t: Toast;
  level: 'warning' | 'critical';
  title: string;
  message: string;
  count?: number;
  max?: number;
}

/** In-app warning card; mirrors the desktop overlay shown over other apps. */
function AlertToast({ t, level, title, message, count = 0, max = 0 }: AlertToastProps) {
  const critical = level === 'critical';
  const Icon = critical ? ShieldAlert : AlertTriangle;
  const accent = critical ? 'bg-danger-500' : 'bg-warning-500';

  return (
    <div
      className={`${t.visible ? 'animate-pop-in' : 'opacity-0 scale-95'} transition-all duration-200 w-[360px] glass rounded-2xl shadow-2xl overflow-hidden relative`}
    >
      <div className={`absolute left-0 top-0 bottom-0 w-1 ${accent}`} />
      <div className="flex items-start gap-3 p-4 pl-5">
        <div
          className={`flex-none w-9 h-9 rounded-xl flex items-center justify-center ${
            critical ? 'bg-danger-500/15 text-danger-400' : 'bg-warning-500/15 text-warning-400'
          }`}
        >
          <Icon className="w-5 h-5" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-white">{title}</p>
          <p className="text-xs text-dark-300 mt-1 leading-relaxed">{message}</p>
          {max > 0 && (
            <div className="flex gap-1 mt-3">
              {Array.from({ length: max }, (_, i) => (
                <div key={i} className={`h-1 flex-1 rounded-full ${i < count ? accent : 'bg-dark-700'}`} />
              ))}
            </div>
          )}
        </div>
        <button
          onClick={() => toast.dismiss(t.id)}
          className="text-dark-400 hover:text-white transition-colors"
          aria-label="Dismiss"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

export default AlertToast;
