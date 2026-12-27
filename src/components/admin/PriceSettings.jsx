// Commission, fees and the online payment switch. Only staff can read or change these.
import React, { useEffect, useState } from 'react';
import { useNotification } from '../../contexts/NotificationContext.jsx';

const field = 'mt-1 w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 dark:border-[#394458] dark:bg-[#252b3b] dark:text-slate-100';
const label = 'block text-sm font-medium text-gray-700 dark:text-slate-300';
const MODES = [
  ['off', 'Off', 'Clients see their bill but cannot pay online. You can still record cash.'],
  ['test', 'Test', 'Paystack opens with test keys. No real money moves, but the request closes as paid. Use test accounts only.'],
  ['live', 'Live', 'Real money. It works only when the live Paystack key is saved in Supabase.'],
];

export default function PriceSettings({ finance }) {
  const { confirm } = useNotification();
  const [values, setValues] = useState(null);
  const [saved, setSaved] = useState('off');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    finance.getPrices().then(result => {
      if (!active) return;
      if (result.error) setError(result.error.message);
      else { setValues(result.data); setSaved(result.data.onlinePayments); }
    });
    return () => { active = false; };
  }, [finance]);

  const save = async event => {
    event.preventDefault(); setMessage(''); setError('');
    if (values.onlinePayments === 'live' && saved !== 'live' && !await confirm({ title: 'Turn on live payments?', message: 'Clients will be charged real money. Use this only when the live Paystack key is saved and you have finished testing.', confirmLabel: 'Turn on live payments', danger: true })) return;
    setBusy(true);
    const result = await finance.savePrices(values);
    setBusy(false);
    if (result.error) setError(result.error.message);
    else { setMessage('Prices saved. They apply to new bills only.'); setSaved(values.onlinePayments); }
  };
  const input = (key, title, hint, max) => <label className={label}>{title}<input required type="number" inputMode="decimal" min="0" max={max} step="0.01" value={values[key]} onChange={event => setValues({ ...values, [key]: event.target.value })} className={field} /><span className="mt-1 block text-xs font-normal text-gray-500 dark:text-slate-400">{hint}</span></label>;

  return <section className="mt-6 rounded-2xl bg-white p-5 shadow-sm dark:bg-[#1a1f2e]">
    <h2 className="font-semibold text-gray-900 dark:text-slate-100">Prices and payment</h2>
    {!values && !error && <p role="status" className="mt-3 text-sm text-gray-600 dark:text-slate-300">Loading prices…</p>}
    {values && <form onSubmit={save} className="mt-4 space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        {input('commissionPercent', 'Commission (%)', 'Taken from workmanship only, not from materials.', 100)}
        {input('commissionMinimum', 'Minimum commission (GHS)', 'The least you earn on a job. Use 0 for none.', 1000000)}
        {input('inspectionFee', 'Inspection fee (GHS)', 'Added to each new bill. HR can change it.', 1000000)}
      </div>
      <fieldset><legend className={label}>Online payment</legend><div className="mt-2 grid gap-3 sm:grid-cols-3">{MODES.map(([value, title, text]) => <label key={value} className="flex cursor-pointer items-start gap-3 rounded-xl border border-gray-200 p-3 text-sm dark:border-[#394458]"><input type="radio" name="onlinePayments" value={value} checked={values.onlinePayments === value} onChange={() => setValues({ ...values, onlinePayments: value })} className="mt-1 accent-blue-600" /><span><span className="font-semibold text-gray-900 dark:text-slate-100">{title}</span><span className="mt-1 block text-xs text-gray-600 dark:text-slate-400">{text}</span></span></label>)}</div></fieldset>
      <button type="submit" disabled={busy} className="min-h-11 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-50">Save prices</button>
    </form>}
    {message && <p role="status" className="mt-3 text-sm text-emerald-700 dark:text-emerald-300">{message}</p>}
    {error && <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">{error}</p>}
  </section>;
}
