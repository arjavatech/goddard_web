import { type User } from '@supabase/supabase-js';
import { isAuthBypassed } from '../../config/env';
import { supabase } from './authClient';
import { unregisterDeviceToken } from '../api/notifications';
import { deleteFcmToken } from '../firebase';

const FCM_TOKEN_STORAGE_KEY = 'goddard.fcm-token';
export const GODDARD_TOKEN_KEY = 'goddard.custom-token';

export function storeCustomToken(token: string): void {
  localStorage.setItem(GODDARD_TOKEN_KEY, token);
}

export function getStoredCustomToken(): string | null {
  return typeof window !== 'undefined' ? localStorage.getItem(GODDARD_TOKEN_KEY) : null;
}

export function clearCustomToken(): void {
  localStorage.removeItem(GODDARD_TOKEN_KEY);
}

let isRefreshing = false;
let refreshPromise: Promise<string | null> | null = null;
let isClearing = false;
// Proactively refresh when less than 5 minutes remain before expiry
const REFRESH_THRESHOLD_MS = 5 * 60 * 1000;

export const IMPERSONATION_TOKEN_KEY = 'sa_impersonation_token';
export const IMPERSONATION_TAPTIME_EMP_KEY = 'sa_impersonation_taptime_emp_id';
export const IMPERSONATION_TAPTIME_TOKEN_KEY = 'sa_impersonation_taptime_token';

export function getImpersonationToken(): string | null {
  return typeof window !== 'undefined' ? sessionStorage.getItem(IMPERSONATION_TOKEN_KEY) : null;
}

export function getImpersonationTapTimeEmpId(): string | null {
  return typeof window !== 'undefined' ? sessionStorage.getItem(IMPERSONATION_TAPTIME_EMP_KEY) : null;
}

export function clearImpersonationTapTimeEmpId(): void {
  sessionStorage.removeItem(IMPERSONATION_TAPTIME_EMP_KEY);
}

export function getImpersonationTapTimeToken(): string | null {
  return typeof window !== 'undefined' ? sessionStorage.getItem(IMPERSONATION_TAPTIME_TOKEN_KEY) : null;
}

export function clearImpersonationTapTimeToken(): void {
  sessionStorage.removeItem(IMPERSONATION_TAPTIME_TOKEN_KEY);
}

export function getImpersonationUserId(): string | null {
  const token = getImpersonationToken();
  if (!token) return null;
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    return (payload as { user_id?: string }).user_id ?? null;
  } catch {
    return null;
  }
}

export async function getAuthToken(): Promise<string | null> {
  if (isAuthBypassed) return 'bypass-token';

  // Impersonation token takes highest priority (SuperAdmin "View As" mode)
  const impersonationToken = getImpersonationToken();
  if (impersonationToken) return impersonationToken;

  // Our custom JWT takes priority over Supabase session
  const customToken = getStoredCustomToken();
  if (customToken) return customToken;

  if (!supabase) return null;

  // Get the current session
  const { data: sessionData } = await supabase.auth.getSession();

  if (sessionData.session?.access_token) {
    const expiresAt = sessionData.session.expires_at;
    if (expiresAt) {
      const timeUntilExpiry = expiresAt * 1000 - Date.now();
      // Only refresh proactively when token is close to expiry
      if (timeUntilExpiry < REFRESH_THRESHOLD_MS) {
        refreshSessionInBackground();
      }
    }
    return sessionData.session.access_token;
  }

  // No valid session — if already refreshing, wait for it
  if (isRefreshing && refreshPromise) {
    return refreshPromise;
  }

  // Attempt a full session refresh
  return performSessionRefresh();
}

async function performSessionRefresh(): Promise<string | null> {
  if (!supabase) return null;
  isRefreshing = true;
  refreshPromise = (async () => {
    try {
      const { data: refreshData, error } = await supabase.auth.refreshSession();

      if (error) {
        // No session to refresh — not an error worth logging (e.g. unauthenticated page load)
        if (error.name !== 'AuthSessionMissingError') {
          console.error('Failed to refresh session:', error);
        }
        return null;
      }

      if (!refreshData.session?.access_token) return null;

      return refreshData.session.access_token;
    } finally {
      isRefreshing = false;
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

function refreshSessionInBackground(): void {
  if (!supabase || isRefreshing) return;
  isRefreshing = true;
  supabase.auth.refreshSession()
    .catch(err => {
      console.error('Background session refresh failed:', err);
    })
    .finally(() => {
      isRefreshing = false;
    });
}

export async function clearSession(): Promise<void> {
  // Prevent multiple simultaneous clears
  if (isClearing) return;
  isClearing = true;

  // Best-effort: tell the backend to drop this device's FCM token while the
  // auth header is still valid. Failures are non-fatal — a stale row will be
  // pruned on the next FCM send anyway.
  const fcmToken = typeof window !== 'undefined' ? localStorage.getItem(FCM_TOKEN_STORAGE_KEY) : null;
  if (fcmToken) {
    try { await unregisterDeviceToken(fcmToken); } catch { /* noop */ }
    try { localStorage.removeItem(FCM_TOKEN_STORAGE_KEY); } catch { /* noop */ }
  }
  try { await deleteFcmToken(); } catch { /* noop */ }

  clearCustomToken();

  if (!supabase) return;
  try {
    await supabase.auth.signOut();
  } catch (err) {
    console.error('Error clearing session:', err);
  }
  isRefreshing = false;
  refreshPromise = null;

  // Clear localStorage and redirect to school selection for auto-logout
  localStorage.removeItem('schoolId');
  localStorage.removeItem('selectedSchool');
  
  // Use a small delay to ensure state is cleared before redirect
  setTimeout(() => {
    window.location.href = '/';
  }, 100);
}

export async function getSupabaseToken(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

export async function getCurrentUser(): Promise<User | null> {
  if (isAuthBypassed) {
    return {
      id: 'bypass-user',
      app_metadata: {},
      user_metadata: {
        full_name: 'Developer'
      },
      aud: 'bypass',
      created_at: new Date().toISOString()
    } as unknown as User;
  }
  if (!supabase) return null;
  const {
    data
  } = await supabase.auth.getUser();
  return data.user;
}
