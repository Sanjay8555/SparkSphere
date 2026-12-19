/**
 * Role-aware Protected Route Wrapper (Module 1)
 */
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LoadingState } from './UI';

export default function ProtectedRoute({ children, allowedRoles }) {
  const { user, loading, isAuthenticated } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
        <LoadingState label="Verifying your SparkSphere session..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    const isAdminOnly = allowedRoles && allowedRoles.length === 1 && allowedRoles[0] === 'admin';
    return <Navigate to={isAdminOnly ? '/admin/login' : '/login'} state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
