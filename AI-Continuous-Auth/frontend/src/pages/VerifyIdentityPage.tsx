import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { securityService } from '../services/securityService';
import toast from 'react-hot-toast';
import { Shield, Loader2, CheckCircle2, XCircle, AlertTriangle } from 'lucide-react';
import { SecurityQuestion } from '../types';

function VerifyIdentityPage() {
  const navigate = useNavigate();
  const [questions, setQuestions] = useState<SecurityQuestion[]>([]);
  const [selectedQuestion, setSelectedQuestion] = useState<SecurityQuestion | null>(null);
  const [answer, setAnswer] = useState('');
  const [loading, setLoading] = useState(false);
  const [attempts, setAttempts] = useState(3);
  const [verified, setVerified] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    loadQuestions();
    window.electronAPI?.setVerificationVisible(true);
    return () => window.electronAPI?.setVerificationVisible(false);
  }, []);

  const loadQuestions = async () => {
    try {
      const data = await securityService.getMyQuestions();
      setQuestions(data);
      if (data.length > 0) {
        const randomIndex = Math.floor(Math.random() * data.length);
        setSelectedQuestion(data[randomIndex]);
      }
    } catch (err) {
      toast.error('Failed to load security questions');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!answer.trim()) {
      toast.error('Please enter your answer');
      return;
    }

    if (!selectedQuestion) return;

    setLoading(true);
    try {
      const response = await securityService.verifyAnswer({
        question_id: selectedQuestion.id,
        answer: answer.trim(),
      });

      if (response.verified) {
        setVerified(true);
        localStorage.setItem('sessionVerified', 'true');
        localStorage.setItem('sessionVerifiedAt', String(Date.now()));
        toast.success('Identity verified successfully!');
        setTimeout(() => {
          navigate('/dashboard');
        }, 2000);
      } else {
        const remaining = attempts - 1;
        setAttempts(remaining);

        if (remaining <= 0) {
          setFailed(true);
          toast.error('Maximum attempts reached. Please log in again.');
          setTimeout(() => {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            localStorage.removeItem('sessionVerified');
            localStorage.removeItem('sessionVerifiedAt');
            navigate('/login');
          }, 3000);
        } else {
          toast.error(`Incorrect answer. ${remaining} attempts remaining.`);
          const filtered = questions.filter((q) => q.id !== selectedQuestion.id);
          if (filtered.length > 0) {
            const randomIndex = Math.floor(Math.random() * filtered.length);
            setSelectedQuestion(filtered[randomIndex]);
          }
          setAnswer('');
        }
      }
    } catch (err) {
      toast.error('Verification failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[70vh] flex items-center justify-center">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-warning-500/20 flex items-center justify-center">
            <Shield className="w-8 h-8 text-warning-400" />
          </div>
          <h1 className="text-2xl font-bold text-white mb-2">Identity Verification</h1>
          <p className="text-dark-300 text-sm">
            Please answer a security question to verify your identity
          </p>
        </div>

        {verified ? (
          <div className="glass rounded-2xl p-8 text-center animate-fade-in">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-success-500/20 flex items-center justify-center animate-bounce">
              <CheckCircle2 className="w-8 h-8 text-success-400" />
            </div>
            <h2 className="text-xl font-bold text-white mb-2">Identity Verified!</h2>
            <p className="text-dark-300 text-sm">Redirecting to dashboard...</p>
          </div>
        ) : failed ? (
          <div className="glass rounded-2xl p-8 text-center animate-fade-in">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-danger-500/20 flex items-center justify-center">
              <XCircle className="w-8 h-8 text-danger-400" />
            </div>
            <h2 className="text-xl font-bold text-white mb-2">Verification Failed</h2>
            <p className="text-dark-300 text-sm">Too many failed attempts. Redirecting to login...</p>
          </div>
        ) : (
          <div className="glass rounded-2xl p-8">
            <div className="flex items-center justify-between mb-6">
              <span className="text-xs text-dark-400">Attempts remaining</span>
              <div className="flex items-center space-x-1">
                <AlertTriangle className="w-4 h-4 text-warning-400" />
                <span className="text-sm font-medium text-warning-400">{attempts} of 3</span>
              </div>
            </div>

            {selectedQuestion ? (
              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <label className="block text-sm font-medium text-dark-200 mb-2">
                    {selectedQuestion.question_text}
                  </label>
                  <input
                    type="text"
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                    className="w-full px-4 py-3 bg-dark-800 border border-dark-600 rounded-lg text-white placeholder-dark-400 focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 transition-all"
                    placeholder="Enter your answer"
                    autoFocus
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 bg-primary-500 hover:bg-primary-600 text-white rounded-lg font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      <span>Verifying...</span>
                    </>
                  ) : (
                    <span>Verify Identity</span>
                  )}
                </button>
              </form>
            ) : (
              <div className="text-center py-8">
                <Loader2 className="w-6 h-6 text-primary-400 animate-spin mx-auto" />
                <p className="text-dark-400 text-sm mt-3">Loading question...</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default VerifyIdentityPage;
