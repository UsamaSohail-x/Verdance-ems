import { createContext, useContext, useEffect, useState } from 'react';
import { accountRequest } from '../services/api';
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
      const next = await accountRequest(path, { method: 'POST', body });
      setNotice('');
      setSession(next);
      return { ok: true };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  }

  async function updateProfile(body) {
    try {
      const user = await accountRequest('/me', { method: 'PATCH', token: session.token, body });
      setSession(current => current?.token === session.token ? { ...current, user } : current);
      return { ok: true };
    } catch (error) {
      if (error.status === 401) {
        setSession(current => current?.token === session.token ? null : current);
        setNotice('Please sign in again.');
      }
      return { ok: false, error: error.message };
    }
  }

  async function logout() {
    const token = session?.token;
    setSession(null);
    setNotice('');
    if (!token) return;
    try {
      await accountRequest('/auth/logout', { method: 'POST', token });
    } catch {
      setNotice('Signed out here. Sign-out on other devices could not be confirmed.');
    }
  }

  const value = {
    user: session?.user ?? null, notice, logout, updateProfile,
    login: (email, password) => signIn('/auth/login', { email, password }),
    register: ({ name, email, password, organisation }) =>
      signIn('/auth/register', { name, email, password, organisation }),
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
