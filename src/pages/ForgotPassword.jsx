import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import AuthLayout from '../layouts/AuthLayout';
import { useDocumentTitle } from '../utils/hooks';

export default function ForgotPassword() {
  useDocumentTitle('Reset password');
  return (
    <AuthLayout
      image="/images/login.jpg"
      imageAlt="Mist rolling over green hills and cliffs at sunrise"
      quote={<p className="font-display text-[22px] font-semibold leading-snug">Verdance account support</p>}
    >
      <Link to="/login" className="mb-6 inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-muted hover:text-forest">
        <ArrowLeft size={15} /> Back to sign in
      </Link>
      <h1 className="text-[26px] font-semibold">Password reset unavailable</h1>
      <p className="mt-3 text-sm text-ink-soft">Email recovery is not configured for this development system. No reset email can be sent.</p>
    </AuthLayout>
  );
}
