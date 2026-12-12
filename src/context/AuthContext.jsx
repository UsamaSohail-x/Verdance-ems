import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { load, loadSession, remove, save, saveSession } from '../utils/storage';

// Demo authentication only. Credentials are checked for format in the
// browser and a profile is kept in local storage. Nothing is sent to a
// server, and this must be replaced by a real identity provider before any
// production use.

const KEY = 'verdance.session';
const ACCOUNTS = 'verdance.accounts';

export const DEMO_ACCOUNT = {
  email: 'demo@verdance.app',
  password: 'monitor2026',
  name: 'Alex Morgan',
  role: 'Environmental Administrator',
  organisation: 'Greater Manchester Air & Water Unit (demo)',
};

const AuthContext = createContext(null);

function readSession() {
  return load(KEY, null) ?? loadSession(KEY, null);
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readSession);

  const persist = useCallback((profile, remember) => {
    remove(KEY);
    if (remember) save(KEY, profile);
    else saveSession(KEY, profile);
    setUser(profile);
  }, []);

  const login = useCallback(
    (email, password, remember) => {
      const normalized = email.trim().toLowerCase();
      const accounts = load(ACCOUNTS, {});
      if (normalized === DEMO_ACCOUNT.email) {
        if (password !== DEMO_ACCOUNT.password) return { ok: false, error: 'That password does not match the demo account.' };
        const { password: _pw, ...profile } = DEMO_ACCOUNT;
        persist({ ...profile, ...(accounts[normalized]?.profile ?? {}) }, remember);
        return { ok: true };
      }
      const account = accounts[normalized];
      if (!account) return { ok: false, error: 'No demo account uses that email. Register first or use the demo credentials.' };
      if (account.password !== password) return { ok: false, error: 'Incorrect password for this demo account.' };
      persist(account.profile, remember);
      return { ok: true };
    },
    [persist],
  );

  const register = useCallback(
    ({ name, email, password, role, organisation }) => {
      const normalized = email.trim().toLowerCase();
      const accounts = load(ACCOUNTS, {});
      if (accounts[normalized] || normalized === DEMO_ACCOUNT.email) {
        return { ok: false, error: 'An account with this email already exists in this browser.' };
      }
      const profile = { name: name.trim(), email: normalized, role, organisation: organisation.trim() };
      // Stored in plain text in this browser only. Acceptable for a demo,
      // never for real credentials.
      accounts[normalized] = { password, profile };
      save(ACCOUNTS, accounts);
      persist(profile, true);
      return { ok: true };
    },
    [persist],
  );

  const updateProfile = useCallback((patch) => {
    setUser((prev) => {
      const next = { ...prev, ...patch };
      const remembered = load(KEY, null);
      if (remembered) save(KEY, next);
      else saveSession(KEY, next);
      const accounts = load(ACCOUNTS, {});
      const existing = accounts[prev.email] ?? {};
      accounts[prev.email] = { ...existing, profile: { ...(existing.profile ?? {}), ...next } };
      save(ACCOUNTS, accounts);
      return next;
    });
  }, []);

  const logout = useCallback(() => {
    remove(KEY);
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, login, register, logout, updateProfile }), [user, login, register, logout, updateProfile]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
