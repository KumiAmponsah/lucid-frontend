// The bill for one request: HR prepares it, the client pays or asks about it, the provider sees their share.
// The database works out the commission and checks every step. No amount is taken from the browser when paying.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useWorkflowServices } from '../../contexts/WorkflowModeContext.jsx';
import { useNotification } from '../../contexts/NotificationContext.jsx';

const field = 'mt-1 w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 dark:border-[#394458] dark:bg-[#252b3b] dark:text-slate-100';
const label = 'block text-sm font-medium text-gray-700 dark:text-slate-300';
const primary = 'min-h-11 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50';
const secondary = 'min-h-11 rounded-xl border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-800 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#394458] dark:text-slate-200 dark:hover:bg-[#252b3b]';
const box = 'space-y-3 rounded-xl border border-gray-200 p-4 dark:border-[#394458]';
const muted = 'text-sm text-gray-600 dark:text-slate-400';
const heading = 'font-semibold text-gray-900 dark:text-slate-100';
const money = value => `GHS ${Number(value || 0).toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const BILL_STATUS = { sent: 'Waiting for payment', questioned: 'The client has a question', replaced: 'Replaced', paid: 'Paid' };
const PAYMENT_STATUS = { started: 'Not confirmed', paid: 'Paid', failed: 'Did not go through', review: 'Needs checking' };

const Row = ({ title, value, strong }) => <div className={`flex justify-between gap-4 ${strong ? 'border-t border-gray-200 pt-3 font-semibold dark:border-[#394458]' : ''}`}><dt className={strong ? heading : 'text-gray-600 dark:text-slate-400'}>{title}</dt><dd className="text-right font-medium text-gray-900 dark:text-slate-100">{value}</dd></div>;

const Money = ({ name, value, onChange, hint }) => <label className={label}>{name}<input type="number" inputMode="decimal" min="0" max="1000000" step="0.01" value={value} onChange={event => onChange(event.target.value)} placeholder="0.00" className={field} />{hint && <span className="mt-1 block text-xs font-normal text-gray-500 dark:text-slate-400">{hint}</span>}</label>;

export default function CaseBill({ record, onChanged }) {
  const { finance } = useWorkflowServices();
  const { showNotification, confirm } = useNotification();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [changing, setChanging] = useState(false);
  const [asking, setAsking] = useState(false);
  const [form, setForm] = useState({ workmanship: '', materials: '', inspectionFee: '', note: '' });
  const [cash, setCash] = useState({ amount: '', note: '' });
  const [text, setText] = useState('');
  const checked = useRef(false);
  const { id, status } = record;

  const load = useCallback(async () => {
    const result = await finance.getBill(id);
    if (result.error) { setError(result.error.message); return null; }
    setError(''); setData(result.data);
    const { bill, prices } = result.data || {};
    setForm({ workmanship: bill?.workmanship ?? '', materials: bill?.materials ?? '', inspectionFee: bill?.inspectionFee ?? prices?.inspectionFee ?? '', note: bill?.note || '' });
    return result.data;
  }, [finance, id]);

  const check = useCallback(async quiet => {
    setBusy(true);
    const result = await finance.checkPayment(id);
    setBusy(false);
    if (result.error) { if (!quiet) showNotification(result.error.message, 'error'); return; }
    const { outcome } = result.data;
    if (outcome === 'paid') showNotification('Payment received. Thank you.', 'success');
    else if (outcome === 'review') showNotification('A payment was made, and Lucidkonnect needs to check it. Please do not pay again.', 'info');
    else if (outcome === 'failed') showNotification('The payment did not go through. You can try again.', 'error');
    else if (!quiet) showNotification('Paystack has not confirmed a payment yet. If you have just approved it, wait a minute and check again.', 'info');
    if (['paid', 'review', 'failed'].includes(outcome)) { await load(); await onChanged(); }
  }, [finance, id, load, onChanged, showNotification]);

  useEffect(() => {
    let active = true;
    setChanging(false); setAsking(false); setText(''); setCash({ amount: '', note: '' });
    load().then(result => {
      // Coming back from Paystack, or opening the page later: ask once whether an earlier attempt was paid.
      if (active && result?.checking && !checked.current) { checked.current = true; check(true); }
    });
    return () => { active = false; };
  }, [load, check, status]);

  const act = async (action, payload, message) => {
    setBusy(true);
    const result = await finance.billAction(id, action, payload);
    setBusy(false);
    if (result.error) { showNotification(result.error.message, 'error'); return; }
    showNotification(message, 'success');
    setChanging(false); setAsking(false); setText('');
    await load(); await onChanged();
  };

  const pay = async () => {
    setBusy(true);
    const result = await finance.createPaymentCheckout({ caseId: id });
    if (result.data?.url) { window.location.assign(result.data.url); return; }
    setBusy(false);
    if (result.error) { showNotification(result.error.message, 'error'); return; }
    showNotification(result.data?.outcome === 'paid' ? 'Your earlier payment has been received. You do not need to pay again.' : 'An earlier payment needs checking. Please do not pay again.', 'info');
    await load(); await onChanged();
  };

  if (error) return <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>;
  if (!data) return <p role="status" className={muted}>Loading the bill…</p>;
  const { viewer, bill, prices, payments = [], guide } = data;

  if (viewer === 'provider') return bill ? <dl className="space-y-3 text-sm">
    <Row title="Workmanship" value={money(bill.workmanship)} />{bill.materials > 0 && <Row title="Materials" value={money(bill.materials)} />}
    <Row title={`Lucidkonnect commission (${bill.commissionPercent}% of workmanship, or our minimum)`} value={`− ${money(bill.commission)}`} />
    <Row strong title="Your share" value={money(bill.providerAmount)} />
    <Row title="Payment to you" value={bill.payoutStatus === 'completed' ? 'Sent' : bill.status === 'paid' ? 'Client has paid. Your payment is next' : 'After the client pays'} />
  </dl> : <p className={muted}>Lucidkonnect prepares the bill after the work is complete. Your share will appear here.</p>;

  const lines = bill && <dl className="space-y-3 text-sm">
    <Row title="Workmanship" value={money(bill.workmanship)} />
    {bill.materials > 0 && <Row title="Materials" value={money(bill.materials)} />}
    {bill.inspectionFee > 0 && <Row title="Inspection fee" value={money(bill.inspectionFee)} />}
    <Row strong title="Total" value={money(bill.total)} />
    <p className="text-xs text-gray-500 dark:text-slate-400">The workmanship includes Lucidkonnect’s commission of {money(bill.commission)}.</p>
    {bill.note && <p className="rounded-xl bg-gray-50 p-3 dark:bg-[#252b3b] dark:text-slate-200">{bill.note}</p>}
  </dl>;
  const testNotice = <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-950 dark:bg-amber-950/20 dark:text-amber-100"><strong>Test mode.</strong> No real money is taken.</p>;

  if (viewer === 'client') return !bill ? <p className={muted}>Your bill will appear here after the work is complete. You will see every charge before you pay.</p> : <div className="space-y-4">
    {lines}
    {status === 'disputed' && <div className="rounded-xl bg-blue-50 p-4 text-sm text-blue-950 dark:bg-blue-950/20 dark:text-blue-100"><p className="font-semibold">We are checking your bill</p><p className="mt-1">Your question: {bill.question}</p><p className="mt-1">You do not need to pay yet.</p></div>}
    {status === 'awaiting_payment' && <>
      {data.onlinePayments === 'test' && testNotice}
      {data.onlinePayments === 'off' ? <p className={muted}>Online payment is not open yet. Pay cash only to the person Lucidkonnect names in your messages. You will get a receipt here.</p>
        : <button type="button" className={`${primary} w-full`} disabled={busy} onClick={pay}>{busy ? 'Please wait…' : `Pay ${money(bill.total)}`}</button>}
      {data.onlinePayments !== 'off' && <p className={muted}>You can pay with mobile money or a card on Paystack’s secure page. Lucidkonnect never sees your PIN or card number.</p>}
      {data.checking && <button type="button" className={secondary} disabled={busy} onClick={() => check(false)}>I have paid. Check again</button>}
      {asking ? <form className={box} onSubmit={event => { event.preventDefault(); act('question_bill', { note: text }, 'We have your question and will reply in Messages.'); }}>
        <label className={label}>What looks wrong?<textarea required rows={3} maxLength={2000} value={text} onChange={event => setText(event.target.value)} className={field} /></label>
        <div className="flex flex-wrap gap-3"><button type="submit" className={primary} disabled={busy || !text.trim()}>Send question</button><button type="button" className={secondary} onClick={() => setAsking(false)}>Go back</button></div>
      </form> : <button type="button" className="text-sm font-semibold text-primary hover:underline" onClick={() => setAsking(true)}>Something looks wrong with this bill</button>}
    </>}
    {bill.status === 'paid' && <>{bill.test && testNotice}<p className="rounded-xl bg-emerald-50 p-3 text-sm font-medium text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100">Paid{bill.method === 'cash' ? ' in cash' : ''} on {new Date(bill.paidAt).toLocaleDateString('en-GB')}. Thank you.</p></>}
  </div>;

  if (viewer !== 'admin') return null;
  const canBill = ['work_completed', 'awaiting_payment', 'disputed'].includes(status);
  const showForm = canBill && (!bill || changing || status === 'disputed');
  const workmanship = Number(form.workmanship) || 0;
  const commission = Math.min(workmanship, Math.max(Math.round(workmanship * (prices.commissionPercent || 0)) / 100, prices.commissionMinimum || 0));
  const total = workmanship + (Number(form.materials) || 0) + (Number(form.inspectionFee) || 0);
  const range = record.clientRange;

  return <div className="space-y-5">
    {!canBill && !bill && <p className={muted}>You can prepare the bill when the provider marks the work complete.</p>}
    {bill && !changing && <section className={box}><h3 className={heading}>Bill {bill.version} · {BILL_STATUS[bill.status]}{bill.test ? ' (test only)' : ''}</h3>{lines}<dl className="text-sm"><Row title="Provider’s share" value={money(bill.providerAmount)} /></dl></section>}
    {status === 'disputed' && bill?.question && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-950 dark:bg-amber-950/20 dark:text-amber-100"><strong>Client’s question:</strong> {bill.question}. Reply in Messages, then send the bill again, changed or not.</p>}

    {canBill && prices.commissionPercent == null && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-950 dark:bg-amber-950/20 dark:text-amber-100">Set your commission and fees before you send a bill. <Link to="/lucid/admin?section=prices" className="font-semibold underline">Open Prices</Link></p>}
    {showForm && prices.commissionPercent != null && <form className={box} onSubmit={event => { event.preventDefault(); act('send_bill', form, 'Bill sent to the client.'); }}>
      <h3 className={heading}>{bill ? 'Send a new bill' : 'Prepare the bill'}</h3>
      <div className="rounded-xl bg-gray-50 p-3 text-sm text-gray-700 dark:bg-[#252b3b] dark:text-slate-300"><p className="font-semibold">Price guide</p>
        <p className="mt-1">{range ? `The client suggested ${money(range.min)} to ${money(range.max)}.` : 'The client gave no budget.'}</p>
        <p className="mt-1">{guide?.jobs >= 3 ? `Workmanship on ${guide.jobs} paid jobs for this service: ${money(guide.lowest)} to ${money(guide.highest)}, with ${money(guide.middle)} in the middle.` : 'After three paid jobs for this service, past prices will show here.'}</p></div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Money name="Workmanship" value={form.workmanship} onChange={value => setForm({ ...form, workmanship: value })} hint="The provider’s labour" />
        <Money name="Materials" value={form.materials} onChange={value => setForm({ ...form, materials: value })} hint="Check the receipts" />
        <Money name="Inspection fee" value={form.inspectionFee} onChange={value => setForm({ ...form, inspectionFee: value })} hint="Use 0 if already paid" />
      </div>
      <label className={label}>Note to the client (optional)<textarea rows={2} maxLength={1000} value={form.note} onChange={event => setForm({ ...form, note: event.target.value })} className={field} /></label>
      <dl className="space-y-2 text-sm"><Row title="Lucidkonnect commission" value={money(commission)} /><Row title="Provider’s share" value={money(workmanship - commission + (Number(form.materials) || 0))} /><Row strong title="Client pays" value={money(total)} /></dl>
      <div className="flex flex-wrap gap-3"><button type="submit" className={primary} disabled={busy || total <= 0}>Send bill</button>{changing && <button type="button" className={secondary} onClick={() => setChanging(false)}>Go back</button>}</div>
    </form>}

    {status === 'awaiting_payment' && !changing && <>
      <button type="button" className={secondary} onClick={() => setChanging(true)}>Change the bill</button>
      <form className={box} onSubmit={async event => { event.preventDefault(); if (await confirm({ title: `Record ${money(cash.amount)} in cash?`, message: `This marks ${record.reference} as paid, closes the request and gives the client a receipt.`, confirmLabel: 'Record cash' })) act('record_cash', cash, 'Cash recorded and receipt issued.'); }}>
        <h3 className={heading}>Record a cash payment</h3>
        <p className={muted}>Only after the money is in Lucidkonnect’s hands. The client is told straight away, so they can report a mistake.</p>
        <div className="grid gap-3 sm:grid-cols-2"><Money name="Cash received" value={cash.amount} onChange={amount => setCash({ ...cash, amount })} hint={`Must be ${money(bill.total)}`} />
          <label className={label}>Who received it?<input required maxLength={200} value={cash.note} onChange={event => setCash({ ...cash, note: event.target.value })} placeholder="Staff member or inspector" className={field} /></label></div>
        <button type="submit" className={secondary} disabled={busy || !cash.amount || !cash.note.trim()}>Record cash</button>
      </form>
    </>}

    {status === 'completed' && bill?.payoutStatus === 'pending' && <form className={box} onSubmit={event => { event.preventDefault(); act('provider_paid', { note: text }, 'Provider marked as paid.'); }}>
      <h3 className={heading}>Pay the provider</h3><p className={muted}>{bill.test ? 'The client’s payment was a test, so do not send real money.' : `Send ${money(bill.providerAmount)} to the provider yourself, then record it here. This page does not send money.`}</p>
      <label className={label}>How you paid, and the transaction number<input required maxLength={200} value={text} onChange={event => setText(event.target.value)} placeholder="MTN MoMo, ID 1234567890" className={field} /></label>
      <button type="submit" className={primary} disabled={busy || !text.trim()}>Mark provider as paid</button></form>}
    {bill?.payoutStatus === 'completed' && <p className={muted}>Provider paid: {bill.payoutReference}</p>}

    {payments.length > 0 && <section className={box}><h3 className={heading}>Payments</h3><ul className="space-y-2 text-sm text-gray-700 dark:text-slate-300">{payments.map(item => <li key={item.reference}><span className="font-medium">{item.reference}</span> · {item.method === 'cash' ? 'Cash' : 'Paystack'} · {money(item.amount)} · {PAYMENT_STATUS[item.status]}{item.note ? ` · ${item.note}` : ''}</li>)}</ul>
      {data.checking && <button type="button" className={secondary} disabled={busy} onClick={() => check(false)}>Ask Paystack again</button>}</section>}
  </div>;
}
