import { getAuthToken } from '../auth/session';
import { apiBaseUrl } from '../../config/env';
import { authedFetch, z } from './common';

export async function uploadProductImage(file: File): Promise<string> {
  const token = await getAuthToken();
  const form = new FormData();
  form.append('file', file);

  const res = await fetch(`${apiBaseUrl}/uploads/image`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as any).message || `Upload failed (${res.status})`);
  }

  const data = await res.json();
  return data.s3_url as string;
}

export async function uploadProfilePicture(file: File): Promise<string> {
  const token = await getAuthToken();
  const form = new FormData();
  form.append('file', file);

  const res = await fetch(`${apiBaseUrl}/uploads/profile-picture`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as any).message || `Upload failed (${res.status})`);
  }

  const data = await res.json();
  return data.s3_url as string;
}

export async function saveProfilePicUrl(url: string | null): Promise<void> {
  await authedFetch(
    { method: 'PATCH', url: '/users/me/profile-pic', body: { url } },
    z.object({ success: z.boolean() }),
  );
}

export async function uploadProfilePictureForUser(file: File, targetUserId: string): Promise<string> {
  const token = await getAuthToken();
  const form = new FormData();
  form.append('file', file);

  const res = await fetch(`${apiBaseUrl}/uploads/profile-picture?target_user_id=${encodeURIComponent(targetUserId)}`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as any).message || `Upload failed (${res.status})`);
  }

  const data = await res.json();
  return data.s3_url as string;
}

export async function saveProfilePicUrlForUser(userId: string, url: string | null): Promise<void> {
  await authedFetch(
    { method: 'PATCH', url: `/users/${encodeURIComponent(userId)}/profile-pic`, body: { url } },
    z.object({ success: z.boolean() }),
  );
}
