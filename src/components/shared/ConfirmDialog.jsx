// Lucidkonnect's own "are you sure?" box. Open it with: await confirm({ title, message, confirmLabel })
import React, { useEffect, useRef } from 'react';

export default function ConfirmDialog({ request, onAnswer }) {
  const dialog = useRef(null);
  useEffect(() => { if (request) dialog.current.showModal(); }, [request]);
  if (!request) return null;
  const { title, message, confirmLabel = 'Continue', cancelLabel = 'Go back', danger = false } = request;

  return <dialog ref={dialog} aria-labelledby="confirm-title" aria-describedby="confirm-message" onCancel={event => { event.preventDefault(); onAnswer(false); }}
    onClick={event => { if (event.target === dialog.current) onAnswer(false); }}
    className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-gray-100 bg-white p-0 text-left shadow-2xl backdrop:bg-gray-950/50 dark:border-[#293244] dark:bg-[#1a1f2e]">
    <div className="p-6">
      <h2 id="confirm-title" className="text-lg font-semibold text-gray-950 dark:text-slate-100">{title}</h2>
      <p id="confirm-message" className="mt-2 text-sm leading-6 text-gray-600 dark:text-slate-300">{message}</p>
      <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <button type="button" autoFocus onClick={() => onAnswer(false)} className="min-h-11 rounded-xl border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-800 hover:bg-gray-50 dark:border-[#394458] dark:text-slate-200 dark:hover:bg-[#252b3b]">{cancelLabel}</button>
        <button type="button" onClick={() => onAnswer(true)} className={`min-h-11 rounded-xl px-4 py-2.5 text-sm font-semibold text-white ${danger ? 'bg-rose-700 hover:bg-rose-800' : 'bg-primary hover:bg-primary-hover'}`}>{confirmLabel}</button>
      </div>
    </div>
  </dialog>;
}
