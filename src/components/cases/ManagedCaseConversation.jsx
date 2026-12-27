// The client's conversation, as staff see it on a request. The database enforces who can read and write.
import React, { useCallback, useEffect, useState } from 'react';
import { Send } from 'lucide-react';
import MessageAttachment from '../bookings/MessageAttachment.jsx';
import { useWorkflowActor, useWorkflowServices } from '../../contexts/WorkflowModeContext.jsx';

export default function ManagedCaseConversation({ caseId, status }) {
  const actor = useWorkflowActor();
  const services = useWorkflowServices();
  const [messages, setMessages] = useState([]);
  const [body, setBody] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const result = await services.messages.listMessages(caseId, { role: actor.role, userId: actor.userId });
    if (result.error) setError('Messages could not be loaded. Press Refresh to try again.');
    else { setError(''); setMessages(result.data || []); }
    setLoading(false);
  }, [services, caseId, actor.role, actor.userId]);
  // Each step on a request can send an automatic message, so load again when the status changes.
  useEffect(() => { load(); }, [load, status]);

  const submit = async event => {
    event.preventDefault();
    setBusy(true);
    const result = await services.messages.sendMessage(caseId, { role: actor.role, userId: actor.userId, body });
    if (result.error) setError(result.error.message || 'The message could not be sent.');
    else { setBody(''); await load(); }
    setBusy(false);
  };

  return <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm dark:border-[#293244] dark:bg-[#1a1f2e] sm:p-6">
    <div className="flex items-start justify-between gap-3"><div><h2 className="text-lg font-semibold text-gray-950 dark:text-slate-100">Messages with the client</h2><p className="mt-1 text-sm text-gray-500 dark:text-slate-400">Only the client and Lucidkonnect staff can read these.</p></div><button type="button" onClick={load} className="min-h-11 text-sm font-semibold text-primary hover:underline">Refresh</button></div>
    <div className="mt-4 max-h-96 space-y-3 overflow-y-auto" aria-live="polite">
      {loading && <p role="status" className="text-sm text-gray-500">Loading messages…</p>}
      {!loading && !messages.length && !error && <p className="text-sm text-gray-500">No messages yet.</p>}
      {messages.map(message => <article key={message.id} className="rounded-lg bg-gray-50 p-3 dark:bg-[#252b3b]"><div className="flex flex-wrap items-center justify-between gap-2 text-xs"><p className="font-semibold text-primary">{message.senderRole === 'client' ? 'Client' : 'Lucidkonnect'}</p><time className="text-gray-500 dark:text-slate-400" dateTime={message.at}>{new Date(message.at).toLocaleString()}</time></div>{message.attachment && <div className="mt-2 text-gray-700 dark:text-slate-300"><MessageAttachment attachment={message.attachment} /></div>}{message.body && <p className="mt-2 whitespace-pre-wrap text-sm text-gray-700 dark:text-slate-300">{message.body}</p>}</article>)}
    </div>
    {error && <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">{error}</p>}
    <form onSubmit={submit} className="mt-4 space-y-3 border-t border-gray-200 pt-4 dark:border-[#384255]">
      <label className="block text-sm font-medium text-gray-700 dark:text-slate-300">Message to the client<textarea required rows={3} maxLength={4000} value={body} onChange={event => setBody(event.target.value)} className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm dark:border-[#394458] dark:bg-[#252b3b] dark:text-slate-100" /></label>
      <button type="submit" disabled={busy || !body.trim()} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"><Send size={16} aria-hidden="true" />{busy ? 'Sending…' : 'Send to client'}</button>
    </form>
  </section>;
}
