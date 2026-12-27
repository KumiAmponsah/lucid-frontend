import React, { useId, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

export default function PasswordField({ label, hint, ...inputProps }) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <div className="text-sm font-medium text-gray-700 dark:text-slate-200">
      <label htmlFor={id}>{label}</label>
      <span className="relative mt-2 block">
        <input id={id} required type={visible ? 'text' : 'password'} aria-describedby={hint ? `${id}-hint` : undefined} className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 pr-12 dark:border-[#394458] dark:bg-[#252b3b]" {...inputProps} />
        <button type="button" aria-label={visible ? 'Hide password' : 'Show password'} aria-pressed={visible} onClick={() => setVisible(value => !value)} className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-gray-500">{visible ? <EyeOff size={19} /> : <Eye size={19} />}</button>
      </span>
      {hint && <span id={`${id}-hint`} className="mt-1 block text-xs font-normal text-gray-500 dark:text-slate-400">{hint}</span>}
    </div>
  );
}
