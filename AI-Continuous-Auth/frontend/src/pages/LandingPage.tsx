import React from 'react';
import { Link } from 'react-router-dom';
import { Shield, Activity, Brain, AlertTriangle, ArrowRight, Lock } from 'lucide-react';
import ThemeToggle from '../components/ThemeToggle';
import ExtensionButton from '../components/ExtensionButton';

function LandingPage() {
  const features = [
    {
      icon: Activity,
      title: 'Continuous Monitoring',
      description: 'Real-time behavioral analysis throughout your session without interrupting your workflow.',
      color: 'text-primary-400',
      bgColor: 'bg-primary-500/10',
    },
    {
      icon: Brain,
      title: 'AI-Powered',
      description: 'Advanced machine learning algorithms that adapt to your unique behavioral patterns.',
      color: 'text-purple-400',
      bgColor: 'bg-purple-500/10',
    },
    {
      icon: Shield,
      title: 'Real-time Analysis',
      description: 'Instant verification of identity through typing, mouse, and scroll behavior analysis.',
      color: 'text-success-400',
      bgColor: 'bg-success-500/10',
    },
    {
      icon: AlertTriangle,
      title: 'Risk Detection',
      description: 'Automatic detection of suspicious sessions and potential security threats.',
      color: 'text-warning-400',
      bgColor: 'bg-warning-500/10',
    },
  ];

  return (
    <div className="min-h-screen bg-dark-900 relative overflow-hidden">
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-primary-500/10 rounded-full blur-3xl animate-pulse-slow" />
        <div className="absolute top-1/2 -left-40 w-80 h-80 bg-purple-500/10 rounded-full blur-3xl animate-pulse-slow" style={{ animationDelay: '1s' }} />
        <div className="absolute -bottom-40 right-1/4 w-80 h-80 bg-primary-600/10 rounded-full blur-3xl animate-pulse-slow" style={{ animationDelay: '2s' }} />
      </div>

      <nav className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Shield className="w-8 h-8 text-primary-400" />
            <span className="text-xl font-bold text-gradient">BioAuth AI</span>
          </div>
          <div className="flex items-center space-x-4">
            <ExtensionButton />
            <ThemeToggle />
            <Link
              to="/login"
              className="px-4 py-2 text-dark-300 hover:text-white transition-colors text-sm font-medium"
            >
              Login
            </Link>
            <Link
              to="/register"
              className="px-6 py-2 bg-primary-500 hover:bg-primary-600 text-white rounded-lg text-sm font-medium transition-all hover:shadow-lg hover:shadow-primary-500/25"
            >
              Get Started
            </Link>
          </div>
        </div>
      </nav>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-32">
        <div className="text-center mb-20">
          <div className="inline-flex items-center space-x-2 px-4 py-2 rounded-full bg-primary-500/10 border border-primary-500/20 mb-8">
            <Lock className="w-4 h-4 text-primary-400" />
            <span className="text-sm text-primary-400 font-medium">Next-Gen Security</span>
          </div>

          <h1 className="text-5xl md:text-7xl font-bold text-white mb-6 leading-tight">
            AI-Based{' '}
            <span className="text-gradient">Continuous</span>
            <br />
            Authentication
          </h1>

          <p className="text-xl text-dark-300 max-w-2xl mx-auto mb-10 leading-relaxed">
            Secure your sessions with behavioral biometrics. Our AI continuously verifies your identity
            through typing patterns, mouse movements, and scroll behavior.
          </p>

          <div className="flex items-center justify-center space-x-4">
            <Link
              to="/register"
              className="inline-flex items-center space-x-2 px-8 py-4 bg-primary-500 hover:bg-primary-600 text-white rounded-xl text-lg font-semibold transition-all hover:shadow-xl hover:shadow-primary-500/25 hover:-translate-y-0.5"
            >
              <span>Get Started</span>
              <ArrowRight className="w-5 h-5" />
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center space-x-2 px-8 py-4 glass text-white rounded-xl text-lg font-semibold transition-all hover:bg-dark-700/50 hover:-translate-y-0.5"
            >
              <span>Login</span>
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {features.map((feature, index) => {
            const Icon = feature.icon;
            return (
              <div
                key={index}
                className="glass rounded-2xl p-6 hover:bg-dark-700/50 transition-all hover:-translate-y-1 group"
              >
                <div className={`w-12 h-12 rounded-xl ${feature.bgColor} flex items-center justify-center mb-4 group-hover:scale-110 transition-transform`}>
                  <Icon className={`w-6 h-6 ${feature.color}`} />
                </div>
                <h3 className="text-lg font-semibold text-white mb-2">{feature.title}</h3>
                <p className="text-sm text-dark-300 leading-relaxed">{feature.description}</p>
              </div>
            );
          })}
        </div>

        <div className="mt-24 text-center">
          <div className="glass rounded-2xl p-8 max-w-3xl mx-auto">
            <h2 className="text-2xl font-bold text-white mb-4">How It Works</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mt-8">
              <div className="text-center">
                <div className="w-10 h-10 rounded-full bg-primary-500/20 flex items-center justify-center mx-auto mb-3">
                  <span className="text-primary-400 font-bold">1</span>
                </div>
                <h4 className="font-medium text-white mb-1">Enroll</h4>
                <p className="text-sm text-dark-300">Provide your behavioral biometrics through a quick enrollment process</p>
              </div>
              <div className="text-center">
                <div className="w-10 h-10 rounded-full bg-primary-500/20 flex items-center justify-center mx-auto mb-3">
                  <span className="text-primary-400 font-bold">2</span>
                </div>
                <h4 className="font-medium text-white mb-1">Monitor</h4>
                <p className="text-sm text-dark-300">AI continuously analyzes your behavior in real-time</p>
              </div>
              <div className="text-center">
                <div className="w-10 h-10 rounded-full bg-primary-500/20 flex items-center justify-center mx-auto mb-3">
                  <span className="text-primary-400 font-bold">3</span>
                </div>
                <h4 className="font-medium text-white mb-1">Protect</h4>
                <p className="text-sm text-dark-300">Anomalies trigger instant alerts and identity verification</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default LandingPage;
