import { useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import { latestReading, lastUpdate } from '../data/environmentalData';
import { STATUS_META, PARAMETER_GROUPS } from '../data/monitoringStations';
import { aqiBand, noiseBand, wqiBand } from '../utils/metrics';
import { fmtNum, timeAgo } from '../utils/format';
import { useApp } from '../context/AppContext';

const GREY = '#9AA59E';

// Marker colour reflects the condition the station measures, so a water
// sonde and an air monitor at the same place can look different.
export function stationCondition(st) {
  if (st.status === 'offline') return { color: GREY, label: 'No data (offline)' };
  const r = latestReading(st);
  if (!r) return { color: GREY, label: 'No data' };
  if (r.aqi != null) {
    const b = aqiBand(r.aqi);
    return { color: b.color, label: `AQI ${r.aqi} · ${b.label}` };
  }
  if (r.wqi != null) {
    const b = wqiBand(r.wqi);
    return { color: b.color, label: `WQI ${r.wqi} · ${b.label}` };
  }
  if (r.noise != null) {
    const b = noiseBand(r.noise);
    return { color: b.color, label: `${fmtNum(r.noise, 1)} dB(A) · ${b.label}` };
  }
  return { color: '#2F7D59', label: 'Reporting' };
}

function markerIcon(st, selected) {
  const { color } = stationCondition(st);
  const shape = st.groups.includes('water') && !st.groups.includes('air') ? 'border-radius:4px;transform:rotate(45deg);' : 'border-radius:50%;';
  const ring = st.status === 'maintenance' ? `box-shadow:0 0 0 3px #fff,0 0 0 5px ${'#E4A23A'};` : 'box-shadow:0 0 0 3px #fff,0 2px 6px rgba(0,0,0,.35);';
  const size = selected ? 20 : 15;
  return L.divIcon({
    className: 'station-marker',
    html: `<span style="display:block;width:${size}px;height:${size}px;background:${color};${shape}${ring}${selected ? 'outline:2px solid #12392D;outline-offset:4px;' : ''}"></span>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2 - 4],
  });
}

export function FitBounds({ points, focus }) {
  const map = useMap();
  // New readings replace station objects. Move the map only when the target changes.
  const target = focus ? JSON.stringify([focus.lat, focus.lng]) : null;
  const bounds = focus ? null : JSON.stringify(points.map(p => [p.lat, p.lng]).sort());
  useEffect(() => {
    if (target) {
      map.flyTo(JSON.parse(target), Math.max(map.getZoom(), 13), { duration: 0.6 });
      return;
    }
    const positions = JSON.parse(bounds);
    if (positions.length) map.fitBounds(L.latLngBounds(positions), { padding: [28, 28], maxZoom: 13 });
  }, [map, bounds, target, focus?.id]);
  return null;
}

export default function MapView({ stations: list, selectedId, onSelect, height = 360, className = '' }) {
  const { temp } = useApp();
  const focus = useMemo(() => list.find((s) => s.id === selectedId), [list, selectedId]);

  return (
    <div className={`relative isolate overflow-hidden rounded-lg border border-line ${className}`} style={{ height }}>
      <MapContainer center={[53.47, -2.24]} zoom={10} scrollWheelZoom={false} className="h-full w-full" attributionControl>
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          maxZoom={19}
        />
        <FitBounds points={list} focus={focus} />
        {list.map((st) => {
          const r = latestReading(st);
          const cond = stationCondition(st);
          const updated = lastUpdate(st);
          return (
            <Marker
              key={st.id}
              position={[st.lat, st.lng]}
              icon={markerIcon(st, st.id === selectedId)}
              title={st.name}
              alt={`${st.name}, ${STATUS_META[st.status].label}`}
              eventHandlers={{ click: () => onSelect?.(st.id) }}
            >
              <Popup>
                <div className="min-w-[200px]">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">{st.id}</p>
                  <p className="font-display text-[14px] font-semibold text-ink">{st.name}</p>
                  <p className="text-[12px] text-ink-muted">{st.area}</p>
                  <div className="my-2 flex items-center gap-1.5 text-[12px]">
                    <span className="h-2 w-2 rounded-full" style={{ background: cond.color }} />
                    <span className="font-medium text-ink">{cond.label}</span>
                  </div>
                  <dl className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[12px]">
                    <dt className="text-ink-muted">Status</dt>
                    <dd className="text-right font-medium">{STATUS_META[st.status].label}</dd>
                    {r?.temp != null && (
                      <>
                        <dt className="text-ink-muted">Temperature</dt>
                        <dd className="text-right font-medium">
                          {temp.format(r.temp)} {temp.unit}
                        </dd>
                      </>
                    )}
                    {r?.pm25 != null && (
                      <>
                        <dt className="text-ink-muted">PM2.5</dt>
                        <dd className="text-right font-medium">{fmtNum(r.pm25, 1)} µg/m³</dd>
                      </>
                    )}
                    <dt className="text-ink-muted">Measures</dt>
                    <dd className="text-right font-medium">{st.groups.map((g) => PARAMETER_GROUPS[g].short).join(', ') || 'None enabled'}</dd>
                    <dt className="text-ink-muted">Last update</dt>
                    <dd className="text-right font-medium">{updated ? timeAgo(updated) : 'Never'}</dd>
                  </dl>
                  <Link to={`/locations/${st.id}`} className="mt-2.5 inline-block text-[12.5px] font-semibold !text-forest hover:underline">
                    View station details →
                  </Link>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
}

export function MapLegend() {
  const items = [
    ['#299764', 'Good'],
    ['#E4A23A', 'Moderate'],
    ['#E58B35', 'Elevated'],
    ['#D9534F', 'Poor'],
    [GREY, 'Offline'],
  ];
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11.5px] text-ink-muted">
      {items.map(([c, l]) => (
        <span key={l} className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full ring-2 ring-white" style={{ background: c, boxShadow: '0 0 0 1px #D2DAD4' }} />
          {l}
        </span>
      ))}
      <span className="flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rotate-45 rounded-[2px] bg-ink-muted" /> Water station
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-full bg-white ring-2 ring-moderate" /> Maintenance
      </span>
    </div>
  );
}
