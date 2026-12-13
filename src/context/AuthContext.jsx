import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../services/api';
import { remove } from '../utils/storage';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    // Never read or migrate the prototype's stored credentials.
    remove('verdance.accounts');
    remove('verdance.session');
  }, []);

  useEffect(() => {
    if (!session) return;
    const expire = () => {
      setSession(null);
      setNotice('Your session expired. Please sign in again.');
    };
    const timer = setTimeout(expire, Math.max(0, session.expiresAt - Date.now()));
    return () => clearTimeout(timer);
  }, [session]);

  async function signIn(path, body) {
    try {
      const next = await apiRequest(path, { method: 'POST', body });
      setNotice('');
      setSession(next);
      return { ok: true };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  }

  const token = session?.token;
  const expireSession = useCallback(() => {
    setSession(current => current?.token === token ? null : current);
    setNotice('Please sign in again.');
  }, [token]);

  const request = useCallback(async (path, options = {}) => {
    try {
      return await apiRequest(path, { ...options, token });
    } catch (error) {
      if (error.status === 401) expireSession();
      throw error;
    }
  }, [token, expireSession]);

  async function updateProfile(body) {
    try {
      const user = await request('/me', { method: 'PATCH', body });
      setSession(current => current?.token === token ? { ...current, user } : current);
      return { ok: true };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  }

  async function logout() {
    setSession(null);
    setNotice('');
    if (!token) return;
    try {
      await apiRequest('/auth/logout', { method: 'POST', token });
    } catch {
      setNotice('Signed out here. Sign-out on other devices could not be confirmed.');
    }
  }

  const value = {
    user: session?.user ?? null, notice, logout, updateProfile, request, token, expireSession,
    login: (email, password) => signIn('/auth/login', { email, password }),
    register: ({ name, email, password, organisation }) =>
      signIn('/auth/register', { name, email, password, organisation }),
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
