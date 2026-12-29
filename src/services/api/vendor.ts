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
  profilePicUrl?: string | null;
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
  isSecure?: boolean;
};

export type AssignVendorFormToSchoolResponse = {
  schoolId: string;
  vendorFormTemplateId: string;
  totalActiveStaff: number;
  alreadyAssigned: number;
  newlyAssigned: number;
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
    profilePicUrl: raw.profile_pic_url ?? null,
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
    isSecure: raw.is_secure ?? false,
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
  }, profileFile?: File): Promise<{ vendorId: string; userId: string; inviteId: string; emailSent: boolean; message: string }> {
    const payload = {
      school_id: vendorData.schoolId,
      first_name: vendorData.firstName,
      last_name: vendorData.lastName,
      email: vendorData.email,
      phone: vendorData.phone,
      address: vendorData.address,
      vendor_type: vendorData.vendorType,
      joined_on: vendorData.joinedOn,
    };
    const formData = new FormData();
    formData.append('data', JSON.stringify(payload));
    if (profileFile) formData.append('profile_pic', profileFile);
    const data = await authedFetch({ method: 'POST', url: '/vendors/invite', body: formData }, z.any());
    return {
      vendorId: data.vendor_id,
      userId: data.user_id,
      inviteId: data.invite_id,
      emailSent: data.email_sent,
      message: data.message,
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

