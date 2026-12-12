import { MapPin } from 'lucide-react';
import Dropdown from './Dropdown';
import { STATUS_META } from '../data/monitoringStations';

export default function StationFilter({ stations, value, onChange, allLabel = 'All stations' }) {
  const options = [
    { value: 'all', label: allLabel, hint: `${stations.length} stations, network average` },
    ...stations.map((s) => ({ value: s.id, label: s.name, hint: `${s.id} · ${STATUS_META[s.status].label}` })),
  ];
  return <Dropdown value={value} onChange={onChange} options={options} icon={MapPin} className="w-full sm:w-64" width="w-72" />;
}
