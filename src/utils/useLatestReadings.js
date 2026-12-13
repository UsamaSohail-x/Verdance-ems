import { useEffect, useMemo, useState } from 'react';
import { attachReadings } from './attachReadings';
import { apiOrigin } from '../services/api';
import { connectReadings } from '../services/readingStream';

const messages = {
  connecting: 'Connecting to the simulated reading stream…',
  reconnecting: 'WebSocket disconnected. Reconnecting automatically…',
  waiting: 'WebSocket connected. Waiting for a stored sample…',
};

export function useLatestReadings(records, token, expireSession, onAlertsChanged) {
  const [batch, setBatch] = useState(null);
  const [streamStatus, setStreamStatus] = useState('connecting');

  useEffect(() => {
    if (!token) return;
    return connectReadings(apiOrigin, token, {
      onStatus(status) {
        setBatch(null);
        setStreamStatus(status);
      },
      onBatch(next) {
        setBatch(next);
        setStreamStatus('live');
      },
      onExpired: expireSession,
      onAlertsChanged,
    });
  }, [token, expireSession, onAlertsChanged]);

  const stations = useMemo(() => attachReadings(records, batch), [records, batch]);
  const message = messages[streamStatus] || (batch?.rejected ? 'Some simulated readings failed validation.' : '');
  return { stations, message, streamStatus, sampledAt: batch?.sampledAt };
}
