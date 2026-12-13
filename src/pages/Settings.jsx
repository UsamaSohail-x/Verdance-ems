import AlertRules from '../components/AlertRules';
import { useState } from 'react';
import { NavLink, useParams } from 'react-router-dom';
import { Bell, Monitor, Shield, UserRound, Building2 } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import Toggle from '../components/Toggle';
import Segmented from '../components/Segmented';
import Dropdown from '../components/Dropdown';
import StatusBadge from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { RANGE_PRESETS } from '../data/environmentalData';
import { initials } from '../utils/format';
import { useDocumentTitle } from '../utils/hooks';

const TABS = [
  { id: 'profile', label: 'Profile', icon: UserRound },
  { id: 'account', label: 'Account', icon: Building2 },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'display', label: 'Display', icon: Monitor },
  { id: 'security', label: 'Security', icon: Shield },
];


function Section({ title, description, children, footer }) {
  return (
    <section className="card">
      <header className="border-b border-line px-5 py-4">
        <h2 className="card-title">{title}</h2>
        {description && <p className="card-sub mt-0.5">{description}</p>}
      </header>
      <div className="px-5 py-4">{children}</div>
      {footer && <div className="flex justify-end gap-2 border-t border-line bg-sage-mist/40 px-5 py-3">{footer}</div>}
    </section>
  );
}

function ProfileTab() {
  const { user, updateProfile } = useAuth();
  const { notify } = useApp();
  const [form, setForm] = useState({ name: user.name, email: user.email, phone: user.phone ?? '', organisation: user.organisation ?? '', bio: user.bio ?? '' });
  const [errors, setErrors] = useState({});
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const dirty = Object.keys(form).some((k) => (user[k] ?? '') !== form[k]);

  const [saving, setSaving] = useState(false);
  const save = async (e) => {
    e.preventDefault();
    const errs = {};
    if (form.name.trim().length < 2) errs.name = 'Enter your full name.';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) errs.email = 'Enter a valid email address.';
    if (form.phone && !/^[+\d][\d\s()-]{6,}$/.test(form.phone)) errs.phone = 'Enter a valid phone number.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    const result = await updateProfile({
      name: form.name, phone: form.phone, organisation: form.organisation, bio: form.bio,
    });
    setSaving(false);
    if (!result.ok) return notify(result.error, 'critical');
    setForm(current => Object.fromEntries(Object.entries(current).map(([k, v]) => [k, v.trim()])));
    notify('Profile saved.');
  };

  return (
    <form onSubmit={save} noValidate>
      <Section
        title="Profile information"
        description="Your name appears in the sidebar and reports. Your sign-in email is read-only."
        footer={
          <>
            <button type="button" className="btn-secondary" disabled={!dirty || saving} onClick={() => setForm({ name: user.name, email: user.email, phone: user.phone ?? '', organisation: user.organisation ?? '', bio: user.bio ?? '' })}>Discard</button>
            <button type="submit" className="btn-primary" disabled={!dirty || saving}>Save profile</button>
          </>
        }
      >
        <div className="mb-5 flex items-center gap-4">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-forest font-display text-[20px] font-semibold text-white">{initials(form.name)}</span>
          <div>
            <p className="font-display text-[15px] font-semibold">{form.name || 'Your name'}</p>
            <p className="text-[12.5px] text-ink-muted">{user.role}</p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {[
            ['name', 'Full name', 'name'],
            ['email', 'Email address', 'email'],
            ['phone', 'Phone (optional)', 'tel'],
            ['organisation', 'Organisation', 'organization'],
          ].map(([k, label, ac]) => (
            <div key={k}>
              <label htmlFor={`p-${k}`} className="label">{label}</label>
              <input readOnly={k === "email"} disabled={saving} id={`p-${k}`} className={`input ${errors[k] ? 'input-error' : ''}`} value={form[k]} onChange={set(k)} autoComplete={ac} aria-invalid={Boolean(errors[k])} />
              {errors[k] && <p className="field-error">{errors[k]}</p>}
            </div>
          ))}
          <div className="sm:col-span-2">
            <label htmlFor="p-bio" className="label">Notes about your work</label>
            <textarea disabled={saving} id="p-bio" rows={3} className="input h-auto py-2" value={form.bio} onChange={set('bio')} maxLength={280} placeholder="e.g. Responsible for the Salford water sondes" />
            <p className="mt-1 text-right text-[11.5px] text-ink-muted">{form.bio.length}/280</p>
          </div>
        </div>
      </Section>
    </form>
  );
}

function AccountTab() {
  const { user } = useAuth();
  return (
    <div className="space-y-4">
      <Section title="Role and access" description="Roles are managed by an authorised operator.">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="label">Current role</p>
            <p className="text-sm font-semibold text-forest">{user.role}</p>
          </div>
          <div>
            <p className="label">Permissions</p>
            <ul className="space-y-1.5 text-[13px] text-ink-soft">
              <li className="flex items-center gap-2"><StatusBadge tone="good">Allowed</StatusBadge> View dashboards and reports</li>
              <li className="flex items-center gap-2"><StatusBadge tone="good">Allowed</StatusBadge> Export data</li>
              <li className="flex items-center gap-2">
                {user.role === 'Environmental Administrator' ? <StatusBadge tone="good">Allowed</StatusBadge> : <StatusBadge tone="neutral">No access</StatusBadge>} Manage monitoring stations
              </li>
            </ul>
          </div>
        </div>
      </Section>
      <Section title="Workspace">
        <dl className="grid gap-4 text-[13px] sm:grid-cols-3">
          <div><dt className="text-ink-muted">Organisation</dt><dd className="font-medium">{user.organisation || 'Not set'}</dd></div>
          <div><dt className="text-ink-muted">Plan</dt><dd className="font-medium">University prototype</dd></div>
          <div><dt className="text-ink-muted">Data source</dt><dd className="font-medium">Server simulation stored in MongoDB (UTC)</dd></div>
        </dl>
      </Section>
    </div>
  );
}

function NotificationsTab() {
  const { settings, updateSettings, notify } = useApp();
  return (
    <div className="space-y-4">
      <Section title="Shared alert rules" description="Enabled rules check each new simulated sample. These demonstration thresholds are not official safety standards.">
        <AlertRules />
      </Section>
      <Section title="Delivery channels" description="Only simulated in-app alerts are available. Email, SMS and scheduled digests are disabled." />
      <Section title="Display thresholds" description="These personal settings affect local reports and charts. They do not generate shared alerts.">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="n-aqi" className="label">AQI display threshold</label>
            <input id="n-aqi" type="number" min={50} max={300} step={10} className="input" value={settings.aqiThreshold} onChange={(e) => updateSettings({ aqiThreshold: Math.min(300, Math.max(50, Number(e.target.value) || 50)) })} />
          </div>
          <div>
            <label htmlFor="n-noise" className="label">Noise threshold (dB(A))</label>
            <input id="n-noise" type="number" min={50} max={90} className="input" value={settings.noiseThreshold} onChange={(e) => updateSettings({ noiseThreshold: Math.min(90, Math.max(50, Number(e.target.value) || 50)) })} />
          </div>
        </div>
        <p className="mt-3 text-[12px] text-ink-muted">Changes save automatically. Thresholds feed the noise page and the report exceedance counts.</p>
        <button type="button" className="btn-secondary btn-sm mt-3" onClick={() => notify('Test notification: this is how an in-app alert appears.', 'info')}>Send test notification</button>
      </Section>
    </div>
  );
}

function DisplayTab() {
  const { settings, updateSettings } = useApp();
  return (
    <div className="space-y-4">
      <Section title="Units and defaults">
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <p className="label">Temperature unit</p>
            <Segmented value={settings.tempUnit} onChange={(v) => updateSettings({ tempUnit: v })} options={[{ value: 'C', label: 'Celsius (°C)' }, { value: 'F', label: 'Fahrenheit (°F)' }]} label="Temperature unit" />
            <p className="mt-1.5 text-[12px] text-ink-muted">Applies to temperature displays. Downloads keep the original measurement units.</p>
          </div>
          <div>
            <p className="label">Default date range</p>
            <Dropdown value={settings.defaultRange} onChange={(v) => updateSettings({ defaultRange: v })} options={RANGE_PRESETS.map((p) => ({ value: p.id, label: p.label }))} />
            <p className="mt-1.5 text-[12px] text-ink-muted">Used when you next sign in.</p>
          </div>
        </div>
        <div className="mt-4 divide-y divide-line border-t border-line">
          <Toggle id="d-compact" label="Compact sidebar" description="Show icons only in the navigation on large screens." checked={settings.compactSidebar} onChange={(v) => updateSettings({ compactSidebar: v })} />
        </div>
      </Section>
    </div>
  );
}

function SecurityTab() {
  const { logout } = useAuth();
  return (
    <Section title="Account security" description="This session expires after 15 minutes. Reloading clears your local sign-in.">
      <p className="mb-4 text-sm text-ink-soft">Password changes, email recovery and two-factor authentication are unavailable in this version.</p>
      <button type="button" className="btn-secondary" onClick={logout}>Sign out on all devices</button>
    </Section>
  );
}

export default function Settings() {
  useDocumentTitle('Settings');
  const { tab = 'profile' } = useParams();
  const active = TABS.find((t) => t.id === tab) ?? TABS[0];
  const Panel = { profile: ProfileTab, account: AccountTab, notifications: NotificationsTab, display: DisplayTab, security: SecurityTab }[active.id];

  return (
    <div>
      <PageHeader title="Settings" description="Manage your profile, alert preferences, display options and account security." />
      <div className="grid gap-5 lg:grid-cols-[220px_1fr]">
        <nav aria-label="Settings sections" className="flex gap-1 overflow-x-auto lg:flex-col">
          {TABS.map((t) => (
            <NavLink
              key={t.id}
              to={`/settings/${t.id}`}
              className={() => `flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-[13.5px] font-medium ${active.id === t.id ? 'bg-white text-forest shadow-card ring-1 ring-line' : 'text-ink-soft hover:bg-white/70'}`}
            >
              <t.icon size={16} />
              {t.label}
            </NavLink>
          ))}
        </nav>
        <div className="min-w-0">
          <Panel />
        </div>
      </div>
    </div>
  );
}
