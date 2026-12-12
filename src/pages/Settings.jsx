import { useState } from 'react';
import { NavLink, useParams } from 'react-router-dom';
import { Bell, Laptop, Monitor, RotateCcw, Shield, Smartphone, UserRound, Building2 } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import Toggle from '../components/Toggle';
import Segmented from '../components/Segmented';
import Dropdown from '../components/Dropdown';
import PasswordInput, { StrengthMeter, passwordStrength } from '../components/PasswordInput';
import { ConfirmDialog } from '../components/Modal';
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

const ROLES = ['Environmental Administrator', 'Environmental Researcher', 'City Authority Officer', 'Public Viewer'];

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

  const save = (e) => {
    e.preventDefault();
    const errs = {};
    if (form.name.trim().length < 2) errs.name = 'Enter your full name.';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) errs.email = 'Enter a valid email address.';
    if (form.phone && !/^[+\d][\d\s()-]{6,}$/.test(form.phone)) errs.phone = 'Enter a valid phone number.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    updateProfile({ ...form, name: form.name.trim() });
    notify('Profile saved.');
  };

  return (
    <form onSubmit={save} noValidate>
      <Section
        title="Profile information"
        description="Shown in the sidebar, on reports and in alert assignments."
        footer={
          <>
            <button type="button" className="btn-secondary" disabled={!dirty} onClick={() => setForm({ name: user.name, email: user.email, phone: user.phone ?? '', organisation: user.organisation ?? '', bio: user.bio ?? '' })}>Discard</button>
            <button type="submit" className="btn-primary" disabled={!dirty}>Save profile</button>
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
            ['phone', 'Phone (for SMS alerts)', 'tel'],
            ['organisation', 'Organisation', 'organization'],
          ].map(([k, label, ac]) => (
            <div key={k}>
              <label htmlFor={`p-${k}`} className="label">{label}</label>
              <input id={`p-${k}`} className={`input ${errors[k] ? 'input-error' : ''}`} value={form[k]} onChange={set(k)} autoComplete={ac} aria-invalid={Boolean(errors[k])} />
              {errors[k] && <p className="field-error">{errors[k]}</p>}
            </div>
          ))}
          <div className="sm:col-span-2">
            <label htmlFor="p-bio" className="label">Notes about your work</label>
            <textarea id="p-bio" rows={3} className="input h-auto py-2" value={form.bio} onChange={set('bio')} maxLength={280} placeholder="e.g. Responsible for the Salford water sondes" />
            <p className="mt-1 text-right text-[11.5px] text-ink-muted">{form.bio.length}/280</p>
          </div>
        </div>
      </Section>
    </form>
  );
}

function AccountTab() {
  const { user, updateProfile } = useAuth();
  const { notify } = useApp();
  return (
    <div className="space-y-4">
      <Section title="Role and access" description="Your role decides which management tools you can see. In this prototype you can switch role to preview each user type.">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="label">Current role</p>
            <Dropdown
              value={user.role}
              onChange={(role) => {
                updateProfile({ role });
                notify(`Role changed to ${role}.`, 'info');
              }}
              options={ROLES.map((r) => ({ value: r, label: r, hint: r.includes('Admin') ? 'Can add, edit and remove stations' : 'Read-only station access' }))}
              width="w-72"
            />
          </div>
          <div>
            <p className="label">Permissions</p>
            <ul className="space-y-1.5 text-[13px] text-ink-soft">
              <li className="flex items-center gap-2"><StatusBadge tone="good">Allowed</StatusBadge> View dashboards and reports</li>
              <li className="flex items-center gap-2"><StatusBadge tone="good">Allowed</StatusBadge> Export data</li>
              <li className="flex items-center gap-2">
                {/admin/i.test(user.role) ? <StatusBadge tone="good">Allowed</StatusBadge> : <StatusBadge tone="neutral">No access</StatusBadge>} Manage monitoring stations
              </li>
            </ul>
          </div>
        </div>
      </Section>
      <Section title="Workspace">
        <dl className="grid gap-4 text-[13px] sm:grid-cols-3">
          <div><dt className="text-ink-muted">Organisation</dt><dd className="font-medium">{user.organisation || 'Not set'}</dd></div>
          <div><dt className="text-ink-muted">Plan</dt><dd className="font-medium">University prototype</dd></div>
          <div><dt className="text-ink-muted">Data source</dt><dd className="font-medium">Simulated, generated in the browser</dd></div>
        </dl>
      </Section>
    </div>
  );
}

function NotificationsTab() {
  const { settings, updateSettings, notify } = useApp();
  const t = (k) => (v) => updateSettings({ [k]: v });
  return (
    <div className="space-y-4">
      <Section title="Delivery channels" description="Email and SMS delivery need a backend service. In this prototype the switches only store your preference.">
        <div className="divide-y divide-line">
          <Toggle id="n-email" label="Email" description="Alert summaries to your profile email address." checked={settings.notifyEmail} onChange={t('notifyEmail')} />
          <Toggle id="n-sms" label="SMS" description="Critical alerts only, to the phone number in your profile." checked={settings.notifySms} onChange={t('notifySms')} />
          <Toggle id="n-push" label="In-app notifications" description="Bell icon and the alerts page. Always available in the demo." checked={settings.notifyPush} onChange={t('notifyPush')} />
        </div>
      </Section>
      <Section title="Alert types">
        <div className="divide-y divide-line">
          <Toggle id="n-crit" label="Critical alerts" description="Guideline breaches and stations going offline." checked={settings.notifyCritical} onChange={t('notifyCritical')} />
          <Toggle id="n-warn" label="Warnings" description="Rising trends, sensor drift and short exceedances." checked={settings.notifyWarning} onChange={t('notifyWarning')} />
          <Toggle id="n-info" label="Information" description="Calibrations, maintenance completions and weekly summaries." checked={settings.notifyInfo} onChange={t('notifyInfo')} />
        </div>
        <div className="mt-4 grid gap-4 border-t border-line pt-4 sm:grid-cols-3">
          <div>
            <p className="label">Digest frequency</p>
            <Segmented value={settings.digest} onChange={t('digest')} options={[{ value: 'off', label: 'Off' }, { value: 'daily', label: 'Daily' }, { value: 'weekly', label: 'Weekly' }]} label="Digest frequency" />
          </div>
          <div>
            <label htmlFor="n-aqi" className="label">AQI alert threshold</label>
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
  const { settings, updateSettings, resetDemoData, notify } = useApp();
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="space-y-4">
      <Section title="Units and defaults">
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <p className="label">Temperature unit</p>
            <Segmented value={settings.tempUnit} onChange={(v) => updateSettings({ tempUnit: v })} options={[{ value: 'C', label: 'Celsius (°C)' }, { value: 'F', label: 'Fahrenheit (°F)' }]} label="Temperature unit" />
            <p className="mt-1.5 text-[12px] text-ink-muted">Applies to every chart, table and export view.</p>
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
      <Section title="Demo data" description="Station edits are stored in this browser. Restore the original 13-station network at any time.">
        <button type="button" className="btn-secondary" onClick={() => setConfirm(true)}><RotateCcw size={15} /> Restore demo network</button>
      </Section>
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Restore demo network?"
        message="Added stations will be removed, edited stations reset and all alerts restored to their original read state."
        confirmLabel="Restore"
        onConfirm={() => {
          resetDemoData();
          notify('Demo network restored.');
        }}
      />
    </div>
  );
}

function SecurityTab() {
  const { settings, updateSettings, notify } = useApp();
  const [form, setForm] = useState({ current: '', next: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.current) errs.current = 'Enter your current password.';
    if (form.next.length < 8) errs.next = 'Use at least 8 characters.';
    else if (passwordStrength(form.next) < 2) errs.next = 'Add numbers, symbols or mixed case to strengthen it.';
    if (form.confirm !== form.next) errs.confirm = 'Passwords do not match.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setForm({ current: '', next: '', confirm: '' });
    notify('Password form validated. No password is stored or changed in this demo.', 'info');
  };

  const sessions = [
    { icon: Laptop, name: 'This browser', where: 'Current session', current: true },
    { icon: Smartphone, name: 'Mobile browser', where: 'Example entry for the interface', current: false },
  ];

  return (
    <div className="space-y-4">
      <form onSubmit={submit} noValidate>
        <Section title="Change password" description="Demo form: input is validated in the browser and then discarded." footer={<button type="submit" className="btn-primary">Update password</button>}>
          <div className="grid max-w-md gap-4">
            {[
              ['current', 'Current password', 'current-password'],
              ['next', 'New password', 'new-password'],
              ['confirm', 'Confirm new password', 'new-password'],
            ].map(([k, label, ac]) => (
              <div key={k}>
                <label htmlFor={`s-${k}`} className="label">{label}</label>
                <PasswordInput id={`s-${k}`} value={form[k]} onChange={set(k)} error={errors[k]} autoComplete={ac} />
                {k === 'next' && <StrengthMeter password={form.next} />}
                {errors[k] && <p id={`s-${k}-error`} className="field-error">{errors[k]}</p>}
              </div>
            ))}
          </div>
        </Section>
      </form>
      <Section title="Two-factor authentication">
        <Toggle id="s-2fa" label="Require a verification code at sign-in" description="Would use an authenticator app once a real identity service is connected." checked={settings.twoFactor} onChange={(v) => { updateSettings({ twoFactor: v }); notify(v ? 'Two-factor preference saved.' : 'Two-factor preference turned off.', 'info'); }} />
      </Section>
      <Section title="Sessions">
        <ul className="divide-y divide-line">
          {sessions.map((s) => (
            <li key={s.name} className="flex items-center gap-3 py-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-sage-light text-forest"><s.icon size={17} /></span>
              <span className="flex-1">
                <span className="block text-[13.5px] font-medium">{s.name}</span>
                <span className="block text-[12px] text-ink-muted">{s.where}</span>
              </span>
              {s.current ? <StatusBadge tone="good">Active now</StatusBadge> : <StatusBadge tone="neutral">Example</StatusBadge>}
            </li>
          ))}
        </ul>
      </Section>
    </div>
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
