import { useEffect, useMemo, useState } from 'react';
import { attachReadings } from './attachReadings';

export function useLatestReadings(records, request) {
  const [batch, setBatch] = useState(null);
  const [message, setMessage] = useState('Loading simulated server readings…');
  useEffect(() => {
    let active = true;
    let timer;
    async function poll() {
      let delay = 5000;
      try {
        const next = await request('/readings/latest');
        if (!active) return;
        if (!next?.simulated || !Array.isArray(next.readings) || !Number.isFinite(Date.parse(next.sampledAt))) {
          throw new Error('Invalid sample.');
        }
        setBatch(current => current?.sampledAt === next.sampledAt ? current : next);
        setMessage(next.rejected ? 'Some simulated readings failed validation.' : '');
        delay = Math.max(5000, Math.min(30000, next.intervalMs / 2));
      } catch {
        if (!active) return;
        setBatch(null);
        setMessage('Server readings unavailable. Retrying automatically…');
      }
      timer = setTimeout(poll, delay);
    }
    void poll();
    return () => { active = false; clearTimeout(timer); };
  }, [request]);
  const stations = useMemo(() => attachReadings(records, batch), [records, batch]);
  return { stations, message };
}
