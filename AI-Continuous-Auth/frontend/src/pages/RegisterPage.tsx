import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authService } from '../services/authService';
import { securityService } from '../services/securityService';
import toast from 'react-hot-toast';
import { Shield, Mail, Lock, User, Eye, EyeOff, Loader2, ChevronRight, ChevronLeft, CheckCircle2 } from 'lucide-react';
import { SecurityQuestion } from '../types';

const STEP_LABELS = ['Account', 'Security', 'Behaviour'];

function passwordStrength(pw: string): { score: number; label: string; color: string } {
  let score = 0;
  if (pw.length >= 6) score++;
  if (pw.length >= 10) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) score++;
  const levels = [
    { label: 'Too short', color: 'bg-danger-500' },
    { label: 'Weak', color: 'bg-danger-500' },
    { label: 'Fair', color: 'bg-warning-500' },
    { label: 'Good', color: 'bg-primary-500' },
    { label: 'Strong', color: 'bg-success-500' },
  ];
  return { score, ...levels[score] };
}

function RegisterPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [questions, setQuestions] = useState<SecurityQuestion[]>([]);
  const [selectedQuestions, setSelectedQuestions] = useState<{ question_id: number; answer: string }[]>([]);
  const [userId, setUserId] = useState<number | null>(null);

  useEffect(() => {
    if (step === 2) {
      loadQuestions();
    }
  }, [step]);

  const loadQuestions = async () => {
    try {
      const data = await securityService.getQuestions();
      setQuestions(data);
      setSelectedQuestions(data.slice(0, 5).map((q) => ({ question_id: q.id, answer: '' })));
    } catch (err) {
      toast.error('Failed to load security questions');
    }
  };

  const handleStep1Submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!name || !email || !password || !confirmPassword) {
      setError('Please fill in all fields');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }

    setLoading(true);
    try {
      const response = await authService.register({ name, email, password });
      localStorage.setItem('token', response.access_token);
      localStorage.setItem('user', JSON.stringify(response.user));
      setUserId(response.user.id);
      toast.success('Account created! Now set up security questions.');
      setStep(2);
    } catch (err: any) {
      const message = err.response?.data?.detail || 'Registration failed. Please try again.';
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  const handleStep2Submit = async () => {
    const unanswered = selectedQuestions.filter((q) => !q.answer.trim());
    if (unanswered.length > 0) {
      toast.error('Please answer all security questions');
      return;
    }

    setLoading(true);
    try {
      await securityService.submitAnswers(selectedQuestions);
      toast.success('Security questions saved! Redirecting to behavior enrollment...');
      setStep(3);
      setTimeout(() => {
        navigate('/enroll');
      }, 2000);
    } catch (err: any) {
      const message = err.response?.data?.detail || 'Failed to save answers. Please try again.';
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-dark-900 flex items-center justify-center px-4 relative overflow-hidden">
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-primary-500/10 rounded-full blur-3xl" />
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-purple-500/10 rounded-full blur-3xl" />
      </div>

      <div className="w-full max-w-lg relative z-10">
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center space-x-2 mb-6">
            <Shield className="w-10 h-10 text-primary-400" />
            <span className="text-2xl font-bold text-gradient">BioAuth AI</span>
          </Link>
          <h1 className="text-3xl font-bold text-white mb-2">Create Account</h1>
          <p className="text-dark-300">Set up your secure account</p>
        </div>

        <div className="flex items-start justify-center mb-8">
          {[1, 2, 3].map((s) => (
            <React.Fragment key={s}>
              <div className="flex flex-col items-center gap-2 w-20">
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-semibold transition-all duration-300 ${
                    s < step
                      ? 'bg-success-500 text-white'
                      : s === step
                      ? 'bg-primary-500 text-white ring-4 ring-primary-500/20'
                      : 'bg-dark-700 text-dark-400'
                  }`}
                >
                  {s < step ? <CheckCircle2 className="w-4 h-4" /> : s}
                </div>
                <span className={`text-xs font-medium ${s === step ? 'text-primary-400' : s < step ? 'text-success-400' : 'text-dark-400'}`}>
                  {STEP_LABELS[s - 1]}
                </span>
              </div>
              {s < 3 && (
                <div className={`w-10 h-0.5 mt-[18px] rounded-full ${s < step ? 'bg-success-500' : 'bg-dark-700'} transition-all duration-500`} />
              )}
            </React.Fragment>
          ))}
        </div>

        <div className="glass rounded-2xl p-8">
          {step === 1 && (
            <>
              <h2 className="text-lg font-semibold text-white mb-1">Account Details</h2>
              <p className="text-sm text-dark-300 mb-6">Enter your information to create an account</p>

              {error && (
                <div className="mb-4 p-3 bg-danger-500/10 border border-danger-500/20 rounded-lg text-danger-400 text-sm">
                  {error}
                </div>
              )}

              <form onSubmit={handleStep1Submit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-dark-200 mb-1">Full Name</label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-dark-400" />
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full pl-11 pr-4 py-3 bg-dark-800 border border-dark-600 rounded-lg text-white placeholder-dark-400 focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 transition-all"
                      placeholder="Enter your full name"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-dark-200 mb-1">Email</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-dark-400" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full pl-11 pr-4 py-3 bg-dark-800 border border-dark-600 rounded-lg text-white placeholder-dark-400 focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 transition-all"
                      placeholder="Enter your email"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-dark-200 mb-1">Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-dark-400" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-11 pr-12 py-3 bg-dark-800 border border-dark-600 rounded-lg text-white placeholder-dark-400 focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 transition-all"
                      placeholder="Create a password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-dark-400 hover:text-white transition-colors"
                    >
                      {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                  </div>
                  {password && (() => {
                    const strength = passwordStrength(password);
                    return (
                      <div className="mt-2 flex items-center gap-3">
                        <div className="flex-1 flex gap-1">
                          {[0, 1, 2, 3].map((i) => (
                            <div
                              key={i}
                              className={`h-1 flex-1 rounded-full transition-colors duration-300 ${i < strength.score ? strength.color : 'bg-dark-700'}`}
                            />
                          ))}
                        </div>
                        <span className="text-xs text-dark-400 w-16 text-right">{strength.label}</span>
                      </div>
                    );
                  })()}
                </div>

                <div>
                  <label className="block text-sm font-medium text-dark-200 mb-1">Confirm Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-dark-400" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full pl-11 pr-4 py-3 bg-dark-800 border border-dark-600 rounded-lg text-white placeholder-dark-400 focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 transition-all"
                      placeholder="Confirm your password"
                    />
                    {confirmPassword && (
                      <CheckCircle2
                        className={`absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 transition-colors ${
                          confirmPassword === password ? 'text-success-400' : 'text-dark-600'
                        }`}
                      />
                    )}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 bg-primary-500 hover:bg-primary-600 text-white rounded-lg font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      <span>Creating Account...</span>
                    </>
                  ) : (
                    <>
                      <span>Continue</span>
                      <ChevronRight className="w-5 h-5" />
                    </>
                  )}
                </button>
              </form>
            </>
          )}

          {step === 2 && (
            <>
              <h2 className="text-lg font-semibold text-white mb-1">Security Questions</h2>
              <p className="text-sm text-dark-300 mb-6">
                If your behaviour ever looks unusual, you'll be asked one of these to prove it's you.
              </p>

              <div className="space-y-4 max-h-[400px] overflow-y-auto pr-2">
                {selectedQuestions.map((sq, index) => {
                  const question = questions.find((q) => q.id === sq.question_id);
                  return (
                    <div key={index}>
                      <label className="flex items-center gap-2 text-sm font-medium text-dark-200 mb-1">
                        <span
                          className={`w-5 h-5 rounded-full flex-none flex items-center justify-center text-[11px] font-semibold ${
                            sq.answer.trim() ? 'bg-success-500/20 text-success-400' : 'bg-dark-700 text-dark-400'
                          }`}
                        >
                          {sq.answer.trim() ? '✓' : index + 1}
                        </span>
                        {question?.question_text || 'Loading...'}
                      </label>
                      <input
                        type="text"
                        value={sq.answer}
                        onChange={(e) => {
                          const updated = [...selectedQuestions];
                          updated[index].answer = e.target.value;
                          setSelectedQuestions(updated);
                        }}
                        className="w-full px-4 py-3 bg-dark-800 border border-dark-600 rounded-lg text-white placeholder-dark-400 focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 transition-all"
                        placeholder="Your answer"
                      />
                    </div>
                  );
                })}
              </div>

              <div className="flex space-x-3 mt-6">
                <button
                  onClick={() => setStep(1)}
                  className="flex-1 py-3 bg-dark-700 hover:bg-dark-600 text-white rounded-lg font-medium transition-all flex items-center justify-center space-x-2"
                >
                  <ChevronLeft className="w-5 h-5" />
                  <span>Back</span>
                </button>
                <button
                  onClick={handleStep2Submit}
                  disabled={loading}
                  className="flex-1 py-3 bg-primary-500 hover:bg-primary-600 text-white rounded-lg font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <span>Complete</span>
                      <CheckCircle2 className="w-5 h-5" />
                    </>
                  )}
                </button>
              </div>
            </>
          )}

          {step === 3 && (
            <div className="text-center py-8">
              <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-success-500/20 flex items-center justify-center animate-bounce">
                <CheckCircle2 className="w-8 h-8 text-success-400" />
              </div>
              <h2 className="text-xl font-bold text-white mb-2">Account Created!</h2>
              <p className="text-dark-300 mb-1">Next: a 3–4 minute behaviour enrollment.</p>
              <p className="text-dark-400 text-sm mb-4">You'll copy a passage, write a few sentences, fill a form, click targets and scroll an article.</p>
              <Loader2 className="w-6 h-6 text-primary-400 animate-spin mx-auto" />
            </div>
          )}
        </div>

        <div className="mt-6 text-center">
          <p className="text-dark-400 text-sm">
            Already have an account?{' '}
            <Link to="/login" className="text-primary-400 hover:text-primary-300 font-medium transition-colors">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default RegisterPage;
