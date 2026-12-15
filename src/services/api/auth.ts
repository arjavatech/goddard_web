import { apiBaseUrl } from '../../config/env';
import { authedFetch, z } from './common';

export interface GoogleExchangeResult {
  success: boolean;
  token: string;
  role: string;
  school_id: string;
  user_id: string;
}

// Bypasses the interceptor so we can pass the Supabase token directly.
export async function activateAccount(supabaseToken: string): Promise<{ success: boolean }> {
  const res = await fetch(`${apiBaseUrl}/auth/activate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${supabaseToken}`
    }
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error((data as any).error || (data as any).message || 'Account activation failed');
  }
  return res.json();
}

export interface ImpersonateResult {
  token: string;
  taptime_token: string | null;
  taptime_employee_id: string | null;
  user: {
    id: string;
    role: string;
    email: string;
    first_name: string;
    last_name: string;
    school_id: string;
  };
}

export async function impersonateUser(targetUserId: string): Promise<ImpersonateResult> {
  return authedFetch(
    { method: 'POST', url: '/auth/impersonate', body: { target_user_id: targetUserId } },
    z.object({
      token: z.string(),
      taptime_token: z.string().nullable().optional().transform(v => v ?? null),
      taptime_employee_id: z.string().nullable().optional().transform(v => v ?? null),
      user: z.object({
        id: z.string(),
        role: z.string(),
        email: z.string(),
        first_name: z.string(),
        last_name: z.string(),
        school_id: z.string(),
      }),
    })
  );
}

export async function googleExchange(supabaseToken: string): Promise<GoogleExchangeResult> {
  const res = await fetch(`${apiBaseUrl}/auth/google/exchange`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${supabaseToken}`
    }
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    const err = new Error((data as any).error || (data as any).message || 'Google exchange failed');
    (err as any).status = res.status;
    throw err;
  }
  return res.json() as Promise<GoogleExchangeResult>;
}
