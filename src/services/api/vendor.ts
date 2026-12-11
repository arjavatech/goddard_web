import { authedFetch, z } from './common';

// ─── Types ───────────────────────────────────────────────────────────────────

export type Vendor = {
  id: string;
  userId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address: string;
  vendorType: string;
  joinedOn: string;
  schoolId: string;
  status: 'active' | 'inactive';
  isVerified?: boolean;
  offerStatus?: string | null;
  offerLetterCustomFields?: Record<string, any>;
};

export type VendorFormTemplate = {
  id: string;
  schoolId: string;
  formName: string;
  formType?: string;
  filloutFormId?: string;
  dueDate?: string;
  status?: string;
  isRequired?: boolean;
  displayOrder?: number;
  pdfFileName?: string;
  pdfContentType?: string;
  pdfFileSizeBytes?: number;
};

export type VendorFormAssignment = {
  id: string;
  vendorId: string;
  formId: string;
  userId: string;
  schoolId: string;
  assignmentSource?: string;
  status?: string;
  isRequired?: boolean;
  assignedBy?: string;
  assignedOn?: string;
  approvedBy?: string;
  approvedOn?: string;
  notes?: string;
  recentEditLink?: string;
  recentPdfLink?: string;
  submissionSource?: string;
  manualPdfUploadedAt?: string;
  approvedFormName?: string;
  formName?: string;
  filloutFormId?: string;
  dueDate?: string;
  vendorFirstName?: string;
  vendorLastName?: string;
  vendorEmail?: string;
};

export type AssignVendorFormToSchoolResponse = {
  schoolId: string;
  vendorFormTemplateId: string;
  totalActiveStaff: number;
  alreadyAssigned: number;
  newlyAssigned: number;
};

export type VendorOfferLetterStatus =
  | 'draft'
  | 'offer_sent'
  | 'viewed'
  | 'vendor_signed'
  | 'offer_accepted'
  | 'offer_rejected'
  | 'approved'
  | 'active'
  | 'rejected';

export type VendorOfferLetter = {
  id: string;
  schoolId: string;
  vendorId: string;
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
  status: VendorOfferLetterStatus;
  sentAt?: string;
  vendorRespondedAt?: string;
  vendorRejectionReason?: string;
  adminReviewedAt?: string;
  adminRejectionReason?: string;
  createdAt?: string;
  updatedAt?: string;
  isCurrent?: boolean;
  isManuallyUploaded?: boolean;
  manuallyUploadedPdfUrl?: string;
  role?: string;
};

// ─── Mappers ─────────────────────────────────────────────────────────────────

function mapVendor(raw: any): Vendor {
  return {
    id: raw.id ?? '',
    userId: raw.user_id ?? '',
    firstName: raw.first_name ?? '',
    lastName: raw.last_name ?? '',
    email: raw.email ?? '',
    phone: raw.phone ?? '',
    address: raw.address ?? '',
    vendorType: raw.vendor_type ?? '',
    joinedOn: raw.joined_on ?? '',
    schoolId: raw.school_id ?? '',
    status: raw.is_active !== false ? 'active' : 'inactive',
    isVerified: raw.is_verified ?? undefined,
    offerStatus: raw.offer_status ?? null,
    offerLetterCustomFields: raw.offer_letter_custom_fields ?? undefined,
  };
}

function mapVendorFormTemplate(raw: any): VendorFormTemplate {
  return {
    id: raw.id ?? '',
    schoolId: raw.school_id ?? '',
    formName: raw.form_name ?? '',
    formType: raw.form_type ?? undefined,
    filloutFormId: raw.fillout_form_id ?? undefined,
    dueDate: raw.due_date ?? undefined,
    status: raw.status ?? undefined,
    isRequired: raw.is_required ?? undefined,
    displayOrder: raw.display_order ?? undefined,
    pdfFileName: raw.pdf_file_name ?? undefined,
    pdfContentType: raw.pdf_content_type ?? undefined,
    pdfFileSizeBytes: raw.pdf_file_size_bytes ?? undefined,
  };
}

function mapVendorFormAssignment(raw: any): VendorFormAssignment {
  return {
    id: raw.id ?? '',
    vendorId: raw.vendor_id ?? '',
    formId: raw.vendor_form_template_id ?? '',
    userId: raw.user_id ?? '',
    schoolId: raw.school_id ?? '',
    assignmentSource: raw.assignment_source ?? undefined,
    status: raw.status ?? undefined,
    isRequired: raw.is_required ?? undefined,
    assignedBy: raw.assigned_by ?? undefined,
    assignedOn: raw.assigned_at ?? undefined,
    approvedBy: raw.approved_by ?? undefined,
    approvedOn: raw.approved_on ?? undefined,
    notes: raw.notes ?? undefined,
    recentEditLink: raw.recent_edit_link ?? undefined,
    recentPdfLink: raw.recent_pdf_link ?? undefined,
    submissionSource: raw.submission_source ?? undefined,
    manualPdfUploadedAt: raw.manual_pdf_uploaded_at ?? undefined,
    approvedFormName: raw.approved_form_name ?? undefined,
    formName: raw.form_name ?? undefined,
    filloutFormId: raw.fillout_form_id ?? undefined,
    dueDate: raw.due_date ?? undefined,
    vendorFirstName: raw.vendor_first_name ?? undefined,
    vendorLastName: raw.vendor_last_name ?? undefined,
    vendorEmail: raw.vendor_email ?? undefined,
  };
}

function mapVendorOfferLetter(raw: any): VendorOfferLetter {
  return {
    id: raw.id ?? '',
    schoolId: raw.school_id ?? '',
    vendorId: raw.vendor_id ?? '',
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
    vendorRespondedAt: raw.vendor_responded_at ?? undefined,
    vendorRejectionReason: raw.vendor_rejection_reason ?? undefined,
    adminReviewedAt: raw.admin_reviewed_at ?? undefined,
    adminRejectionReason: raw.admin_rejection_reason ?? undefined,
    createdAt: raw.created_at ?? undefined,
    updatedAt: raw.updated_at ?? undefined,
    isCurrent: raw.is_current ?? true,
    isManuallyUploaded: raw.is_manually_uploaded ?? false,
    manuallyUploadedPdfUrl: raw.manually_uploaded_pdf_url ?? undefined,
    role: raw.role ?? 'vendor',
  };
}

// ─── Vendor Service ───────────────────────────────────────────────────────────

export const VendorService = {
  async fetchVendors(schoolId: string): Promise<Vendor[]> {
    const data = await authedFetch(
      { method: 'GET', url: `/vendors?school_id=${schoolId}` },
      z.array(z.any()),
    );
    return data.map(mapVendor);
  },

  async fetchCurrentVendor(schoolId: string): Promise<Vendor> {
    const data = await authedFetch(
      { method: 'GET', url: `/vendors/me?school_id=${schoolId}` },
      z.any(),
    );
    return mapVendor(data);
  },

  async fetchVendorDetails(id: string, schoolId: string): Promise<Vendor | null> {
    try {
      const data = await authedFetch(
        { method: 'GET', url: `/vendors/${id}?school_id=${schoolId}` },
        z.any(),
      );
      return mapVendor(data);
    } catch (err: any) {
      if (err?.message?.includes('404') || err?.message?.toLowerCase().includes('not found')) return null;
      throw err;
    }
  },

  async inviteVendor(vendorData: {
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    address?: string;
    vendorType?: string;
    joinedOn?: string;
    schoolId: string;
  }): Promise<{ vendorId: string; userId: string; inviteId: string; emailSent: boolean; message: string; offerLetterRequired?: boolean; offerLetterSent?: boolean }> {
    const data = await authedFetch(
      {
        method: 'POST',
        url: '/vendors/invite',
        body: {
          school_id: vendorData.schoolId,
          first_name: vendorData.firstName,
          last_name: vendorData.lastName,
          email: vendorData.email,
          phone: vendorData.phone,
          address: vendorData.address,
          vendor_type: vendorData.vendorType,
          joined_on: vendorData.joinedOn,
        },
      },
      z.any(),
    );
    return {
      vendorId: data.vendor_id,
      userId: data.user_id,
      inviteId: data.invite_id,
      emailSent: data.email_sent,
      message: data.message,
      offerLetterRequired: data.offer_letter_required ?? false,
      offerLetterSent: data.offer_letter_sent ?? undefined,
    };
  },

  async updateVendor(
    id: string,
    schoolId: string,
    updates: { phone?: string; address?: string; vendorType?: string; joinedOn?: string; firstName?: string; lastName?: string },
  ): Promise<Vendor> {
    const data = await authedFetch(
      {
        method: 'PATCH',
        url: `/vendors/${id}?school_id=${schoolId}`,
        body: {
          phone: updates.phone,
          address: updates.address,
          vendor_type: updates.vendorType,
          joined_on: updates.joinedOn,
          first_name: updates.firstName,
          last_name: updates.lastName,
        },
      },
      z.any(),
    );
    return mapVendor(data);
  },

  async resendVendorInvite(vendorId: string, schoolId: string): Promise<{ emailSent: boolean; message: string }> {
    const data = await authedFetch({ method: 'POST', url: `/vendors/${vendorId}/resend-invite`, body: { school_id: schoolId } }, z.any());
    return { emailSent: data.email_sent, message: data.message };
  },

  async deactivateVendor(id: string, schoolId: string): Promise<void> {
    await authedFetch({ method: 'DELETE', url: `/vendors/${id}?school_id=${schoolId}` }, z.any());
  },

  // ── Vendor Form Templates ─────────────────────────────────────────────────

  async fetchVendorFormTemplates(schoolId: string): Promise<VendorFormTemplate[]> {
    const data = await authedFetch(
      { method: 'GET', url: `/vendor-form-templates?school_id=${schoolId}` },
      z.array(z.any()),
    );
    return data.map(mapVendorFormTemplate);
  },

  async createVendorFormTemplate(req: {
    schoolId: string;
    formName: string;
    formType?: string;
    filloutFormId?: string;
    dueDate?: string;
    status?: string;
    isRequired?: boolean;
    displayOrder?: number;
  }): Promise<VendorFormTemplate> {
    const data = await authedFetch(
      {
        method: 'POST',
        url: '/vendor-form-templates',
        body: {
          school_id: req.schoolId,
          form_name: req.formName,
          form_type: req.formType,
          fillout_form_id: req.filloutFormId,
          due_date: req.dueDate || undefined,
          status: req.status,
          is_required: req.isRequired,
          display_order: req.displayOrder,
        },
      },
      z.any(),
    );
    return mapVendorFormTemplate(data);
  },

  async updateVendorFormTemplate(req: {
    id: string;
    schoolId: string;
    formName: string;
    formType?: string;
    filloutFormId?: string;
    dueDate?: string;
    status?: string;
    isRequired?: boolean;
    displayOrder?: number;
  }): Promise<VendorFormTemplate> {
    const data = await authedFetch(
      {
        method: 'PUT',
        url: '/vendor-form-templates',
        body: {
          id: req.id,
          school_id: req.schoolId,
          form_name: req.formName,
          form_type: req.formType,
          fillout_form_id: req.filloutFormId,
          due_date: req.dueDate || undefined,
          status: req.status,
          is_required: req.isRequired,
          display_order: req.displayOrder,
        },
      },
      z.any(),
    );
    return mapVendorFormTemplate(data);
  },

  async deleteVendorFormTemplate(formId: string, schoolId: string): Promise<void> {
    await authedFetch(
      { method: 'DELETE', url: `/vendor-form-templates?form_id=${formId}&school_id=${schoolId}` },
      z.any(),
    );
  },

  async uploadVendorFormTemplatePdf(formId: string, schoolId: string, file: File): Promise<void> {
    const intent = await authedFetch({ method: 'POST', url: `/vendor-form-templates/${encodeURIComponent(formId)}/pdf/upload-intent?school_id=${encodeURIComponent(schoolId)}`, body: { file_name: file.name, content_type: file.type, file_size_bytes: file.size } }, z.any()) as { storage_key: string; upload_url: string };
    const uploaded = await fetch(intent.upload_url, { method: 'PUT', headers: { 'Content-Type': file.type }, body: file });
    if (!uploaded.ok) throw new Error('Failed to upload PDF template');
    await authedFetch({ method: 'POST', url: `/vendor-form-templates/${encodeURIComponent(formId)}/pdf/complete-upload?school_id=${encodeURIComponent(schoolId)}`, body: { storage_key: intent.storage_key, file_name: file.name, content_type: file.type, file_size_bytes: file.size } }, z.any());
  },

  async getVendorFormTemplatePdfUrl(formId: string, schoolId: string, download = false): Promise<string> {
    const result = await authedFetch({ method: 'GET', url: `/vendor-form-templates/${encodeURIComponent(formId)}/pdf?school_id=${encodeURIComponent(schoolId)}&download=${download}` }, z.any()) as { url: string };
    return result.url;
  },

  async removeVendorFormTemplatePdf(formId: string, schoolId: string): Promise<void> {
    await authedFetch({ method: 'DELETE', url: `/vendor-form-templates/${encodeURIComponent(formId)}/pdf?school_id=${encodeURIComponent(schoolId)}` }, z.any());
  },

  // ── Vendor Form Assignments ───────────────────────────────────────────────

  async fetchVendorFormAssignments(vendorId: string): Promise<VendorFormAssignment[]> {
    const data = await authedFetch(
      { method: 'GET', url: `/vendor-form-assignments?vendor_id=${vendorId}` },
      z.array(z.any()),
    );
    return data.map(mapVendorFormAssignment);
  },

  async fetchSchoolVendorFormAssignments(schoolId: string): Promise<VendorFormAssignment[]> {
    const data = await authedFetch(
      { method: 'GET', url: `/vendor-form-assignments?school_id=${schoolId}` },
      z.array(z.any()),
    );
    return data.map(mapVendorFormAssignment);
  },

  async assignFormToVendor(
    vendorId: string,
    formTemplateId: string,
    schoolId: string,
  ): Promise<VendorFormAssignment> {
    const data = await authedFetch(
      {
        method: 'POST',
        url: '/vendor-form-assignments',
        body: {
          vendor_id: vendorId,
          vendor_form_template_id: formTemplateId,
          school_id: schoolId,
        },
      },
      z.any(),
    );
    return mapVendorFormAssignment(data);
  },

  async assignFormToAllVendors(
    schoolId: string,
    formTemplateId: string,
    isRequired = true,
  ): Promise<AssignVendorFormToSchoolResponse> {
    const data = await authedFetch(
      {
        method: 'POST',
        url: '/vendor-form-assignments/assign-to-school',
        body: {
          school_id: schoolId,
          vendor_form_template_id: formTemplateId,
          is_required: isRequired,
        },
      },
      z.any(),
    );
    return {
      schoolId: data.school_id,
      vendorFormTemplateId: data.vendor_form_template_id,
      totalActiveStaff: data.total_active_staff,
      alreadyAssigned: data.already_assigned,
      newlyAssigned: data.newly_assigned,
    };
  },

  async reviewVendorForm(
    assignmentId: string,
    schoolId: string,
    status: string,
    notes?: string,
    approvedFormName?: string,
  ): Promise<VendorFormAssignment> {
    const body: Record<string, unknown> = { assignment_id: assignmentId, school_id: schoolId, status, notes };
    if (status === 'approved' && approvedFormName) body.approved_form_name = approvedFormName;
    const data = await authedFetch({ method: 'PUT', url: '/vendor-form-assignments/review', body }, z.any());
    return mapVendorFormAssignment(data);
  },

  async deleteVendorFormAssignment(assignmentId: string, schoolId: string): Promise<void> {
    await authedFetch({ method: 'DELETE', url: `/vendor-form-assignments?assignment_id=${assignmentId}&school_id=${schoolId}` }, z.any());
  },

  async vendorManualPdfUploadIntent(assignmentId: string, schoolId: string, file: File): Promise<{ storage_key: string; upload_url: string }> {
    return await authedFetch({
      method: 'POST',
      url: `/vendor-form-assignments/${encodeURIComponent(assignmentId)}/manual-pdf/upload-intent?school_id=${encodeURIComponent(schoolId)}`,
      body: { assignment_id: assignmentId, school_id: schoolId, file_size_bytes: file.size, content_type: file.type }
    }, z.object({ storage_key: z.string(), upload_url: z.string() }));
  },

  async vendorManualPdfCompleteUpload(assignmentId: string, schoolId: string, storageKey: string, fileName: string, fileSizeBytes: number, uploadedBy: string): Promise<void> {
    await authedFetch({
      method: 'POST',
      url: `/vendor-form-assignments/${encodeURIComponent(assignmentId)}/manual-pdf/complete-upload?school_id=${encodeURIComponent(schoolId)}`,
      body: { storage_key: storageKey, file_name: fileName, file_size_bytes: fileSizeBytes, uploaded_by: uploadedBy }
    }, z.any());
  },

  async getVendorManualPdfUrl(assignmentId: string, schoolId: string): Promise<string> {
    const result = await authedFetch({
      method: 'GET',
      url: `/vendor-form-assignments/${encodeURIComponent(assignmentId)}/manual-pdf?school_id=${encodeURIComponent(schoolId)}`
    }, z.object({ url: z.string() }));
    return result.url;
  },

  async deleteVendorManualPdf(assignmentId: string, schoolId: string): Promise<void> {
    await authedFetch({
      method: 'DELETE',
      url: `/vendor-form-assignments/${encodeURIComponent(assignmentId)}/manual-pdf?school_id=${encodeURIComponent(schoolId)}`
    }, z.any());
  },
};

export const revokeVendorFormAssignment = (
  assignmentId: string,
  notes: string,
  revokedBy: string,
  targetStatus: 'in_progress' | 'rejected' = 'in_progress',
) => authedFetch({
  method: 'POST',
  url: '/vendor-form-assignments/revoke',
  body: { assignment_id: assignmentId, notes, revoked_by: revokedBy, target_status: targetStatus },
}, z.any()) as Promise<VendorFormAssignment>;

export type VendorFormAssignmentDetailItem = {
  id: string;
  vendor_id: string;
  vendor_form_template_id: string;
  form_name: string;
  status: string | null;
  vendor_name: string;
  vendor_email: string | null;
  assigned_at: string | null;
  assignee_type?: string;
};

export async function fetchVendorFormAssignmentsByTemplate(
  schoolId: string,
  formTemplateId: string,
  status?: string,
  search?: string,
): Promise<VendorFormAssignmentDetailItem[]> {
  const params = new URLSearchParams({ school_id: schoolId, form_template_id: formTemplateId });
  if (status) params.set('status', status);
  if (search) params.set('search', search);
  return authedFetch({ method: 'GET', url: `/vendor-form-assignments/list?${params}` }, z.any());
}

export async function fetchMyVendorFormAssignments(schoolId: string): Promise<VendorFormAssignment[]> {
  const data = await authedFetch(
    { method: 'GET', url: `/my-vendor-form-assignments?school_id=${schoolId}` },
    z.array(z.any()),
  );
  return data.map(mapVendorFormAssignment);
}

export async function fetchSchoolVendorMembers(schoolId: string): Promise<{ id: string; firstName: string; lastName: string; email: string; memberType: 'vendor' | 'admin' }[]> {
  const data = await authedFetch({ method: 'GET', url: `/vendor-school-members?school_id=${schoolId}` }, z.array(z.any()));
  return (data as any[]).map(u => ({
    id: u.id as string,
    firstName: (u.first_name || '') as string,
    lastName: (u.last_name || '') as string,
    email: (u.email || '') as string,
    memberType: (u.member_type || 'vendor') as 'vendor' | 'admin',
  }));
}

export async function hardDeleteVendorFormAssignment(assignmentId: string, schoolId: string, reason: string): Promise<void> {
  await authedFetch({
    method: 'DELETE',
    url: `/vendor-form-assignments/${encodeURIComponent(assignmentId)}/revoke`,
    body: { school_id: schoolId, reason },
  }, z.any());
}

// ─── Vendor Offer Letter Service ──────────────────────────────────────────────

export type VendorOfferLetterField = {
  id: string;
  label: string;
  type: 'text' | 'number' | 'date';
  filloutParam: string;
  required: boolean;
};

export type CreateVendorOfferLetterRequest = {
  schoolId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  customFields?: Record<string, string>;
};

export type UpdateVendorOfferLetterRequest = Partial<Omit<CreateVendorOfferLetterRequest, 'schoolId'>>;

export type AdminVendorReviewRequest = {
  approved: boolean;
  rejectionReason?: string;
};

export const VendorOfferLetterService = {
  async createOfferLetter(vendorId: string, req: CreateVendorOfferLetterRequest): Promise<VendorOfferLetter> {
    const data = await authedFetch(
      {
        method: 'POST',
        url: `/vendors/${vendorId}/offer-letter`,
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
    return mapVendorOfferLetter(data);
  },

  async updateOfferLetter(vendorId: string, schoolId: string, req: UpdateVendorOfferLetterRequest): Promise<VendorOfferLetter> {
    const data = await authedFetch(
      {
        method: 'PATCH',
        url: `/vendors/${vendorId}/offer-letter?school_id=${schoolId}`,
        body: {
          first_name: req.firstName,
          last_name: req.lastName,
          phone: req.phone,
          custom_fields: req.customFields && Object.keys(req.customFields).length > 0 ? req.customFields : undefined,
        },
      },
      z.any(),
    );
    return mapVendorOfferLetter(data);
  },

  async getOfferLetter(vendorId: string, schoolId: string): Promise<VendorOfferLetter> {
    const data = await authedFetch(
      { method: 'GET', url: `/vendors/${vendorId}/offer-letter?school_id=${schoolId}` },
      z.any(),
    );
    return mapVendorOfferLetter(data);
  },

  async sendOfferLetter(vendorId: string, schoolId: string): Promise<VendorOfferLetter> {
    const data = await authedFetch(
      { method: 'POST', url: `/vendors/${vendorId}/offer-letter/send?school_id=${schoolId}` },
      z.any(),
    );
    return mapVendorOfferLetter(data);
  },

  async resendOfferLetter(vendorId: string, schoolId: string): Promise<VendorOfferLetter> {
    const data = await authedFetch(
      { method: 'POST', url: `/vendors/${vendorId}/offer-letter/resend?school_id=${schoolId}` },
      z.any(),
    );
    return mapVendorOfferLetter(data);
  },

  async markViewed(vendorId: string, schoolId: string): Promise<VendorOfferLetter> {
    const data = await authedFetch(
      { method: 'POST', url: `/vendors/${vendorId}/offer-letter/view?school_id=${schoolId}` },
      z.any(),
    );
    return mapVendorOfferLetter(data);
  },

  async adminReviewOffer(vendorId: string, schoolId: string, req: AdminVendorReviewRequest): Promise<VendorOfferLetter> {
    const data = await authedFetch(
      {
        method: 'POST',
        url: `/vendors/${vendorId}/offer-letter/review?school_id=${schoolId}`,
        body: { approved: req.approved, rejection_reason: req.rejectionReason },
      },
      z.any(),
    );
    return mapVendorOfferLetter(data);
  },

  async listOfferLetters(schoolId: string): Promise<VendorOfferLetter[]> {
    const data = await authedFetch(
      { method: 'GET', url: `/vendor-offer-letters?school_id=${schoolId}` },
      z.array(z.any()),
    );
    return data.map(mapVendorOfferLetter);
  },

  async getOfferLetterHistory(vendorId: string, schoolId: string): Promise<VendorOfferLetter[]> {
    const data = await authedFetch(
      { method: 'GET', url: `/vendors/${vendorId}/offer-letter/history?school_id=${schoolId}` },
      z.array(z.any()),
    );
    return data.map(mapVendorOfferLetter);
  },

  async inviteWithOfferLetter(params: {
    schoolId: string;
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    vendorType?: string;
    joinedOn?: string;
    customFields?: Record<string, string>;
  }): Promise<{ vendorId: string; userId: string; offerLetterId: string; offerSent: boolean; message: string }> {
    const data = await authedFetch(
      {
        method: 'POST',
        url: '/vendors/invite-with-offer-letter',
        body: {
          school_id: params.schoolId,
          first_name: params.firstName,
          last_name: params.lastName,
          email: params.email,
          phone: params.phone,
          vendor_type: params.vendorType,
          joined_on: params.joinedOn,
          custom_fields: params.customFields && Object.keys(params.customFields).length > 0 ? params.customFields : undefined,
        },
      },
      z.any(),
    );
    return {
      vendorId: data.vendor_id,
      userId: data.user_id,
      offerLetterId: data.offer_letter_id,
      offerSent: data.offer_sent,
      message: data.message,
    };
  },

  async uploadOfferLetterIntent(vendorId: string, schoolId: string, contentType: string, fileSizeBytes: number): Promise<{ storageKey: string; uploadUrl: string; expiresInSeconds: number }> {
    const data = await authedFetch(
      {
        method: 'POST',
        url: `/vendors/${vendorId}/offer-letter/manual-upload-intent`,
        body: { school_id: schoolId, content_type: contentType, file_size_bytes: fileSizeBytes },
      },
      z.any(),
    );
    return { storageKey: data.storage_key, uploadUrl: data.upload_url, expiresInSeconds: data.expires_in_seconds };
  },

  async uploadOfferLetterComplete(vendorId: string, schoolId: string, storageKey: string, fileSizeBytes: number): Promise<VendorOfferLetter> {
    const data = await authedFetch(
      {
        method: 'POST',
        url: `/vendors/${vendorId}/offer-letter/manual-upload-complete`,
        body: { school_id: schoolId, storage_key: storageKey, file_size_bytes: fileSizeBytes },
      },
      z.any(),
    );
    return mapVendorOfferLetter(data);
  },

  async getOfferLetterManualPdfUrl(vendorId: string, schoolId: string): Promise<string> {
    const data = await authedFetch(
      { method: 'GET', url: `/vendors/${vendorId}/offer-letter/manual-pdf-url?school_id=${schoolId}` },
      z.any(),
    );
    return data.url;
  },

  async getMyManualPdfUrl(schoolId: string): Promise<string> {
    const data = await authedFetch(
      { method: 'GET', url: `/vendors/me/offer-letter/manual-pdf-url?school_id=${schoolId}` },
      z.any(),
    );
    return data.url;
  },

  async updateConfig(schoolId: string, filloutFormId?: string, fields?: VendorOfferLetterField[]): Promise<void> {
    await authedFetch({
      method: 'PATCH',
      url: '/vendor-offer-letters/config',
      body: {
        school_id: schoolId,
        ...(filloutFormId !== undefined ? { fillout_form_id: filloutFormId } : {}),
        ...(fields !== undefined ? { offer_letter_fields: fields } : {}),
      },
    }, z.any());
  },
};
