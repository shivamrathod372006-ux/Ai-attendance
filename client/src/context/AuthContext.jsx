import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { apiRequest, getToken, setToken } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [admin, setAdmin] = useState(null);
  const [loading, setLoading] = useState(true);
  const [health, setHealth] = useState({ ok: false, checked: false, database: 'ai_attendance', error: null });

  const checkHealth = useCallback(async () => {
    try {
      const res = await fetch('/api/health');
      const data = await res.json();
      setHealth({ ...data, checked: true });
      return data;
    } catch (err) {
      const next = { ok: false, checked: true, database: 'ai_attendance', error: err.message };
      setHealth(next);
      return next;
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    async function bootstrap() {
      await checkHealth();
      const token = getToken();
      if (token) {
        try {
          const data = await apiRequest('/api/auth/me');
          if (mounted) setAdmin(data.admin);
        } catch {
          setToken(null);
          if (mounted) setAdmin(null);
        }
      }
      if (mounted) setLoading(false);
    }
    bootstrap();
    return () => {
      mounted = false;
    };
  }, [checkHealth]);

  const login = async (username, password) => {
    const data = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    setToken(data.token);
    setAdmin(data.admin);
    return data.admin;
  };

  const logout = () => {
    setToken(null);
    setAdmin(null);
  };

  return (
    <AuthContext.Provider value={{ admin, loading, health, checkHealth, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
