// Auth boundary: Supabase owns identity and role lookup. Authorization still belongs in RLS/RPCs.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { supabase } from '../services/supabaseClient.js';
import { getWorkflowServices } from '../services/workflow/workflowService.js';
import { normalizeWorkflowRole } from '../services/workflow/workflowRoles.js';
import { getAppUrl } from '../utils/appUrl.js';

const Context = createContext(null);
const samePrincipal = (left, right) => Boolean(left) && Object.keys(right).every(key => left[key] === right[key]);
const publicRoles = new Set(['client', 'provider', 'inspector']);

async function resolvePrincipal(authUser) {
  const [profileResult, membershipResult] = await Promise.all([
    supabase.from('profiles').select('id, role, first_name, last_name, avatar_url, is_active').eq('id', authUser.id).maybeSingle(),
    supabase.from('lucid_staff_memberships').select('role').eq('user_id', authUser.id).eq('is_active', true),
  ]);
  const lookupError = profileResult.error || membershipResult.error;
  if (lookupError) return { error: lookupError, lookupFailed: true };

  if (profileResult.data?.is_active === false) return { error: { message: 'This account is closed or suspended. Contact Lucidkonnect support if you think this is a mistake.' } };

  const role = normalizeWorkflowRole(profileResult.data?.role)
    || normalizeWorkflowRole(membershipResult.data?.[0]?.role);
  if (!['client', 'provider', 'inspector', 'admin'].includes(role)) {
    return { error: { message: 'This account does not have an active Lucidkonnect role. Contact Lucidkonnect support.' } };
  }
  const fullName = [profileResult.data?.first_name, profileResult.data?.last_name].filter(Boolean).join(' ')
    || authUser.user_metadata?.full_name
    || '';
  return { data: { id: authUser.id, email: authUser.email || '', role, name: fullName, avatarUrl: profileResult.data?.avatar_url || '' } };
}

export const WorkflowModeProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const role = user?.role || null;
  const [authLoading, setAuthLoading] = useState(true);

  const applySession = useCallback(async session => {
    if (!session?.user) { setUser(null); return; }
    const principal = await resolvePrincipal(session.user);
    // Supabase repeats this event when a browser tab regains focus. Keep the same user object, and
    // keep the user through a brief connection failure, so a half-completed form is not reset.
    setUser(current => {
      if (principal.error) return principal.lookupFailed && current?.id === session.user.id ? current : null;
      return samePrincipal(current, principal.data) ? current : principal.data;
    });
  }, []);

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(async ({ data, error }) => {
      if (error) console.error('Could not restore the Supabase session.', error);
      if (active) await applySession(data?.session || null);
      if (active) setAuthLoading(false);
    }).catch(error => {
      console.error('Could not restore the Supabase session.', error);
      if (active) { setUser(null); setAuthLoading(false); }
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) void applySession(session);
    });
    return () => { active = false; subscription?.unsubscribe(); };
  }, [applySession]);

  const signIn = useCallback(async ({ email, password }) => {
    const result = await supabase.auth.signInWithPassword({ email: String(email || '').trim(), password: String(password || '') });
    if (result.error) return { error: result.error.message };
    const principal = await resolvePrincipal(result.data.user);
    if (principal.error) {
      await supabase.auth.signOut();
      return { error: principal.error.message || 'Your account role could not be loaded.' };
    }
    setUser(principal.data);
    return { data: principal.data, error: null };
  }, []);

  const signUp = useCallback(async ({ email, password, role: requestedRole, name, termsVersion }) => {
    if (!publicRoles.has(requestedRole)) return { error: 'Choose Client, Service provider, or Inspector. Admin access is provisioned by Lucidkonnect IT.' };
    const result = await supabase.auth.signUp({
      email: String(email || '').trim(),
      password: String(password || ''),
      // The email link opens the sign-in page, which sends a confirmed person to their workspace.
      options: { emailRedirectTo: getAppUrl('/lucid/signin'), data: { signup_role: requestedRole, full_name: String(name || '').trim(), ...(termsVersion && { terms_version: termsVersion }) } },
    });
    if (result.error) return { error: result.error.message };
    // Supabase returns a user without identities when the email is already registered.
    if (!result.data.session && result.data.user?.identities?.length === 0) return { error: 'An account with this email already exists. Sign in, or reset your password.' };
    if (!result.data.session) return { data: { confirmationRequired: true, email: result.data.user?.email || email }, error: null };
    const principal = await resolvePrincipal(result.data.user);
    if (principal.error) return { error: 'Your account was created, but its role profile is not ready yet. Confirm your email and contact support if the problem continues.' };
    setUser(principal.data);
    return { data: principal.data, error: null };
  }, []);

  const resendConfirmation = useCallback(async email => {
    const { error } = await supabase.auth.resend({ type: 'signup', email: String(email || '').trim(), options: { emailRedirectTo: getAppUrl('/lucid/signin') } });
    return { error: error?.message || null };
  }, []);

  const signOut = useCallback(async () => {
    const result = await supabase.auth.signOut();
    setUser(null);
    return result;
  }, []);

  const value = useMemo(() => ({ mode: 'live', user, role, accountRole: role, authLoading, signIn, signUp, resendConfirmation, signOut }), [user, role, authLoading, signIn, signUp, resendConfirmation, signOut]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
};

export const useWorkflowMode = () => {
  const context = useContext(Context);
  if (!context) throw new Error('WorkflowModeProvider is missing from the app tree.');
  return context;
};

export const useWorkflowServices = () => {
  const { user, role } = useWorkflowMode();
  return useMemo(() => getWorkflowServices({ mode: 'live', user: user ? { id: user.id, role } : null }), [user, role]);
};

export const useWorkflowActor = () => {
  const { user, role } = useWorkflowMode();
  return { mode: 'live', role, userId: user?.id || null, isAuthenticated: Boolean(user) };
};
