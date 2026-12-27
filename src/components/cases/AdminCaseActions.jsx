// HR controls for one request: offer it, send an inspector, then release the address to the provider.
// The database checks every step again, so this file only decides what to show.
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquareText } from 'lucide-react';
import { useNotification } from '../../contexts/NotificationContext.jsx';

const field = 'mt-1 w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 dark:border-[#394458] dark:bg-[#252b3b] dark:text-slate-100';
const label = 'block text-sm font-medium text-gray-700 dark:text-slate-300';
const primary = 'min-h-11 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50';
const secondary = 'min-h-11 rounded-xl border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-800 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#394458] dark:text-slate-200 dark:hover:bg-[#252b3b]';

const OFFER_STATUSES = ['submitted', 'provider_declined', 'offer_sent'];
const INSPECTOR_STATUSES = ['accepted', 'inspector_assigned', 'inspection_scheduled'];
const CLOSED_STATUSES = ['work_in_progress', 'work_completed', 'awaiting_payment', 'disputed', 'completed', 'cancelled', 'not_feasible', 'resolved'];

const Section = ({ title, children }) => <section className="space-y-3 rounded-xl border border-gray-200 p-4 dark:border-[#394458]"><h3 className="font-semibold text-gray-900 dark:text-slate-100">{title}</h3>{children}</section>;

const PersonPicker = ({ kind, load, category, selectedId, onSelect }) => {
  const [people, setPeople] = useState([]);
  const [search, setSearch] = useState('');
  const [state, setState] = useState('loading');

  useEffect(() => {
    let active = true;
    load().then(result => {
      if (!active) return;
      setPeople(result.data || []);
      setState(result.error ? 'error' : 'ready');
    }).catch(() => { if (active) setState('error'); });
    return () => { active = false; };
  }, [load]);

  const matches = person => person.categories.includes(category);
  const shown = people
    .filter(person => [person.displayName, person.homeCity, person.region, ...person.categories].join(' ').toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()))
    .sort((left, right) => Number(matches(right)) - Number(matches(left)));

  if (state === 'loading') return <p role="status" className="text-sm text-gray-600 dark:text-slate-300">Loading {kind}s…</p>;
  if (state === 'error') return <p role="alert" className="text-sm text-red-700 dark:text-red-300">The {kind}s could not be loaded. Refresh the page to try again.</p>;
  if (!people.length) return <p className="text-sm text-gray-600 dark:text-slate-300">There are no active {kind}s yet.</p>;
  return <>
    <label className={label}>Search {kind}s<input type="search" value={search} onChange={event => setSearch(event.target.value)} className={field} placeholder="Name, service, city or region" /></label>
    {!shown.length && <p className="text-sm text-gray-600 dark:text-slate-300">No {kind} matches that search.</p>}
    <div className="grid max-h-80 gap-2 overflow-y-auto sm:grid-cols-2">{shown.map(person => <label key={person.id} className="flex cursor-pointer items-start gap-3 rounded-lg border border-gray-200 bg-white p-3 hover:border-primary dark:border-[#394458] dark:bg-[#252b3b]">
      <input type="radio" name={kind} checked={selectedId === person.id} onChange={() => onSelect(person.id)} className="mt-1 accent-blue-600" />
      <span className="min-w-0 text-sm"><span className="font-medium text-gray-900 dark:text-slate-100">{person.displayName}</span>{matches(person) && <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300">Best fit</span>}
        <span className="mt-1 block text-xs text-gray-600 dark:text-slate-400">{person.categories.join(', ') || 'No services listed'}</span>
        <span className="mt-1 block text-xs text-gray-500 dark:text-slate-400">{[person.homeCity, person.region].filter(Boolean).join(', ') || 'Area not set'}</span></span>
    </label>)}</div>
  </>;
};

export default function AdminCaseActions({ record, busy, apply, services }) {
  const { confirm } = useNotification();
  const [personId, setPersonId] = useState('');
  const [question, setQuestion] = useState('');
  const [replaceReason, setReplaceReason] = useState('');
  const [closeReason, setCloseReason] = useState('');
  const [scope, setScope] = useState(record.inspection?.scope || record.description || '');
  const [changing, setChanging] = useState(false);

  useEffect(() => {
    setPersonId(''); setChanging(false); setReplaceReason(''); setQuestion('');
    setScope(record.inspection?.scope || record.description || '');
  }, [record.status, record.inspection?.scope, record.description]);

  const { status } = record;
  const providerName = record.providerAssignment?.providerName || 'The provider';
  const inspectorName = record.inspectorAssignment?.inspectorName || 'The inspector';
  const notFeasible = record.inspection?.feasibility === 'not_feasible';
  const showProviders = OFFER_STATUSES.includes(status) && (status !== 'offer_sent' || changing);
  const showInspectors = INSPECTOR_STATUSES.includes(status) && (status === 'accepted' || changing);
  const messageLink = audience => `/lucid/messages?conversation=${encodeURIComponent(`${audience}:${record.id}`)}&returnTo=${encodeURIComponent(`/lucid/cases/${record.id}`)}`;

  return <div className="space-y-5">
    {status === 'offer_sent' && !changing && <Section title="Waiting for the provider"><p className="text-sm text-gray-700 dark:text-slate-300">{providerName} has the job description and can accept or decline.</p><button type="button" className={secondary} onClick={() => setChanging(true)}>Choose another provider</button></Section>}

    {showProviders && <Section title={status === 'provider_declined' ? 'Choose another provider' : 'Choose a provider'}>
      <p className="text-sm text-gray-600 dark:text-slate-400">People who offer this service are listed first, but you can choose anyone. They will see the job description and the city only.</p>
      <PersonPicker kind="provider" load={services.assignments.searchProviderCandidates} category={record.category} selectedId={personId} onSelect={setPersonId} />
      <button type="button" className={primary} disabled={busy || !personId} onClick={() => apply('offer_provider', { providerId: personId })}>Send job offer</button>
    </Section>}

    {['inspector_assigned', 'inspection_scheduled'].includes(status) && !changing && <Section title="Inspection"><p className="text-sm text-gray-700 dark:text-slate-300">{status === 'inspector_assigned' ? `${inspectorName} needs to set a visit time.` : `${inspectorName} will visit on ${new Date(record.inspectionVisit?.scheduledAt).toLocaleString()}.`}</p><button type="button" className={secondary} onClick={() => setChanging(true)}>Change inspector</button></Section>}

    {showInspectors && <Section title={status === 'accepted' ? 'Choose an inspector' : 'Change the inspector'}>
      <p className="text-sm text-gray-600 dark:text-slate-400">{status === 'accepted' ? `${providerName} accepted the job. ` : ''}The inspector will see the client’s address and phone number, so choose only someone Lucidkonnect has checked.</p>
      <PersonPicker kind="inspector" load={services.assignments.searchEligible} category={record.category} selectedId={personId} onSelect={setPersonId} />
      {status !== 'accepted' && <label className={label}>Why are you changing the inspector?<textarea maxLength={1000} rows={2} value={replaceReason} onChange={event => setReplaceReason(event.target.value)} className={field} /></label>}
      <button type="button" className={primary} disabled={busy || !personId || (status !== 'accepted' && !replaceReason.trim())} onClick={() => apply('assign_inspector', { inspectorId: personId, reassignmentReason: replaceReason.trim() })}>Send inspector</button>
    </Section>}

    {status === 'inspection_reported' && !notFeasible && <Section title="Send the provider">
      <p className="text-sm text-gray-600 dark:text-slate-400">Check the inspector’s report, then confirm the work. {providerName} will receive the address and be asked to go. They will not see the client’s name or phone number.</p>
      <label className={label}>Work to be done<textarea required rows={4} maxLength={6000} value={scope} onChange={event => setScope(event.target.value)} className={field} /></label>
      <button type="button" className={primary} disabled={busy || !scope.trim()} onClick={() => apply('send_provider', { scope: scope.trim() })}>Confirm work and send provider</button>
    </Section>}

    {status === 'provider_dispatched' && <Section title="Provider on the way"><p className="text-sm text-gray-700 dark:text-slate-300">{providerName} has the address. They will press Start work when they arrive.</p></Section>}
    {status === 'work_completed' && <Section title="Work complete"><p className="text-sm text-gray-700 dark:text-slate-300">Check with the client that they are satisfied, then prepare the bill below.</p></Section>}

    {status === 'submitted' && <Section title="Ask the client a question">
      <label className={label}>Your question<textarea rows={2} maxLength={2000} value={question} onChange={event => setQuestion(event.target.value)} className={field} /></label>
      <button type="button" className={secondary} disabled={busy || !question.trim()} onClick={() => apply('request_information', { message: question.trim() })}>Send question</button>
    </Section>}

    <div className="flex flex-wrap gap-3">
      {[['client-admin', 'Message client', true], ['provider-admin', 'Message provider', record.assignedProviderId], ['inspector-admin', 'Message inspector', record.assignedInspectorId]].filter(item => item[2]).map(([audience, text]) => <Link key={audience} to={messageLink(audience)} className={`${secondary} inline-flex items-center gap-2`}><MessageSquareText className="h-4 w-4" aria-hidden="true" />{text}</Link>)}
    </div>

    {!CLOSED_STATUSES.includes(status) && <Section title="Close this request">
      <label className={label}>Reason (staff only)<textarea rows={2} maxLength={1000} value={closeReason} onChange={event => setCloseReason(event.target.value)} className={field} /></label>
      <button type="button" className={secondary} disabled={busy || !closeReason.trim()} onClick={async () => { if (await confirm({ title: `Close request ${record.reference}?`, message: 'Everyone involved will be told. You cannot reopen it.', confirmLabel: 'Close request', danger: true })) apply(notFeasible && status === 'inspection_reported' ? 'mark_not_feasible' : 'cancel_case', { reason: closeReason.trim() }); }}>{notFeasible && status === 'inspection_reported' ? 'Close as not feasible' : 'Cancel request'}</button>
    </Section>}
  </div>;
}
