import { measurements } from './formulas.js';
import { metrics } from './metrics.js';

export function intervalMs(env) {
  const seconds = Number(env.SIMULATION_INTERVAL_SECONDS ?? 30);
  if (!Number.isInteger(seconds) || seconds < 10 || seconds > 3600) {
    throw new Error('SIMULATION_INTERVAL_SECONDS must be an integer from 10 to 3600.');
  }
  return seconds * 1000;
}

export function validValues(group, values) {
  if (!Object.hasOwn(metrics, group) || !values || typeof values !== 'object') return false;
  const fields = Object.entries(metrics[group]);
  return fields.length === Object.keys(values).length && fields.every(([name, [min, max]]) => {
    const value = values[name];
    return Number.isFinite(value) && value >= min && value <= max;
  });
}

// A single capture time applies to every sensor in a batch. Only the seed
// is rounded to a time slot, so a sample never predates the sensor's creation.
export function sampleNetwork(stations, now, interval) {
  const sampledAt = new Date(now).toISOString();
  const slot = Math.floor(now / interval) * interval;
  const readings = [];
  let rejected = 0;
  for (const station of stations) {
    if (station.status !== 'active' || station.installed > sampledAt.slice(0, 10)) continue;
    for (const sensor of station.sensors) {
      if (!sensor.enabled || Date.parse(sensor.createdAt) > now) continue;
      if (!sensor.id || sensor.stationId !== station.id || !Object.hasOwn(metrics, sensor.group)) {
        rejected++;
        continue;
      }
      const values = measurements(station, sensor, slot);
      if (!validValues(sensor.group, values)) {
        rejected++;
        continue;
      }
      readings.push({ stationId: station.id, sensorId: sensor.id, group: sensor.group, values });
    }
  }
  return { simulated: true, sampledAt, intervalMs: interval, readings, rejected };
}

export function createSimulator({
  loadStations, interval, persist = batch => batch, publish = () => {}, now = Date.now, warn = console.warn,
}) {
  let timer;
  let pending;
  let snapshot = null;
  let running = false;

  async function capture() {
    try {
      const stations = await loadStations();
      const batch = sampleNetwork(stations, now(), interval);
      if (batch.rejected) warn('Invalid simulated readings skipped: ' + batch.rejected);
      // Wait for storage before publishing any sample to a client.
      snapshot = await persist(batch);
    } catch {
      snapshot = null;
      warn('Simulation unavailable. Retrying on the next interval.');
    }
    // Broadcast only after the transaction has completed. Delivery errors
    // must never roll back a saved sample or start another capture.
    try {
      await publish(snapshot);
    } catch {
      warn('Live update unavailable. Retrying on the next interval.');
    }
  }

  function tick() {
    if (!pending) {
      pending = capture().finally(() => { pending = null; });
    }
    return pending;
  }

  return {
    tick,
    start() {
      if (running) return;
      running = true;
      void tick();
      timer = setInterval(tick, interval);
      timer.unref();
    },
    async stop() {
      running = false;
      clearInterval(timer);
      await pending;
      snapshot = null;
    },
    latest() {
      if (!snapshot || now() - Date.parse(snapshot.sampledAt) > 2 * interval) return null;
      return snapshot;
    },
  };
}
