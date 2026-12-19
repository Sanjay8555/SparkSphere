/**
 * SparkSphere React Router Root Application
 */
import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';

import LoginPage from './pages/LoginPage';
import AdminLoginPage from './pages/AdminLoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import IdeasListPage from './pages/IdeasListPage';
import IdeaFormPage from './pages/IdeaFormPage';
import IdeaDetailPage from './pages/IdeaDetailPage';
import ExplorePage from './pages/ExplorePage';
import ProfilePage from './pages/ProfilePage';
import NotificationsPage from './pages/NotificationsPage';
import AdminPage from './pages/AdminPage';

function WithLayout({ children, roles }) {
  return (
    <ProtectedRoute allowedRoles={roles}>
      <Layout>{children}</Layout>
    </ProtectedRoute>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <SocketProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          <Route path="/dashboard" element={<WithLayout><DashboardPage /></WithLayout>} />
          <Route path="/ideas" element={<WithLayout><IdeasListPage /></WithLayout>} />
          <Route path="/ideas/new" element={<WithLayout><IdeaFormPage /></WithLayout>} />
          <Route path="/ideas/:id" element={<WithLayout><IdeaDetailPage /></WithLayout>} />
          <Route path="/ideas/:id/edit" element={<WithLayout><IdeaFormPage /></WithLayout>} />
          <Route path="/explore" element={<WithLayout><ExplorePage /></WithLayout>} />
          <Route path="/profile" element={<WithLayout><ProfilePage /></WithLayout>} />
          <Route path="/notifications" element={<WithLayout><NotificationsPage /></WithLayout>} />

          {/* Strictly Admin-Protected Route */}
          <Route path="/admin" element={<WithLayout roles={['admin']}><AdminPage /></WithLayout>} />

          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </SocketProvider>
    </AuthProvider>
  );
}
