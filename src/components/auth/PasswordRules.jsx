import React from 'react';
import { Check, Circle } from 'lucide-react';
import { PASSWORD_RULES } from '../../utils/validation/contact.js';

export default function PasswordRules({ password }) {
  return <div className="rounded-xl bg-gray-100 p-3 text-sm leading-6 text-gray-700 dark:bg-[#1a1f2e] dark:text-slate-300">
    <ul className="grid gap-x-4 sm:grid-cols-2">{PASSWORD_RULES.map(rule => {
      const met = rule.test(password);
      return <li key={rule.label} className={`flex items-center gap-2 ${met ? 'font-medium text-emerald-700 dark:text-emerald-300' : ''}`}>{met ? <Check className="h-4 w-4 shrink-0" aria-hidden="true" /> : <Circle className="h-4 w-4 shrink-0 opacity-50" aria-hidden="true" />}{rule.label}{met && <span className="sr-only"> (done)</span>}</li>;
    })}</ul>
    <p className="mt-2">Tip: join two unrelated words, then add a number and a symbol. For example, <strong className="font-semibold">Mango-Bicycle47</strong>. Make up your own, because this one is public.</p>
  </div>;
}
