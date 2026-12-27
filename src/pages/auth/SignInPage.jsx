// Sign in through Supabase Auth; the role is resolved from server-owned account records.
import React, { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useWorkflowMode } from '../../contexts/WorkflowModeContext.jsx';
import PasswordField from '../../components/auth/PasswordField.jsx';
import CheckEmail from '../../components/auth/CheckEmail.jsx';
import AuthPageLayout from './AuthPageLayout.jsx';

const roleRoutes = { client: '/lucid/dashboard', provider: '/lucid/dashboard', inspector: '/lucid/inspector/visits', admin: '/lucid/admin/workflow' };

export default function SignInPage() {
  const { user, signIn } = useWorkflowMode();
  const location = useLocation();
  // Supabase adds the reason to the address when an email link has expired or was already used.
  const [linkFailed] = useState(() => /[#&?]error(_code)?=/.test(location.hash + location.search));
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [error, setError] = useState(''); const [submitting, setSubmitting] = useState(false); const [unconfirmed, setUnconfirmed] = useState(false);
  const submit = async event => {
    event.preventDefault(); setError(''); setSubmitting(true);
    if (!password.trim()) { setError('Enter a password to continue.'); setSubmitting(false); return; }
    let result;
    try { result = await signIn({ email, password }); }
    catch (cause) { setError(cause.message || 'Sign in could not be completed.'); setSubmitting(false); return; }
    setSubmitting(false);
    if (/not confirmed/i.test(result.error || '')) { setUnconfirmed(true); return; }
    if (result.error) setError(result.error);
  };
  const from = location.state?.from;
  // After a failed link, someone else may still be signed in here. Do not open their workspace by mistake.
  const isTypedPerson = user?.email?.toLowerCase() === email.trim().toLowerCase();
  if (user && (!linkFailed || isTypedPerson)) return <Navigate to={from?.pathname ? `${from.pathname}${from.search || ''}` : roleRoutes[user.role]} replace />;
  if (unconfirmed) return <AuthPageLayout><CheckEmail email={email.trim()} password={password} justSent={false} onChangeEmail={() => setUnconfirmed(false)} /></AuthPageLayout>;
  return (
    <AuthPageLayout
      eyebrow="Welcome back"
      title="Sign in to your workspace"
      description="Enter your email and password. Lucidkonnect will open the workspace linked to your account."
      footer={<>New to Lucidkonnect? <Link to="/lucid/signup" className="font-semibold text-primary">Create an account</Link></>}
    >
      <form onSubmit={submit} className="mt-6 space-y-4 sm:mt-8 sm:space-y-5">
        {linkFailed && <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm leading-6 text-amber-950 dark:bg-amber-950/30 dark:text-amber-100">This email link has expired or was already used. Sign in below. If your email still needs confirming, we will offer you a new link.</p>}
        <label className="block text-sm font-medium text-gray-700 dark:text-slate-200">Email<input type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} placeholder="you@example.com" className="mt-2 w-full rounded-xl border border-gray-300 bg-white px-4 py-3 dark:border-[#394458] dark:bg-[#1a1f2e]" /></label>
        <div>
          <PasswordField label="Password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} />
          <Link to="/lucid/update-password" className="mt-2 inline-block text-sm font-semibold text-primary hover:underline">Forgot your password?</Link>
        </div>
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        <button disabled={submitting} type="submit" className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 font-semibold text-white hover:bg-primary/90 disabled:opacity-60">{submitting ? 'Signing in…' : 'Continue'} <ArrowRight size={18} /></button>
      </form>
    </AuthPageLayout>
  );
}
