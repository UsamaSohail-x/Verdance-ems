import { BarChart3, Bell, Droplets, LayoutDashboard, MapPin, Settings, Thermometer, AudioLines, Wind } from 'lucide-react';

export const NAV_SECTIONS = [
  {
    title: 'Monitoring',
    items: [
      { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
      { to: '/air-quality', label: 'Air Quality', icon: Wind },
      { to: '/water-quality', label: 'Water Quality', icon: Droplets },
      { to: '/temperature-humidity', label: 'Temperature & Humidity', icon: Thermometer },
      { to: '/noise', label: 'Noise Monitoring', icon: AudioLines },
    ],
  },
  {
    title: 'Operations',
    items: [
      { to: '/locations', label: 'Monitoring Locations', icon: MapPin },
      { to: '/alerts', label: 'Alerts & Notifications', icon: Bell, badge: 'alerts' },
      { to: '/reports', label: 'Reports & Analytics', icon: BarChart3 },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];

export const ALL_PAGES = NAV_SECTIONS.flatMap((s) => s.items.map((i) => ({ ...i, section: s.title })));

export function pageForPath(pathname) {
  if (pathname === '/') return ALL_PAGES[0];
  return ALL_PAGES.find((p) => p.to !== '/' && pathname.startsWith(p.to));
}
