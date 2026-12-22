import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { activeWpm } from '../utils/typingSpeed';
import { useBehaviorTracker } from '../hooks/useBehaviorTracker';
import { BehaviorCapture } from '../types';
import { authService } from '../services/authService';
import { behaviorService } from '../services/behaviorService';
import TrustMeter from '../components/TrustMeter';
import RiskBadge from '../components/RiskBadge';
import WarningBanner from '../components/WarningBanner';
import TypingGraph from '../components/TypingGraph';
import MouseGraph from '../components/MouseGraph';
import ScrollGraph from '../components/ScrollGraph';
import SessionTimeline from '../components/SessionTimeline';
import AlertToast from '../components/AlertToast';
import { isGlobalCaptureActive, getGlobalInputStatus, subscribeGlobalInputStatus } from '../services/globalInput';
import toast from 'react-hot-toast';
import { Shield, AlertTriangle, Activity, Keyboard, CheckCircle2, Globe, MonitorSmartphone, Lock, MousePointer2, MousePointerClick, ScrollText, Timer, Brain, Sparkles } from 'lucide-react';

const MAX_WARNINGS = 3;
// Mouse/click/scroll checks look at this much recent activity.
const CHECK_INTERVAL_MS = 5000;
const SIGNAL_WINDOW_MS = 15_000;
const RISK_ORDER = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
// Only windows this close to the baseline (40 = at the limit) teach the profile.
const ADAPT_MAX_DEVIATION = 20;

interface SignalCheck {
  key: string;
  label: string;
  current: number;
  baseline: number;
  unit: string;
  within: boolean;
  risk: string;
  deviation: number;
  summary: string;
  message: string;
  limit: string;
}

const SIGNAL_CARDS = [
  { key: 'typing', label: 'Typing speed', icon: Keyboard },
  { key: 'hold_time', label: 'Key hold time', icon: Timer },
  { key: 'mouse_speed', label: 'Mouse movement', icon: MousePointer2 },
  { key: 'click_duration', label: 'Click timing', icon: MousePointerClick },
  { key: 'scroll_speed', label: 'Scrolling', icon: ScrollText },
];
// After a successful identity check, monitoring pauses briefly and then resumes,
// so authentication stays continuous for the rest of the session.
const VERIFIED_GRACE_MS = 60_000;

function verifiedGraceRemaining(): number {
  const at = Number(localStorage.getItem('sessionVerifiedAt') || 0);
  return at ? Math.max(0, at + VERIFIED_GRACE_MS - Date.now()) : 0;
}

function desktopAlert(alert: DesktopAlert) {
  window.electronAPI?.showAlert({
    ...alert,
    theme: document.documentElement.classList.contains('light') ? 'light' : 'dark',
  });
}

function DashboardPage() {
  const navigate = useNavigate();
  const { getSnapshot, getRecentStats, getWindowSnapshot, hasActivity } = useBehaviorTracker();

  const [similarityScore, setSimilarityScore] = useState(100);
  const [trustLevel, setTrustLevel] = useState('HIGH');
  const [riskLevel, setRiskLevel] = useState('LOW');
  const [warningCount, setWarningCount] = useState(0);
  const [monitoringActive, setMonitoringActive] = useState(false);
  const [baseline, setBaseline] = useState(0);
  const [currentSpeed, setCurrentSpeed] = useState(0);
  const [logs, setLogs] = useState<any[]>([]);
  const [lastCheckResult, setLastCheckResult] = useState('');
  const [captureStatus, setCaptureStatus] = useState<GlobalInputStatus>(getGlobalInputStatus);
  const [calibrationLeft, setCalibrationLeft] = useState<number | null>(null);
  const [adaptCount, setAdaptCount] = useState(0);
  const calibratingRef = useRef(false);
  calibratingRef.current = calibrationLeft !== null;
  const calibrationEndRef = useRef(0);
  const calibrationSamples = useRef<BehaviorCapture[]>([]);
  const calibrationWpms = useRef<number[]>([]);
  const finishingCalibration = useRef(false);
  const [signals, setSignals] = useState<Record<string, SignalCheck & { at: number }>>({});
  const [verifiedRecently, setVerifiedRecently] = useState(() => verifiedGraceRemaining() > 0);

  const [typingSpeedHistory, setTypingSpeedHistory] = useState<number[]>([]);
  const [holdTimeHistory, setHoldTimeHistory] = useState<number[]>([]);
  const [mouseSpeedHistory, setMouseSpeedHistory] = useState<number[]>([]);
  const [clickHistory, setClickHistory] = useState<number[]>([]);
  const [scrollSpeedHistory, setScrollSpeedHistory] = useState<number[]>([]);
  const [pauseHistory, setPauseHistory] = useState<number[]>([]);

  const typingStartRef = useRef<number>(0);
  const keystrokeCount = useRef<number>(0);
  const checkCountRef = useRef<number>(0);
  const sessionVerifiedRef = useRef<boolean>(verifiedRecently);
  sessionVerifiedRef.current = verifiedRecently;
  const warningCountRef = useRef<number>(0);
  const lastKeystrokeLogRef = useRef<number[]>([]);

  useEffect(() => subscribeGlobalInputStatus(setCaptureStatus), []);

  // Calibration: right after enrollment, learn from real use (no warnings).
  const calibrationKey = `calibrationStart_${JSON.parse(localStorage.getItem('user') || '{}').id ?? ''}`;

  useEffect(() => {
    behaviorService
      .getStatus()
      .then((status) => {
        setAdaptCount(status.adapt_count);
        if (!status.has_profile || status.calibrated) {
          localStorage.removeItem(calibrationKey);
          return;
        }
        const startedAt = Number(localStorage.getItem(calibrationKey)) || Date.now();
        localStorage.setItem(calibrationKey, String(startedAt));
        calibrationEndRef.current = startedAt + status.calibration_seconds * 1000;
        setCalibrationLeft(Math.max(0, Math.ceil((calibrationEndRef.current - Date.now()) / 1000)));
      })
      .catch(() => {});
  }, [calibrationKey]);

  const finishCalibration = useCallback(async () => {
    if (finishingCalibration.current) return;
    finishingCalibration.current = true;
    try {
      const result = await behaviorService.calibrate(calibrationSamples.current, calibrationWpms.current);
      if (result.typing_baseline) setBaseline(result.typing_baseline);
      toast.success(
        result.samples_added > 0
          ? `Profile calibrated with ${result.samples_added} real-world samples`
          : 'Calibration skipped — using your enrollment profile',
      );
      localStorage.removeItem(calibrationKey);
      calibrationSamples.current = [];
      calibrationWpms.current = [];
      checkCountRef.current = 0;
      // Readings taken while calibrating were judged against the old baseline;
      // drop them so they don't reappear as anomalies once calibration ends.
      setSignals({});
      setLastCheckResult('');
      setCalibrationLeft(null);
    } catch {
      toast.error('Calibration failed — retrying shortly');
      // calibrationLeft is already 0, so setting it again would not re-run the effect.
      setTimeout(() => finishCalibrationRef.current(), 5000);
    } finally {
      finishingCalibration.current = false;
    }
  }, [calibrationKey]);

  const finishCalibrationRef = useRef(finishCalibration);
  finishCalibrationRef.current = finishCalibration;

  useEffect(() => {
    if (calibrationLeft === null) return;
    if (calibrationLeft <= 0) {
      finishCalibration();
      return;
    }
    // Read the clock rather than counting ticks: background tabs slow timers down.
    const timer = setTimeout(
      () => setCalibrationLeft((s) => (s === null ? null : Math.max(0, Math.ceil((calibrationEndRef.current - Date.now()) / 1000)))),
      1000,
    );
    return () => clearTimeout(timer);
  }, [calibrationLeft, finishCalibration]);

  useEffect(() => {
    if (!verifiedRecently) return;
    const timer = setTimeout(() => {
      setVerifiedRecently(false);
      lastKeystrokeLogRef.current = [];
      checkCountRef.current = 0;
      toast('Continuous monitoring resumed', { icon: '🛡️' });
    }, verifiedGraceRemaining());
    return () => clearTimeout(timer);
  }, [verifiedRecently]);

  useEffect(() => {
    window.electronAPI?.sendTrustStatus({
      score: similarityScore,
      risk: riskLevel,
      warnings: warningCount,
      monitoring: monitoringActive,
    });
  }, [similarityScore, riskLevel, warningCount, monitoringActive]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // The desktop hook already reports keys typed in this window.
      if (isGlobalCaptureActive()) return;
      if (e.repeat) return;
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
      if (input.kind && input.kind !== 'char' && input.kind !== 'backspace') return;
      setMonitoringActive(true);
      const now = input.t ?? Date.now();
      const log = lastKeystrokeLogRef.current;
      let i = log.length;
      while (i > 0 && log[i - 1] > now) i--;
      log.splice(i, 0, now);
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

  // Speed over active typing only: pauses (reading, thinking) are not slow typing.
  const calculateRecentWPM = useCallback(() => {
    const now = Date.now();
    return activeWpm(lastKeystrokeLogRef.current.filter((t) => now - t <= SIGNAL_WINDOW_MS));
  }, []);

  const checkSpeed = useCallback(async () => {
    if (sessionVerifiedRef.current) return;
    if (warningCountRef.current >= MAX_WARNINGS) return;

    try {
      // Evaluate every behaviour that had enough recent activity.
      const wpm = calculateRecentWPM();
      const recent = getRecentStats(SIGNAL_WINDOW_MS);
      const hasPointer = Object.values(recent).some((v) => v !== null);
      if (wpm === 0 && !hasPointer) return;

      const [typing, pointer] = await Promise.all([
        wpm > 0 ? authService.checkTypingSpeed(wpm) : Promise.resolve(null),
        hasPointer ? behaviorService.checkModalities(recent) : Promise.resolve(null),
      ]);

      const checks: SignalCheck[] = [];
      if (typing && typing.baseline > 0) {
        setCurrentSpeed(wpm);
        setBaseline(typing.baseline);
        setTypingSpeedHistory((prev) => {
          const next = [...prev, wpm];
          return next.length > 30 ? next.slice(-30) : next;
        });
        checks.push({
          key: 'typing',
          label: 'Typing speed',
          current: wpm,
          baseline: typing.baseline,
          unit: 'WPM',
          within: typing.within_threshold,
          risk: typing.risk_level,
          deviation: typing.deviation_percent,
          summary: `Typing at ${wpm} WPM vs your ${typing.baseline} WPM baseline`,
          message: typing.message,
          limit: '±40%',
        });
      }
      for (const c of pointer?.checks ?? []) {
        checks.push({
          key: c.modality,
          label: c.label,
          current: c.current,
          baseline: c.baseline,
          unit: c.unit,
          within: c.within_threshold,
          risk: c.risk_level,
          deviation: c.deviation_percent,
          summary: c.message,
          message: c.message,
          limit: `${c.tolerance}×`,
        });
      }
      if (checks.length === 0) return;

      setSignals((prev) => {
        const next = { ...prev };
        for (const c of checks) next[c.key] = { ...c, at: Date.now() };
        return next;
      });

      const anomalies = checks.filter((c) => !c.within);
      const worst = checks.reduce((a, b) => (b.deviation > a.deviation ? b : a));
      const riskLevel = anomalies.length
        ? anomalies.reduce((a, b) => (RISK_ORDER.indexOf(b.risk) > RISK_ORDER.indexOf(a.risk) ? b : a)).risk
        : 'LOW';
      setLastCheckResult(
        calibratingRef.current
          ? `Calibrating: learning your normal behaviour (${checks.map((c) => c.label.toLowerCase()).join(', ')}). No warnings until calibration ends.`
          : anomalies.length
          ? `Unusual behaviour: ${anomalies.map((a) => a.summary).join(' · ')}`
          : `All signals normal (${checks.map((c) => c.label.toLowerCase()).join(', ')})`,
      );

      if (calibratingRef.current) {
        // Learning mode: remember what real use looks like instead of judging it.
        calibrationSamples.current.push(getWindowSnapshot(5000));
        if (wpm > 0) calibrationWpms.current.push(wpm);
        const n = calibrationSamples.current.length;
        if (Date.now() >= calibrationEndRef.current) setCalibrationLeft(0);
        setLogs((prev) =>
          [
            {
              id: Date.now(),
              similarity_score: 1,
              risk_level: 'LOW',
              action: `Calibrating (${n} sample${n === 1 ? '' : 's'})`,
              timestamp: new Date().toISOString(),
            },
            ...prev,
          ].slice(0, 50),
        );
        return;
      }

      checkCountRef.current++;

      if (checkCountRef.current <= 1) {
        const newLog = {
          id: checkCountRef.current,
          similarity_score: anomalies.length ? 0.5 : 1,
          risk_level: riskLevel,
          action: 'Initial Check',
          timestamp: new Date().toISOString(),
        };
        setLogs((prev) => [newLog, ...prev].slice(0, 50));
        return;
      }

      if (anomalies.length) {
        const newCount = warningCountRef.current + 1;
        warningCountRef.current = newCount;
        setWarningCount(newCount);
        const title =
          anomalies.length === 1 ? `Unusual ${anomalies[0].label.toLowerCase()} detected` : 'Unusual behaviour detected';
        const detail = anomalies.map((a) => a.summary).join('. ');
        if (newCount >= MAX_WARNINGS) {
          toast.custom(
            (t) => (
              <AlertToast
                t={t}
                level="critical"
                title="Identity verification required"
                message="Your behaviour no longer matches your profile. Opening verification…"
                count={newCount}
                max={MAX_WARNINGS}
              />
            ),
            { duration: 4000 },
          );
          desktopAlert({
            level: 'critical',
            eyebrow: 'Security check',
            title: 'Identity verification required',
            message: `${detail}. Opening verification…`,
            count: newCount,
            max: MAX_WARNINGS,
          });
          setTimeout(() => {
            window.electronAPI?.showVerificationWindow();
            navigate('/verify-identity');
          }, 1500);
        } else {
          toast.custom(
            (t) => (
              <AlertToast
                t={t}
                level="warning"
                title={`${title} · ${newCount} of ${MAX_WARNINGS}`}
                message={`${detail}.`}
                count={newCount}
                max={MAX_WARNINGS}
              />
            ),
            { duration: 6000 },
          );
          desktopAlert({
            level: 'warning',
            eyebrow: `Warning ${newCount} of ${MAX_WARNINGS}`,
            title,
            message: `${detail}. Verification is required after ${MAX_WARNINGS} warnings.`,
            count: newCount,
            max: MAX_WARNINGS,
          });
        }
        setRiskLevel(riskLevel);
      } else {
        warningCountRef.current = 0;
        setWarningCount(0);
        setRiskLevel('LOW');
        // Adaptive profile: clearly genuine windows slowly refine the baselines.
        // The server re-checks every value and bounds how far baselines can drift.
        if (worst.deviation <= ADAPT_MAX_DEVIATION) {
          behaviorService
            .adapt({ ...recent, typing_speed: typing && typing.baseline > 0 ? wpm : null })
            .then((r) => setAdaptCount(r.adapt_count))
            .catch(() => {});
        }
      }

      const simScore = anomalies.length
        ? Math.max(10, 60 - worst.deviation)
        : Math.max(70, 100 - worst.deviation);
      setSimilarityScore(Math.round(simScore));

      if (simScore >= 70) setTrustLevel('HIGH');
      else if (simScore >= 50) setTrustLevel('MEDIUM');
      else setTrustLevel('LOW');

      const snapshot = getSnapshot();
      setHoldTimeHistory((prev) => {
        const next = [...prev, snapshot.keyboard.hold_time];
        return next.length > 30 ? next.slice(-30) : next;
      });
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
        risk_level: riskLevel,
        action: anomalies.length ? `Warning Issued (${anomalies.map((a) => a.label).join(', ')})` : 'Verified',
        timestamp: new Date().toISOString(),
      };
      setLogs((prev) => [newLog, ...prev].slice(0, 50));
    } catch (error) {
      console.error('Behaviour check error:', error);
    }
  }, [calculateRecentWPM, getRecentStats, getSnapshot, getWindowSnapshot, navigate]);

  const lastCheckAtRef = useRef(0);
  const runCheck = useCallback(() => {
    if (Date.now() - lastCheckAtRef.current < CHECK_INTERVAL_MS - 1000) return;
    lastCheckAtRef.current = Date.now();
    checkSpeed();
  }, [checkSpeed]);

  useEffect(() => {
    if (!monitoringActive) return;
    const interval = setInterval(runCheck, CHECK_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [monitoringActive, runCheck]);

  // Browsers slow timers in background tabs to about once a minute, and the
  // dashboard tab is usually in the background while the user works elsewhere.
  // Input relayed from other tabs arrives as events, so also check from those.
  useEffect(() => {
    if (!monitoringActive || !window.electronAPI) return;
    return window.electronAPI.onGlobalInput(() => {
      if (Date.now() - lastCheckAtRef.current >= CHECK_INTERVAL_MS) runCheck();
    });
  }, [monitoringActive, runCheck]);

  return (
    <div className="space-y-6 animate-fade-in">
      <WarningBanner warningCount={verifiedRecently ? 0 : warningCount} maxWarnings={MAX_WARNINGS} />

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Dashboard</h1>
          <p className="text-dark-300 text-sm mt-1">Real-time typing, mouse, click and scroll authentication</p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2 text-sm">
          <div className="flex items-center space-x-2 px-3 py-1.5 rounded-full glass text-dark-300">
            <div className={`w-2 h-2 rounded-full ${monitoringActive ? 'bg-success-400 animate-pulse' : 'bg-warning-400'}`} />
            <span>{monitoringActive ? 'Monitoring Active' : 'Waiting for activity...'}</span>
          </div>
          {calibrationLeft !== null ? (
            <div className="flex items-center gap-2 pl-3 pr-1 py-1 rounded-full bg-primary-500/10 border border-primary-500/30 text-primary-400">
              <Brain className="w-4 h-4 animate-pulse" />
              <span>
                Calibrating · {Math.floor(calibrationLeft / 60)}:{String(calibrationLeft % 60).padStart(2, '0')}
              </span>
              <button
                onClick={finishCalibration}
                className="px-2 py-0.5 rounded-full text-xs font-semibold bg-primary-500 text-white hover:bg-primary-600"
              >
                Skip
              </button>
            </div>
          ) : (
            <div
              className="flex items-center space-x-2 px-3 py-1.5 rounded-full glass text-dark-300"
              title="Baselines are slowly refined from windows that clearly match you, within a ±25% bound"
            >
              <Sparkles className="w-4 h-4 text-primary-400" />
              <span>Adaptive profile · {adaptCount} update{adaptCount === 1 ? '' : 's'}</span>
            </div>
          )}
          {captureStatus.active ? (
            <div
              className="flex items-center space-x-2 px-3 py-1.5 rounded-full bg-success-500/10 border border-success-500/20 text-success-400"
              title={
                captureStatus.source === 'extension'
                  ? 'Typing, mouse and scroll activity in every browser tab is evaluated (BioAuth extension)'
                  : 'Typing, mouse and scroll activity in every app on this computer is evaluated'
              }
            >
              <Globe className="w-4 h-4" />
              <span>{captureStatus.source === 'extension' ? 'All browser tabs · extension' : 'System-wide · all apps'}</span>
            </div>
          ) : captureStatus.needsPermission ? (
            <button
              onClick={() => window.electronAPI?.openPermissionSettings()}
              className="flex items-center space-x-2 px-3 py-1.5 rounded-full bg-warning-500/10 border border-warning-500/30 text-warning-400 hover:bg-warning-500/20"
              title="macOS needs Accessibility permission to observe input in other apps"
            >
              <Lock className="w-4 h-4" />
              <span>Grant permission for system-wide monitoring</span>
            </button>
          ) : (
            <div
              className="flex items-center space-x-2 px-3 py-1.5 rounded-full glass text-dark-400"
              title="Run the desktop app (npm run dev:desktop) to monitor activity in other apps"
            >
              <MonitorSmartphone className="w-4 h-4" />
              <span>In-app only</span>
            </div>
          )}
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
              <div className="text-sm text-success-400">Identity verified — monitoring resumes shortly</div>
            ) : (
              <div>
                <div className="text-2xl font-bold text-white">{warningCount} <span className="text-sm text-dark-400 font-normal">/ {MAX_WARNINGS}</span></div>
                <div className="flex gap-1 mt-2">
                  {Array.from({ length: MAX_WARNINGS }, (_, i) => (
                    <div
                      key={i}
                      className={`h-1.5 flex-1 rounded-full transition-colors duration-500 ${
                        i < warningCount ? (warningCount >= 2 ? 'bg-danger-500' : 'bg-warning-500') : 'bg-dark-700'
                      }`}
                    />
                  ))}
                </div>
              </div>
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

      {calibrationLeft !== null && (
        <div className="glass rounded-xl p-4 flex items-center gap-4 border border-primary-500/20">
          <div className="w-10 h-10 flex-none rounded-xl bg-primary-500/15 flex items-center justify-center">
            <Brain className="w-5 h-5 text-primary-400" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-semibold text-white">Learning how you work in real apps</p>
            <p className="text-xs text-dark-300 mt-0.5">
              For the next few minutes, use your computer normally — browser, chat, editor. Signals are measured but no
              warnings are issued; the samples refine your profile when calibration ends.
            </p>
          </div>
          <div className="text-right">
            <div className="text-xl font-bold font-mono text-white">
              {Math.floor(calibrationLeft / 60)}:{String(calibrationLeft % 60).padStart(2, '0')}
            </div>
            <div className="text-[11px] text-dark-400">remaining</div>
          </div>
        </div>
      )}

      {!window.electronAPI && (
        <div className="glass rounded-xl p-4 flex items-center gap-4 border border-warning-500/30">
          <div className="w-10 h-10 flex-none rounded-xl bg-warning-500/15 flex items-center justify-center">
            <MonitorSmartphone className="w-5 h-5 text-warning-400" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-semibold text-white">Browser tab: only activity in this tab is monitored</p>
            <p className="text-xs text-dark-300 mt-0.5">
              Browsers don't let a page see typing or mouse movement in other tabs. Install the BioAuth browser
              extension (<code>browser-extension/</code>) to monitor every tab, or use the desktop app to monitor every
              app on this computer.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
        {SIGNAL_CARDS.map(({ key, label, icon: Icon }) => {
          const sig = signals[key];
          const stale = !sig || Date.now() - sig.at > 30_000;
          // While calibrating, out-of-range readings are being learned, not judged.
          const state = !sig ? 'idle' : sig.within ? 'ok' : calibrationLeft !== null ? 'learning' : 'anomaly';
          return (
            <div
              key={key}
              className={`glass rounded-xl p-4 border transition-colors duration-500 ${
                state === 'anomaly' ? 'border-danger-500/40' : 'border-transparent'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2 text-sm text-dark-300">
                  <Icon className="w-4 h-4 text-primary-400" />
                  {label}
                </div>
                <span
                  className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                    state === 'anomaly'
                      ? 'bg-danger-500/15 text-danger-400'
                      : state === 'ok'
                      ? 'bg-success-500/15 text-success-400'
                      : state === 'learning'
                      ? 'bg-primary-500/15 text-primary-400'
                      : 'bg-dark-700 text-dark-400'
                  }`}
                >
                  {state === 'anomaly'
                    ? 'Anomaly'
                    : state === 'learning'
                    ? 'Learning'
                    : state === 'ok'
                    ? stale ? 'Normal · idle' : 'Normal'
                    : 'No data yet'}
                </span>
              </div>
              {sig ? (
                <>
                  <div className="text-lg font-bold text-white">
                    {sig.current} <span className="text-xs text-dark-400 font-normal">{sig.unit}</span>
                  </div>
                  <div className="text-xs text-dark-400">
                    Baseline {sig.baseline} {sig.unit} · limit {sig.limit}
                  </div>
                </>
              ) : (
                <div className="text-xs text-dark-400 mt-1">Waiting for activity in any app</div>
              )}
            </div>
          );
        })}
      </div>

      {lastCheckResult && !sessionVerifiedRef.current && (
        <div className={`glass rounded-xl p-4 text-sm ${
          lastCheckResult.startsWith('Unusual')
            ? 'border border-warning-500/30 text-warning-400'
            : lastCheckResult.startsWith('Calibrating')
            ? 'border border-primary-500/20 text-primary-400'
            : 'text-success-400'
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
