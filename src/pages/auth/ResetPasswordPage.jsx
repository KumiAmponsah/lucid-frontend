// One page for both halves of a password reset: request the email link, then choose a new password.
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import PasswordField from '../../components/auth/PasswordField.jsx';
import PasswordRules from '../../components/auth/PasswordRules.jsx';
import { useNotification } from '../../contexts/NotificationContext.jsx';
import { useWorkflowMode, useWorkflowServices } from '../../contexts/WorkflowModeContext.jsx';
import { EMAIL_ERROR, MIN_PASSWORD_LENGTH, passwordProblem, isValidEmail } from '../../utils/validation/contact.js';
import AuthPageLayout from './AuthPageLayout.jsx';

const buttonClass = 'flex w-full items-center justify-center rounded-xl bg-primary px-4 py-3 font-semibold text-white hover:bg-primary/90 disabled:opacity-60';

export default function ResetPasswordPage() {
  const { user, authLoading } = useWorkflowMode();
  const services = useWorkflowServices();
  const { showNotification } = useNotification();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (operation, onSuccess) => {
    setBusy(true); setError('');
    try {
      const result = await operation();
      if (result.error) throw result.error;
      onSuccess();
    } catch (cause) { setError(cause.message || 'This could not be completed. Please try again.'); }
    finally { setBusy(false); }
  };

  const requestLink = event => {
    event.preventDefault();
    const address = email.trim();
    if (!isValidEmail(address)) { setError(EMAIL_ERROR); return; }
    run(() => services.auth.sendPasswordReset({ email: address }), () => setSentTo(address));
  };

  const savePassword = event => {
    event.preventDefault();
    const problem = passwordProblem(password, user.email);
    if (problem) { setError(problem); return; }
    if (password !== confirmation) { setError('The two passwords do not match.'); return; }
    run(() => services.auth.updatePassword({ newPassword: password }), () => {
      showNotification('Your password has been changed.', 'success');
      navigate('/lucid/', { replace: true });
    });
  };

  return (
    <AuthPageLayout
      eyebrow="Account security"
      title={user ? 'Choose a new password' : 'Reset your password'}
      description={user ? `You are changing the password for ${user.email}.` : 'Enter the email on your account and we will send you a link to choose a new password.'}
      footer={<Link to={user ? '/lucid/account/settings' : '/lucid/signin'} className="font-semibold text-primary">{user ? 'Back to account settings' : 'Back to sign in'}</Link>}
    >
      {authLoading ? <p role="status" className="mt-6 text-sm text-gray-600 dark:text-slate-400">Checking your link…</p>
        : user ? (
          <form onSubmit={savePassword} className="mt-6 space-y-4">
            <PasswordField label="New password" autoComplete="new-password" minLength={MIN_PASSWORD_LENGTH} value={password} onChange={event => setPassword(event.target.value)} />
            <PasswordRules password={password} />
            <PasswordField label="Confirm new password" autoComplete="new-password" value={confirmation} onChange={event => setConfirmation(event.target.value)} />
            {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
            <button type="submit" disabled={busy} className={buttonClass}>{busy ? 'Saving…' : 'Save new password'}</button>
          </form>
        ) : sentTo ? (
          <p role="status" className="mt-6 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">If {sentTo} has an account, a reset link is on its way. Check your spam folder if you do not see it.</p>
        ) : (
          <form onSubmit={requestLink} className="mt-6 space-y-4">
            <label className="block text-sm font-medium text-gray-700 dark:text-slate-200">Email<input type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} className="mt-2 w-full rounded-xl border border-gray-300 bg-white px-4 py-3 dark:border-[#394458] dark:bg-[#252b3b]" /></label>
            {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
            <button type="submit" disabled={busy} className={buttonClass}>{busy ? 'Sending…' : 'Send reset link'}</button>
          </form>
        )}
    </AuthPageLayout>
  );
}
