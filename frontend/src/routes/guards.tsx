import { Navigate, useLocation } from 'react-router-dom';
import { ReactNode } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Spinner } from '../components/ui';

/** Allow only authenticated users (any role). */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <LoadingScreen />;
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  return <>{children}</>;
}

/** Allow only customers (visitor/customer roles) — not admin/agent. */
export function RequireCustomer({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <LoadingScreen />;
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  if (user.role === 'admin' || user.role === 'superadmin')
    return <Navigate to="/admin/dashboard" replace />;
  if (user.role === 'agent') return <Navigate to="/check-in/dashboard" replace />;
  return <>{children}</>;
}

/** Allow only admin/superadmin. */
export function RequireAdmin({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!user) return <Navigate to="/admin/login" replace />;
  if (user.role !== 'admin' && user.role !== 'superadmin')
    return <Navigate to="/admin/login" replace />;
  return <>{children}</>;
}

/** Allow only agents. */
export function RequireAgent({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!user) return <Navigate to="/check-in/login" replace />;
  if (user.role !== 'agent') return <Navigate to="/check-in/login" replace />;
  return <>{children}</>;
}

/** Redirect authenticated users away from login/register pages. */
export function PublicOnly({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (user) {
    if (user.role === 'admin' || user.role === 'superadmin')
      return <Navigate to="/admin/dashboard" replace />;
    if (user.role === 'agent') return <Navigate to="/check-in/dashboard" replace />;
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
}

export function LoadingScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-ink-50">
      <Spinner size={36} />
    </div>
  );
}
