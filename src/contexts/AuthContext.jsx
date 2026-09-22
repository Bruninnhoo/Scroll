import { createContext, useContext, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const token = localStorage.getItem('scrollforge_token');
    if (token) {
      api
        .get('/users/me')
        .then((res) => setUser(res.data))
        .catch(() => localStorage.removeItem('scrollforge_token'))
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => {
      setUser(null);
      navigate('/login', { replace: true });
    };
    window.addEventListener('scrollforge:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('scrollforge:unauthorized', handleUnauthorized);
  }, [navigate]);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    localStorage.setItem('scrollforge_token', res.data.token);
    setUser(res.data.user);
    return res.data;
  };

  const register = async ({ invite_code, ...userData }) => {
    const res = await api.post('/users', { user: userData, invite_code });
    localStorage.setItem('scrollforge_token', res.data.token);
    setUser(res.data.user);
    return res.data;
  };

  const logout = () => {
    localStorage.removeItem('scrollforge_token');
    setUser(null);
  };

  const updateProfile = async (userData) => {
    const res = await api.patch('/users/me', { user: userData });
    setUser(res.data);
    return res.data;
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, updateProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
