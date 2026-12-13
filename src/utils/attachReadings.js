// Only combine values from the same server batch and current sensor IDs.
export function attachReadings(stations, batch) {
  if (!stations || !batch) return stations;
  const ts = Date.parse(batch.sampledAt);
  const bySensor = new Map(batch.readings.map(row => [row.sensorId, row]));
  return stations.map(station => {
    if (station.status !== 'active') return station;
    const values = {};
    for (const sensor of station.sensors) {
      const row = bySensor.get(sensor.id);
      if (sensor.enabled && row?.stationId === station.id && row.group === sensor.group) {
        Object.assign(values, row.values);
      }
    }
    return Object.keys(values).length ? { ...station, latest: { ...values, ts } } : station;
  });
}
