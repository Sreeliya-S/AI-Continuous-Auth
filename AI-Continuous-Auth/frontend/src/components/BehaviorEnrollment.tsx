import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useBehaviorTracker } from '../hooks/useBehaviorTracker';
import { behaviorService } from '../services/behaviorService';
import { authService } from '../services/authService';
import { BehaviorCapture } from '../types';
import toast from 'react-hot-toast';
import {
  Keyboard,
  ClipboardList,
  Crosshair,
  ScrollText,
  CheckCircle2,
  ChevronRight,
  Gauge,
  Target,
  Database,
  User,
  Mail,
  Phone,
  MapPin,
  ArrowUp,
  ArrowDown,
  Loader2,
  RotateCcw,
  Sparkles,
  Timer,
  MousePointerClick,
  PenLine,
} from 'lucide-react';

const TYPING_TEXT = `The quick brown fox jumps over the lazy dog. In a world driven by technology, behavioral biometrics provide an innovative approach to continuous authentication. By analyzing patterns in how users type, move their mouse, and scroll through content, we can create a unique behavioral fingerprint that verifies identity without disrupting the user experience. This seamless security measure runs in the background, constantly ensuring that the person using the device is indeed the authorized user.`;

const steps = [
  {
    id: 1,
    title: 'Typing rhythm',
    instruction: 'Type the passage below at your normal pace. Accuracy matters more than speed.',
    icon: Keyboard,
    duration: 40,
    content: 'typing',
  },
  {
    id: 5,
    title: 'Free typing',
    instruction: 'Now write in your own words, the way you would in a chat or email. Real typing differs from copying.',
    icon: PenLine,
    duration: 40,
    content: 'free',
  },
  {
    id: 2,
    title: 'Form filling',
    instruction: 'Fill in these fields as you normally would. Any values are fine — nothing is saved.',
    icon: ClipboardList,
    duration: 40,
    content: 'form',
  },
  {
    id: 3,
    title: 'Click targets',
    instruction: 'Click each target as it appears. Targets vary in size and distance; move naturally, as you would in any app.',
    icon: Crosshair,
    duration: 40,
    content: 'interact',
  },
  {
    id: 4,
    title: 'Scroll & read',
    instruction: 'Scroll down to the end of the article, then back up to the top, reading as you go.',
    icon: ScrollText,
    duration: 40,
    content: 'browse',
  },
];

const ARTICLE = [
  {
    title: 'What are behavioural biometrics?',
    body: 'Behavioural biometrics identify people by how they act rather than what they are. Keystroke dynamics, pointer movement and scrolling habits are as individual as handwriting, and they can be measured passively while someone works.',
  },
  {
    title: 'Keystroke dynamics',
    body: 'Every typist has a rhythm: how long each key is held (dwell time), the gap between keys (flight time), and the timing of common letter pairs and triples. These timings form a stable signature after just a few minutes of typing.',
  },
  {
    title: 'Pointer dynamics',
    body: 'Mouse and trackpad movement reveals speed, acceleration, the curvature of paths between targets, and how long a button is held during a click. Two people clicking the same buttons produce measurably different traces.',
  },
  {
    title: 'Scrolling behaviour',
    body: 'Readers scroll in characteristic bursts. Speed, distance per gesture, pause length and how often someone scrolls back up all contribute to the behavioural profile.',
  },
  {
    title: 'Why continuous authentication?',
    body: 'A password proves identity once, at login. If a session is left unlocked or hijacked, nothing notices. Continuous authentication keeps comparing live behaviour to the enrolled profile for the whole session.',
  },
  {
    title: 'Anomaly detection',
    body: 'An Isolation Forest model learns the normal range of your features from this enrollment. Live samples that fall outside that range lower the trust score; repeated anomalies trigger warnings and then identity verification.',
  },
  {
    title: 'Privacy by design',
    body: 'Only timing statistics are analysed. The system never stores what you type — only how you type it — so the profile cannot be used to reconstruct passwords or messages.',
  },
  {
    title: 'You are almost done',
    body: 'Once you reach the end, scroll back to the top to finish this step. Your profile will be trained and continuous monitoring will begin on the dashboard.',
  },
];

const ARENA_PADDING = 8; // percent
const SAMPLE_INTERVAL_MS = 8000;
const MAX_SAMPLES = 60;

// Each behaviour the profile learns, the enrollment step that exercises it, and
// how to read it from a sample.
const QUALITY_SIGNALS = [
  { key: 'typing', label: 'Typing rhythm', icon: Keyboard, step: 0, get: (c: BehaviorCapture) => c.keyboard.typing_speed },
  { key: 'hold', label: 'Key hold time', icon: Timer, step: 1, get: (c: BehaviorCapture) => c.keyboard.hold_time },
  { key: 'mouse', label: 'Mouse movement', icon: Crosshair, step: 3, get: (c: BehaviorCapture) => c.mouse.speed },
  { key: 'click', label: 'Click timing', icon: MousePointerClick, step: 3, get: (c: BehaviorCapture) => c.mouse.click_duration },
  { key: 'scroll', label: 'Scrolling', icon: ScrollText, step: 4, get: (c: BehaviorCapture) => c.scroll.speed },
];

/**
 * 0–100 quality for one behaviour: enough samples (coverage) that agree with
 * each other (consistency, from the coefficient of variation).
 */
function signalQuality(values: number[]) {
  const present = values.filter((v) => v > 0);
  if (present.length === 0) return { score: 0, samples: 0, level: 'weak' as const };
  const avg = present.reduce((a, b) => a + b, 0) / present.length;
  const sd = Math.sqrt(present.reduce((a, b) => a + (b - avg) ** 2, 0) / present.length);
  const coverage = Math.min(present.length / 4, 1);
  const consistency = Math.max(0, Math.min(1, 1 - sd / avg));
  const score = Math.round(100 * (0.6 * coverage + 0.4 * consistency));
  const level = score >= 70 ? ('strong' as const) : score >= 40 ? ('fair' as const) : ('weak' as const);
  return { score, samples: present.length, level };
}

const TARGET_SIZES = [28, 40, 56]; // px: small, medium and large targets
const FREE_TYPING_PROMPTS = [
  'Describe what you did today.',
  'Explain your project to a friend.',
  'Write a message planning a weekend trip.',
];

/**
 * Next click target. Size and distance vary (half the time it appears close to
 * the previous one, otherwise anywhere) so the profile covers both precise short
 * moves and long sweeps, as in real use.
 */
function nextTarget(prev?: { x: number; y: number }) {
  const clamp = (v: number) => Math.min(100 - ARENA_PADDING, Math.max(ARENA_PADDING, v));
  const near = prev && Math.random() < 0.5;
  return {
    x: near ? clamp(prev.x + (Math.random() - 0.5) * 30) : clamp(Math.random() * 100),
    y: near ? clamp(prev.y + (Math.random() - 0.5) * 30) : clamp(Math.random() * 100),
    size: TARGET_SIZES[Math.floor(Math.random() * TARGET_SIZES.length)],
  };
}

function CountdownRing({ timeLeft, duration }: { timeLeft: number; duration: number }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  const fraction = duration > 0 ? timeLeft / duration : 0;
  const urgent = timeLeft <= 10;
  return (
    <div className="relative w-16 h-16 flex-none">
      <svg viewBox="0 0 64 64" className="w-16 h-16 -rotate-90">
        <circle cx="32" cy="32" r={r} fill="none" strokeWidth="5" className="stroke-dark-700" />
        <circle
          cx="32"
          cy="32"
          r={r}
          fill="none"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - fraction)}
          className={`transition-all duration-1000 ease-linear ${urgent ? 'stroke-warning-500' : 'stroke-primary-500'}`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={`text-lg font-bold font-mono leading-none ${urgent ? 'text-warning-400' : 'text-white'}`}>
          {timeLeft}
        </span>
        <span className="text-[10px] text-dark-400 mt-0.5">sec</span>
      </div>
    </div>
  );
}

function Stat({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-dark-800/60 border border-dark-700">
      <Icon className="w-4 h-4 text-primary-400" />
      <div className="leading-tight">
        <div className="text-[11px] text-dark-400">{label}</div>
        <div className="text-sm font-semibold text-white font-mono">{value}</div>
      </div>
    </div>
  );
}

function BehaviorEnrollment() {
  const navigate = useNavigate();
  const { getWindowSnapshot, reset } = useBehaviorTracker();
  const [currentStep, setCurrentStep] = useState(0);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [stepTimeLeft, setStepTimeLeft] = useState(steps[0].duration);
  const [typedText, setTypedText] = useState('');
  const [formData, setFormData] = useState({ name: '', email: '', phone: '', address: '' });
  const [completed, setCompleted] = useState(false);
  const [enrolling, setEnrolling] = useState(false);
  const [sampleCount, setSampleCount] = useState(0);
  const [liveWpm, setLiveWpm] = useState(0);
  const [reviewing, setReviewing] = useState(false);

  // Click-target step
  const [target, setTarget] = useState(() => nextTarget());
  const [freeText, setFreeText] = useState('');
  const [hits, setHits] = useState(0);
  const [misses, setMisses] = useState(0);

  // Scroll step
  const [scrollProgress, setScrollProgress] = useState(0);
  const [reachedBottom, setReachedBottom] = useState(false);
  const [returnedTop, setReturnedTop] = useState(false);

  const allDataRef = useRef<BehaviorCapture[]>([]);
  const lastSampleAtRef = useRef(Date.now());
  const retakeRef = useRef(false);
  const capturedTypingSpeedRef = useRef(0);
  // WPM measured in each typing step; the baseline blends copy and free typing.
  const stepWpmRef = useRef<{ typing: number; free: number }>({ typing: 0, free: 0 });
  const stepStartRef = useRef(Date.now());
  const typingStartRef = useRef<number>(0);
  const typingLastRef = useRef<number>(0);
  const typingKeystrokes = useRef<number>(0);

  useEffect(() => {
    reset();
  }, [reset]);

  // Each sample covers only the activity since the previous one, so the model
  // sees the user's natural variation instead of one long running average.
  const addSample = useCallback(() => {
    const now = Date.now();
    const windowMs = now - lastSampleAtRef.current;
    lastSampleAtRef.current = now;
    if (windowMs < 2000 || allDataRef.current.length >= MAX_SAMPLES) return;
    allDataRef.current = [...allDataRef.current, getWindowSnapshot(windowMs)];
    setSampleCount(allDataRef.current.length);
  }, [getWindowSnapshot]);

  const isTypingStep = steps[currentStep].content === 'typing' || steps[currentStep].content === 'free';

  useEffect(() => {
    if (!isTypingStep) return;
    typingStartRef.current = 0;
    typingLastRef.current = 0;
    typingKeystrokes.current = 0;
    setLiveWpm(0);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.key.length === 1 || e.key === 'Backspace' || e.key === ' ') {
        const now = Date.now();
        if (typingStartRef.current === 0) {
          typingStartRef.current = now;
        }
        typingLastRef.current = now;
        typingKeystrokes.current++;
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [currentStep, isTypingStep]);

  // Typing speed over the time the user was actually typing (first to last key),
  // so a pause at the end of the step doesn't drag the baseline down.
  const computeTypingWpm = useCallback(() => {
    const elapsed = (typingLastRef.current - typingStartRef.current) / 1000;
    if (typingKeystrokes.current < 10 || elapsed <= 0) return 0;
    return Math.round((typingKeystrokes.current / 5 / elapsed) * 60);
  }, []);

  const handleComplete = useCallback(async () => {
    if (enrolling) return;
    setEnrolling(true);
    const allCaptures = allDataRef.current;

    try {
      await behaviorService.enroll(allCaptures);

      if (capturedTypingSpeedRef.current > 0) {
        await authService.saveTypingBaseline(capturedTypingSpeedRef.current);
      }

      setCompleted(true);
      toast.success('Behavior enrollment completed successfully!');
      setTimeout(() => {
        navigate('/dashboard');
      }, 2500);
    } catch (error) {
      toast.error('Enrollment failed. Please try again.');
      setEnrolling(false);
    }
  }, [navigate, enrolling]);

  const advanceStep = useCallback(() => {
    const content = steps[currentStep].content;
    if (content === 'typing' || content === 'free') {
      const wpm = computeTypingWpm();
      if (wpm > 0) stepWpmRef.current[content] = wpm;
      const measured = Object.values(stepWpmRef.current).filter((v) => v > 0);
      if (measured.length) {
        capturedTypingSpeedRef.current = Math.round(measured.reduce((a, b) => a + b, 0) / measured.length);
      }
    }

    addSample();
    if (retakeRef.current || currentStep === steps.length - 1) {
      // Done with the steps (or a retake): show the profile quality review.
      retakeRef.current = false;
      setStepTimeLeft(0);
      setReviewing(true);
    } else {
      stepStartRef.current = Date.now();
      setStepTimeLeft(steps[currentStep + 1].duration);
      setCurrentStep(currentStep + 1);
    }
  }, [currentStep, computeTypingWpm, addSample]);

  const retakeStep = useCallback((index: number) => {
    const content = steps[index].content;
    if (content === 'typing') {
      setTypedText('');
    } else if (content === 'free') {
      setFreeText('');
    } else if (content === 'interact') {
      setHits(0);
      setMisses(0);
    } else if (content === 'browse') {
      setReachedBottom(false);
      setReturnedTop(false);
      setScrollProgress(0);
    }
    retakeRef.current = true;
    lastSampleAtRef.current = Date.now();
    stepStartRef.current = Date.now();
    setStepTimeLeft(steps[index].duration);
    setCurrentStep(index);
    setReviewing(false);
  }, []);

  useEffect(() => {
    if (completed || enrolling || reviewing) return;

    const timer = setInterval(() => {
      setElapsedTime((prev) => prev + 1);
      const left = steps[currentStep].duration - Math.floor((Date.now() - stepStartRef.current) / 1000);
      setStepTimeLeft(Math.max(0, left));
      if (steps[currentStep].content === 'typing' || steps[currentStep].content === 'free') {
        setLiveWpm(computeTypingWpm());
      }
      if (left <= 0) advanceStep();
    }, 1000);

    const captureInterval = setInterval(addSample, SAMPLE_INTERVAL_MS);

    return () => {
      clearInterval(timer);
      clearInterval(captureInterval);
    };
  }, [currentStep, completed, enrolling, reviewing, advanceStep, addSample, computeTypingWpm]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Typing accuracy / progress against the reference passage.
  const typingStats = useMemo(() => {
    let correct = 0;
    for (let i = 0; i < typedText.length && i < TYPING_TEXT.length; i++) {
      if (typedText[i] === TYPING_TEXT[i]) correct++;
    }
    return {
      accuracy: typedText.length ? Math.round((correct / typedText.length) * 100) : 100,
      progress: Math.min(100, Math.round((typedText.length / TYPING_TEXT.length) * 100)),
    };
  }, [typedText]);

  const formFilled = Object.values(formData).filter((v) => v.trim().length > 0).length;

  const freeWords = freeText.trim() ? freeText.trim().split(/\s+/).length : 0;

  const goalMet = {
    typing: typingStats.progress >= 95,
    free: freeWords >= 30,
    form: formFilled === 4,
    interact: hits >= 15,
    browse: reachedBottom && returnedTop,
  }[steps[currentStep].content];

  const handleArticleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    const max = el.scrollHeight - el.clientHeight;
    const pct = max > 0 ? Math.round((el.scrollTop / max) * 100) : 100;
    setScrollProgress(pct);
    if (pct >= 97) setReachedBottom(true);
    if (reachedBottom && pct <= 3) setReturnedTop(true);
  };

  if (completed) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center animate-fade-in max-w-md">
          <div className="w-24 h-24 mx-auto mb-6 rounded-full bg-success-500/20 flex items-center justify-center animate-pop-in">
            <CheckCircle2 className="w-12 h-12 text-success-400" />
          </div>
          <h2 className="text-2xl font-bold text-white mb-2">Enrollment Complete!</h2>
          <p className="text-dark-300 mb-6">
            Your behavioral profile has been trained on {sampleCount} samples. Redirecting to the dashboard…
          </p>
          {capturedTypingSpeedRef.current > 0 && (
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full glass text-sm text-dark-200">
              <Gauge className="w-4 h-4 text-primary-400" />
              Typing baseline: <span className="font-semibold text-white">{capturedTypingSpeedRef.current} WPM</span>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (reviewing) {
    const qualities = QUALITY_SIGNALS.map((q) => ({
      ...q,
      ...signalQuality(allDataRef.current.map(q.get)),
    }));
    const overall = Math.round(qualities.reduce((a, q) => a + q.score, 0) / qualities.length);
    const overallLevel = overall >= 70 ? 'Strong' : overall >= 40 ? 'Fair' : 'Weak';
    const levelStyle = {
      strong: { bar: 'bg-success-500', text: 'text-success-400', chip: 'bg-success-500/15 text-success-400' },
      fair: { bar: 'bg-warning-500', text: 'text-warning-400', chip: 'bg-warning-500/15 text-warning-400' },
      weak: { bar: 'bg-danger-500', text: 'text-danger-400', chip: 'bg-danger-500/15 text-danger-400' },
    };
    const notEnough = sampleCount < 5;

    return (
      <div className="max-w-3xl mx-auto space-y-6 animate-fade-in">
        <div className="text-center">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-primary-500/15 flex items-center justify-center animate-pop-in">
            <Sparkles className="w-8 h-8 text-primary-400" />
          </div>
          <h2 className="text-2xl font-bold text-white">Review your behaviour profile</h2>
          <p className="text-sm text-dark-300 mt-2 max-w-xl mx-auto">
            {sampleCount} samples captured. Stronger signals mean fewer false alarms later — retake any step that came
            out weak, or train your profile now.
          </p>
        </div>

        <div className="glass rounded-xl p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <div className="text-xs uppercase tracking-wider text-dark-400 font-semibold">Overall profile quality</div>
              <div className="text-3xl font-bold text-white mt-1">
                {overall}
                <span className="text-base text-dark-400 font-normal"> / 100 · {overallLevel}</span>
              </div>
            </div>
            <div className="w-40 h-2 bg-dark-700 rounded-full overflow-hidden">
              <div
                className={`h-2 rounded-full transition-all duration-700 ${levelStyle[overall >= 70 ? 'strong' : overall >= 40 ? 'fair' : 'weak'].bar}`}
                style={{ width: `${overall}%` }}
              />
            </div>
          </div>

          <div className="space-y-3">
            {qualities.map((q) => {
              const Icon = q.icon;
              const style = levelStyle[q.level];
              return (
                <div key={q.key} className="flex items-center gap-4 p-3 rounded-lg bg-dark-800/60 border border-dark-700">
                  <div className="w-9 h-9 flex-none rounded-lg bg-primary-500/10 flex items-center justify-center">
                    <Icon className="w-5 h-5 text-primary-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-white">{q.label}</span>
                      <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full capitalize ${style.chip}`}>
                        {q.level}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 mt-2">
                      <div className="flex-1 h-1.5 bg-dark-700 rounded-full overflow-hidden">
                        <div className={`h-1.5 rounded-full ${style.bar}`} style={{ width: `${q.score}%` }} />
                      </div>
                      <span className="text-xs text-dark-400 w-24 text-right">{q.samples} samples</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => retakeStep(q.step)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      q.level === 'strong'
                        ? 'text-dark-400 hover:text-white hover:bg-dark-700/50'
                        : 'bg-primary-500/15 text-primary-400 hover:bg-primary-500/25'
                    }`}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Retake
                  </button>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between mt-6 pt-4 border-t border-dark-700">
            <p className="text-xs text-dark-400">
              {notEnough
                ? 'At least 5 samples are needed — retake a step to collect more.'
                : 'Retaking a step adds new samples; nothing already captured is lost.'}
            </p>
            <button
              type="button"
              onClick={handleComplete}
              disabled={enrolling || notEnough}
              className="flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold bg-primary-500 hover:bg-primary-600 text-white disabled:opacity-40 disabled:cursor-not-allowed transition-all"
            >
              {enrolling ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Training…
                </>
              ) : (
                <>
                  Train my profile <ChevronRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const step = steps[currentStep];
  const overallProgress =
    ((currentStep + (step.duration - stepTimeLeft) / step.duration) / steps.length) * 100;
  const inputClass =
    'w-full pl-11 pr-4 py-3 bg-dark-800 border border-dark-600 rounded-lg text-white placeholder-dark-400 focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500';

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">Behavior Enrollment</h2>
          <p className="text-sm text-dark-300 mt-1">
            Five short exercises teach the model how you type, click and scroll.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Stat icon={Database} label="Samples" value={String(sampleCount)} />
          <Stat icon={Gauge} label="Elapsed" value={formatTime(elapsedTime)} />
        </div>
      </div>

      {/* Stepper */}
      <div className="glass rounded-xl p-4">
        <div className="grid grid-cols-5 gap-2">
          {steps.map((s, index) => {
            const Icon = s.icon;
            const done = index < currentStep;
            const active = index === currentStep;
            return (
              <div key={s.id} className="flex flex-col items-center text-center gap-2">
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300 ${
                    done
                      ? 'bg-success-500 text-white'
                      : active
                      ? 'bg-primary-500 text-white ring-4 ring-primary-500/20'
                      : 'bg-dark-800 text-dark-400 border border-dark-700'
                  }`}
                >
                  {done ? <CheckCircle2 className="w-5 h-5" /> : <Icon className="w-5 h-5" />}
                </div>
                <span
                  className={`text-xs font-medium ${active ? 'text-primary-400' : done ? 'text-success-400' : 'text-dark-400'}`}
                >
                  {s.title}
                </span>
              </div>
            );
          })}
        </div>
        <div className="w-full bg-dark-700 rounded-full h-1.5 mt-4 overflow-hidden">
          <div
            className="bg-gradient-to-r from-primary-500 to-primary-400 h-1.5 rounded-full transition-all duration-1000 ease-linear"
            style={{ width: `${overallProgress}%` }}
          />
        </div>
      </div>

      <div className="glass rounded-xl p-6 animate-fade-in" key={step.id}>
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-primary-400">
              Step {currentStep + 1} of {steps.length}
            </div>
            <h3 className="text-lg font-semibold text-white mt-1">{step.title}</h3>
            <p className="text-sm text-dark-300 mt-1">{step.instruction}</p>
          </div>
          <CountdownRing timeLeft={stepTimeLeft} duration={step.duration} />
        </div>

        {step.content === 'typing' && (
          <div>
            <div className="flex flex-wrap gap-2 mb-4">
              <Stat icon={Gauge} label="Speed" value={`${liveWpm} WPM`} />
              <Stat icon={Target} label="Accuracy" value={`${typingStats.accuracy}%`} />
              <Stat icon={Keyboard} label="Progress" value={`${typingStats.progress}%`} />
            </div>
            <div className="p-4 bg-dark-800/60 rounded-lg border border-dark-700 mb-4 max-h-44 overflow-y-auto">
              <p className="text-[15px] leading-relaxed font-mono select-none">
                {TYPING_TEXT.split('').map((ch, i) => {
                  let cls = 'text-dark-400';
                  if (i < typedText.length) {
                    cls = typedText[i] === ch ? 'text-success-400' : 'text-danger-400 bg-danger-500/15 rounded-sm';
                  } else if (i === typedText.length) {
                    cls = 'text-white bg-primary-500/30 rounded-sm';
                  }
                  return (
                    <span key={i} className={cls}>
                      {ch}
                    </span>
                  );
                })}
              </p>
            </div>
            <textarea
              value={typedText}
              onChange={(e) => setTypedText(e.target.value)}
              onPaste={(e) => e.preventDefault()}
              autoFocus
              spellCheck={false}
              className="w-full h-32 px-4 py-3 bg-dark-800 border border-dark-600 rounded-lg text-white placeholder-dark-400 focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 font-mono text-sm"
              placeholder="Start typing the passage above here…"
            />
          </div>
        )}

        {step.content === 'free' && (
          <div>
            <div className="flex flex-wrap gap-2 mb-4">
              <Stat icon={Gauge} label="Speed" value={`${liveWpm} WPM`} />
              <Stat icon={PenLine} label="Words" value={`${freeWords} / 30`} />
            </div>
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="text-xs text-dark-400">Need an idea?</span>
              {FREE_TYPING_PROMPTS.map((prompt) => (
                <span
                  key={prompt}
                  className="text-xs px-3 py-1 rounded-full bg-primary-500/10 text-primary-400 border border-primary-500/20"
                >
                  {prompt}
                </span>
              ))}
            </div>
            <textarea
              value={freeText}
              onChange={(e) => setFreeText(e.target.value)}
              onPaste={(e) => e.preventDefault()}
              autoFocus
              className="w-full h-44 px-4 py-3 bg-dark-800 border border-dark-600 rounded-lg text-white placeholder-dark-400 focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 text-sm leading-relaxed"
              placeholder="Start typing in your own words… Nothing you write is stored, only the timing of your keystrokes."
            />
          </div>
        )}

        {step.content === 'form' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              { key: 'name', label: 'Full Name', icon: User, type: 'text', placeholder: 'Jane Doe' },
              { key: 'email', label: 'Email Address', icon: Mail, type: 'email', placeholder: 'jane@example.com' },
              { key: 'phone', label: 'Phone Number', icon: Phone, type: 'tel', placeholder: '+91 98765 43210' },
              { key: 'address', label: 'Address', icon: MapPin, type: 'text', placeholder: '221B Baker Street' },
            ].map((f) => {
              const Icon = f.icon;
              const value = formData[f.key as keyof typeof formData];
              return (
                <div key={f.key}>
                  <label className="flex items-center justify-between text-sm font-medium text-dark-300 mb-1">
                    {f.label}
                    {value.trim() && <CheckCircle2 className="w-4 h-4 text-success-400" />}
                  </label>
                  <div className="relative">
                    <Icon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-dark-400" />
                    <input
                      type={f.type}
                      value={value}
                      onChange={(e) => setFormData({ ...formData, [f.key]: e.target.value })}
                      className={inputClass}
                      placeholder={f.placeholder}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {step.content === 'interact' && (
          <div>
            <div className="flex flex-wrap gap-2 mb-4">
              <Stat icon={Target} label="Hits" value={`${hits} / 15`} />
              <Stat
                icon={Crosshair}
                label="Accuracy"
                value={`${hits + misses ? Math.round((hits / (hits + misses)) * 100) : 100}%`}
              />
            </div>
            <div
              className="relative h-72 rounded-xl border border-dark-700 bg-dark-800/60 overflow-hidden cursor-crosshair"
              style={{
                backgroundImage:
                  'radial-gradient(circle, rgb(var(--c-600) / 0.35) 1px, transparent 1px)',
                backgroundSize: '22px 22px',
              }}
              onClick={() => setMisses((m) => m + 1)}
            >
              <button
                key={hits}
                type="button"
                aria-label="Target"
                onClick={(e) => {
                  e.stopPropagation();
                  setHits((h) => h + 1);
                  setTarget((prev) => nextTarget(prev));
                }}
                className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary-500 shadow-lg shadow-primary-500/40 animate-pop-in flex items-center justify-center hover:scale-110 transition-transform"
                style={{ left: `${target.x}%`, top: `${target.y}%`, width: target.size, height: target.size }}
              >
                <span className="absolute inset-0 rounded-full bg-primary-500 animate-ping opacity-30" />
                <span
                  className="rounded-full bg-white/90 flex items-center justify-center"
                  style={{ width: target.size * 0.42, height: target.size * 0.42 }}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-primary-500" />
                </span>
              </button>
            </div>
          </div>
        )}

        {step.content === 'browse' && (
          <div className="flex gap-4">
            <div className="relative flex-1">
              <div
                onScroll={handleArticleScroll}
                className="h-80 overflow-y-auto pr-3 space-y-4 rounded-lg"
              >
                {ARTICLE.map((section, i) => (
                  <div key={i} className="p-5 bg-dark-800/60 rounded-lg border border-dark-700">
                    <div className="text-xs font-semibold text-primary-400 mb-1">
                      {String(i + 1).padStart(2, '0')}
                    </div>
                    <h4 className="font-semibold text-white mb-2">{section.title}</h4>
                    <p className="text-sm text-dark-300 leading-relaxed">{section.body}</p>
                  </div>
                ))}
              </div>
            </div>
            <div className="w-40 flex-none space-y-3">
              <div className="text-xs text-dark-400">Read progress</div>
              <div className="h-2 bg-dark-700 rounded-full overflow-hidden">
                <div
                  className="h-2 bg-gradient-to-r from-primary-500 to-success-500 rounded-full transition-all duration-200"
                  style={{ width: `${scrollProgress}%` }}
                />
              </div>
              {[
                { done: reachedBottom, label: 'Reach the end', icon: ArrowDown },
                { done: returnedTop, label: 'Back to the top', icon: ArrowUp },
              ].map((c) => {
                const Icon = c.icon;
                return (
                  <div
                    key={c.label}
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs border transition-all ${
                      c.done
                        ? 'bg-success-500/10 border-success-500/30 text-success-400'
                        : 'bg-dark-800/60 border-dark-700 text-dark-300'
                    }`}
                  >
                    {c.done ? <CheckCircle2 className="w-4 h-4" /> : <Icon className="w-4 h-4" />}
                    {c.label}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between mt-6 pt-4 border-t border-dark-700">
          <p className="text-xs text-dark-400">
            {goalMet
              ? 'Great — you can continue now, or keep going until the timer ends for a stronger profile.'
              : 'The step advances automatically when the timer ends.'}
          </p>
          <button
            type="button"
            onClick={advanceStep}
            disabled={!goalMet || enrolling}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-primary-500 hover:bg-primary-600 text-white disabled:opacity-40 disabled:cursor-not-allowed transition-all"
          >
            {enrolling ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Training…
              </>
            ) : (
              <>
                {currentStep === steps.length - 1 || retakeRef.current ? 'Review' : 'Continue'} <ChevronRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

export default BehaviorEnrollment;
