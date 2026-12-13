import { io } from 'socket.io-client';

export function connectReadings(origin, token, { onStatus, onBatch, onExpired, onAlertsChanged }, createSocket = io) {
  const socket = createSocket(origin, {
    auth: { token },
    transports: ['websocket'],
    autoConnect: false,
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10000,
    timeout: 8000,
  });
  let retry;
  let stale;
  let closed = false;

  function stop() {
    closed = true;
    clearTimeout(retry);
    clearTimeout(stale);
    socket.removeAllListeners();
    socket.disconnect();
  }
  function expire() {
    stop();
    onExpired();
  }
  function disconnected() {
    clearTimeout(stale);
    onStatus('reconnecting');
    // Socket.IO retries transport failures automatically. A middleware
    // refusal during database startup requires a fresh connection attempt.
    if (!closed && !socket.active) {
      clearTimeout(retry);
      retry = setTimeout(() => socket.connect(), 4000);
    }
  }
  socket.on('connect', () => {
    clearTimeout(retry);
    onStatus('waiting');
    onAlertsChanged?.();
  });
  socket.on('connect_error', error => {
    if (error.message === 'Unauthorised') expire();
    else disconnected();
  });
  socket.on('disconnect', disconnected);
  socket.on('session:expired', expire);
  socket.on('alerts:changed', () => onAlertsChanged?.());
  socket.on('readings:unavailable', () => onStatus('waiting'));
  socket.on('readings:batch', batch => {
    if (batch?.simulated !== true || !Array.isArray(batch.readings) ||
        !Number.isFinite(Date.parse(batch.sampledAt)) || !Number.isFinite(batch.intervalMs)) return;
    clearTimeout(stale);
    stale = setTimeout(() => onStatus('waiting'), batch.intervalMs * 2 + 1000);
    onBatch(batch);
  });
  socket.connect();
  return stop;
}
