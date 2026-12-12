import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import AuthLayout from '../layouts/AuthLayout';
import PasswordInput, { StrengthMeter, passwordStrength } from '../components/PasswordInput';
import Dropdown from '../components/Dropdown';
import { useAuth } from '../context/AuthContext';
import { useDocumentTitle } from '../utils/hooks';

const ROLES = [
  { value: 'Environmental Administrator', label: 'Environmental Administrator', hint: 'Manage stations and alerts' },
  { value: 'Environmental Researcher', label: 'Environmental Researcher', hint: 'Analyse trends and export data' },
  { value: 'City Authority Officer', label: 'City Authority Officer', hint: 'Review compliance and reports' },
  { value: 'Public Viewer', label: 'Member of the public', hint: 'View local conditions' },
];

export default function Register() {
  useDocumentTitle('Create account');
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', organisation: '', role: ROLES[1].value, password: '', confirm: '', terms: false });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const submit = (e) => {
    e.preventDefault();
    const errs = {};
    if (form.name.trim().length < 2) errs.name = 'Enter your full name.';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) errs.email = 'Enter a valid email address.';
    if (form.password.length < 8) errs.password = 'Use at least 8 characters.';
    else if (passwordStrength(form.password) < 2) errs.password = 'Add a number, symbol or capital letter.';
    if (form.confirm !== form.password) errs.confirm = 'Passwords do not match.';
    if (!form.terms) errs.terms = 'Confirm you understand this is a demo.';
    setErrors(errs);
    setFormError('');
    if (Object.keys(errs).length) return;
    setBusy(true);
    setTimeout(() => {
      const res = register(form);
      setBusy(false);
      if (!res.ok) return setFormError(res.error);
      navigate('/', { replace: true });
    }, 400);
  };

  const input = (k, label, type = 'text', ac) => (
    <div>
      <label htmlFor={`r-${k}`} className="label">{label}</label>
      <input id={`r-${k}`} type={type} autoComplete={ac} className={`input ${errors[k] ? 'input-error' : ''}`} value={form[k]} onChange={set(k)} aria-invalid={Boolean(errors[k])} />
      {errors[k] && <p className="field-error">{errors[k]}</p>}
    </div>
  );

  return (
    <AuthLayout
      image="/images/register.jpg"
      imageAlt="Aerial view where a dense forest meets turquoise water"
      quote={
        <>
          <p className="font-display text-[22px] font-semibold leading-snug">One account for researchers, city officers and the public.</p>
          <p className="mt-3 text-[13.5px] text-white/75">Your role sets what you can manage. You can change it later in Settings.</p>
        </>
      }
    >
      <h1 className="text-[26px] font-semibold">Create an account</h1>
      <p className="mt-1.5 text-[13.5px] text-ink-muted">Demo registration. The account is saved only in this browser.</p>
      <form onSubmit={submit} noValidate className="mt-6 space-y-4">
        {formError && <p role="alert" className="rounded-lg border border-critical/25 bg-critical/[0.07] px-3.5 py-2.5 text-[13px] text-critical">{formError}</p>}
        {input('name', 'Full name', 'text', 'name')}
        {input('email', 'Work email', 'email', 'email')}
        <div className="grid gap-4 sm:grid-cols-2">
          {input('organisation', 'Organisation (optional)', 'text', 'organization')}
          <div>
            <p className="label">Role</p>
            <Dropdown value={form.role} onChange={(role) => setForm((f) => ({ ...f, role }))} options={ROLES} width="w-72" align="right" />
          </div>
        </div>
        <div>
          <label htmlFor="r-password" className="label">Password</label>
          <PasswordInput id="r-password" value={form.password} onChange={set('password')} error={errors.password} autoComplete="new-password" />
          <StrengthMeter password={form.password} />
          {errors.password && <p className="field-error">{errors.password}</p>}
        </div>
        <div>
          <label htmlFor="r-confirm" className="label">Confirm password</label>
          <PasswordInput id="r-confirm" value={form.confirm} onChange={set('confirm')} error={errors.confirm} autoComplete="new-password" />
          {errors.confirm && <p className="field-error">{errors.confirm}</p>}
        </div>
        <div>
          <label className="flex cursor-pointer items-start gap-2 text-[13px] text-ink-soft">
            <input type="checkbox" checked={form.terms} onChange={set('terms')} className="mt-0.5 h-4 w-4 accent-[#174D3A]" />
            I understand this is a prototype with simulated data, and I will not use a real password.
          </label>
          {errors.terms && <p className="field-error">{errors.terms}</p>}
        </div>
        <button type="submit" className="btn-primary h-10 w-full" disabled={busy}>
          {busy && <Loader2 size={16} className="animate-spin" />}
          {busy ? 'Creating account…' : 'Create account'}
        </button>
      </form>
      <p className="mt-6 text-center text-[13px] text-ink-muted">
        Already registered? <Link to="/login" className="font-semibold text-forest hover:underline">Sign in</Link>
      </p>
    </AuthLayout>
  );
}
