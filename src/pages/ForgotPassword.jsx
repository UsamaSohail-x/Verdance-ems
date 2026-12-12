import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, MailCheck } from 'lucide-react';
import AuthLayout from '../layouts/AuthLayout';
import { useDocumentTitle } from '../utils/hooks';

export default function ForgotPassword() {
  useDocumentTitle('Reset password');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  const submit = (e) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError('Enter the email address you registered with.');
    setError('');
    setSent(true);
  };

  return (
    <AuthLayout
      image="/images/login.jpg"
      imageAlt="Mist rolling over green hills and cliffs at sunrise"
      quote={<p className="font-display text-[22px] font-semibold leading-snug">Locked out? Reset access in a couple of steps.</p>}
    >
      <Link to="/login" className="mb-6 inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-muted hover:text-forest">
        <ArrowLeft size={15} /> Back to sign in
      </Link>
      {sent ? (
        <div>
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-sage-light text-forest">
            <MailCheck size={22} />
          </span>
          <h1 className="mt-4 text-[24px] font-semibold">Check your inbox</h1>
          <p className="mt-2 text-[13.5px] leading-relaxed text-ink-muted">
            In a live system a reset link would now be sent to <span className="font-medium text-ink">{email}</span>. This prototype has no mail server, so no email is sent.
          </p>
          <p className="mt-3 text-[13.5px] text-ink-muted">For the demo account, the password is shown on the sign-in page.</p>
          <div className="mt-6 flex gap-2">
            <Link to="/login" className="btn-primary">Return to sign in</Link>
            <button type="button" className="btn-secondary" onClick={() => setSent(false)}>Use another email</button>
          </div>
        </div>
      ) : (
        <>
          <h1 className="text-[26px] font-semibold">Reset your password</h1>
          <p className="mt-1.5 text-[13.5px] text-ink-muted">Enter your account email and we will explain the next step.</p>
          <form onSubmit={submit} noValidate className="mt-6 space-y-4">
            <div>
              <label htmlFor="fp-email" className="label">Email address</label>
              <input id="fp-email" type="email" autoComplete="email" className={`input ${error ? 'input-error' : ''}`} value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={Boolean(error)} />
              {error && <p className="field-error">{error}</p>}
            </div>
            <button type="submit" className="btn-primary h-10 w-full">Send reset link</button>
          </form>
        </>
      )}
    </AuthLayout>
  );
}
