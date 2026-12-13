import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import AuthLayout from '../layouts/AuthLayout';
import PasswordInput, { StrengthMeter } from '../components/PasswordInput';
import { useAuth } from '../context/AuthContext';
import { useDocumentTitle } from '../utils/hooks';

export default function Register() {
  useDocumentTitle('Create account');
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', organisation: '', password: '', confirm: '', terms: false });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (form.name.trim().length < 2) errs.name = 'Enter your full name.';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) errs.email = 'Enter a valid email address.';
    if (Array.from(form.password).length < 15) errs.password = 'Use at least 15 characters.';
    else if (new TextEncoder().encode(form.password).length > 72) errs.password = 'Use at most 72 UTF-8 bytes.';
    if (form.confirm !== form.password) errs.confirm = 'Passwords do not match.';
    if (!form.terms) errs.terms = 'Confirm that you understand the data is simulated.';
    setErrors(errs);
    setFormError('');
    if (Object.keys(errs).length) return;
    setBusy(true);
    const res = await register(form);
    setBusy(false);
    if (!res.ok) return setFormError(res.error);
    navigate('/', { replace: true });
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
          <p className="mt-3 text-[13.5px] text-white/75">New accounts start with viewing access. Only an authorised operator can assign additional permissions.</p>
        </>
      }
    >
      <h1 className="text-[26px] font-semibold">Create an account</h1>
      <p className="mt-1.5 text-[13.5px] text-ink-muted">Your account will be saved in the Verdance database.</p>
      <form onSubmit={submit} noValidate className="mt-6 space-y-4">
        {formError && <p role="alert" className="rounded-lg border border-critical/25 bg-critical/[0.07] px-3.5 py-2.5 text-[13px] text-critical">{formError}</p>}
        {input('name', 'Full name', 'text', 'name')}
        {input('email', 'Work email', 'email', 'email')}
        <div className="grid gap-4 sm:grid-cols-2">
          {input('organisation', 'Organisation (optional)', 'text', 'organization')}
          <div>
            <p className="label">Role</p>
            <p className="input flex items-center bg-sage-mist">Public Viewer</p>
          </div>
        </div>
        <div>
          <label htmlFor="r-password" className="label">Password</label>
          <PasswordInput id="r-password" value={form.password} onChange={set('password')} error={errors.password} autoComplete="new-password" />
          <p className="mt-1 text-xs text-ink-muted">Use 15 or more characters, up to 72 UTF-8 bytes.</p>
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
            I understand the environmental data is simulated and have chosen a unique test password.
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
