import React, { useEffect } from 'react';
import { Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import EnrollPage from './pages/EnrollPage';
import DashboardPage from './pages/DashboardPage';
import AdminPage from './pages/AdminPage';
import VerifyIdentityPage from './pages/VerifyIdentityPage';
import ThemeToggle from './components/ThemeToggle';
import { useTheme } from './context/ThemeContext';

// Pages where leaving the app must not pull the user away from what they're doing.
const STAY_ON_BACKGROUND = ['/enroll', '/verify-identity'];
const PUBLIC_PAGES = ['/login', '/register'];

function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const { theme } = useTheme();
  const pathRef = React.useRef(location.pathname);
  pathRef.current = location.pathname;

  useEffect(() => {
    if (!window.electronAPI?.onAppMinimized) return;
    return window.electronAPI.onAppMinimized(() => {
      if (!localStorage.getItem('token')) return;
      if (STAY_ON_BACKGROUND.includes(pathRef.current)) return;
      if (pathRef.current !== '/dashboard') navigate('/dashboard');
    });
  }, [navigate]);

  const toastSurface = theme === 'light' ? '#ffffff' : '#1e293b';

  return (
    <div className="min-h-screen bg-dark-900">
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: {
            background: toastSurface,
            color: theme === 'light' ? '#0f172a' : '#e2e8f0',
            border: theme === 'light' ? '1px solid rgba(15, 23, 42, 0.08)' : '1px solid rgba(148, 163, 184, 0.1)',
            boxShadow: theme === 'light' ? '0 8px 24px rgba(15, 23, 42, 0.08)' : undefined,
          },
          success: {
            iconTheme: {
              primary: '#22c55e',
              secondary: toastSurface,
            },
          },
          error: {
            iconTheme: {
              primary: '#ef4444',
              secondary: toastSurface,
            },
          },
        }}
      />
      {PUBLIC_PAGES.includes(location.pathname) && (
        <div className="fixed top-4 right-4 z-50 glass rounded-xl">
          <ThemeToggle />
        </div>
      )}
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route
          path="/enroll"
          element={
            <ProtectedRoute>
              <Layout>
                <EnrollPage />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Layout>
                <DashboardPage />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <ProtectedRoute adminOnly>
              <Layout>
                <AdminPage />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/verify-identity"
          element={
            <ProtectedRoute>
              <Layout>
                <VerifyIdentityPage />
              </Layout>
            </ProtectedRoute>
          }
        />
      </Routes>
    </div>
  );
}

export default App;
