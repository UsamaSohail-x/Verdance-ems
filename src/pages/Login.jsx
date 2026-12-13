import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Info, Loader2 } from 'lucide-react';
import AuthLayout from '../layouts/AuthLayout';
import PasswordInput from '../components/PasswordInput';
import { useAuth } from '../context/AuthContext';
import { useDocumentTitle } from '../utils/hooks';

export default function Login() {
  useDocumentTitle('Sign in');
  const { login, notice } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(location.state?.message ?? '');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!email.trim()) errs.email = 'Enter your email address.';
    else if (!/^\S+@\S+\.\S+$/.test(email)) errs.email = 'Enter a valid email address, like name@example.com.';
    if (!password) errs.password = 'Enter your password.';
    setErrors(errs);
    setFormError('');
    if (Object.keys(errs).length) return;
    setBusy(true);
    const res = await login(email, password);
    setBusy(false);
    if (!res.ok) return setFormError(res.error);
    const destination = location.state?.from;
    const internal = typeof destination === 'string' && /^\/(?![\/\\])/.test(destination);
    navigate(internal ? destination : '/', { replace: true });
  };

  return (
    <AuthLayout
      image="/images/login.jpg"
      imageAlt="Mist rolling over green hills and cliffs at sunrise"
      quote={
        <>
          <p className="font-display text-[22px] font-semibold leading-snug">Air, water, climate and noise readings for 13 sites, on one screen.</p>
          <p className="mt-3 text-[13.5px] text-white/75">Verdance brings station status, threshold alerts and period reports together for environmental teams.</p>
        </>
      }
    >
      <h1 className="text-[26px] font-semibold">Sign in</h1>
      <p className="mt-1.5 text-[13.5px] text-ink-muted">Use your registered Verdance account.</p>

      <div className="mt-5 flex gap-3 rounded-lg border border-info/25 bg-info/[0.07] px-3.5 py-3 text-[12.5px] text-ink-soft">
        <Info size={16} className="mt-0.5 shrink-0 text-info" />
        <div>
          <p className="font-semibold text-ink">Private session</p>
          <p className="mt-0.5">Sign in again after a refresh or 15 minutes. Previous browser-only accounts need to register again.</p>
        </div>
      </div>
      {notice && <p className="mt-3 text-sm text-ink-soft" role="status">{notice}</p>}

      <form onSubmit={submit} noValidate className="mt-6 space-y-4">
        {formError && (
          <p role="alert" className="rounded-lg border border-critical/25 bg-critical/[0.07] px-3.5 py-2.5 text-[13px] text-critical">{formError}</p>
        )}
        <div>
          <label htmlFor="email" className="label">Email address</label>
          <input id="email" type="email" autoComplete="email" className={`input ${errors.email ? 'input-error' : ''}`} value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'email-error' : undefined} placeholder="name@organisation.org" />
          {errors.email && <p id="email-error" className="field-error">{errors.email}</p>}
        </div>
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="password" className="text-[12.5px] font-medium text-ink-soft">Password</label>
            <Link to="/forgot-password" className="text-[12.5px] font-medium text-forest hover:underline">Forgot password?</Link>
          </div>
          <PasswordInput id="password" value={password} onChange={(e) => setPassword(e.target.value)} error={errors.password} />
          {errors.password && <p id="password-error" className="field-error">{errors.password}</p>}
        </div>
        <button type="submit" className="btn-primary h-10 w-full" disabled={busy}>
          {busy && <Loader2 size={16} className="animate-spin" />}
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
      <p className="mt-6 text-center text-[13px] text-ink-muted">
        New to Verdance? <Link to="/register" className="font-semibold text-forest hover:underline">Create an account</Link>
      </p>
    </AuthLayout>
  );
}
