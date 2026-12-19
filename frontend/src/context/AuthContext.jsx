/**
 * Authentication Context (Module 1)
 * Manages JWT token persistence, login, register, logout, and profile refreshes.
 */
import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import api from '../api/client';

const AuthContext = createContext(null);

export const INTEREST_OPTIONS = [
  'AI / Machine Learning',
  'Web & Mobile Development',
  'IoT & Embedded Systems',
  'Cybersecurity',
  'Cloud & DevOps',
  'FinTech',
  'HealthTech',
  'EdTech',
  'CleanTech & Sustainability',
  'Robotics & Automation',
  'Data Science & Analytics',
  'AR / VR & Spatial Computing',
  'Blockchain & Web3',
  'Biotechnology',
];

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem('sparksphere_token'));
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(() => {
    localStorage.removeItem('sparksphere_token');
    setToken(null);
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const stored = localStorage.getItem('sparksphere_token');
    if (!stored) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user);
      setToken(stored);
    } catch (_err) {
      clearSession();
    } finally {
      setLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    refreshUser();
    const handleExpired = () => clearSession();
    window.addEventListener('sparksphere:auth-expired', handleExpired);
    return () => window.removeEventListener('sparksphere:auth-expired', handleExpired);
  }, [refreshUser, clearSession]);

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    localStorage.setItem('sparksphere_token', data.token);
    setToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const adminLogin = async (email, password) => {
    const { data } = await api.post('/auth/admin/login', { email, password });
    localStorage.setItem('sparksphere_token', data.token);
    setToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    localStorage.setItem('sparksphere_token', data.token);
    setToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const logout = async () => {
    try {
      if (token) await api.post('/auth/logout');
    } catch (_err) {
      // Proceed clearing local state regardless
    } finally {
      clearSession();
    }
  };

  const updateProfile = async (updates) => {
    const { data } = await api.put('/auth/profile', updates);
    setUser(data.user);
    return data.user;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(user),
        login,
        adminLogin,
        register,
        logout,
        updateProfile,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
