// One conversation with Lucidkonnect: text, photos and voice messages.
// The database decides who may read and write, and files are kept in private storage.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ImagePlus, Loader2, Mic, Send, Square, Trash2, X } from 'lucide-react';
import { supabase } from '../../services/supabaseClient.js';
import { preparePhoto } from '../../utils/media/photo.js';
import { Avatar } from '../ui/Avatar.jsx';
import MessageAttachment from './MessageAttachment.jsx';
import VoiceNotePlayer, { RecordingWaveform } from './VoiceNotePlayer.jsx';
import { formatVoiceTime } from './voiceNoteUtils.js';

const MAX_VOICE_SECONDS = 120;
// The first type plays on every phone. The others are for browsers that cannot record it.
const VOICE_TYPES = ['audio/mp4;codecs=mp4a.40.2', 'audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'];
const iconButton = 'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-gray-600 hover:bg-gray-100 disabled:opacity-50 dark:text-slate-300 dark:hover:bg-[#252b3b]';

const formatTime = value => new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const formatDate = value => {
  const day = new Date(value);
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (day.toDateString() === new Date().toDateString()) return 'Today';
  if (day.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return day.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
};

export default function ChatWindow({ conversation, currentUserId, onBack, onMessageSent, workflowServices, workflowRole, onReturnToCase }) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [file, setFile] = useState(null); // { blob, url, seconds }
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const endRef = useRef(null);
  const inputRef = useRef(null);
  const photoRef = useRef(null);
  const recorderRef = useRef(null);
  const activeRef = useRef(true);

  const myRole = workflowRole === 'service_provider' ? 'provider' : workflowRole;
  const otherUser = conversation.otherUser;
  const archived = conversation.archived || conversation.caseStatus === 'archived';

  const load = useCallback(async () => {
    const result = await workflowServices.messages.listMessages(conversation.id, { role: workflowRole, userId: currentUserId });
    if (result.error) throw result.error;
    return result.data || [];
  }, [conversation.id, currentUserId, workflowRole, workflowServices]);

  useEffect(() => {
    let active = true;
    const refresh = () => load().then(data => { if (active) { setMessages(data); setLoadError(''); } })
      .catch(() => { if (active) setLoadError('Messages could not be loaded. Refresh the page to try again.'); })
      .finally(() => { if (active) setLoading(false); });
    setLoading(true); setMessages([]); setText(''); setError(''); setFile(null);
    refresh();
    const channel = supabase.channel(`thread:${conversation.id}:${currentUserId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'case_messages', filter: `thread_id=eq.${conversation.id}` }, refresh)
      .subscribe();
    return () => { active = false; supabase.removeChannel(channel); };
  }, [conversation.id, currentUserId, load]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, [messages]);
  useEffect(() => () => { if (file?.url) URL.revokeObjectURL(file.url); }, [file]);

  // Leaving the conversation stops the microphone and drops an unfinished recording.
  useEffect(() => {
    activeRef.current = true;
    return () => {
      activeRef.current = false;
      const recorder = recorderRef.current;
      if (recorder) { recorder.discard = true; if (recorder.state === 'recording') recorder.stop(); }
    };
  }, [conversation.id]);
  useEffect(() => {
    if (!recording) return undefined;
    const started = Date.now();
    const timer = setInterval(() => {
      const elapsed = Math.floor((Date.now() - started) / 1000);
      setSeconds(elapsed);
      if (elapsed >= MAX_VOICE_SECONDS) recorderRef.current?.stop();
    }, 250);
    return () => clearInterval(timer);
  }, [recording]);

  const send = async event => {
    event.preventDefault();
    if (busy || (!text.trim() && !file)) return;
    setBusy(true); setError('');
    try {
      const result = await workflowServices.messages.sendMessage(conversation.id, { role: workflowRole, userId: currentUserId, body: text, file });
      if (result.error) throw result.error;
      setText(''); setFile(null);
      setMessages(await load());
      onMessageSent?.();
    } catch (cause) { setError(cause.message || 'The message could not be sent. Check your connection and try again.'); }
    setBusy(false);
    inputRef.current?.focus();
  };

  const choosePhoto = async event => {
    const chosen = event.target.files?.[0];
    event.target.value = '';
    if (!chosen) return;
    setBusy(true); setError('');
    try {
      const blob = await preparePhoto(chosen);
      if (activeRef.current) setFile({ blob, url: URL.createObjectURL(blob) });
    } catch (cause) { setError(cause.message); }
    setBusy(false);
  };

  const startRecording = async () => {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { setError('This browser cannot record voice messages. Please type your message or send a photo.'); return; }
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch { setError('Allow Lucidkonnect to use your microphone in the browser settings, then try again.'); return; }
    const stopStream = () => stream.getTracks().forEach(track => track.stop());
    if (!activeRef.current) { stopStream(); return; }
    try {
      const mimeType = VOICE_TYPES.find(type => MediaRecorder.isTypeSupported(type));
      const recorder = new MediaRecorder(stream, { ...(mimeType && { mimeType }), audioBitsPerSecond: 48000 });
      const chunks = [];
      const started = Date.now();
      recorder.ondataavailable = item => { if (item.data.size) chunks.push(item.data); };
      recorder.onstop = () => {
        stopStream();
        recorderRef.current = null;
        if (!activeRef.current) return;
        setRecording(false);
        if (recorder.discard) return;
        const blob = new Blob(chunks, { type: (recorder.mimeType || mimeType || 'audio/webm').split(';')[0] });
        if (!blob.size) { setError('No sound was recorded. Check your microphone and try again.'); return; }
        setFile({ blob, url: URL.createObjectURL(blob), seconds: Math.max(1, Math.round((Date.now() - started) / 1000)) });
      };
      recorderRef.current = recorder;
      recorder.start();
      setFile(null); setSeconds(0); setRecording(true);
    } catch { stopStream(); setError('The recording could not start. Please try again.'); }
  };
  const stopRecording = discard => {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state !== 'recording') return;
    recorder.discard = discard;
    recorder.stop();
  };

  return <div className="flex h-full min-h-0 flex-col overflow-hidden bg-white dark:bg-[#1a1f2e]">
    <div className="flex items-center gap-3 border-b border-gray-200 px-4 py-3 dark:border-[#1e293b]">
      {onBack && <button type="button" onClick={onBack} aria-label="Back to conversations" className={`${iconButton} -ml-2 lg:hidden`}><ArrowLeft className="h-5 w-5" /></button>}
      {otherUser?.avatar ? <img src={otherUser.avatar} alt="" className="h-10 w-10 rounded-full object-cover" /> : <Avatar name={otherUser?.name || 'User'} size="md" />}
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold text-gray-900 dark:text-slate-100">{otherUser?.name || 'User'}</p>
        <p className="truncate text-xs text-gray-500 dark:text-slate-400">{conversation.participantLabel}</p>
      </div>
      {onReturnToCase && <button type="button" onClick={onReturnToCase} className="min-h-11 shrink-0 rounded-lg border border-gray-200 px-3 text-xs font-semibold text-gray-700 hover:bg-gray-50 dark:border-[#394458] dark:text-slate-200 dark:hover:bg-[#252b3b]">Back to request</button>}
    </div>
    {conversation.booking && <p className="border-b border-blue-100 bg-blue-50 px-4 py-2 text-xs text-blue-700 dark:border-blue-900/30 dark:bg-blue-900/20 dark:text-blue-300"><span className="font-semibold">Request:</span> {conversation.booking.service_type || 'Service'}</p>}

    <div className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain bg-gray-50 px-4 py-4 dark:bg-[#0f1117]" aria-live="polite">
      {loading ? <div role="status" className="flex h-full items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-gray-400" aria-hidden="true" /><span className="sr-only">Loading messages</span></div>
        : loadError ? <p role="alert" className="flex h-full items-center justify-center px-6 text-center text-sm text-red-700 dark:text-red-300">{loadError}</p>
          : !messages.length ? <p className="flex h-full items-center justify-center px-6 text-center text-sm text-gray-500 dark:text-slate-400">No messages yet. Write a message, send a photo or record your voice.</p>
            : messages.map((message, index) => {
              const mine = message.senderRole === myRole;
              const newDay = !index || new Date(messages[index - 1].at).toDateString() !== new Date(message.at).toDateString();
              return <React.Fragment key={message.id}>
                {newDay && <p className="py-2 text-center text-xs text-gray-500 dark:text-slate-400"><span className="rounded-full bg-white px-3 py-1 shadow-sm dark:bg-[#1a1f2e]">{formatDate(message.at)}</span></p>}
                <div className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[85%] rounded-2xl px-4 py-2 sm:max-w-[75%] ${mine ? 'rounded-br-sm bg-blue-600 text-white' : 'rounded-bl-sm bg-white text-gray-900 shadow-sm dark:bg-[#252b3b] dark:text-slate-100'}`}>
                    {message.attachment && <div className="py-1"><MessageAttachment attachment={message.attachment} outgoing={mine} /></div>}
                    {message.body && <p className="whitespace-pre-wrap break-words text-sm">{message.body}</p>}
                    <p className={`mt-1 text-right text-[11px] ${mine ? 'text-blue-100' : 'text-gray-500 dark:text-slate-400'}`}>{formatTime(message.at)}</p>
                  </div>
                </div>
              </React.Fragment>;
            })}
      <div ref={endRef} />
    </div>

    {archived ? <p className="border-t border-gray-200 bg-gray-50 px-4 py-4 text-center text-sm text-gray-600 dark:border-[#1e293b] dark:bg-[#0f1117] dark:text-slate-400">This conversation is closed. You can still read it.</p>
      : <form onSubmit={send} className="space-y-2 border-t border-gray-200 px-3 py-3 dark:border-[#1e293b] sm:px-4">
        {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-200">{error}</p>}
        <input ref={photoRef} type="file" accept="image/*" onChange={choosePhoto} className="hidden" aria-label="Choose a photo" />
        {recording ? <div className="flex min-h-14 items-center gap-3 rounded-full bg-rose-50 px-2 py-1.5 dark:bg-rose-950/30">
          <button type="button" onClick={() => stopRecording(true)} aria-label="Discard recording" className={iconButton}><Trash2 className="h-5 w-5" /></button>
          <span role="status" className="sr-only">Recording</span>
          <span className="h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-rose-600" aria-hidden="true" />
          <span className="font-mono text-sm font-semibold tabular-nums text-gray-800 dark:text-slate-100">{formatVoiceTime(seconds)}</span>
          <RecordingWaveform />
          <button type="button" onClick={() => stopRecording(false)} aria-label="Finish recording" className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white hover:bg-blue-700"><Square size={16} fill="currentColor" /></button>
        </div> : <>
          {file && <div className="flex items-center gap-3 rounded-xl border border-gray-200 bg-gray-50 p-2 dark:border-[#394458] dark:bg-[#252b3b]">
            <div className="min-w-0 flex-1">{file.seconds ? <VoiceNotePlayer src={file.url} seconds={file.seconds} /> : <img src={file.url} alt="Ready to send" className="h-20 w-auto max-w-full rounded-lg object-contain" />}</div>
            <button type="button" onClick={() => setFile(null)} disabled={busy} aria-label={file.seconds ? 'Remove voice message' : 'Remove photo'} className={iconButton}><X className="h-5 w-5" /></button>
          </div>}
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => photoRef.current.click()} disabled={busy} aria-label="Send a photo" title="Send a photo" className={iconButton}><ImagePlus className="h-5 w-5" /></button>
            <button type="button" onClick={startRecording} disabled={busy} aria-label="Record a voice message" title="Record a voice message" className={iconButton}><Mic className="h-5 w-5" /></button>
            <input ref={inputRef} type="text" value={text} maxLength={4000} onChange={event => setText(event.target.value)} aria-label="Message" placeholder={file ? 'Add a note (optional)' : 'Type a message'} className="min-w-0 flex-1 rounded-full bg-gray-100 px-4 py-2.5 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-[#252b3b] dark:text-slate-100" />
            <button type="submit" disabled={busy || (!text.trim() && !file)} aria-label="Send message" className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50">{busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Send className="h-5 w-5" aria-hidden="true" />}</button>
          </div>
        </>}
      </form>}
  </div>;
}
