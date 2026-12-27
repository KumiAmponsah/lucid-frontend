// Register public account roles through Supabase Auth; Admin access is provisioned by IT.
import React, { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useWorkflowMode } from '../../contexts/WorkflowModeContext.jsx';
import PasswordField from '../../components/auth/PasswordField.jsx';
import PasswordRules from '../../components/auth/PasswordRules.jsx';
import { EMAIL_ERROR, MIN_PASSWORD_LENGTH, isValidEmail, passwordProblem } from '../../utils/validation/contact.js';
import { TERMS, TERMS_APPROVED, TERMS_VERSION } from '../../data/terms.js';
import CheckEmail from '../../components/auth/CheckEmail.jsx';
import AuthPageLayout from './AuthPageLayout.jsx';

const roleRoutes = { client: '/lucid/client/profile/setup', provider: '/lucid/account/profile/setup', inspector: '/lucid/inspector/profile' };
export default function SignUpPage() {
  const { user, signUp } = useWorkflowMode(); const location = useLocation();
  const requestedRole = new URLSearchParams(location.search).get('role');
  const initialRole = ['client', 'provider', 'inspector'].includes(requestedRole) ? requestedRole : location.pathname === '/lucid/become-provider' ? 'provider' : 'client';
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmation: '', role: initialRole }); const [accepted, setAccepted] = useState(false); const [error, setError] = useState(''); const [confirmationEmail, setConfirmationEmail] = useState(''); const [submitting, setSubmitting] = useState(false);
  const update = event => { if (event.target.name === 'role') setAccepted(false); setForm(current => ({ ...current, [event.target.name]: event.target.value })); };
  const submit = async event => {
    event.preventDefault(); setError('');
    const problem = form.name.trim().length < 2 ? 'Enter your full name.'
      : !isValidEmail(form.email) ? EMAIL_ERROR
        : passwordProblem(form.password, form.email) ? passwordProblem(form.password, form.email)
          : form.password !== form.confirmation ? 'The two passwords do not match.'
            : TERMS_APPROVED && !accepted ? `Read and accept the ${TERMS[form.role].title} to continue.` : '';
    if (problem) { setError(problem); return; }
    setSubmitting(true);
    let result; try { result = await signUp({ ...form, termsVersion: TERMS_APPROVED ? TERMS_VERSION : null }); } catch (cause) { setError(cause.message || 'Account creation could not be completed.'); setSubmitting(false); return; } setSubmitting(false); if (result.error) { setError(result.error); return; } if (result.data?.confirmationRequired) { setConfirmationEmail(result.data.email); } };
  if (user) return <Navigate to={roleRoutes[user.role] || '/lucid/dashboard'} replace />;
  if (confirmationEmail) return <AuthPageLayout><CheckEmail email={confirmationEmail} password={form.password} onChangeEmail={() => setConfirmationEmail('')} /></AuthPageLayout>;
  return (
    <AuthPageLayout
      eyebrow="Get started"
      title="Create an account"
      description="You can finish your role-specific profile after signup."
      footer={<>Already registered? <Link to="/lucid/signin" className="font-semibold text-primary">Sign in</Link></>}
    >
      <form onSubmit={submit} className="mt-5 space-y-3.5 sm:mt-7 sm:space-y-4">
        <label className="block text-sm font-medium text-gray-700 dark:text-slate-200">I am joining as<select name="role" value={form.role} onChange={update} className="mt-2 w-full rounded-xl border border-gray-300 bg-white px-4 py-3 dark:border-[#394458] dark:bg-[#252b3b]"><option value="client">Client</option><option value="provider">Service provider</option><option value="inspector">Inspector</option></select></label>
        <label className="block text-sm font-medium text-gray-700 dark:text-slate-200">Full name<input required name="name" value={form.name} onChange={update} autoComplete="name" className="mt-2 w-full rounded-xl border border-gray-300 bg-white px-4 py-3 dark:border-[#394458] dark:bg-[#252b3b]" /></label>
        <label className="block text-sm font-medium text-gray-700 dark:text-slate-200">Email<input required type="email" name="email" value={form.email} onChange={update} autoComplete="email" className="mt-2 w-full rounded-xl border border-gray-300 bg-white px-4 py-3 dark:border-[#394458] dark:bg-[#252b3b]" /></label>
        <PasswordField label="Password" name="password" value={form.password} onChange={update} minLength={MIN_PASSWORD_LENGTH} autoComplete="new-password" />
        <PasswordRules password={form.password} />
        <PasswordField label="Confirm password" name="confirmation" value={form.confirmation} onChange={update} autoComplete="new-password" />
        {TERMS_APPROVED && <label className="flex items-start gap-3 text-sm text-gray-700 dark:text-slate-200"><input type="checkbox" required checked={accepted} onChange={event => setAccepted(event.target.checked)} className="mt-1 h-4 w-4 accent-blue-600" /><span>I have read and accept the <Link to={`/lucid/terms/${form.role}`} target="_blank" className="font-semibold text-primary underline">{TERMS[form.role].title}</Link>.</span></label>}
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        <button disabled={submitting} className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 font-semibold text-white disabled:opacity-60">{submitting ? 'Creating account…' : 'Create account'} <ArrowRight size={18} /></button>
      </form>
    </AuthPageLayout>
  );
}
