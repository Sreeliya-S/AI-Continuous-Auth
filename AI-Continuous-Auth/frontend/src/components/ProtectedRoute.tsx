import React, { ReactNode, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

interface ProtectedRouteProps {
  children: ReactNode;
  adminOnly?: boolean;
}

function ProtectedRoute({ children, adminOnly = false }: ProtectedRouteProps) {
  const navigate = useNavigate();
  const token = localStorage.getItem('token');
  const userStr = localStorage.getItem('user');
  const user = userStr ? JSON.parse(userStr) : null;

  useEffect(() => {
    if (!token) {
      navigate('/login', { replace: true });
      return;
    }

    if (adminOnly && (!user || !user.is_admin)) {
      navigate('/dashboard', { replace: true });
      return;
    }
  }, [token, user, adminOnly, navigate]);

  if (!token) {
    return null;
  }

  if (adminOnly && (!user || !user.is_admin)) {
    return null;
  }

  return <>{children}</>;
}

export default ProtectedRoute;
