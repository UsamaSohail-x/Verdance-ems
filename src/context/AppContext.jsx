import { useNetworkHistory } from '../utils/useNetworkHistory';
import { useLatestReadings } from '../utils/useLatestReadings';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthContext';
import { ErrorState, PageSkeleton } from '../components/Feedback';
import { useAlerts } from '../utils/useAlerts';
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
  const settingsKey = 'verdance.' + userId + '.settings';
  const [settings, setSettings] = useState(() => ({ ...DEFAULT_SETTINGS, ...load(settingsKey, {}) }));
  const [range, setRange] = useState(() => ({ preset: settings.defaultRange || '7d' }));
  const { request, token, expireSession } = useAuth();
  const [records, setStations] = useState(null);
  const [stationError, setStationError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    request('/stations').then(list => {
      if (active) setStations(list);
    }).catch(error => {
      if (active) setStationError(error.message);
    });
    return () => { active = false; };
  }, [request, attempt]);

  const [toasts, setToasts] = useState([]);

  useEffect(() => save(settingsKey, settings), [settingsKey, settings]);
  const notify = useCallback((message, tone = 'good') => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t, { id, message, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3600);
  }, []);

  const dismissToast = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const updateSettings = useCallback((patch) => setSettings((s) => ({ ...s, ...patch })), []);

  const { alerts, alertError, loadingAlerts, refreshAlerts, acknowledgeAlert, setAlertRead, markAllRead } =
    useAlerts(request, userId, notify);
  const { stations: live, message: readingMessage, streamStatus, sampledAt } =
    useLatestReadings(records, token, expireSession, refreshAlerts);
  const { stations, historyMessage, retryHistory } = useNetworkHistory(records, live, request, sampledAt);

  const refreshStations = useCallback(async () => {
    setStations(await request('/stations'));
  }, [request]);

  const saveStation = useCallback(async (id, fields, creating = false) => {
    const saved = creating
      ? await request('/stations', { method: 'POST', body: { id, ...fields } })
      : await request('/stations/' + id, { method: 'PATCH', body: fields });
    setStations(list => list.some(st => st.id === id)
      ? list.map(st => st.id === id ? saved : st)
      : [...list, saved]);
    return saved;
  }, [request]);

  const removeStation = useCallback(async id => {
    await request('/stations/' + id, { method: 'DELETE' });
    setStations(list => list.filter(st => st.id !== id));
  }, [request]);

  const changeSensor = useCallback(async (stationId, method, id, body) => {
    const saved = await request(id ? '/sensors/' + id : '/sensors', { method, body });
    setStations(list => list.map(st => {
      if (st.id !== stationId) return st;
      let sensors = st.sensors;
      if (method === 'POST') sensors = [...sensors, saved];
      if (method === 'PATCH') sensors = sensors.map(sensor => sensor.id === id ? saved : sensor);
      if (method === 'DELETE') sensors = sensors.filter(sensor => sensor.id !== id);
      const groups = sensors.filter(sensor => sensor.enabled).map(sensor => sensor.group);
      return { ...st, groups, sensors };
    }));
  }, [request]);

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
      historyMessage, retryHistory,
      readingMessage,
      streamStatus,
      refreshStations,
      saveStation,
      removeStation,
      changeSensor,
      alerts,
      unreadCount,
      setAlertRead,
      markAllRead,
      alertError,
      loadingAlerts,
      refreshAlerts,
      acknowledgeAlert,
      toasts,
      notify,
      dismissToast,
      temp,
    }),
    [settings, updateSettings, range, stations, historyMessage, retryHistory, readingMessage, streamStatus, refreshStations, saveStation, removeStation, changeSensor, alerts, unreadCount, setAlertRead, markAllRead, alertError, loadingAlerts, refreshAlerts, acknowledgeAlert, toasts, notify, dismissToast, temp],
  );

  if (stationError) {
    return <ErrorState title="Could not load monitoring stations" description={stationError}
      onRetry={() => { setStationError(''); setAttempt(n => n + 1); }} />;
  }
  if (!stations) return <PageSkeleton full />;
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  return useContext(AppContext);
}
