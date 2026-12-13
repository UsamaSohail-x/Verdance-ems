import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { stations as seedStations } from '../data/monitoringStations';
import { initialAlerts } from '../data/alerts';
import { load, save } from '../utils/storage';
import { fmtNum, toFahrenheit } from '../utils/format';

const AppContext = createContext(null);

const DEFAULT_SETTINGS = {
  tempUnit: 'C',
  compactSidebar: false,
  aqiThreshold: 100,
  noiseThreshold: 70,
  defaultRange: '7d',
};

export function AppProvider({ children, userId }) {
  const key = (name) => `verdance.${userId}.${name}`;
  const [settings, setSettings] = useState(() => ({ ...DEFAULT_SETTINGS, ...load(key('settings'), {}) }));
  const [range, setRange] = useState(() => ({ preset: settings.defaultRange || '7d' }));
  const [stations, setStations] = useState(() => load(key('stations'), null) ?? seedStations);
  const [alerts, setAlerts] = useState(() => {
    const readIds = load(key('alertsRead'), null);
    const list = initialAlerts();
    if (!readIds) return list;
    return list.map((a) => ({ ...a, read: readIds[a.id] ?? a.read }));
  });
  const [toasts, setToasts] = useState([]);

  useEffect(() => save(key('settings'), settings), [settings]);
  useEffect(() => save(key('stations'), stations), [stations]);
  useEffect(() => {
    save(key('alertsRead'), Object.fromEntries(alerts.map((a) => [a.id, a.read])));
  }, [alerts]);

  const notify = useCallback((message, tone = 'good') => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t, { id, message, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3600);
  }, []);

  const dismissToast = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const updateSettings = useCallback((patch) => setSettings((s) => ({ ...s, ...patch })), []);

  const setAlertRead = useCallback((id, read) => {
    setAlerts((list) => list.map((a) => (a.id === id ? { ...a, read } : a)));
  }, []);

  const markAllRead = useCallback((ids) => {
    const set = ids ? new Set(ids) : null;
    setAlerts((list) => list.map((a) => (!set || set.has(a.id) ? { ...a, read: true } : a)));
  }, []);

  const dismissAlert = useCallback((id) => setAlerts((list) => list.filter((a) => a.id !== id)), []);

  const upsertStation = useCallback((station) => {
    setStations((list) => {
      const i = list.findIndex((s) => s.id === station.id);
      if (i === -1) return [...list, station];
      const next = [...list];
      next[i] = { ...list[i], ...station };
      return next;
    });
  }, []);

  const removeStation = useCallback((id) => setStations((list) => list.filter((s) => s.id !== id)), []);

  // Temperature helpers that respect the user's unit preference.
  const temp = useMemo(() => {
    const f = settings.tempUnit === 'F';
    return {
      unit: f ? '°F' : '°C',
      convert: (c) => (c == null ? null : f ? toFahrenheit(c) : c),
      delta: (c) => (c == null ? null : f ? c * 1.8 : c),
      format: (c, d = 1) => (c == null ? '–' : `${fmtNum(f ? toFahrenheit(c) : c, d)}`),
    };
  }, [settings.tempUnit]);

  const unreadCount = alerts.filter((a) => !a.read).length;

  const value = useMemo(
    () => ({
      settings,
      updateSettings,
      range,
      setRange,
      stations,
      upsertStation,
      removeStation,
      alerts,
      unreadCount,
      setAlertRead,
      markAllRead,
      dismissAlert,
      toasts,
      notify,
      dismissToast,
      temp,
    }),
    [settings, updateSettings, range, stations, upsertStation, removeStation, alerts, unreadCount, setAlertRead, markAllRead, dismissAlert, toasts, notify, dismissToast, temp],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  return useContext(AppContext);
}
