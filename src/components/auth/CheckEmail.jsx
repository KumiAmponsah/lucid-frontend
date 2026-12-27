// Shown after sign-up, or when someone signs in before confirming their email address.
// If the link is opened in this browser, the page moves on by itself.
import React, { useEffect, useRef, useState } from 'react';
import { MailCheck } from 'lucide-react';
import { useWorkflowMode } from '../../contexts/WorkflowModeContext.jsx';

const WAIT_SECONDS = 60; // Supabase sends one email a minute to the same person.

export default function CheckEmail({ email, password, justSent = true, onChangeEmail }) {
  const { signIn, resendConfirmation } = useWorkflowMode();
  const [wait, setWait] = useState(justSent ? WAIT_SECONDS : 0);
  const [sending, setSending] = useState(false);
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState(null);
  const heading = useRef(null);

  useEffect(() => { heading.current?.focus(); }, []);
  useEffect(() => {
    if (!wait) return undefined;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const resend = async () => {
    setSending(true); setMessage(null);
    let error;
    try { ({ error } = await resendConfirmation(email)); } catch { error = 'The email could not be sent. Check your connection and try again.'; }
    setSending(false);
    setMessage(error ? { text: error, failed: true } : { text: 'We have sent a new link. Use the newest email.' });
    if (!error) setWait(WAIT_SECONDS);
  };

  // Covers a link opened on another device. Signing in updates the user, and the page then moves on.
  const continueToAccount = async () => {
    setChecking(true); setMessage(null);
    let error;
    try { ({ error } = await signIn({ email, password })); } catch { error = 'We could not check your account. Check your connection and try again.'; }
    setChecking(false);
    if (error) setMessage({ failed: true, text: /not confirmed/i.test(error) ? 'This email is not confirmed yet. Open the newest email we sent you and press Confirm my email.' : error });
  };

  return <div>
    <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-primary dark:bg-blue-950/50 dark:text-blue-300"><MailCheck className="h-7 w-7" aria-hidden="true" /></span>
    <h2 ref={heading} tabIndex={-1} className="mt-6 text-3xl font-bold tracking-tight text-gray-950 outline-none dark:text-white">{justSent ? 'Check your email' : 'Confirm your email first'}</h2>
    <p className="mt-3 text-base leading-7 text-gray-600 dark:text-slate-300">{justSent ? 'We sent a confirmation link to' : 'Your account is not open yet. We need you to confirm'} <strong className="break-words font-semibold text-gray-950 dark:text-white">{email}</strong>. Open the email and press <strong className="font-semibold text-gray-950 dark:text-white">Confirm my email</strong> to open your account.</p>

    <button type="button" onClick={continueToAccount} disabled={checking} className="mt-8 flex min-h-12 w-full items-center justify-center rounded-xl bg-primary px-4 py-3 font-semibold text-white hover:bg-primary-hover disabled:opacity-60">{checking ? 'Checking…' : 'I have confirmed. Continue'}</button>
    <p role="status" className={`mt-3 text-sm font-medium leading-6 ${message?.failed ? 'text-red-700 dark:text-red-300' : 'text-emerald-700 dark:text-emerald-300'}`}>{message?.text}</p>

    <div className="mt-6 border-t border-gray-200 pt-6 text-sm leading-6 text-gray-600 dark:border-[#293244] dark:text-slate-400">
      <p>{justSent ? 'No email yet? It can take a few minutes. Check your spam folder too.' : 'Can’t find the email? Check your spam folder, or ask for a new link.'}</p>
      <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
        <button type="button" onClick={resend} disabled={sending || wait > 0} className="min-h-11 font-semibold text-primary hover:underline disabled:cursor-not-allowed disabled:text-gray-500 disabled:no-underline dark:text-blue-400 dark:disabled:text-slate-500">{sending ? 'Sending…' : wait > 0 ? `Send a new link in ${wait}s` : 'Send a new link'}</button>
        <button type="button" onClick={onChangeEmail} className="min-h-11 font-semibold text-primary hover:underline dark:text-blue-400">Use a different email</button>
      </div>
    </div>
  </div>;
}
