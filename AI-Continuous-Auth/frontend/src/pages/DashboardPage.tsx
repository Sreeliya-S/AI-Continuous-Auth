import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useBehaviorTracker } from '../hooks/useBehaviorTracker';
import { authService } from '../services/authService';
import TrustMeter from '../components/TrustMeter';
import RiskBadge from '../components/RiskBadge';
import WarningBanner from '../components/WarningBanner';
import TypingGraph from '../components/TypingGraph';
import MouseGraph from '../components/MouseGraph';
import ScrollGraph from '../components/ScrollGraph';
import SessionTimeline from '../components/SessionTimeline';
import toast from 'react-hot-toast';
import { Shield, AlertTriangle, Activity, Keyboard, CheckCircle2 } from 'lucide-react';

function DashboardPage() {
  const navigate = useNavigate();
  const { getSnapshot, hasActivity } = useBehaviorTracker();

  const [similarityScore, setSimilarityScore] = useState(100);
  const [trustLevel, setTrustLevel] = useState('HIGH');
  const [riskLevel, setRiskLevel] = useState('LOW');
  const [warningCount, setWarningCount] = useState(0);
  const [monitoringActive, setMonitoringActive] = useState(false);
  const [baseline, setBaseline] = useState(0);
  const [currentSpeed, setCurrentSpeed] = useState(0);
  const [logs, setLogs] = useState<any[]>([]);
  const [lastCheckResult, setLastCheckResult] = useState('');

  const [typingSpeedHistory, setTypingSpeedHistory] = useState<number[]>([]);
  const [holdTimeHistory, setHoldTimeHistory] = useState<number[]>([]);
  const [mouseSpeedHistory, setMouseSpeedHistory] = useState<number[]>([]);
  const [clickHistory, setClickHistory] = useState<number[]>([]);
  const [scrollSpeedHistory, setScrollSpeedHistory] = useState<number[]>([]);
  const [pauseHistory, setPauseHistory] = useState<number[]>([]);

  const typingStartRef = useRef<number>(0);
  const keystrokeCount = useRef<number>(0);
  const checkCountRef = useRef<number>(0);
  const sessionVerifiedRef = useRef<boolean>(localStorage.getItem('sessionVerified') === 'true');
  const lastKeystrokeLogRef = useRef<number[]>([]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key.length === 1 || e.key === 'Backspace' || e.key === ' ') {
        const now = Date.now();
        lastKeystrokeLogRef.current.push(now);
        if (lastKeystrokeLogRef.current.length > 100) {
          lastKeystrokeLogRef.current = lastKeystrokeLogRef.current.slice(-100);
        }
        if (typingStartRef.current === 0) {
          typingStartRef.current = now;
        }
        keystrokeCount.current++;
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (!window.electronAPI) return;
    return window.electronAPI.onGlobalInput((input) => {
      if (input.type !== 'keyboard' || !input.keyDown) return;
      setMonitoringActive(true);
      const now = Date.now();
      lastKeystrokeLogRef.current.push(now);
      if (lastKeystrokeLogRef.current.length > 100) {
        lastKeystrokeLogRef.current = lastKeystrokeLogRef.current.slice(-100);
      }
      if (typingStartRef.current === 0) {
        typingStartRef.current = now;
      }
      keystrokeCount.current++;
    });
  }, []);

  useEffect(() => {
    const check = setInterval(() => {
      if (!monitoringActive && hasActivity()) {
        setMonitoringActive(true);
      }
    }, 1000);
    return () => clearInterval(check);
  }, [monitoringActive, hasActivity]);

  const calculateRecentWPM = useCallback(() => {
    const now = Date.now();
    const windowMs = 10000;
    const recentKeys = lastKeystrokeLogRef.current.filter((t) => now - t <= windowMs);
    if (recentKeys.length < 5) return 0;
    const elapsed = (recentKeys[recentKeys.length - 1] - recentKeys[0]) / 1000;
    if (elapsed < 2) return 0;
    const words = recentKeys.length / 5;
    return Math.round((words / elapsed) * 60);
  }, []);

  const checkSpeed = useCallback(async () => {
    if (sessionVerifiedRef.current) return;

    try {
      const wpm = calculateRecentWPM();

      if (wpm === 0) return;

      setCurrentSpeed(wpm);
      setTypingSpeedHistory((prev) => {
        const next = [...prev, wpm];
        return next.length > 30 ? next.slice(-30) : next;
      });

      const result = await authService.checkTypingSpeed(wpm);
      setBaseline(result.baseline);
      setLastCheckResult(result.message);

      checkCountRef.current++;

      if (checkCountRef.current <= 1) {
        const newLog = {
          id: checkCountRef.current,
          similarity_score: result.within_threshold ? 1 : 0.5,
          risk_level: result.risk_level,
          action: 'Initial Check',
          timestamp: new Date().toISOString(),
        };
        setLogs((prev) => [newLog, ...prev].slice(0, 50));
        return;
      }

      if (!result.within_threshold) {
        setWarningCount((prev) => {
          const newCount = prev + 1;
          if (newCount >= 3) {
            toast.error('Identity verification required!');
            setTimeout(() => {
              window.electronAPI?.showVerificationWindow();
              navigate('/verify-identity');
            }, 1000);
          } else {
            toast(`Unusual typing speed! Warning ${newCount}/3 — ${result.message}`, { icon: '⚠️' });
          }
          return newCount;
        });
        setRiskLevel(result.risk_level);
      } else {
        if (warningCount > 0) {
          setWarningCount(0);
        }
        setRiskLevel('LOW');
      }

      const simScore = result.within_threshold
        ? Math.max(70, 100 - result.deviation_percent)
        : Math.max(10, 60 - result.deviation_percent);
      setSimilarityScore(Math.round(simScore));

      if (simScore >= 70) setTrustLevel('HIGH');
      else if (simScore >= 50) setTrustLevel('MEDIUM');
      else setTrustLevel('LOW');

      const snapshot = getSnapshot();
      setMouseSpeedHistory((prev) => {
        const next = [...prev, snapshot.mouse.speed];
        return next.length > 30 ? next.slice(-30) : next;
      });
      setClickHistory((prev) => {
        const next = [...prev, snapshot.mouse.click_duration];
        return next.length > 30 ? next.slice(-30) : next;
      });
      setScrollSpeedHistory((prev) => {
        const next = [...prev, snapshot.scroll.speed];
        return next.length > 30 ? next.slice(-30) : next;
      });
      setPauseHistory((prev) => {
        const next = [...prev, snapshot.scroll.pause_duration];
        return next.length > 30 ? next.slice(-30) : next;
      });

      const newLog = {
        id: checkCountRef.current,
        similarity_score: simScore / 100,
        risk_level: result.risk_level,
        action: result.within_threshold ? 'Verified' : 'Warning Issued',
        timestamp: new Date().toISOString(),
      };
      setLogs((prev) => [newLog, ...prev].slice(0, 50));
    } catch (error) {
      console.error('Speed check error:', error);
    }
  }, [calculateRecentWPM, getSnapshot, navigate, warningCount]);

  useEffect(() => {
    if (!monitoringActive) return;
    const interval = setInterval(checkSpeed, 5000);
    return () => clearInterval(interval);
  }, [monitoringActive, checkSpeed]);

  return (
    <div className="space-y-6 animate-fade-in">
      <WarningBanner warningCount={sessionVerifiedRef.current ? 0 : warningCount} maxWarnings={3} />

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Dashboard</h1>
          <p className="text-dark-300 text-sm mt-1">Real-time typing speed authentication</p>
        </div>
        <div className="flex items-center space-x-2 text-sm text-dark-400">
          <div className={`w-2 h-2 rounded-full ${monitoringActive ? 'bg-success-400 animate-pulse' : 'bg-warning-400'}`} />
          <span>{monitoringActive ? 'Monitoring Active' : 'Waiting for activity...'}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="glass rounded-xl p-6 flex items-center justify-center">
          <TrustMeter score={similarityScore} size={180} />
        </div>

        <div className="space-y-4">
          <div className="glass rounded-xl p-5">
            <div className="flex items-center space-x-3 mb-2">
              <Shield className="w-5 h-5 text-primary-400" />
              <span className="text-sm text-dark-300">Risk Level</span>
            </div>
            <RiskBadge level={riskLevel as any} />
          </div>

          <div className="glass rounded-xl p-5">
            <div className="flex items-center space-x-3 mb-2">
              {sessionVerifiedRef.current ? (
                <CheckCircle2 className="w-5 h-5 text-success-400" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-warning-400" />
              )}
              <span className="text-sm text-dark-300">
                {sessionVerifiedRef.current ? 'Session Verified' : 'Warnings'}
              </span>
            </div>
            {sessionVerifiedRef.current ? (
              <div className="text-sm text-success-400">Identity verified this session</div>
            ) : (
              <div className="text-2xl font-bold text-white">{warningCount} <span className="text-sm text-dark-400 font-normal">/ 3</span></div>
            )}
          </div>

          <div className="glass rounded-xl p-5">
            <div className="flex items-center space-x-3 mb-2">
              <Keyboard className="w-5 h-5 text-cyan-400" />
              <span className="text-sm text-dark-300">Your Speed</span>
            </div>
            <div className="text-2xl font-bold text-white">{currentSpeed} <span className="text-sm text-dark-400 font-normal">WPM</span></div>
            {baseline > 0 && (
              <div className="text-xs text-dark-400 mt-1">Baseline: {baseline} WPM</div>
            )}
          </div>
        </div>

        <div className="glass rounded-xl p-5 md:col-span-2">
          <h3 className="text-sm font-medium text-dark-300 mb-3">Recent Events</h3>
          <SessionTimeline logs={logs.slice(0, 10)} />
        </div>
      </div>

      {lastCheckResult && !sessionVerifiedRef.current && (
        <div className={`glass rounded-xl p-4 text-sm ${
          lastCheckResult.includes('Unusual') ? 'border border-warning-500/30 text-warning-400' : 'text-success-400'
        }`}>
          {lastCheckResult}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="glass rounded-xl p-5">
          <h3 className="text-sm font-semibold text-white mb-4 flex items-center space-x-2">
            <span className="w-2 h-2 bg-primary-400 rounded-full" />
            <span>Typing Speed Over Time</span>
          </h3>
          <TypingGraph speedHistory={typingSpeedHistory} holdTimeHistory={holdTimeHistory} />
        </div>

        <div className="glass rounded-xl p-5">
          <h3 className="text-sm font-semibold text-white mb-4 flex items-center space-x-2">
            <span className="w-2 h-2 bg-cyan-400 rounded-full" />
            <span>Mouse Activity</span>
          </h3>
          <MouseGraph speedHistory={mouseSpeedHistory} clickHistory={clickHistory} />
        </div>

        <div className="glass rounded-xl p-5">
          <h3 className="text-sm font-semibold text-white mb-4 flex items-center space-x-2">
            <span className="w-2 h-2 bg-success-400 rounded-full" />
            <span>Scroll Activity</span>
          </h3>
          <ScrollGraph speedHistory={scrollSpeedHistory} pauseHistory={pauseHistory} />
        </div>
      </div>

      <div className="glass rounded-xl p-5">
        <h3 className="text-sm font-semibold text-white mb-4">Authentication Event History</h3>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-dark-700">
                <th className="text-left text-xs font-medium text-dark-400 uppercase tracking-wider py-3 px-4">Time</th>
                <th className="text-left text-xs font-medium text-dark-400 uppercase tracking-wider py-3 px-4">Similarity</th>
                <th className="text-left text-xs font-medium text-dark-400 uppercase tracking-wider py-3 px-4">Risk Level</th>
                <th className="text-left text-xs font-medium text-dark-400 uppercase tracking-wider py-3 px-4">Action</th>
              </tr>
            </thead>
            <tbody>
              {logs.slice(0, 20).map((log) => (
                <tr key={log.id} className="border-b border-dark-800 hover:bg-dark-800/50 transition-colors">
                  <td className="py-3 px-4 text-sm text-dark-200">{new Date(log.timestamp).toLocaleTimeString()}</td>
                  <td className="py-3 px-4 text-sm text-white font-medium">{(log.similarity_score * 100).toFixed(1)}%</td>
                  <td className="py-3 px-4">
                    <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${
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
              {logs.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-dark-400 text-sm">
                    {monitoringActive ? 'First check in progress...' : 'Start typing to begin speed verification.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default DashboardPage;
