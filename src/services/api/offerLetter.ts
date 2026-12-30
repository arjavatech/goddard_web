import { authedFetch, z } from './common';

export type OfferLetterField = {
  id: string;
  label: string;
  type: 'text' | 'number' | 'date';
  filloutParam: string;
  required?: boolean;
};

export type OfferLetterStatus =
  | 'draft'
  | 'pending_offer'
  | 'offer_sent'
  | 'viewed'
  | 'employee_signed'
  | 'vendor_signed'
  | 'offer_accepted'
  | 'offer_rejected'
  | 'approved'
  | 'active'
  | 'rejected'
  | 'manually_uploaded';

export type OfferLetter = {
  id: string;
  schoolId: string;
  employeeId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  customFields?: Record<string, string>;
  filloutFormId?: string;
  prefillUrl?: string;
  filloutSubmissionId?: string;
  filloutEditLink?: string;
  filloutPdfLink?: string;
  status: OfferLetterStatus;
  sentAt?: string;
  employeeRespondedAt?: string;
  employeeRejectionReason?: string;
  adminReviewedAt?: string;
  adminRejectionReason?: string;
  createdAt?: string;
  updatedAt?: string;
  isCurrent?: boolean;
  isManuallyUploaded?: boolean;
  manuallyUploadedPdfUrl?: string;
  role?: 'employee' | 'admin' | 'vendor';
  profilePicUrl?: string | null;
};

export type CreateOfferLetterRequest = {
  schoolId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  customFields?: Record<string, string>;
};

export type UpdateOfferLetterRequest = Partial<Omit<CreateOfferLetterRequest, 'schoolId'>>;

export type AdminReviewRequest = {
  approved: boolean;
  rejectionReason?: string;
};

function mapOfferLetter(raw: any): OfferLetter {
  return {
    id: raw.id ?? '',
    schoolId: raw.school_id ?? '',
    employeeId: raw.employee_id ?? '',
    firstName: raw.first_name ?? '',
    lastName: raw.last_name ?? '',
    email: raw.email ?? '',
    phone: raw.phone ?? undefined,
    customFields: raw.custom_fields ?? undefined,
    filloutFormId: raw.fillout_form_id ?? undefined,
    prefillUrl: raw.prefill_url ?? undefined,
    filloutSubmissionId: raw.fillout_submission_id ?? undefined,
    filloutEditLink: raw.fillout_edit_link ?? undefined,
    filloutPdfLink: raw.fillout_pdf_link ?? undefined,
    status: raw.status ?? 'draft',
    sentAt: raw.sent_at ?? undefined,
    employeeRespondedAt: raw.employee_responded_at ?? undefined,
    employeeRejectionReason: raw.employee_rejection_reason ?? undefined,
    adminReviewedAt: raw.admin_reviewed_at ?? undefined,
    adminRejectionReason: raw.admin_rejection_reason ?? undefined,
    createdAt: raw.created_at ?? undefined,
    updatedAt: raw.updated_at ?? undefined,
    isCurrent: raw.is_current ?? true,
    isManuallyUploaded: raw.is_manually_uploaded ?? false,
    manuallyUploadedPdfUrl: raw.manually_uploaded_pdf_url ?? undefined,
    role: raw.role ?? 'employee',
    profilePicUrl: raw.profile_pic_url ?? null,
  };
}

export const OfferLetterService = {
  async createOfferLetter(employeeId: string, req: CreateOfferLetterRequest): Promise<OfferLetter> {
    const data = await authedFetch(
      {
        method: 'POST',
        url: `/teachers/${employeeId}/offer-letter`,
        body: {
          school_id: req.schoolId,
          first_name: req.firstName,
          last_name: req.lastName,
          email: req.email,
          phone: req.phone,
          custom_fields: req.customFields && Object.keys(req.customFields).length > 0 ? req.customFields : undefined,
        },
      },
      z.any(),
    );
    return mapOfferLetter(data);
  },

  async updateOfferLetter(employeeId: string, schoolId: string, req: UpdateOfferLetterRequest, profileFile?: File | null): Promise<OfferLetter> {
    const payload = {
      first_name: req.firstName,
      last_name: req.lastName,
      phone: req.phone,
      custom_fields: req.customFields && Object.keys(req.customFields).length > 0 ? req.customFields : undefined,
    };
    const formData = new FormData();
    formData.append('data', JSON.stringify(payload));
    if (profileFile) formData.append('profile_pic', profileFile);
    const data = await authedFetch(
      { method: 'PATCH', url: `/teachers/${employeeId}/offer-letter?school_id=${schoolId}`, body: formData },
      z.any(),
    );
    return mapOfferLetter(data);
  },

  async getOfferLetter(employeeId: string, schoolId: string): Promise<OfferLetter> {
    const data = await authedFetch(
      { method: 'GET', url: `/teachers/${employeeId}/offer-letter?school_id=${schoolId}` },
      z.any(),
    );
    return mapOfferLetter(data);
  },

  async sendOfferLetter(employeeId: string, schoolId: string): Promise<OfferLetter> {
    const data = await authedFetch(
      { method: 'POST', url: `/teachers/${employeeId}/offer-letter/send?school_id=${schoolId}` },
      z.any(),
    );
    return mapOfferLetter(data);
  },

  async resendOfferLetter(employeeId: string, schoolId: string): Promise<OfferLetter> {
    const data = await authedFetch(
      { method: 'POST', url: `/teachers/${employeeId}/offer-letter/resend?school_id=${schoolId}` },
      z.any(),
    );
    return mapOfferLetter(data);
  },

  async markViewed(employeeId: string, schoolId: string): Promise<OfferLetter> {
    const data = await authedFetch(
      { method: 'POST', url: `/teachers/${employeeId}/offer-letter/view?school_id=${schoolId}` },
      z.any(),
    );
    return mapOfferLetter(data);
  },

  async adminReviewOffer(employeeId: string, schoolId: string, req: AdminReviewRequest): Promise<OfferLetter> {
    const data = await authedFetch(
      {
        method: 'POST',
        url: `/teachers/${employeeId}/offer-letter/review?school_id=${schoolId}`,
        body: { approved: req.approved, rejection_reason: req.rejectionReason },
      },
      z.any(),
    );
    return mapOfferLetter(data);
  },

  async listOfferLetters(schoolId: string): Promise<OfferLetter[]> {
    const data = await authedFetch(
      { method: 'GET', url: `/offer-letters?school_id=${schoolId}` },
      z.array(z.any()),
    );
    return data.map(mapOfferLetter);
  },

  async getOfferLetterHistory(employeeId: string, schoolId: string): Promise<OfferLetter[]> {
    const data = await authedFetch(
      { method: 'GET', url: `/teachers/${employeeId}/offer-letter/history?school_id=${schoolId}` },
      z.array(z.any()),
    );
    return data.map(mapOfferLetter);
  },

  async updateOfferLetterConfig(schoolId: string, filloutFormId?: string, offerLetterFields?: OfferLetterField[]): Promise<void> {
    await authedFetch(
      {
        method: 'PATCH',
        url: `/schools/${schoolId}/offer-letter-config`,
        body: {
          fillout_form_id: filloutFormId ?? null,
          offer_letter_fields: offerLetterFields ?? null,
        },
      },
      z.any(),
    );
  },

  async inviteWithOfferLetter(params: {
    schoolId: string;
    role: 'employee' | 'admin';
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    employeeType?: string;
    joinedOn?: string;
    permissions?: string[];
    customFields?: Record<string, string>;
    profileFile?: File;
  }): Promise<{ employeeId: string; userId: string; offerLetterId: string; offerSent: boolean; message: string }> {
    const payload = {
      school_id: params.schoolId,
      role: params.role,
      first_name: params.firstName,
      last_name: params.lastName,
      email: params.email,
      phone: params.phone,
      employee_type: params.employeeType,
      joined_on: params.joinedOn,
      permissions: params.permissions,
      custom_fields: params.customFields && Object.keys(params.customFields).length > 0 ? params.customFields : undefined,
    };
    const formData = new FormData();
    formData.append('data', JSON.stringify(payload));
    if (params.profileFile) formData.append('profile_pic', params.profileFile);
    const data = await authedFetch({ method: 'POST', url: '/offer-letters/invite', body: formData }, z.any());
    return {
      employeeId: data.employee_id,
      userId: data.user_id,
      offerLetterId: data.offer_letter_id,
      offerSent: data.offer_sent,
      message: data.message,
    };
  },

  async uploadOfferLetterIntent(employeeId: string, schoolId: string, contentType: string, fileSizeBytes: number): Promise<{ storageKey: string; uploadUrl: string; expiresInSeconds: number }> {
    const data = await authedFetch(
      {
        method: 'POST',
        url: `/teachers/${employeeId}/offer-letter/manual-upload-intent`,
        body: { school_id: schoolId, content_type: contentType, file_size_bytes: fileSizeBytes },
      },
      z.any(),
    );
    return { storageKey: data.storage_key, uploadUrl: data.upload_url, expiresInSeconds: data.expires_in_seconds };
  },

  async uploadOfferLetterComplete(employeeId: string, schoolId: string, storageKey: string, fileSizeBytes: number): Promise<OfferLetter> {
    const data = await authedFetch(
      {
        method: 'POST',
        url: `/teachers/${employeeId}/offer-letter/manual-upload-complete`,
        body: { school_id: schoolId, storage_key: storageKey, file_size_bytes: fileSizeBytes },
      },
      z.any(),
    );
    return mapOfferLetter(data);
  },

  async getOfferLetterManualPdfUrl(employeeId: string, schoolId: string): Promise<string> {
    const data = await authedFetch(
      { method: 'GET', url: `/teachers/${employeeId}/offer-letter/manual-pdf-url?school_id=${schoolId}` },
      z.any(),
    );
    return data.url;
  },

  async getMyManualPdfUrl(schoolId: string): Promise<string> {
    const data = await authedFetch(
      { method: 'GET', url: `/teachers/me/offer-letter/manual-pdf-url?school_id=${schoolId}` },
      z.any(),
    );
    return data.url;
  },

  async markViewedById(offerId: string): Promise<{ prefillUrl: string }> {
    const { apiBaseUrl } = await import('../../config/env');
    const res = await fetch(`${apiBaseUrl}/offer-letters/${offerId}/mark-viewed`, { method: 'POST' });
    if (!res.ok) throw new Error('Failed to load offer letter');
    const data = await res.json();
    return { prefillUrl: data.prefill_url };
  },
};
