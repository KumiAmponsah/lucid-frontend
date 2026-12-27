// Lucidkonnect: starts a Paystack payment and checks whether it was paid.
// Needs one secret: PAYSTACK_SECRET_KEY. Never put that key in the website or in GitHub.
// The database decides the amount and who may pay. The browser never sends an amount.
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-retry-count, traceparent, tracestate, baggage',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

// Use the newer project keys first. Supabase is retiring the older ones in early 2027.
const projectKey = (older, newer) => JSON.parse(Deno.env.get(newer) || '{}').default || Deno.env.get(older);

const paystack = async (path, options = {}) => {
  const response = await fetch(`https://api.paystack.co${path}`, {
    ...options,
    headers: { Authorization: `Bearer ${Deno.env.get('PAYSTACK_SECRET_KEY')}`, 'Content-Type': 'application/json' },
  });
  return { httpStatus: response.status, ...(await response.json().catch(() => ({}))) };
};

const safeReturnAddress = value => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(url.hostname) ? url.href : null;
  } catch { return null; }
};

Deno.serve(async request => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const secret = Deno.env.get('PAYSTACK_SECRET_KEY') || '';
    if (!/^sk_(test|live)_/.test(secret)) return reply(503, { error: 'Online payment is not set up yet. Message us to arrange payment.' });
    const { action, caseId, returnTo } = await request.json();
    const url = Deno.env.get('SUPABASE_URL');
    const asUser = createClient(url, projectKey('SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEYS'), {
      global: { headers: { Authorization: request.headers.get('Authorization') || '' } }, auth: { persistSession: false },
    });
    const asServer = createClient(url, projectKey('SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEYS'), { auth: { persistSession: false } });

    // Ask Paystack about earlier attempts first, so nobody pays twice.
    const open = await asUser.rpc('lk_open_payments', { p_case: caseId });
    if (open.error) return reply(400, { error: open.error.message });
    let outcome = 'none';
    for (const reference of open.data || []) {
      const answer = await paystack(`/transaction/verify/${encodeURIComponent(reference)}`);
      // No data means Paystack has no such payment, or could not answer. Leave it open.
      if (!answer.status || !answer.data) continue;
      const { status, amount, currency, domain, channel, id } = answer.data;
      const settled = await asServer.rpc('lk_settle_payment', { p: { reference, status, amount, currency, domain, channel, id: String(id) } });
      if (settled.error) throw new Error(settled.error.message);
      if (settled.data === 'paid' || (outcome !== 'paid' && settled.data === 'review') || outcome === 'none') outcome = settled.data;
    }
    if (action === 'check') return reply(200, { outcome });
    if (action !== 'start') return reply(400, { error: 'Unknown request.' });
    if (outcome === 'paid' || outcome === 'review') return reply(200, { outcome });

    const callback = safeReturnAddress(returnTo);
    if (!callback) return reply(400, { error: 'The return address is not valid.' });
    const started = await asUser.rpc('lk_start_payment', { p_case: caseId });
    if (started.error) return reply(400, { error: started.error.message });
    const { reference, amount, currency, email, mode } = started.data;
    const cancelStart = () => asServer.rpc('lk_settle_payment', { p: { reference, status: 'failed' } });
    if (!secret.startsWith(`sk_${mode}_`)) {
      await cancelStart();
      return reply(503, { error: 'Online payment is not set up correctly yet. Message us to arrange payment.' });
    }
    const session = await paystack('/transaction/initialize', {
      method: 'POST',
      // callback_url applies to this payment only, so another app on the same Paystack account is not affected.
      body: JSON.stringify({ email, amount, currency, reference, callback_url: callback, channels: ['mobile_money', 'card'],
        metadata: { app: 'lucidkonnect', custom_fields: [{ display_name: 'App', variable_name: 'app', value: 'Lucidkonnect' }] } }),
    });
    if (!session.status || !session.data?.authorization_url) {
      console.error('Paystack refused to start', reference, session.httpStatus, session.message);
      await cancelStart();
      return reply(502, { error: 'Paystack could not open the payment page. Please try again.' });
    }
    return reply(200, { url: session.data.authorization_url });
  } catch (error) {
    console.error(error);
    return reply(500, { error: 'The payment service had a problem. No new payment was started. Please try again.' });
  }
});
