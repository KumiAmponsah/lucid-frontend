import { getAppUrl } from '../../utils/appUrl.js';
import { supabase } from '../supabaseClient.js';
import { LAUNCH_SERVICES, getCategoryNameForService } from '../../data/catalog/launchServices.js';
import { normalizeWorkflowRole } from './workflowRoles.js';

const unsupported = feature => ({
  data: null,
  error: { code: 'BACKEND_OPERATION_NOT_IMPLEMENTED', message: `${feature} is not connected to Supabase yet.` },
});

const normalizeRole = normalizeWorkflowRole;

// Throws when an upload fails, so image data is never written into a database column by mistake.
const uploadBase64Image = async (base64Str, bucket, userId) => {
  if (!base64Str || !base64Str.startsWith('data:image')) return base64Str;
  const blob = await (await fetch(base64Str)).blob();
  const fileExt = blob.type.split('/')[1] || 'jpeg';
  const filePath = `${userId}/${crypto.randomUUID()}.${fileExt}`;

  const { error } = await supabase.storage.from(bucket).upload(filePath, blob);
  if (error) throw new Error(`A photo could not be uploaded, so nothing was saved. ${error.message}`);
  return supabase.storage.from(bucket).getPublicUrl(filePath).data.publicUrl;
};

// Photos and voice messages live in a private folder for each conversation.
const MESSAGE_FILES = 'message-files';
const FILE_LABELS = { image: 'Photo', audio: 'Voice message' };
const FILE_EXTENSIONS = { 'image/jpeg': 'jpg', 'audio/mp4': 'm4a', 'audio/webm': 'webm', 'audio/ogg': 'ogg' };
const MAX_MESSAGE_FILE_BYTES = 5 * 1024 * 1024;

const throwOnError = ({ data, error }) => {
  if (error) throw error;
  return data;
};

const asSingle = value => (Array.isArray(value) ? value[0] : value) || {};
const serviceIdsForCategories = categories => LAUNCH_SERVICES
  .filter(service => (categories || []).includes(service.categoryName))
  .map(service => service.id);

// The cases table has no confirmed columns for these answers yet. Keep them with the
// description so staff can see them instead of losing them on submission.
const describeRequest = payload => {
  const extras = [
    payload.constructionWorkType && `Type of construction work: ${payload.constructionWorkType}`,
    payload.urgency === 'urgent' && 'Urgency: as soon as possible',
    (payload.alternateDate || payload.alternateTime) && `Alternate time: ${[payload.alternateDate, payload.alternateTime].filter(Boolean).join(' at ')}`,
    payload.preferVerifiedCredential && 'Preference: a Provider with a verified credential',
  ].filter(Boolean);
  return extras.length ? `${payload.description}\n\n${extras.join('\n')}` : payload.description;
};

// The database decides which details each person may see. Pages never read the request tables directly.
const toCase = row => ({
  ...row,
  category: getCategoryNameForService(row.service),
  serviceId: LAUNCH_SERVICES.find(service => service.name === row.service)?.id || null,
});

const STAFF_CONVERSATIONS = ['client-admin', 'provider-admin', 'inspector-admin'];
const UUID_PATTERN = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

// Pages link to a conversation by thread id, by case id, or as "client-admin:<case id>".
// Messages are stored by thread id, so find the thread before reading or sending.
const findThread = async (reference, { role, userId }) => {
  const [prefix, suffix] = String(reference).includes(':') ? String(reference).split(':') : [null, reference];
  if (!UUID_PATTERN.test(suffix)) return null;
  // Only conversations with Lucidkonnect staff exist so far. Never send an Inspector's message elsewhere.
  if (prefix && !STAFF_CONVERSATIONS.includes(prefix)) return null;
  const isAdmin = normalizeRole(role) === 'admin';
  const query = () => {
    const threads = supabase.from('case_threads').select('id, case_id, client_id');
    return isAdmin ? threads : threads.eq('client_id', userId);
  };
  if (!prefix) {
    const direct = throwOnError(await query().eq('id', suffix).maybeSingle());
    if (direct) return direct;
  }
  const matches = throwOnError(await query().eq('case_id', suffix).order('created_at', { ascending: true })) || [];
  if (!isAdmin) return matches[0] || null;
  const caseRow = (throwOnError(await supabase.rpc('lk_cases', { p_case: suffix })) || [])[0];
  const participant = { 'provider-admin': caseRow?.assignedProviderId, 'inspector-admin': caseRow?.assignedInspectorId }[prefix] ?? (prefix && prefix !== 'client-admin' ? null : caseRow?.client_id);
  return matches.find(thread => thread.client_id === participant) || null;
};

// Update, remove and add in place, so a failed save never leaves the account without its saved records.
const saveAddresses = async (userId, locations) => {
  const table = () => supabase.from('saved_addresses');
  const existing = new Set((throwOnError(await table().select('id').eq('user_id', userId)) || []).map(row => row.id));
  const toRow = location => ({
    user_id: userId,
    label: location.label,
    region: location.region,
    city: location.city,
    area: location.area,
    address: location.address,
    access_notes: location.accessNotes,
    is_default: Boolean(location.isDefault),
  });
  // Non-default rows first, so two rows are never the default at the same time.
  const kept = locations.filter(location => existing.has(location.id)).sort((a, b) => Number(Boolean(a.isDefault)) - Number(Boolean(b.isDefault)));
  for (const location of kept) throwOnError(await table().update(toRow(location)).eq('id', location.id).eq('user_id', userId));
  const added = locations.filter(location => !existing.has(location.id));
  if (added.length) throwOnError(await table().insert(added.map(toRow)));
  const keptIds = new Set(kept.map(location => location.id));
  const removed = [...existing].filter(id => !keptIds.has(id));
  if (removed.length) throwOnError(await table().delete().eq('user_id', userId).in('id', removed));
};

// An unchanged credential is left alone, so saving a profile does not undo a staff verification.
const saveCredentials = async (userId, credentials) => {
  const table = () => supabase.from('credentials');
  const existing = new Map((throwOnError(await table().select('*').eq('user_id', userId)) || []).map(row => [row.id, row]));
  const same = (left, right) => String(left ?? '') === String(right ?? '');
  for (const credential of credentials) {
    const row = {
      credential_type_id: credential.credentialTypeId,
      service_id: credential.serviceId || null,
      issuer: credential.issuer,
      level: credential.level,
      certificate_number: credential.certificateNumber,
      issued_year: credential.issuedYear,
      expires_at: credential.expiresAt || null,
      evidence_object_key: credential.evidenceObjectKey || null,
    };
    const current = existing.get(credential.id);
    if (current && Object.entries(row).every(([key, value]) => same(current[key], value))) continue;
    const verification_status = row.evidence_object_key ? 'document_uploaded' : 'self_declared';
    throwOnError(current
      ? await table().update({ ...row, verification_status }).eq('id', credential.id).eq('user_id', userId)
      : await table().insert({ ...row, id: credential.id, user_id: userId, verification_status }));
  }
  const keptIds = new Set(credentials.map(credential => credential.id));
  const removed = [...existing.keys()].filter(id => !keptIds.has(id));
  if (removed.length) throwOnError(await table().delete().eq('user_id', userId).in('id', removed));
};

// Runs the "paystack" function on Supabase and returns its own message when it refuses.
const callPaystack = async body => {
  const { data, error } = await supabase.functions.invoke('paystack', { body });
  if (!error) return { data, error: null };
  const answer = await error.context?.json?.().catch(() => null);
  return { data: null, error: { message: answer?.error || 'The payment service could not be reached. Please try again, or message us.' } };
};

export const createLiveWorkflowService = () => {
  const cases = {
    async create(payload, { userId }) {
      if (!userId) return { data: null, error: { message: 'You must be signed in to submit a request.' } };
      const { data, error } = await supabase.rpc('lk_submit_request', { p: {
        service: payload.service,
        description: describeRequest(payload),
        preferredDate: payload.preferredDate,
        preferredTime: payload.preferredTime,
        rangeMin: payload.clientRange?.min,
        rangeMax: payload.clientRange?.max,
        currency: payload.clientRange?.currency,
        region: payload.region,
        city: payload.city,
        ...payload.serviceLocation,
        contactName: payload.requestContact?.name,
        contactPhone: payload.requestContact?.phone,
        contactEmail: payload.requestContact?.email,
        contactPreference: payload.requestContact?.preference,
      } });
      return { data, error };
    },

    async listForRole({ role, userId }) {
      if (!userId) return { data: [], error: null };
      const { data, error } = await supabase.rpc('lk_cases');
      if (error) return { data: null, error };
      return { data: (data || []).filter(row => row.viewer === normalizeRole(role)).map(toCase), error: null };
    },

    async get(caseId) {
      const notFound = { data: null, error: { code: 'NOT_AUTHORIZED', message: 'This request is not available to your account.' } };
      if (!UUID_PATTERN.test(caseId)) return notFound;
      const { data, error } = await supabase.rpc('lk_cases', { p_case: caseId });
      if (error) return { data: null, error };
      return data?.length ? { data: toCase(data[0]), error: null } : notFound;
    },

    async apply(caseId, { action, payload }) {
      const { data, error } = await supabase.rpc('lk_case_action', { p_case: caseId, p_action: action, p: payload || {} });
      if (error) return { data: null, error };
      return { data: data.service ? toCase(data) : data, error: null };
    },

    async searchProviderCandidates() {
      const { data: providers, error: provError } = await supabase
        .from('profiles')
        .select(`
          *,
          provider_profiles!provider_profiles_user_id_fkey (*)
        `)
        .eq('is_active', true);

      if (provError) return { data: null, error: provError };

      const formattedProviders = (providers || []).filter(p => normalizeRole(p.role) === 'provider').map(p => {
        const profile = asSingle(p.provider_profiles);
        return {
          id: p.id,
          displayName: `${p.first_name || ''} ${p.last_name || ''}`.trim() || 'Provider',
          email: p.email || '',
          phone: p.phone_number || profile.phone_number || '',
          homeCity: p.city || profile.location || '',
          region: p.state || profile.region || '',
          categories: profile.categories || [],
          serviceIds: serviceIdsForCategories(profile.categories),
          availability: profile.schedule_status || 'Available',
          assignmentCapacity: profile.assignment_capacity || 'Open',
          // Unknown until real locations and reviews are connected. Do not substitute estimates.
          distanceKm: null,
          withinDefaultRadius: null,
          averageRating: null,
          reviewCount: 0,
          credentials: []
        };
      });

      return { data: formattedProviders, error: null };
    },
    
  };

  const messages = {
    async listConversations({ role, userId }) {
      if (!userId) return { data: [], error: null };
      const normalized = normalizeRole(role);

      let query = supabase
        .from('case_threads')
        .select(`
          id, 
          case_id, 
          client_id,
          created_at,
          case_messages ( body, created_at, sender_role )
        `)
        .order('created_at', { ascending: false });

      if (normalized !== 'admin') {
        query = query.eq('client_id', userId);
      }

      const [{ data: threads, error }, caseResult] = await Promise.all([query, supabase.rpc('lk_cases')]);
      if (error) return { data: null, error };
      const casesById = new Map((caseResult.data || []).map(row => [row.id, row]));

      const clientIds = [...new Set((threads || []).map(t => t.client_id).filter(Boolean))];
      let profilesMap = {};
      
      if (clientIds.length > 0) {
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id, first_name, last_name, avatar_url, role')
          .in('id', clientIds);
          
        if (profiles) {
          profilesMap = profiles.reduce((acc, p) => {
            acc[p.id] = p;
            return acc;
          }, {});
        }
      }

      const formatted = (threads || []).map(thread => {
        const threadMessages = thread.case_messages || [];
        threadMessages.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
        const lastMsg = threadMessages[0];
        
        const profile = profilesMap[thread.client_id] || {};
        const actualName = [profile.first_name, profile.last_name].filter(Boolean).join(' ') || 'User';

        return {
          id: thread.id,
          caseId: thread.case_id,
          clientId: thread.client_id,
          serviceName: [casesById.get(thread.case_id)?.service, casesById.get(thread.case_id)?.reference].filter(Boolean).join(' · ') || 'Earlier request',
          audience: 'client-admin',
          caseStatus: casesById.get(thread.case_id)?.status,
          participantRole: normalized === 'admin' ? (profile.role || 'client') : 'admin',
          otherUserName: actualName,
          otherUserAvatar: profile.avatar_url || null,
          lastMessage: lastMsg ? lastMsg.body : 'No messages yet',
          lastMessageAt: lastMsg ? lastMsg.created_at : thread.created_at,
          unreadCount: 0, 
          status: 'active',
        };
      });

      return { data: formatted, error: null };
    },

    async listMessages(reference, { role, userId }) {
      if (!reference || !userId) return { data: [], error: null };
      let thread;
      try { thread = await findThread(reference, { role, userId }); }
      catch (error) { return { data: null, error }; }
      if (!thread) return { data: [], error: null };
      const threadId = thread.id;

      const { data, error } = await supabase
        .from('case_messages')
        .select('*')
        .eq('thread_id', threadId)
        .order('created_at', { ascending: true });

      if (error) return { data: null, error };

      const paths = (data || []).map(msg => msg.attachment?.path).filter(Boolean);
      const links = paths.length ? (await supabase.storage.from(MESSAGE_FILES).createSignedUrls(paths, 3600)).data || [] : [];
      const linkFor = new Map(links.map(link => [link.path, link.signedUrl]));

      const formatted = (data || []).map(msg => ({
        id: msg.id,
        threadId: threadId,
        caseId: thread.case_id,
        audience: 'client-admin',
        senderRole: msg.sender_role,
        body: msg.attachment && msg.body === FILE_LABELS[msg.attachment.type?.split('/')[0]] ? '' : msg.body,
        attachment: msg.attachment ? { ...msg.attachment, url: linkFor.get(msg.attachment.path) || null } : null,
        at: msg.created_at,
        read: true,
      }));

      return { data: formatted, error: null };
    },

    async sendMessage(reference, { role, userId, body, file }) {
      if (!reference || !userId || (!body.trim() && !file)) return { data: null, error: { message: 'Write a message before sending.' } };
      const normalized = normalizeRole(role);
      let thread;
      try { thread = await findThread(reference, { role, userId }); }
      catch (error) { return { data: null, error }; }
      if (!thread) return { data: null, error: { message: 'This conversation has not been opened yet. Please contact Lucidkonnect support.' } };
      const threadId = thread.id;

      let attachment;
      if (file) {
        const { type, size } = file.blob;
        if (size > MAX_MESSAGE_FILE_BYTES) return { data: null, error: { message: 'This file is too large to send.' } };
        const path = `${threadId}/${crypto.randomUUID()}.${FILE_EXTENSIONS[type] || 'bin'}`;
        const { error: uploadError } = await supabase.storage.from(MESSAGE_FILES).upload(path, file.blob, { contentType: type });
        if (uploadError) {
          console.error('Message file upload failed:', uploadError);
          return { data: null, error: { message: `The ${type.startsWith('audio/') ? 'voice message' : 'photo'} could not be sent. Check your connection and try again.` } };
        }
        attachment = { path, type, size, ...(file.seconds && { seconds: file.seconds }) };
      }

      const { data, error } = await supabase
        .from('case_messages')
        .insert({
          thread_id: threadId,
          sender_id: userId,
          sender_role: normalized,
          body: body.trim() || FILE_LABELS[attachment.type.split('/')[0]],
          ...(attachment && { attachment }),
        })
        .select()
        .single();

      if (error) return { data: null, error };
      return { data: { sent: true, message: data }, error: null };
    },

    async editMessage() { return unsupported('Message editing history'); },
  };

  const finance = {
    async listEntries({ role, userId }) {
      if (!userId) return { data: [], error: null };
      let query = supabase
        .from('ledger_entries')
        .select('id, case_id, type, amount, currency, status, reference, created_at')
        .order('created_at', { ascending: false });
      // Staff see every entry. The database refuses anyone else's rows.
      if (normalizeRole(role) !== 'admin') query = query.eq('user_id', userId);
      const { data, error } = await query;

      if (error) return { data: null, error };

      const formatted = (data || []).map(entry => ({
        id: entry.id,
        caseId: entry.case_id,
        type: entry.type,
        amount: entry.amount,
        currency: entry.currency,
        status: entry.status,
        reference: entry.reference,
        caseReference: String(entry.reference || '').match(/LK-\d{4}-\d{4,}/)?.[0] || '',
        at: entry.created_at
      }));

      return { data: formatted, error: null };
    },

    async getEarningsSummary({ userId }) {
      if (!userId) return { data: { thisMonth: 0, pending: 0, available: 0, paidOut: 0 }, error: null };
      const { data, error } = await supabase.from('ledger_entries').select('amount, status, type, created_at').eq('user_id', userId).eq('type', 'provider_payout');
      if (error) return { data: null, error };

      let thisMonth = 0, pending = 0, available = 0, paidOut = 0;
      const now = new Date();
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

      (data || []).forEach(entry => {
        const amount = Number(entry.amount) || 0;
        const isThisMonth = new Date(entry.created_at).getTime() >= startOfMonth;
        if (isThisMonth && entry.status === 'completed') thisMonth += amount;
        if (entry.status === 'pending') pending += amount;
        if (entry.status === 'available') available += amount;
        if (entry.status === 'completed') paidOut += amount;
      });

      return { data: { thisMonth, pending, available, paidOut }, error: null };
    },

    async decideRefund() { return unsupported('refund decisions'); },
    async listPaymentMethods() { return unsupported('payout methods'); },
    async savePaymentMethod() { return unsupported('payout method updates'); },
    async removePaymentMethod() { return unsupported('payout method removal'); },
    async requestWithdrawal() { return unsupported('withdrawals'); },
    async getBill(caseId) { return supabase.rpc('lk_bill', { p_case: caseId }); },
    async billAction(caseId, action, payload) { return supabase.rpc('lk_bill_action', { p_case: caseId, p_action: action, p: payload }); },
    async createPaymentCheckout({ caseId }) { return callPaystack({ action: 'start', caseId, returnTo: getAppUrl(`/lucid/cases/${caseId}`) }); },
    async checkPayment(caseId) { return callPaystack({ action: 'check', caseId }); },
    async getPrices() {
      const { data, error } = await supabase.from('lk_prices').select('*').single();
      return error ? { data: null, error } : { data: {
        commissionPercent: data.commission_percent ?? '', commissionMinimum: data.commission_minimum ?? '',
        inspectionFee: data.inspection_fee ?? '', onlinePayments: data.online_payments,
      }, error: null };
    },
    async savePrices(values) { return supabase.rpc('lk_save_prices', { p: values }); },

    async getPayoutStatus({ userId }) {
      if (!userId) return { data: { status: 'not_started' }, error: null };
      const { data, error } = await supabase.from('payout_accounts').select('status, masked_destination').eq('user_id', userId).maybeSingle();
      if (error) return { data: null, error };
      return { data: data ? { status: data.status, maskedDestination: data.masked_destination } : { status: 'not_started' }, error: null };
    },

    // No record is written until a payment provider confirms a real account.
    async createPayoutOnboardingLink() {
      return { data: null, error: { code: 'BACKEND_OPERATION_NOT_IMPLEMENTED', message: 'Payout setup is not available yet. Lucidkonnect will let you know when you can add your account.' } };
    },
  };

  const notifications = {
    async listForRole({ userId }) {
      if (!userId) return { data: [], error: null };
      const { data, error } = await supabase.from('notifications').select('*').eq('user_id', userId).order('created_at', { ascending: false });
      return {
        data: (data || []).map(item => ({ ...item, read: Boolean(item.is_read), createdAt: item.created_at, caseId: item.metadata?.case_id || null })),
        error,
      };
    },
    async markRead(notificationId, { userId } = {}) {
      if (!userId || !notificationId) return { data: null, error: { message: 'Missing ID' } };
      const { data, error } = await supabase.from('notifications').update({ is_read: true }).eq('id', notificationId).eq('user_id', userId);
      return { data, error };
    },
    async markAllRead({ userId }) {
      if (!userId) return { data: null, error: { message: 'Missing ID' } };
      const { data, error } = await supabase.from('notifications').update({ is_read: true }).eq('user_id', userId).eq('is_read', false);
      return { data, error };
    },

    async getPreferences({ userId }) {
      if (!userId) return { data: null, error: null };
      const { data, error } = await supabase.from('notification_preferences').select('*').eq('user_id', userId).maybeSingle();

      if (error) return { data: null, error };

      if (!data) {
        return {
          data: {
            inApp: true,
            email: true,
            sms: false,
            categories: { requests: true, messages: true, payments: true, account: true, marketing: false }
          },
          error: null
        };
      }

      return {
        data: {
          inApp: data.in_app,
          email: data.email,
          sms: data.sms,
          categories: {
            requests: data.service_updates,
            messages: data.messages,
            payments: data.bills_payments,
            account: data.account_security,
            marketing: data.marketing
          }
        },
        error: null
      };
    },

    async savePreferences(preferences, context) {
      const userId = context?.userId || preferences?.userId;
      if (!userId) return { data: null, error: { message: 'Missing ID' } };

      const dbPayload = {
        user_id: userId,
        in_app: preferences.inApp ?? true,
        email: preferences.email ?? true,
        sms: preferences.sms ?? false,
        service_updates: preferences.categories?.requests ?? true,
        messages: preferences.categories?.messages ?? true,
        bills_payments: preferences.categories?.payments ?? true,
        account_security: preferences.categories?.account ?? true,
        marketing: preferences.categories?.marketing ?? false,
        updated_at: new Date().toISOString()
      };

      const { data, error } = await supabase
        .from('notification_preferences')
        .upsert(dbPayload, { onConflict: 'user_id' });

      return { data, error };
    },

    async listConsentHistory() { return { data: [], error: null }; },
  };

  const assignments = {
    async listInspectorPrincipals() { return unsupported('Inspector assignments'); },
    async searchEligible() {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, first_name, last_name, city, state, inspector_profiles (categories)')
        .eq('role', 'inspector')
        .eq('is_active', true);
      if (error) return { data: null, error };
      return {
        data: (data || []).map(person => ({
          id: person.id,
          displayName: [person.first_name, person.last_name].filter(Boolean).join(' ') || 'Inspector',
          homeCity: person.city || '',
          region: person.state || '',
          categories: asSingle(person.inspector_profiles).categories || [],
        })),
        error: null,
      };
    },
    async searchProviderCandidates(args) { return cases.searchProviderCandidates(args); },
  };

  const receipts = {
    async listForRole({ role, userId }) {
      if (!userId) return { data: [], error: null };

      let query = supabase
        .from('receipts')
        .select(`
          *,
          managed_service_cases ( service_name, status )
        `)
        .order('issued_at', { ascending: false });

      if (role === 'client') {
        query = query.eq('client_id', userId);
      }

      const { data, error } = await query;
      if (error) return { data: null, error };

      const formatted = (data || []).map(receipt => ({
        id: receipt.id,
        caseId: receipt.case_id,
        paymentReference: receipt.payment_reference,
        totalAmount: receipt.total_amount,
        currency: receipt.currency,
        providerAmount: receipt.provider_amount,
        inspectorAmount: receipt.inspector_amount,
        platformAmount: receipt.platform_amount,
        issuedAt: receipt.issued_at,
        status: 'issued',
        client: 'Client',
        provider: 'Provider',
        caseRecord: receipt.managed_service_cases
      }));

      return { data: formatted, error: null };
    },
  };

  const credentials = {
    async listTypes() {
      return { data: [], error: null };
    },
    async uploadEvidence({ file, credentialId, userId }) {
      if (!file || !userId) return { data: null, error: { message: 'Missing file or user.' } };
      try {
        const fileExt = file.name.split('.').pop();
        const filePath = `${userId}/${credentialId}-${Date.now()}.${fileExt}`;

        const { error: uploadError } = await supabase.storage
          .from('credential-evidence')
          .upload(filePath, file);

        if (uploadError) throw uploadError;

        return { data: { objectKey: filePath, fileName: file.name }, error: null };
      } catch (err) {
        return { data: null, error: { message: err.message } };
      }
    },

    async createEvidenceLink({ accountId, credentialId }) {
      if (!accountId || !credentialId) return { data: null, error: { message: 'Missing account or credential.' } };

      const { data: cred, error } = await supabase
        .from('credentials')
        .select('evidence_object_key')
        .eq('id', credentialId)
        .eq('user_id', accountId)
        .single();

      if (error || !cred?.evidence_object_key) {
        return { data: null, error: error || { message: 'No evidence file on this credential.' } };
      }

      const { data, error: signError } = await supabase.storage
        .from('credential-evidence')
        .createSignedUrl(cred.evidence_object_key, 300); 

      if (signError) return { data: null, error: signError };
      return { data: { url: data.signedUrl }, error: null };
    },
  };

  const operations = {
    async listDirectory() {
      const { data: profiles, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });

      if (profileError) return { data: null, error: profileError };

      const { data: providerProfiles } = await supabase.from('provider_profiles').select('*');
      const { data: credentials } = await supabase.from('credentials').select('*');
      const { data: inspectorProfiles } = await supabase.from('inspector_profiles').select('user_id, categories');

      const formatted = (profiles || []).map(p => {
        const roleProfile = (providerProfiles || []).find(pp => pp.user_id === p.id);
        const fullName = [p.first_name, p.last_name].filter(Boolean).join(' ')
                      || [roleProfile?.first_name, roleProfile?.last_name].filter(Boolean).join(' ')
                      || p.email
                      || 'Unnamed User';

        const userCredentials = (credentials || []).filter(c => c.user_id === p.id).map(c => ({
          id: c.id,
          credentialTypeId: c.credential_type_id,
          serviceId: c.service_id,
          issuer: c.issuer,
          level: c.level,
          certificateNumber: c.certificate_number,
          issuedYear: c.issued_year,
          expiresAt: c.expires_at,
          evidenceObjectKey: c.evidence_object_key,
          verificationStatus: c.verification_status
        }));

        return {
          id: p.id,
          name: fullName,
          email: p.email || '',
          phone: p.phone_number || roleProfile?.phone_number || '',
          role: p.role,
          accountStatus: p.is_active === false ? 'suspended' : 'active',
          city: p.city || roleProfile?.location || '',
          region: p.state || roleProfile?.region || '',
          profileComplete: Boolean(p.profile_complete || roleProfile?.is_profile_complete),
          categories: roleProfile?.categories || (inspectorProfiles || []).find(item => item.user_id === p.id)?.categories || [],
          yearsExperience: roleProfile?.work_experience || 0,
          serviceRadiusKm: roleProfile?.service_radius_km || 0,
          skills: roleProfile?.skills || [],
          languages: roleProfile?.languages || [],
          qualifications: roleProfile?.qualifications || [],
          portfolioItems: roleProfile?.portfolio_items || [],
          availability: roleProfile?.schedule_status || 'Not set',
          assignmentCapacity: roleProfile?.assignment_capacity || 'Not specified',
          credentials: userCredentials,
          payoutStatus: 'not_started',
          savedLocationCount: 0
        };
      });

      return { data: formatted, error: null };
    },

    async listPolicyActions() {
      const { data, error } = await supabase
        .from('policy_actions')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) return { data: null, error };

      return {
        data: (data || []).map(item => ({
          id: item.id,
          subjectId: item.subject_id,
          subjectName: item.subject_name || 'Unknown User',
          subjectRole: item.subject_role || 'unknown',
          action: item.action,
          policyCategory: item.policy_category,
          facts: item.facts,
          policyReference: item.policy_reference,
          createdAt: item.created_at
        })),
        error: null
      };
    },

    async applyAccountPolicy(data) {
      const { error } = await supabase.from('policy_actions').insert({
        subject_id: data.subjectId,
        subject_name: data.subjectName,
        subject_role: data.subjectRole,
        action: data.action,
        policy_category: data.policyCategory,
        facts: data.facts,
        policy_reference: data.policyReference,
      });

      if (error) return { data: null, error };

      const { data: updated, error: statusError } = await supabase.from('profiles').update({ is_active: data.action === 'reopen' }).eq('id', data.subjectId).select('id');
      if (statusError || !updated?.length) return { data: null, error: { message: `The decision was recorded, but the account was not changed. ${statusError?.message || 'The database did not allow the change.'}` } };

      return { data: { success: true }, error: null };
    },

    async listAccountAppeals() {
      return { data: [], error: null };
    },

    async decideAccountAppeal() { return unsupported('appeal decisions'); },

    async submitAccountAppeal() { return unsupported('account appeals'); },

    async listMyAccountAppeals() {
      return { data: [], error: null };
    },

    async reviewCredential({ accountId, credentialId, decision, reason }, { userId }) {
      try {
        const { error: credError } = await supabase
          .from('credentials')
          .update({ verification_status: decision })
          .eq('id', credentialId)
          .eq('user_id', accountId);

        if (credError) throw credError;

        try {
            await supabase.from('credential_reviews').insert({
              credential_id: credentialId,
              reviewer_id: userId,
              decision: decision,
              notes: reason,
              created_at: new Date().toISOString()
            });
        } catch (auditError) {
            console.warn("Audit log failed:", auditError);
        }

        return { data: { success: true }, error: null };
      } catch (error) {
        console.error("Credential review failed:", error);
        return { data: null, error: { message: error.message } };
      }
    },
    
    async listReviewFlags() { return unsupported('review moderation'); },
    async decideReviewFlag() { return unsupported('review moderation'); },
  };

  const profiles = {
    async getForRole({ role, userId }) {
      if (!userId) return { data: null, error: { code: 'AUTH_REQUIRED', message: 'Sign in to view this profile.' } };
      const normalized = normalizeRole(role);

      const { data: baseProfile, error: baseError } = await supabase.from('profiles').select('*').eq('id', userId).single();
      if (baseError) return { data: null, error: baseError };

      let roleProfile = null;
      let savedAddresses = [];
      let credentialsList = [];

      if (normalized === 'client') {
        const { data } = await supabase.from('client_profiles').select('*').eq('user_id', userId).maybeSingle();
        roleProfile = data;
        const { data: addresses } = await supabase.from('saved_addresses').select('*').eq('user_id', userId);
        savedAddresses = addresses || [];
      } else if (normalized === 'provider') {
        const { data } = await supabase.from('provider_profiles').select('*').eq('user_id', userId).maybeSingle();
        roleProfile = data;
        const { data: creds } = await supabase.from('credentials').select('*').eq('user_id', userId);
        credentialsList = creds || [];
      } else if (normalized === 'inspector') {
        const { data, error } = await supabase.from('inspector_profiles').select('*').eq('user_id', userId).maybeSingle();
        if (error) return { data: null, error };
        roleProfile = data;
        const { data: creds } = await supabase.from('credentials').select('*').eq('user_id', userId);
        credentialsList = creds || [];
      }

      const fullName = [baseProfile.first_name, baseProfile.last_name].filter(Boolean).join(' ') || roleProfile?.first_name || '';

      const formattedData = {
        id: userId,
        role: normalized,
        fullName: fullName,
        phone: baseProfile.phone_number || roleProfile?.phone_number || '',
        homeCity: baseProfile.city || roleProfile?.location || '',
        region: baseProfile.state || roleProfile?.region || '',
        profilePhoto: roleProfile?.avatar_url || baseProfile.avatar_url || '',
        profileComplete: Boolean(roleProfile?.profile_complete || roleProfile?.is_profile_complete || baseProfile.profile_complete),
        bio: roleProfile?.bio || roleProfile?.description || baseProfile.bio || '',

        serviceLocations: savedAddresses.map(addr => ({
          id: addr.id,
          label: addr.label || '',
          region: addr.region || addr.state || '',
          city: addr.city || '',
          area: addr.area || '',
          address: addr.address || '',
          accessNotes: addr.access_notes || '',
          isDefault: addr.is_default
        })),

        credentials: credentialsList.map(c => ({
          id: c.id,
          credentialTypeId: c.credential_type_id,
          serviceId: c.service_id,
          issuer: c.issuer,
          level: c.level,
          certificateNumber: c.certificate_number,
          issuedYear: c.issued_year,
          expiresAt: c.expires_at,
          evidenceObjectKey: c.evidence_object_key,
          verificationStatus: c.verification_status
        })),

        ...(normalized === 'inspector' && { ...roleProfile?.details, categories: roleProfile?.categories || [], editable: true, profileComplete: Boolean(roleProfile) }),

        ...(normalized === 'provider' && {
          categories: roleProfile?.categories || [],
          serviceIds: serviceIdsForCategories(roleProfile?.categories),
          skills: roleProfile?.skills || [],
          languages: roleProfile?.languages || [],
          qualifications: roleProfile?.qualifications || [],
          yearsExperience: roleProfile?.work_experience || 0,
          serviceRadiusKm: roleProfile?.service_radius_km || 25,
          portfolioItems: roleProfile?.portfolio_items || [],
          constructionWorkTypeIds: roleProfile?.construction_work_types || [],
          presenceStatus: roleProfile?.presence_status || 'offline',
          scheduleStatus: roleProfile?.schedule_status || 'on_shift',
          assignmentCapacity: roleProfile?.assignment_capacity || 'open',
          maxActiveAssignments: roleProfile?.max_active_assignments || 3,
        })
      };

      return { data: formattedData, error: null };
    },

    async updateAccountSetup({ role, userId, profile }) {
      if (!userId) return { data: null, error: { code: 'AUTH_REQUIRED', message: 'Sign in to save.' } };
      const normalized = normalizeRole(role);

      try {
        let avatarUrl = profile.profilePhoto;
        if (avatarUrl && avatarUrl.startsWith('data:image')) {
          avatarUrl = await uploadBase64Image(avatarUrl, 'avatars', userId);
        }

        let portfolioItems = profile.portfolioItems || [];
        if (normalized === 'provider' && portfolioItems.length > 0) {
          portfolioItems = await Promise.all(portfolioItems.map(async (item) => {
            if (item.imageData && item.imageData.startsWith('data:image')) {
              const uploadedUrl = await uploadBase64Image(item.imageData, 'service-images', userId);
              return { ...item, imageData: uploadedUrl };
            }
            return item;
          }));
        }

        const nameParts = (profile.fullName || '').trim().split(/\s+/);
        const firstName = nameParts[0] || '';
        const lastName = nameParts.slice(1).join(' ') || '';

        const savedProfile = throwOnError(await supabase.from('profiles').update({
          first_name: firstName,
          last_name: lastName,
          phone_number: profile.phone,
          city: profile.homeCity,
          state: profile.region,
          avatar_url: avatarUrl,
          profile_complete: true,
        }).eq('id', userId).select('id'));
        if (!savedProfile?.length) throw new Error('Your profile could not be updated. Please contact Lucidkonnect support.');

        if (normalized === 'client') {
          throwOnError(await supabase.from('client_profiles').upsert({
            user_id: userId,
            first_name: firstName,
            last_name: lastName,
            phone_number: profile.phone,
            location: profile.homeCity,
            region: profile.region,
            avatar_url: avatarUrl,
            profile_complete: true,
          }, { onConflict: 'user_id' }));
          await saveAddresses(userId, profile.serviceLocations || []);
        }

        if (normalized === 'provider') {
          const { error: providerError } = await supabase.from('provider_profiles').upsert({
            user_id: userId,
            first_name: firstName,
            last_name: lastName,
            location: profile.homeCity,
            region: profile.region,
            avatar_url: avatarUrl,
            is_profile_complete: true,
            description: profile.bio,
            categories: profile.categories,
            skills: profile.skills,
            languages: profile.languages,
            qualifications: profile.qualifications,
            work_experience: profile.yearsExperience,
            service_radius_km: profile.serviceRadiusKm,
            portfolio_items: portfolioItems,
            construction_work_types: profile.constructionWorkTypeIds,
            presence_status: profile.presenceStatus,
            schedule_status: profile.scheduleStatus,
            assignment_capacity: profile.assignmentCapacity,
            max_active_assignments: profile.maxActiveAssignments
          }, { onConflict: 'user_id' });

          if (providerError) throw providerError;

          await saveCredentials(userId, profile.credentials || []);
        }

        return { data: { success: true }, error: null };
      } catch (err) {
        console.error('Save error details:', err);
        return { data: null, error: { message: err.message || 'Failed to save profile.' } };
      }
    },

    async updateInspectorWorkProfile({ userId, profile }) {
      if (!userId) return { data: null, error: { code: 'AUTH_REQUIRED', message: 'Sign in to save.' } };
      try {
        const avatarUrl = await uploadBase64Image(profile.profilePhoto, 'avatars', userId);
        const [firstName, ...otherNames] = profile.displayName.trim().split(/\s+/);
        const saved = throwOnError(await supabase.from('profiles').update({
          first_name: firstName, last_name: otherNames.join(' '), phone_number: profile.phone, city: profile.homeCity,
          state: profile.region, avatar_url: avatarUrl || null, profile_complete: true,
        }).eq('id', userId).select('id'));
        if (!saved?.length) throw new Error('Your profile could not be updated. Please contact Lucidkonnect support.');
        const details = Object.fromEntries(['serviceIds', 'constructionWorkTypeIds', 'qualifications', 'availableDays', 'startTime', 'endTime', 'availability', 'presenceStatus', 'scheduleStatus', 'assignmentCapacity', 'maxActiveAssignments'].map(key => [key, profile[key]]));
        throwOnError(await supabase.from('inspector_profiles').upsert({ user_id: userId, categories: profile.categories, details, updated_at: new Date().toISOString() }, { onConflict: 'user_id' }));
        await saveCredentials(userId, profile.credentials || []);
        return await profiles.getForRole({ role: 'inspector', userId });
      } catch (error) {
        return { data: null, error: { message: error.message || 'Your profile could not be saved.' } };
      }
    },
    async updatePayoutOnboardingState() { return unsupported('payout onboarding state changes'); },
    async listMyPrivacyRequests() { return unsupported('privacy requests'); },
    async submitPrivacyRequest() { return unsupported('privacy requests'); },
    async replyToReview() { return unsupported('Provider review responses'); },
    async flagReview() { return unsupported('review reports'); },
  };

  const publicReviews = {
    async listForProvider() { return unsupported('public Provider reviews'); },
  };

  const auth = {
    async sendPasswordReset({ email }) {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: getAppUrl('/lucid/update-password'),
      });
      return { data: { sent: !error }, error };
    },
    async updatePassword({ newPassword }) {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      return { data: { updated: !error }, error };
    },
    async updateEmail({ newEmail }) {
      const { error } = await supabase.auth.updateUser({ email: newEmail });
      return { data: { updated: !error }, error };
    }
  };

  return { cases, assignments, messages, finance, notifications, receipts, profiles, credentials, operations, reviews: publicReviews, auth };
};