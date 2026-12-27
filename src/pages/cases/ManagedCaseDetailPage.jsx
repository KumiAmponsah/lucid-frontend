// Case detail UI. All mutations and private record reads must go through authorized Supabase services.
import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowDownToLine, ArrowLeft, CheckCircle2, CircleDollarSign, Clock3, MessageSquareText, ShieldCheck } from 'lucide-react';
import { useNotification } from '../../contexts/NotificationContext.jsx';
import AdminCaseActions from '../../components/cases/AdminCaseActions.jsx';
import CaseBill from '../../components/cases/CaseBill.jsx';
import ManagedCaseConversation from '../../components/cases/ManagedCaseConversation.jsx';
import { useWorkflowActor, useWorkflowServices } from '../../contexts/WorkflowModeContext.jsx';
import { normalizeWorkflowRole } from '../../services/workflow/workflowRoles.js';
import { getCasePresentation } from '../../services/workflow/casePresentation.js';
import { buildReceiptPdf } from '../../services/workflow/receiptPdf.js';
import { projectClientCredential } from '../../utils/catalog/credentialRules.js';

const dollars = (value, currency = 'GHS') => `${currency} ${Number(value || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const label = value => String(value || 'unknown').replace(/([a-z])([A-Z])/g, '$1 $2').replaceAll('_', ' ').replace(/\b\w/g, letter => letter.toUpperCase());
const fields = 'w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 dark:border-[#394458] dark:bg-[#252b3b] dark:text-slate-100';
const toLocalDateTimeInput = value => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
};

const Panel = ({ title, subtitle, children }) => (
  <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm dark:border-[#293244] dark:bg-[#1a1f2e] sm:p-6">
    <div className="mb-4"><h2 className="text-lg font-semibold text-gray-950 dark:text-slate-100">{title}</h2>{subtitle && <p className="mt-1 text-sm text-gray-500 dark:text-slate-400">{subtitle}</p>}</div>
    {children}
  </section>
);

const ActionButton = ({ children, type = 'button', disabled, onClick, secondary = false }) => (
  <button type={type} disabled={disabled} onClick={onClick} className={`inline-flex items-center justify-center rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${secondary ? 'border border-gray-300 text-gray-800 hover:bg-gray-50 dark:border-[#394458] dark:text-slate-200 dark:hover:bg-[#252b3b]' : 'bg-primary text-white hover:bg-primary-hover'}`}>{children}</button>
);

const CaseTimeline = ({ record }) => (
  <ol className="space-y-3">
    {(record.history || []).map((event, index) => <li key={event.id || `${event.at}-${index}`} className="flex gap-3"><span className="mt-0.5 rounded-full bg-emerald-50 p-1.5 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300"><CheckCircle2 className="h-4 w-4" aria-hidden="true" /></span><span className="min-w-0 flex-1"><span className="block text-sm font-medium text-gray-800 dark:text-slate-200">{event.label || label(event.action)}</span><span className="mt-0.5 block text-xs text-gray-500 dark:text-slate-400">{event.actorRole ? `${label(event.actorRole)} · ` : ''}{event.at ? new Date(event.at).toLocaleString() : ''}</span>{event.details?.reason && <span className="mt-1 block text-xs text-gray-600 dark:text-slate-400">Reason: {event.details.reason}</span>}{event.details?.overrideReason && <span className="mt-1 block text-xs text-amber-800 dark:text-amber-200">Assignment override: {event.details.overrideReason}</span>}</span></li>)}
  </ol>
);

const ManagedCaseDetailPage = () => {
  const { caseId } = useParams();
  const navigate = useNavigate();
  const { role, userId } = useWorkflowActor();
  const normalizedRole = normalizeWorkflowRole(role);
  const services = useWorkflowServices();
  const { showNotification, confirm } = useNotification();
  const [record, setRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [busy, setBusy] = useState(false);
  const [declineReason, setDeclineReason] = useState('');
  const [providerVisitDate, setProviderVisitDate] = useState('');
  const [providerVisitNotes, setProviderVisitNotes] = useState('');
  const [reason, setReason] = useState('');
  const [receipt, setReceipt] = useState(null);
  const [receiptPdfBusy, setReceiptPdfBusy] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    services.cases.get(caseId, { role, userId }).then(async result => {
      if (!active) return;
      if (result.error) setLoadError(result.error.message);
      else {
        setRecord(result.data);
        if (services.receipts?.listForRole) {
          const receiptResult = await services.receipts.listForRole({ role, userId });
          if (active && !receiptResult.error) setReceipt(receiptResult.data.find(item => item.caseId === caseId) || null);
        }
        setProviderVisitDate(toLocalDateTimeInput(result.data.providerVisit?.scheduledAt));
        setProviderVisitNotes(result.data.providerVisit?.notes || '');
        setLoading(false);
        return;
      }
      setLoading(false);
    }).catch(error => {
      if (active) {
        setLoadError(error.message || 'This case could not be loaded.');
        setLoading(false);
      }
    });
    return () => { active = false; };
  }, [services, caseId, role, userId]);

  const apply = async (action, payload = {}) => {
    if (!record) return;
    setBusy(true);
    const result = await services.cases.apply(record.id, { role, userId, action, payload });
    setBusy(false);
    if (result.error) {
      showNotification(result.error.message, 'error');
      return false;
    }
    if (result.data.declinedByYou) {
      showNotification('You declined this job. Thank you for telling us.', 'success');
      navigate('/lucid/provider/work', { replace: true });
      return true;
    }
    setRecord(result.data);
    if (result.data.status === 'completed' && services.receipts?.listForRole) {
      const receiptResult = await services.receipts.listForRole({ role, userId });
      if (!receiptResult.error) setReceipt(receiptResult.data.find(item => item.caseId === record.id) || null);
    }
    showNotification('Request updated.', 'success');
    return true;
  };

  const downloadReceiptPdf = async () => {
    if (!receipt || !record || receiptPdfBusy) return;
    setReceiptPdfBusy(true);
    try {
      const doc = await buildReceiptPdf({
        ...receipt,
        caseRecord: record,
        client: normalizedRole === 'client' ? 'You' : record.clientName || 'Client',
        provider: normalizedRole === 'provider' ? 'You' : record.providerAssignment?.providerName || 'Provider',
      });
      doc.save(`Lucidkonnect-${record.reference}-receipt.pdf`);
      showNotification('A4 receipt PDF downloaded.', 'success');
    } catch {
      showNotification('The receipt PDF could not be created. Please try again.', 'error');
    } finally {
      setReceiptPdfBusy(false);
    }
  };

  const refresh = useCallback(async () => {
    const result = await services.cases.get(caseId, { role, userId });
    if (result.error) return;
    setRecord(result.data);
    const receiptResult = await services.receipts.listForRole({ role, userId });
    if (!receiptResult.error) setReceipt(receiptResult.data.find(item => item.caseId === caseId) || null);
  }, [services, caseId, role, userId]);

  if (loading) return <main className="min-h-[60vh] bg-gray-50 p-8 dark:bg-[#0f1117]"><p role="status" className="mx-auto max-w-4xl rounded-2xl bg-white p-6 text-gray-600 dark:bg-[#1a1f2e] dark:text-slate-300">Loading case…</p></main>;
  if (loadError || !record) return <main className="min-h-[60vh] bg-gray-50 p-8 dark:bg-[#0f1117]"><div role="alert" className="mx-auto max-w-4xl rounded-2xl bg-white p-6 dark:bg-[#1a1f2e]"><p className="font-semibold text-gray-900 dark:text-slate-100">Case unavailable</p><p className="mt-2 text-sm text-gray-600 dark:text-slate-400">{loadError || 'This case could not be found.'}</p><Link to="/lucid/dashboard" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-primary"><ArrowLeft className="h-4 w-4" />Return to dashboard</Link></div></main>;

  const serviceName = record.serviceNameSnapshot || record.service_name_snapshot || record.service || record.service_name || 'Managed service request';
  const range = record.clientRange || { min: record.suggested_range_min, max: record.suggested_range_max, currency: record.currency || 'GHS' };
  const clientCredential = normalizedRole === 'client' ? projectClientCredential(record.providerAssignment?.relevantVerifiedCredential, record.serviceId) : null;
  const clientPresentation = getCasePresentation(record.status);
  const conversationHref = audience => `/lucid/messages?conversation=${encodeURIComponent(`${audience}:${record.id}`)}&returnTo=${encodeURIComponent(`/lucid/cases/${record.id}`)}`;
  const requestCancellation = async () => {
    if (await confirm({ title: 'Cancel this request?', message: `${serviceName}, ${record.reference}. You cannot undo this, but you can send a new request at any time.`, confirmLabel: 'Cancel request', cancelLabel: 'Keep request', danger: true })) {
      apply('cancel_case');
    }
  };

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-8 dark:bg-[#0f1117] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="rounded-3xl bg-white p-6 shadow-sm dark:bg-[#1a1f2e] sm:p-8">
          <Link to={normalizedRole === 'provider' ? '/lucid/provider/work' : normalizedRole === 'admin' ? '/lucid/admin' : normalizedRole === 'inspector' ? '/lucid/inspector/visits' : '/lucid/cases'} className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"><ArrowLeft className="h-4 w-4" aria-hidden="true" />Back to workspace</Link>
          <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between"><div className="min-w-0"><p className="text-sm font-semibold uppercase tracking-wide text-primary">Request {record.reference}</p><h1 className="mt-2 text-3xl font-bold text-gray-950 dark:text-slate-100">{serviceName}</h1><p className="mt-2 max-w-2xl text-gray-600 dark:text-slate-400">{record.scope || record.description || 'Lucidkonnect coordinates the request, work, communication, and payment status.'}</p>{record.constructionWorkType && <p className="mt-2 text-sm font-medium text-primary">Construction work type: {record.constructionWorkType}</p>}</div><span className="inline-flex w-fit shrink-0 items-center gap-2 rounded-full bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-800 dark:bg-blue-950/40 dark:text-blue-200"><Clock3 className="h-4 w-4" aria-hidden="true" />{clientPresentation.label}</span></div>
        </header>

        {normalizedRole === 'client' && <section className="grid gap-4 rounded-2xl border border-blue-100 bg-blue-50 p-5 dark:border-blue-900/50 dark:bg-blue-950/20 sm:grid-cols-3 sm:p-6" aria-label="Current case status and next step">
          <div><p className="text-xs font-semibold text-blue-800 dark:text-blue-200">Current status</p><p className="mt-1 font-semibold text-blue-950 dark:text-blue-100">{clientPresentation.label}</p></div>
          <div><p className="text-xs font-semibold text-blue-800 dark:text-blue-200">Current owner</p><p className="mt-1 font-semibold text-blue-950 dark:text-blue-100">{clientPresentation.owner}</p></div>
          <div><p className="text-xs font-semibold text-blue-800 dark:text-blue-200">Next step</p><p className="mt-1 font-semibold text-blue-950 dark:text-blue-100">{clientPresentation.next}</p></div>
        </section>}
        {normalizedRole === 'client' && record.providerAssignment && <section className="rounded-2xl border border-gray-200 bg-white p-4 dark:border-[#394458] dark:bg-[#1a1f2e]" aria-label="Assigned Provider credential information"><h2 className="font-semibold text-gray-900 dark:text-slate-100">Provider credential</h2>{clientCredential ? <p className="mt-2 text-sm text-gray-700 dark:text-slate-300"><span className="font-medium">{clientCredential.title}</span> <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200"><ShieldCheck className="h-3.5 w-3.5" aria-hidden="true"/>{clientCredential.badge}</span></p> : <p className="mt-2 text-sm text-gray-600 dark:text-slate-400">No relevant credential has been verified by Lucidkonnect for this assignment.</p>}<p className="mt-2 text-xs text-gray-500">Credential details are limited to work relevant to this request. Certificate documents and numbers stay private.</p></section>}

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(300px,0.8fr)]">
          <div className="space-y-6">
            <Panel title="Request timeline" subtitle="What has happened so far."><CaseTimeline record={record} /></Panel>

            {normalizedRole === 'admin' && record.inspection && <Panel title="Inspector assessment" subtitle="Read this before you send the Provider."><dl className="grid gap-3 text-sm sm:grid-cols-2"><SummaryRow label="Feasibility" value={label(record.inspection.feasibility || 'feasible')} /><SummaryRow label="Site safety" value={label(record.inspection.safetyStatus || 'no known concern')} /><div className="sm:col-span-2"><SummaryRow label="Findings" value={record.inspection.findings || 'No findings recorded'} /></div>{record.inspection.scope && <div className="sm:col-span-2"><SummaryRow label="Proposed scope" value={record.inspection.scope} /></div>}</dl>{record.inspection.feasibilityNotes && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-950 dark:bg-amber-950/20 dark:text-amber-100">Feasibility notes: {record.inspection.feasibilityNotes}</p>}{record.inspection.safetyNotes && <p className="mt-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-950 dark:bg-rose-950/20 dark:text-rose-100">Safety notes: {record.inspection.safetyNotes}</p>}{record.inspection.evidence?.length > 0 && <ul className="mt-3 space-y-1 text-sm text-gray-700 dark:text-slate-300">{record.inspection.evidence.map((item, index) => <li key={`${item.name}-${index}`}>Evidence reference: {item.name}</li>)}</ul>}</Panel>}

            {normalizedRole === 'client' && (
              <Panel title="Client actions" subtitle="Your available next steps depend on the current case status.">
                <div className="space-y-4">
                  {record.status === 'completed' && <p className="text-sm text-gray-700 dark:text-slate-300">This request is complete. If there is a problem with the work, message Lucidkonnect.</p>}
                  {['work_completed', 'awaiting_payment', 'disputed'].includes(record.status) && <p className="text-sm text-gray-700 dark:text-slate-300">{record.status === 'work_completed' ? 'Please check the work. Message Lucidkonnect if anything is wrong. Your bill comes next.' : 'Your bill is under Bill and payment.'}</p>}
                  {record.status === 'inspector_bypass_pending' && <section className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900/50 dark:bg-amber-950/20"><div><h3 className="font-semibold text-amber-950 dark:text-amber-100">Would you like to continue without an Inspector?</h3><p className="mt-1 text-sm leading-6 text-amber-900 dark:text-amber-200">No suitable Inspector is available. If you agree, Lucidkonnect can assign a Provider. The Provider will assess the site after accepting and can then start the agreed work. You will not need to fill out another form.</p>{record.inspectorBypassRequest?.reason && <p className="mt-2 text-sm text-amber-900 dark:text-amber-200">Lucidkonnect’s note: {record.inspectorBypassRequest.reason}</p>}</div><div className="flex flex-col gap-2 sm:flex-row"><ActionButton disabled={busy} onClick={() => apply('approve_inspector_bypass')}>Yes, continue without Inspector</ActionButton><ActionButton secondary disabled={busy} onClick={() => apply('decline_inspector_bypass')}>No, keep looking for an Inspector</ActionButton></div></section>}
                  {record.status === 'inspector_bypass_approved' && <p className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-950 dark:bg-emerald-950/20 dark:text-emerald-100">You agreed to continue without an Inspector. Lucidkonnect is finding a Provider. No more information is needed from you right now.</p>}
                  {record.requestAmendment?.status === 'pending' && <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900/50 dark:bg-amber-950/20"><p className="font-semibold text-amber-950 dark:text-amber-100">Lucidkonnect proposed a request update</p><p className="mt-2 text-sm text-amber-900 dark:text-amber-200">Reason: {record.requestAmendment.reason}</p><dl className="mt-3 space-y-2 text-sm">{Object.entries(record.requestAmendment.proposed).map(([key, value]) => <div key={key} className="grid gap-1 sm:grid-cols-[150px_1fr]"><dt className="font-medium text-amber-900 dark:text-amber-200">{label(key)}</dt><dd className="text-amber-950 dark:text-amber-100">{String(value || 'Not provided')}</dd></div>)}</dl><div className="mt-4 flex flex-wrap gap-2"><ActionButton disabled={busy} onClick={() => apply('accept_request_amendment')}>Accept request update</ActionButton><ActionButton secondary disabled={busy} onClick={() => apply('reject_request_amendment', { reason })}>Decline and discuss with Lucidkonnect</ActionButton></div></div>}
                  {record.status === 'needs_information' && <div className="space-y-3"><label className="block text-sm font-medium text-gray-700 dark:text-slate-300">Information for Lucidkonnect<textarea className={`${fields} mt-1.5`} rows={3} value={reason} onChange={event => setReason(event.target.value)} placeholder="Add the requested information" /></label><ActionButton disabled={busy || !reason.trim()} onClick={() => apply('provide_information', { message: reason })}>Send information</ActionButton></div>}
                  {record.pendingPriceChange && <div className="space-y-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900/50 dark:bg-amber-950/20"><div><p className="text-xs font-semibold uppercase tracking-wide text-amber-800 dark:text-amber-200">Optional added work</p><h3 className="mt-1 text-lg font-semibold text-amber-950 dark:text-amber-100">Review this extra cost</h3><p className="mt-1 text-sm text-amber-900 dark:text-amber-200">The Provider can continue with the original request. This extra work will only happen if you approve it.</p></div><div className="rounded-xl bg-white p-4 text-sm dark:bg-[#1a1f2e]"><p className="font-semibold text-gray-900 dark:text-slate-100">{record.pendingPriceChange.scope}</p><p className="mt-1 text-gray-600 dark:text-slate-400">Why it is needed: {record.pendingPriceChange.reason}</p><dl className="mt-4 space-y-2"><SummaryRow label="Additional work cost" value={dollars(record.pendingPriceChange.amount, range.currency)} /></dl><p className="mt-3 text-xs leading-relaxed text-gray-500 dark:text-slate-400">If approved, the Provider will include this work in the final bill. Platform charges appear in the bill breakdown.</p></div><div className="flex flex-col gap-2 sm:flex-row"><ActionButton disabled={busy} onClick={() => apply('approve_price_change')}>Approve extra work</ActionButton><ActionButton secondary disabled={busy} onClick={() => apply('reject_price_change')}>Decline extra work</ActionButton></div><p className="text-xs text-amber-900 dark:text-amber-200">If you decline, this additional work will be left out of the job.</p></div>}
                  {['submitted', 'needs_information', 'offer_sent', 'provider_declined', 'accepted'].includes(record.status) && <div className="border-t border-gray-100 pt-4 dark:border-[#303a4c]"><div><p className="mb-3 text-sm leading-relaxed text-gray-600 dark:text-slate-400">You can cancel here until an Inspector is assigned. After that, message Lucidkonnect.</p><ActionButton secondary disabled={busy} onClick={requestCancellation}>Cancel this request</ActionButton></div></div>}
                </div>
              </Panel>
            )}

            {normalizedRole === 'provider' && <Panel title="Provider work actions" subtitle="Accept the job, then record your progress here."><ProviderActions record={record} declineReason={declineReason} setDeclineReason={setDeclineReason} providerVisitDate={providerVisitDate} setProviderVisitDate={setProviderVisitDate} providerVisitNotes={providerVisitNotes} setProviderVisitNotes={setProviderVisitNotes} busy={busy} apply={apply} currency={range.currency} /></Panel>}

            {normalizedRole === 'provider' && record.inspection && <Panel title="Inspector handoff" subtitle="Review the relevant assessment and safety notes before beginning the approved work."><dl className="grid gap-3 text-sm sm:grid-cols-2"><SummaryRow label="Feasibility" value={label(record.inspection.feasibility || 'feasible')} /><SummaryRow label="Site safety" value={label(record.inspection.safetyStatus || 'no known concern')} /><div className="sm:col-span-2"><SummaryRow label="Inspection findings" value={record.inspection.findings || 'No findings recorded'} /></div>{record.inspection.scope && <div className="sm:col-span-2"><SummaryRow label="Proposed scope" value={record.inspection.scope} /></div>}</dl>{record.inspection.feasibilityNotes && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-950 dark:bg-amber-950/20 dark:text-amber-100">Conditions: {record.inspection.feasibilityNotes}</p>}{record.inspection.safetyNotes && <p className="mt-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-950 dark:bg-rose-950/20 dark:text-rose-100">Safety precautions: {record.inspection.safetyNotes}</p>}</Panel>}

            {normalizedRole === 'inspector' && <Panel title="Inspection assessment" subtitle="Submit findings and a proposed scope for Lucidkonnect review. Lucidkonnect then sends the Provider to meet you."><InspectorActions record={record} busy={busy} apply={apply} /></Panel>}

            {normalizedRole === 'admin' && <Panel title="Admin case controls" subtitle="Only the steps that apply right now are shown."><AdminCaseActions record={record} busy={busy} apply={apply} services={services} /></Panel>}

            {normalizedRole === 'admin' && <Panel title="Bill and payment" subtitle="The client sees the charges. The provider sees only their share."><CaseBill record={record} onChanged={refresh} /></Panel>}

            {record.review && <Panel title="Client review" subtitle="Shared with the people involved in this completed service."><div className="flex items-center gap-2 text-amber-500" aria-label={`${record.review.rating} out of 5 stars`}>{'★'.repeat(record.review.rating)}<span className="text-sm font-semibold text-gray-800 dark:text-slate-200">{record.review.rating}/5</span></div>{record.review.comment && <p className="mt-2 text-sm text-gray-700 dark:text-slate-300">{record.review.comment}</p>}<p className="mt-2 text-xs text-gray-500 dark:text-slate-400">{new Date(record.review.submittedAt).toLocaleDateString()}</p></Panel>}

            {normalizedRole === 'admin' && <ManagedCaseConversation caseId={record.id} status={record.status} />}
            {normalizedRole === 'client' && <Panel title="People and messages" subtitle="All messages go through Lucidkonnect, so your contact details stay private.">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-gray-50 p-3 dark:bg-[#252b3b]"><div><p className="text-sm font-semibold text-gray-900 dark:text-slate-100">Lucidkonnect Admin/HR</p><p className="text-xs text-gray-500 dark:text-slate-400">Request review and support</p></div><Link to={conversationHref('client-admin')} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-gray-300 px-3 py-2 text-sm font-semibold text-gray-800 hover:bg-white dark:border-[#394458] dark:text-slate-100 dark:hover:bg-[#303a4c]"><MessageSquareText className="h-4 w-4" aria-hidden="true" />Message Lucidkonnect</Link></div>
                {record.assignedInspectorId ? <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-gray-50 p-3 dark:bg-[#252b3b]"><div><p className="text-sm font-semibold text-gray-900 dark:text-slate-100">Assigned Inspector</p><p className="text-xs text-gray-500 dark:text-slate-400">{record.inspectorAssignment?.inspectorName || 'Your case Inspector'}</p></div></div> : record.inspectorBypassConsent ? <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/20 dark:text-amber-100">You agreed to continue without a preliminary Inspector. Message Lucidkonnect here if you need help.</p> : <p className="text-sm text-gray-500 dark:text-slate-400">The Inspector’s name will appear here once one is assigned.</p>}
              </div>
            </Panel>}
            {normalizedRole === 'provider' && <Panel title="Assignment contacts" subtitle="Send every message through Lucidkonnect. Do not exchange phone numbers with the Client."><div className="flex flex-wrap gap-3"><Link to={conversationHref('provider-admin')} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-gray-300 px-3 py-2 text-sm font-semibold text-gray-800 hover:bg-gray-50 dark:border-[#394458] dark:text-slate-100 dark:hover:bg-[#252b3b]"><MessageSquareText className="h-4 w-4" aria-hidden="true" />Message Lucidkonnect</Link></div></Panel>}
            {normalizedRole === 'inspector' && <Panel title="Case contacts" subtitle="The client’s address and phone number are for this visit only. Do not share them with the Provider."><div className="flex flex-wrap gap-3"><Link to={conversationHref('inspector-admin')} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-gray-300 px-3 py-2 text-sm font-semibold text-gray-800 hover:bg-gray-50 dark:border-[#394458] dark:text-slate-100 dark:hover:bg-[#252b3b]"><MessageSquareText className="h-4 w-4" aria-hidden="true" />Message Lucidkonnect</Link></div>{record.assignedProviderId ? <p className="mt-3 text-sm text-gray-600 dark:text-slate-400">Assigned Provider: {record.providerAssignment?.providerName || 'Provider'}</p> : <p className="mt-3 text-sm text-gray-600 dark:text-slate-400">No Provider has accepted this job yet.</p>}</Panel>}
          </div>

          <aside className="space-y-6">
            {normalizedRole === 'provider' && <Panel title="Assignment details" subtitle="Only information needed for the assigned work is shown. Client identity, contact details, and direct messages are private."><dl className="space-y-3 text-sm"><SummaryRow label="Service" value={serviceName} /><SummaryRow label="Approved work scope" value={record.confirmedScope || record.scope || 'Confirmed after the inspection'} /><SummaryRow label="Service area" value={record.locationSummary || 'Shared by Lucidkonnect'} />{record.serviceLocation?.address && <SummaryRow label='Service address' value={[record.serviceLocation.address, record.serviceLocation.landmark, record.serviceLocation.area, record.city, record.region].filter(Boolean).join(', ')} />}{record.serviceLocation?.accessNotes && <SummaryRow label='Access notes' value={record.serviceLocation.accessNotes} />}{record.preferredDate && <SummaryRow label="Client preferred work window" value={[record.preferredDate, record.preferredTime].filter(Boolean).join(' · ')} />}{record.alternateDate && <SummaryRow label="Alternate work window" value={[record.alternateDate, record.alternateTime].filter(Boolean).join(' · ')} />}{record.providerVisit?.scheduledAt && <SummaryRow label="Your scheduled work visit" value={`${new Date(record.providerVisit.scheduledAt).toLocaleString()}${record.providerVisit.notes ? ` · ${record.providerVisit.notes}` : ''}`} />}{record.clientRange && <div><SummaryRow label="Client suggested range" value={`${dollars(range.min, range.currency)} – ${dollars(range.max, range.currency)}`} /><p className="mt-1 text-right text-xs text-gray-500 dark:text-slate-400">Optional guidance, not a quote or price cap.</p></div>}<SummaryRow label="Inspector" value={record.inspectorWaived ? 'None; Client agreed to proceed without preliminary assessment' : (record.inspectorAssignment?.inspectorName || 'Shown when it is time to go')} /><SummaryRow label="Lucidkonnect liaison" value={record.providerAssignment?.adminName || 'Lucidkonnect Admin/HR'} /></dl></Panel>}
            {normalizedRole !== 'provider' && <Panel title={normalizedRole === 'client' ? 'Your request' : 'Request details'} subtitle="Private account and contact details are not shown to Providers.">
              <dl className="space-y-3 text-sm"><SummaryRow label="Service" value={serviceName} /><SummaryRow label="Your description" value={record.requestAmendment?.original?.description || record.description || record.scope || 'No description saved'} />{record.requestAmendment && <div className="rounded-lg bg-amber-50 p-3 text-sm dark:bg-amber-950/20"><p className="font-semibold text-amber-950 dark:text-amber-100">Request change {label(record.requestAmendment.status)}</p>{record.requestAmendment.proposed?.description && <p className="mt-2 text-amber-900 dark:text-amber-200">Updated description: {record.requestAmendment.proposed.description}</p>}<p className="mt-2 text-xs text-amber-800 dark:text-amber-300">Reason: {record.requestAmendment.reason}</p></div>}<SummaryRow label="Service area" value={record.locationSummary || 'Managed by Lucidkonnect'} />{record.serviceLocation?.address && <SummaryRow label='Service address' value={[record.serviceLocation.address, record.serviceLocation.area, record.city, record.region].filter(Boolean).join(', ')} />}{record.serviceLocation?.accessNotes && <SummaryRow label='Access notes' value={record.serviceLocation.accessNotes} />}{record.requestContact && <SummaryRow label='Client contact' value={[record.requestContact.name, record.requestContact.phone, record.requestContact.email].filter(Boolean).map(line => <span key={line} className="block">{line}</span>)} />}{record.urgency && <SummaryRow label="Urgency" value={label(record.urgency)} />}{record.preferredDate && <SummaryRow label="Preferred visit" value={[record.preferredDate, record.preferredTime].filter(Boolean).join(' · ')} />}{record.alternateDate && <SummaryRow label="Alternate visit" value={[record.alternateDate, record.alternateTime].filter(Boolean).join(' · ')} />}{record.clientRange && <div><SummaryRow label="Suggested range" value={`${dollars(range.min, range.currency)} – ${dollars(range.max, range.currency)}`} /><p className="mt-1 text-right text-xs text-gray-500 dark:text-slate-400">Optional guidance only; not a quote or price cap.</p></div>}<SummaryRow label="Inspector" value={record.inspectionBypassConsent ? 'Client agreed to proceed without an Inspector' : (record.inspectorAssignment?.inspectorName || (record.assignedInspectorId ? 'Assigned' : 'Not assigned'))} /><SummaryRow label="Provider" value={record.assignedProviderId ? 'Assigned' : 'Not assigned'} /></dl>
            </Panel>}
            {normalizedRole !== 'inspector' && normalizedRole !== 'admin' && <Panel title="Bill and payment" subtitle={normalizedRole === 'client' ? 'Check every charge before you pay.' : 'What you earn on this job.'}><CaseBill record={record} onChanged={refresh} /></Panel>}
            <Panel title="Receipt" subtitle="Proof of payment for this request.">{receipt ? <><dl className="space-y-3 text-sm"><SummaryRow label="Issued" value={new Date(receipt.issuedAt).toLocaleDateString('en-GB')} /><SummaryRow label="Provider’s share" value={dollars(receipt.providerAmount, receipt.currency)} /><SummaryRow label="Lucidkonnect commission" value={dollars(receipt.platformAmount, receipt.currency)} /><SummaryRow label="Inspection fee" value={dollars(receipt.inspectorAmount, receipt.currency)} /><SummaryRow label="Total paid" value={dollars(receipt.totalAmount, receipt.currency)} /><SummaryRow label="Payment reference" value={receipt.paymentReference} /></dl><button type="button" onClick={downloadReceiptPdf} disabled={receiptPdfBusy} className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover disabled:cursor-wait disabled:opacity-70"><ArrowDownToLine className="h-4 w-4" aria-hidden="true" />{receiptPdfBusy ? 'Creating PDF…' : 'Download A4 PDF'}</button></> : <p className="text-sm text-gray-600 dark:text-slate-400">A receipt appears here after payment.</p>}<Link to="/lucid/transactions" className="mt-4 flex items-center gap-2 text-sm font-semibold text-primary hover:underline"><CircleDollarSign className="h-4 w-4" aria-hidden="true" />Open financial history</Link></Panel>
          </aside>
        </div>
      </div>
    </main>
  );
};

const SummaryRow = ({ label: title, value }) => <div className="flex justify-between gap-4"><dt className="max-w-[45%] shrink-0 text-gray-500 dark:text-slate-400">{title}</dt><dd className="text-right font-medium text-gray-900 dark:text-slate-100">{value}</dd></div>;

const ProviderActions = ({ record, declineReason, setDeclineReason, providerVisitDate, setProviderVisitDate, providerVisitNotes, setProviderVisitNotes, busy, apply, currency }) => {
  return <div className="space-y-4">
    {record.status === 'offer_sent' && <div className="space-y-4"><div className="rounded-xl bg-blue-50 p-4 text-sm text-blue-950 dark:bg-blue-950/20 dark:text-blue-100"><p className="font-semibold">Review this assignment before you respond</p><p className="mt-1">Review the request scope and service area. Client identity and direct contact remain private.</p>{record.inspectorWaived && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-amber-950 dark:bg-amber-950/30 dark:text-amber-100">The Client agreed to proceed without a preliminary Inspector. After you accept, assess the site, confirm the conditions with the Client, and start work when ready. No extra Client form is required.</p>}{record.inspection?.findings && <p className="mt-3 rounded-lg bg-white/70 p-3 dark:bg-[#1a1f2e]"><span className="font-semibold">Inspector findings:</span> {record.inspection.findings}</p>}{record.clientRange && <p className="mt-3 rounded-lg bg-white/70 p-3 dark:bg-[#1a1f2e]"><span className="font-semibold">Client’s suggested range:</span> {dollars(record.clientRange.min, currency)}–{dollars(record.clientRange.max, currency)} <span className="block text-xs">Optional guidance only. It is not a quote or price cap.</span></p>}</div><ActionButton disabled={busy} onClick={() => apply('accept_offer')}>Accept offer</ActionButton><form onSubmit={event => { event.preventDefault(); apply('decline_offer', { reason: declineReason.trim() }); }} className="grid gap-3 rounded-xl border border-gray-200 p-4 dark:border-[#303a4c]"><label className="text-sm font-medium text-gray-800 dark:text-slate-200">If declining, tell Lucidkonnect why<textarea required maxLength={1000} value={declineReason} onChange={event => setDeclineReason(event.target.value)} rows={2} className={`${fields} mt-1.5`} placeholder="For example, unavailable during the requested work window" /></label><button disabled={busy || !declineReason.trim()} className="w-fit rounded-xl border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-800 hover:bg-gray-50 disabled:opacity-50 dark:border-[#394458] dark:text-slate-200 dark:hover:bg-[#252b3b]">Decline offer with reason</button></form></div>}
     {['accepted', 'inspector_assigned', 'inspection_scheduled', 'inspection_reported'].includes(record.status) && <p className="rounded-xl bg-blue-50 p-4 text-sm text-blue-950 dark:bg-blue-950/20 dark:text-blue-100">{record.status === 'inspection_reported' ? 'The inspection is complete. Lucidkonnect is checking the report and will then send you the location. The Start work button will appear here, so please do not travel yet.' : 'You accepted this job. An Inspector visits first. Lucidkonnect will send you the location after the inspection, so please do not travel yet.'}</p>}
    {['provider_dispatched', 'work_in_progress'].includes(record.status) && <form onSubmit={event => { event.preventDefault(); apply('schedule_provider_visit', { scheduledAt: new Date(providerVisitDate).toISOString(), notes: providerVisitNotes.trim() }); }} className="grid gap-3 rounded-xl bg-blue-50 p-4 dark:bg-blue-950/20"><div><p className="text-sm font-semibold text-blue-950 dark:text-blue-100">Provider work schedule</p><p className="mt-1 text-xs text-blue-900 dark:text-blue-200">{record.inspectorWaived ? 'Share schedule changes with Lucidkonnect and the Client.' : 'This is separate from the Inspector’s assessment visit. Share schedule changes with Lucidkonnect and the Inspector.'}</p></div><label className="text-sm font-medium text-gray-800 dark:text-slate-200">Date and time<input aria-label="Provider work date and time" type="datetime-local" required min={toLocalDateTimeInput(Date.now() + 60000)} value={providerVisitDate} onChange={event => setProviderVisitDate(event.target.value)} className={`${fields} mt-1`} /></label><label className="text-sm font-medium text-gray-800 dark:text-slate-200">Work window or site note<textarea maxLength={500} value={providerVisitNotes} onChange={event => setProviderVisitNotes(event.target.value)} rows={2} className={`${fields} mt-1`} /></label><button disabled={busy} className="w-fit rounded-lg bg-primary px-3.5 py-2 text-sm font-semibold text-white disabled:opacity-50">Save Provider schedule</button></form>}
    {record.status === 'provider_dispatched' && <section className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/20"><div><h3 className="font-semibold text-emerald-950 dark:text-emerald-100">You can go to the site</h3><p className="mt-1 text-sm leading-6 text-emerald-900 dark:text-emerald-200">The address is under Assignment details. Meet the Inspector there and check the work together. Press Start work when you begin.</p></div><ActionButton disabled={busy} onClick={() => apply('start_work')}>Start work</ActionButton></section>}
     {record.status === 'work_in_progress' && <div className="space-y-4"><section className="space-y-4 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-900/50 dark:bg-amber-950/20"><div><h3 className="font-semibold text-amber-950 dark:text-amber-100">Need to do extra work?</h3><p className="mt-1 text-sm text-amber-900 dark:text-amber-200">Do not agree extra work or prices directly with the Client. You can continue the original job.</p></div>{record.pendingPriceChange ? <p className="rounded-xl bg-white p-3 text-sm text-amber-950 dark:bg-[#1a1f2e] dark:text-amber-100">Your added-work request is waiting for the Client. Keep to the original scope until they respond.</p> : <p className="text-sm text-amber-950 dark:text-amber-100">Message Lucidkonnect first, and wait for a reply before you start.</p>}</section><ActionButton secondary disabled={busy || Boolean(record.pendingPriceChange)} onClick={() => apply('complete_work')}>Mark work complete</ActionButton></div>}
     {record.pendingPriceChange && <div className="rounded-xl bg-amber-50 p-4 text-sm text-amber-950 dark:bg-amber-950/20 dark:text-amber-100"><p className="font-semibold">Additional work awaiting approval · {dollars(record.pendingPriceChange.amount, currency)}</p><p className="mt-1">{record.pendingPriceChange.scope}</p><p className="mt-1 text-xs">Reason: {record.pendingPriceChange.reason}. Continue only with the original request until the Client responds.</p></div>}
    {record.status === 'completed' && <p className="text-sm text-gray-600 dark:text-slate-400">This job is complete. Your share is under Bill and payment.</p>}
  </div>;
};

const INSPECTION_CHECKLIST = [
  ['access_reviewed', 'Access and work area reviewed'],
  ['hazards_reviewed', 'Likely site hazards reviewed'],
  ['materials_reviewed', 'Likely materials and equipment identified'],
  ['qualifications_reviewed', 'Required Provider skills or licence considered'],
  ['client_expectations_confirmed', 'Client expectations clarified'],
];
const asLocalDateTime = value => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
};
const minimumVisitTime = () => asLocalDateTime(new Date(Date.now() + 5 * 60 * 1000).toISOString());

const InspectorActions = ({ record, busy, apply }) => {
  const inspection = record.inspection || {};
  const [visitAt, setVisitAt] = useState(asLocalDateTime(record.inspectionVisit?.scheduledAt));
  const [visitNotes, setVisitNotes] = useState(record.inspectionVisit?.notes || '');
  const [findings, setFindings] = useState(inspection.findings || '');
  const [scope, setScope] = useState(inspection.scope || record.scope || '');
  const [feasibility, setFeasibility] = useState(inspection.feasibility || 'feasible');
  const [feasibilityNotes, setFeasibilityNotes] = useState(inspection.feasibilityNotes || '');
  const [safetyStatus, setSafetyStatus] = useState(inspection.safetyStatus || 'no_known_concern');
  const [safetyNotes, setSafetyNotes] = useState(inspection.safetyNotes || '');
  const [checklist, setChecklist] = useState(inspection.checklist || []);
  const [reportError, setReportError] = useState('');
  const reportable = ['inspector_assigned', 'inspection_scheduled'].includes(record.status);

  const toggleChecklist = value => setChecklist(current => current.includes(value) ? current.filter(item => item !== value) : [...current, value]);
  const submitReport = async event => {
    event.preventDefault();
    setReportError('');
    const saved = await apply('record_inspection', { findings, scope, feasibility, feasibilityNotes, safetyStatus, safetyNotes, checklist });
    if (!saved) setReportError('The report could not be saved. Review the form and try again.');
  };
  const scheduleVisit = event => {
    event.preventDefault();
    const date = new Date(visitAt);
    if (Number.isNaN(date.getTime()) || date.getTime() <= Date.now()) return;
    apply('schedule_inspection', { scheduledAt: date.toISOString(), notes: visitNotes });
  };

  return <div className="space-y-5">
    {reportable && <>
      <section className="rounded-xl border border-blue-100 bg-blue-50/60 p-4 dark:border-blue-900/40 dark:bg-blue-950/20">
        <div><h3 className="font-semibold text-gray-950 dark:text-slate-100">Site visit schedule</h3><p className="mt-1 text-sm text-gray-600 dark:text-slate-400">Set the time you plan to visit. The client will be told.</p></div>
        {record.inspectionVisit?.scheduledAt && <p className="mt-3 rounded-lg bg-white p-3 text-sm font-medium text-blue-900 dark:bg-[#1a1f2e] dark:text-blue-100">Current visit: {new Date(record.inspectionVisit.scheduledAt).toLocaleString()}{record.inspectionVisit.notes ? ` · ${record.inspectionVisit.notes}` : ''}</p>}
        <form onSubmit={scheduleVisit} className="mt-3 grid gap-3 lg:grid-cols-2 lg:items-end">
          <label className="block text-sm font-medium text-gray-700 dark:text-slate-300">Visit date and time<input required type="datetime-local" min={minimumVisitTime()} value={visitAt} onChange={event => setVisitAt(event.target.value)} className={`${fields} mt-1`} /></label>
          <label className="block text-sm font-medium text-gray-700 dark:text-slate-300">Visit note (optional)<input maxLength={300} value={visitNotes} onChange={event => setVisitNotes(event.target.value)} className={`${fields} mt-1`} placeholder="For example, Client prefers a morning visit" /></label>
          <ActionButton type="submit" disabled={busy || !visitAt || new Date(visitAt).getTime() <= Date.now()}>{busy ? 'Saving…' : record.inspectionVisit?.scheduledAt ? 'Update visit' : 'Schedule visit'}</ActionButton>
        </form>
      </section>

      <form onSubmit={submitReport} className="space-y-4">
        <div><h3 className="font-semibold text-gray-950 dark:text-slate-100">Assessment report</h3><p className="mt-1 text-sm text-gray-600 dark:text-slate-400">Lucidkonnect reviews this report, and the Provider will read it. Do not include the client’s name or phone number.</p></div>
        <label className="block text-sm font-medium text-gray-700 dark:text-slate-300">Inspection findings<textarea required maxLength={4000} value={findings} onChange={event => setFindings(event.target.value)} rows={4} className={`${fields} mt-1`} placeholder="What did you observe at the site?" /></label>
        <label className="block text-sm font-medium text-gray-700 dark:text-slate-300">Feasibility outcome<select required value={feasibility} onChange={event => setFeasibility(event.target.value)} className={`${fields} mt-1`}><option value="feasible">Feasible</option><option value="feasible_with_conditions">Feasible with conditions</option><option value="not_feasible">Not feasible</option></select></label>
        {feasibility !== 'feasible' && <label className="block text-sm font-medium text-gray-700 dark:text-slate-300">Conditions or reason required<textarea required maxLength={2000} value={feasibilityNotes} onChange={event => setFeasibilityNotes(event.target.value)} rows={3} className={`${fields} mt-1`} placeholder={feasibility === 'not_feasible' ? 'Explain why this request cannot safely or practically proceed.' : 'Describe the conditions Lucidkonnect must address before assigning a Provider.'} /></label>}
        {feasibility !== 'not_feasible' && <label className="block text-sm font-medium text-gray-700 dark:text-slate-300">Proposed work scope<textarea required maxLength={3000} value={scope} onChange={event => setScope(event.target.value)} rows={3} className={`${fields} mt-1`} placeholder="Describe the work this inspection supports." /></label>}
        <label className="block text-sm font-medium text-gray-700 dark:text-slate-300">Site safety status<select required value={safetyStatus} onChange={event => setSafetyStatus(event.target.value)} className={`${fields} mt-1`}><option value="no_known_concern">No known safety concern</option><option value="precautions_required">Precautions required</option><option value="unsafe_stop">Unsafe — stop and escalate</option></select></label>
        {safetyStatus !== 'no_known_concern' && <label className="block text-sm font-medium text-gray-700 dark:text-slate-300">Safety notes required<textarea required maxLength={2000} value={safetyNotes} onChange={event => setSafetyNotes(event.target.value)} rows={3} className={`${fields} mt-1`} placeholder="Describe the hazard, precaution, or escalation taken." /></label>}

        <fieldset className="rounded-xl border border-gray-200 p-4 dark:border-[#394458]"><legend className="px-1 text-sm font-semibold text-gray-800 dark:text-slate-200">Inspection checklist</legend><div className="mt-2 grid gap-2 sm:grid-cols-2">{INSPECTION_CHECKLIST.map(([value, text]) => <label key={value} className="flex items-start gap-2 rounded-lg bg-gray-50 p-3 text-sm text-gray-700 dark:bg-[#252b3b] dark:text-slate-200"><input type="checkbox" checked={checklist.includes(value)} onChange={() => toggleChecklist(value)} className="mt-0.5 accent-blue-600" />{text}</label>)}</div></fieldset>

        {reportError && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{reportError}</p>}
        <button disabled={busy || !findings.trim() || (feasibility !== 'feasible' && !feasibilityNotes.trim()) || (feasibility !== 'not_feasible' && !scope.trim()) || (safetyStatus !== 'no_known_concern' && !safetyNotes.trim())} className="min-h-11 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{busy ? 'Submitting report…' : 'Submit assessment to Lucidkonnect'}</button>
      </form>
    </>}

    {record.inspection && <section className="space-y-3 rounded-xl border border-gray-200 p-4 dark:border-[#394458]"><div><h3 className="font-semibold text-gray-950 dark:text-slate-100">Submitted inspection report</h3><p className="mt-1 text-xs text-gray-500 dark:text-slate-400">Submitted {record.inspection.submittedAt ? new Date(record.inspection.submittedAt).toLocaleString() : 'on record'}. Lucidkonnect reviews the feasibility and confirms the final scope.</p></div><dl className="grid gap-3 text-sm sm:grid-cols-2"><SummaryRow label="Feasibility" value={label(record.inspection.feasibility || 'feasible')} /><SummaryRow label="Safety" value={label(record.inspection.safetyStatus || 'no known concern')} /><div className="sm:col-span-2"><SummaryRow label="Findings" value={record.inspection.findings || 'No findings recorded'} /></div>{record.inspection.scope && <div className="sm:col-span-2"><SummaryRow label="Proposed scope" value={record.inspection.scope} /></div>}</dl>{record.inspection.feasibilityNotes && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950 dark:bg-amber-950/20 dark:text-amber-100">Feasibility notes: {record.inspection.feasibilityNotes}</p>}{record.inspection.safetyNotes && <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-950 dark:bg-rose-950/20 dark:text-rose-100">Safety notes: {record.inspection.safetyNotes}</p>}{record.inspection.checklist?.length > 0 && <p className="text-xs text-gray-600 dark:text-slate-400">Checklist completed: {record.inspection.checklist.map(value => INSPECTION_CHECKLIST.find(([item]) => item === value)?.[1] || value).join(' · ')}</p>}{record.inspection.evidence?.length > 0 && <ul className="space-y-1 text-sm text-gray-700 dark:text-slate-300">{record.inspection.evidence.map((item, index) => <li key={`${item.name}-${index}`}>Evidence reference: {item.name}</li>)}</ul>}</section>}
    {record.status === 'work_in_progress' && <p className="rounded-lg bg-blue-50 p-3 text-sm text-blue-900 dark:bg-blue-950/20 dark:text-blue-100">Your preliminary assessment is complete. Provider work and Client payment continue without Inspector bill approval.</p>}
    {!reportable && !record.inspection && record.status !== 'work_in_progress' && <p className="text-sm text-gray-600 dark:text-slate-400">Assessment actions are available only for cases assigned to this Inspector and awaiting inspection.</p>}
  </div>;
};

export default ManagedCaseDetailPage;
