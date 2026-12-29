import { authedFetch, z } from './common';

export type SuperAdminUser = {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  role: string;
  is_verified: boolean;
  school_id: string;
  phone_number?: string | null;
  profile_pic_url?: string | null;
};

export type SuperAdminInfo = {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone_number?: string | null;
};

export async function fetchSuperAdmins(schoolId: string): Promise<{ owners: SuperAdminUser[]; superAdmin: SuperAdminInfo | null }> {
  const data = await authedFetch({
    method: 'GET',
    url: `/superadmins?school_id=${encodeURIComponent(schoolId)}`
  }, z.object({
    success: z.boolean(),
    count: z.number(),
    data: z.array(z.object({
      id: z.string(),
      email: z.string(),
      first_name: z.string(),
      last_name: z.string(),
      role: z.string(),
      is_verified: z.boolean(),
      school_id: z.string(),
      phone_number: z.string().nullable().optional(),
      profile_pic_url: z.string().nullable().optional(),
    })),
    super_admin: z.object({
      id: z.string(),
      first_name: z.string(),
      last_name: z.string(),
      email: z.string(),
      phone_number: z.string().nullable().optional()
    }).nullable().optional()
  }));
  return {
    owners: data.data,
    superAdmin: data.super_admin ?? null,
  };
}

export async function inviteSuperAdmin(
  email: string,
  firstName: string,
  lastName: string,
  schoolId: string,
  phoneNumber?: string,
  profileFile?: File
): Promise<void> {
  const payload = {
    email,
    school_id: schoolId,
    first_name: firstName,
    last_name: lastName,
    phone_number: phoneNumber || null
  };
  const formData = new FormData();
  formData.append('data', JSON.stringify(payload));
  if (profileFile) formData.append('profile_pic', profileFile);
  await authedFetch({ method: 'POST', url: '/superadmins/invite', body: formData }, z.object({}).passthrough());
}

export async function updateSuperAdmin(
  userId: string,
  firstName: string,
  lastName: string,
  phoneNumber?: string
): Promise<void> {
  await authedFetch({
    method: 'PUT',
    url: `/superadmins/${encodeURIComponent(userId)}`,
    body: {
      first_name: firstName,
      last_name: lastName,
      phone_number: phoneNumber || null
    }
  }, z.object({}).passthrough());
}

export async function deleteSuperAdmin(userId: string): Promise<void> {
  await authedFetch({
    method: 'DELETE',
    url: `/superadmins/${encodeURIComponent(userId)}`
  }, z.object({}).passthrough());
}

export async function resendSuperAdminInvite(userId: string): Promise<void> {
  await authedFetch({
    method: 'POST',
    url: '/superadmins/resend-invite',
    body: { user_id: userId }
  }, z.any());
}
