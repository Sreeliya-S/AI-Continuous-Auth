import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useBehaviorTracker } from '../hooks/useBehaviorTracker';
import { behaviorService } from '../services/behaviorService';
import { authService } from '../services/authService';
import toast from 'react-hot-toast';
import { Type, MousePointer2, Scroll, Eye, CheckCircle2 } from 'lucide-react';

const steps = [
  {
    id: 1,
    title: 'Type the Following Paragraph',
    description: 'Please type the text below naturally at your normal speed.',
    icon: Type,
    duration: 40,
    content: `The quick brown fox jumps over the lazy dog. In a world driven by technology, behavioral biometrics provide an innovative approach to continuous authentication. By analyzing patterns in how users type, move their mouse, and scroll through content, we can create a unique behavioral fingerprint that verifies identity without disrupting the user experience. This seamless security measure runs in the background, constantly ensuring that the person using the device is indeed the authorized user.`,
  },
  {
    id: 2,
    title: 'Fill Out This Form',
    description: 'Please fill in the form fields as you normally would.',
    icon: MousePointer2,
    duration: 40,
    content: 'form',
  },
  {
    id: 3,
    title: 'Navigate and Interact',
    description: 'Click buttons, links, and interact with the elements below.',
    icon: MousePointer2,
    duration: 40,
    content: 'interact',
  },
  {
    id: 4,
    title: 'Natural Browsing',
    description: 'Scroll through this content and move your mouse naturally.',
    icon: Scroll,
    duration: 40,
    content: 'browse',
  },
];

function BehaviorEnrollment() {
  const navigate = useNavigate();
  const { getSnapshot, reset } = useBehaviorTracker();
  const [currentStep, setCurrentStep] = useState(0);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [stepTimeLeft, setStepTimeLeft] = useState(steps[0].duration);
  const [typedText, setTypedText] = useState('');
  const [formData, setFormData] = useState({ name: '', email: '', phone: '', address: '' });
  const [completed, setCompleted] = useState(false);
  const [enrolling, setEnrolling] = useState(false);
  const [interactionCount, setInteractionCount] = useState(0);
  const [allData, setAllData] = useState<any[]>([]);
  const [capturedTypingSpeed, setCapturedTypingSpeed] = useState(0);
  const typingStartRef = useRef<number>(0);
  const typingKeystrokes = useRef<number>(0);

  useEffect(() => {
    reset();
  }, [reset]);

  useEffect(() => {
    if (currentStep !== 0) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key.length === 1 || e.key === 'Backspace' || e.key === ' ') {
        if (typingStartRef.current === 0) {
          typingStartRef.current = Date.now();
        }
        typingKeystrokes.current++;
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [currentStep]);

  const handleComplete = useCallback(async () => {
    if (enrolling) return;
    setEnrolling(true);
    const finalSnapshot = getSnapshot();
    const allCaptures = [...allData, finalSnapshot];

    try {
      await behaviorService.enroll(allCaptures);

      if (capturedTypingSpeed > 0) {
        await authService.saveTypingBaseline(capturedTypingSpeed);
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
  }, [getSnapshot, navigate, enrolling, allData, capturedTypingSpeed]);

  useEffect(() => {
    if (completed) return;

    const timer = setInterval(() => {
      setElapsedTime((prev) => prev + 1);
      setStepTimeLeft((prev) => {
        if (prev <= 1) {
          if (currentStep === 0) {
            const elapsed = (Date.now() - typingStartRef.current) / 1000;
            const words = typingKeystrokes.current / 5;
            const wpm = elapsed > 0 ? Math.round((words / elapsed) * 60) : 0;
            if (wpm > 0) {
              setCapturedTypingSpeed(wpm);
            }
          }

          if (currentStep < steps.length - 1) {
            const snapshot = getSnapshot();
            setAllData((prevData) => [...prevData, snapshot]);
            setCurrentStep((prevStep) => prevStep + 1);
            return steps[currentStep + 1].duration;
          } else {
            handleComplete();
            return 0;
          }
        }
        return prev - 1;
      });
    }, 1000);

    const captureInterval = setInterval(() => {
      if (!completed && !enrolling) {
        const snapshot = getSnapshot();
        setAllData((prevData) => {
          if (prevData.length < 30) {
            return [...prevData, snapshot];
          }
          return prevData;
        });
      }
    }, 8000);

    return () => {
      clearInterval(timer);
      clearInterval(captureInterval);
    };
  }, [currentStep, completed, enrolling, getSnapshot, handleComplete]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const progress = ((currentStep + 1) / steps.length) * 100;

  if (completed) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center animate-fade-in">
          <div className="w-24 h-24 mx-auto mb-6 rounded-full bg-success-500/20 flex items-center justify-center animate-bounce">
            <CheckCircle2 className="w-12 h-12 text-success-400" />
          </div>
          <h2 className="text-2xl font-bold text-white mb-2">Enrollment Complete!</h2>
          <p className="text-dark-300">Your behavioral profile has been created. Redirecting to dashboard...</p>
        </div>
      </div>
    );
  }

  const step = steps[currentStep];

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-white">Behavior Enrollment</h2>
        <div className="flex items-center space-x-4">
          <div className="text-sm text-dark-300">
            Elapsed: <span className="text-primary-400 font-mono">{formatTime(elapsedTime)}</span>
          </div>
          <div className="text-sm text-dark-300">
            Step {currentStep + 1}/{steps.length}
          </div>
        </div>
      </div>

      <div className="w-full bg-dark-700 rounded-full h-2">
        <div
          className="bg-gradient-to-r from-primary-500 to-primary-400 h-2 rounded-full transition-all duration-500"
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="flex space-x-4 mb-6">
        {steps.map((s, index) => {
          const Icon = s.icon;
          return (
            <div
              key={s.id}
              className={`flex items-center space-x-2 px-3 py-2 rounded-lg text-sm transition-all ${
                index === currentStep
                  ? 'bg-primary-500/20 text-primary-400 border border-primary-500/30'
                  : index < currentStep
                  ? 'bg-success-500/10 text-success-400 border border-success-500/20'
                  : 'bg-dark-800 text-dark-400 border border-dark-700'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="hidden sm:inline">{s.title.split(' ').slice(0, 2).join(' ')}</span>
              {index < currentStep && <CheckCircle2 className="w-4 h-4" />}
            </div>
          );
        })}
      </div>

      <div className="glass rounded-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-lg font-semibold text-white">{step.title}</h3>
            <p className="text-sm text-dark-300 mt-1">{step.description}</p>
          </div>
          <div className="text-right">
            <div className="text-2xl font-bold text-primary-400 font-mono">{stepTimeLeft}s</div>
            <div className="text-xs text-dark-400">remaining</div>
          </div>
        </div>

        {step.content === 'form' && (
          <div className="space-y-4 mt-6">
            <div>
              <label className="block text-sm font-medium text-dark-300 mb-1">Full Name</label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-4 py-3 bg-dark-800 border border-dark-600 rounded-lg text-white placeholder-dark-400 focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500"
                placeholder="Enter your full name"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-dark-300 mb-1">Email Address</label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full px-4 py-3 bg-dark-800 border border-dark-600 rounded-lg text-white placeholder-dark-400 focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500"
                placeholder="Enter your email"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-dark-300 mb-1">Phone Number</label>
              <input
                type="tel"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full px-4 py-3 bg-dark-800 border border-dark-600 rounded-lg text-white placeholder-dark-400 focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500"
                placeholder="Enter your phone number"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-dark-300 mb-1">Address</label>
              <input
                type="text"
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                className="w-full px-4 py-3 bg-dark-800 border border-dark-600 rounded-lg text-white placeholder-dark-400 focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500"
                placeholder="Enter your address"
              />
            </div>
          </div>
        )}

        {step.content === 'interact' && (
          <div className="space-y-4 mt-6">
            <p className="text-sm text-dark-300 mb-4">
              Click the buttons and links below to capture your interaction patterns.
              Interactions: {interactionCount}
            </p>
            <div className="grid grid-cols-2 gap-4">
              <button
                onClick={() => setInteractionCount((c) => c + 1)}
                className="px-4 py-3 bg-primary-500 hover:bg-primary-600 text-white rounded-lg font-medium transition-all"
              >
                Click Me (Button 1)
              </button>
              <button
                onClick={() => setInteractionCount((c) => c + 1)}
                className="px-4 py-3 bg-success-500 hover:bg-success-600 text-white rounded-lg font-medium transition-all"
              >
                Click Me (Button 2)
              </button>
              <button
                onClick={() => setInteractionCount((c) => c + 1)}
                className="px-4 py-3 bg-warning-500 hover:bg-warning-600 text-white rounded-lg font-medium transition-all"
              >
                Click Me (Button 3)
              </button>
              <button
                onClick={() => setInteractionCount((c) => c + 1)}
                className="px-4 py-3 bg-danger-500 hover:bg-danger-600 text-white rounded-lg font-medium transition-all"
              >
                Click Me (Button 4)
              </button>
            </div>
            <div className="flex space-x-4 mt-4">
              <span
                onClick={() => setInteractionCount((c) => c + 1)}
                className="text-primary-400 hover:text-primary-300 cursor-pointer underline"
              >
                Click this link
              </span>
              <span
                onClick={() => setInteractionCount((c) => c + 1)}
                className="text-primary-400 hover:text-primary-300 cursor-pointer underline"
              >
                And this one
              </span>
              <span
                onClick={() => setInteractionCount((c) => c + 1)}
                className="text-primary-400 hover:text-primary-300 cursor-pointer underline"
              >
                One more link
              </span>
            </div>
          </div>
        )}

        {step.content === 'browse' && (
          <div className="mt-6 max-h-80 overflow-y-auto pr-2 space-y-4">
            <p className="text-sm text-dark-300">
              Please scroll through this content naturally and move your mouse around the page.
            </p>
            {Array.from({ length: 20 }, (_, i) => (
              <div key={i} className="p-4 bg-dark-800/50 rounded-lg border border-dark-700">
                <h4 className="font-medium text-white mb-2">Content Section {i + 1}</h4>
                <p className="text-sm text-dark-300">
                  Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor
                  incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud
                  exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure
                  dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur.
                  Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt
                  mollit anim id est laborum.
                </p>
              </div>
            ))}
          </div>
        )}

        {step.id === 1 && (
          <div className="mt-6">
            <div className="p-4 bg-dark-800/50 rounded-lg border border-dark-700 mb-4">
              <p className="text-sm text-dark-200 leading-relaxed font-mono">{step.content}</p>
            </div>
            <textarea
              value={typedText}
              onChange={(e) => setTypedText(e.target.value)}
              className="w-full h-40 px-4 py-3 bg-dark-800 border border-dark-600 rounded-lg text-white placeholder-dark-400 focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 font-mono text-sm"
              placeholder="Start typing the text above here..."
            />
          </div>
        )}
      </div>
    </div>
  );
}

export default BehaviorEnrollment;
