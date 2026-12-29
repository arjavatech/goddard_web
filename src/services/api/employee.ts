import { authedFetch, z } from './common';

// ─── Types ───────────────────────────────────────────────────────────────────

export type Employee = {
  id: string;
  userId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  phoneCountry?: string;
  address: string;
  employeeType: string;
  joinedOn: string;
  schoolId: string;
  status: 'active' | 'inactive';
  isVerified?: boolean;
  salaryDate?: string;
  taptimeEmployeeId?: string;
  taptimePin?: string;
  offerStatus?: string | null;
  offerLetterCustomFields?: Record<string, any>;
  profilePicUrl?: string | null;
};

export type EmployeeFormTemplate = {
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

export type EmployeeFormAssignment = {
  id: string;
  employeeId: string;
  /** Alias for employee_form_template_id — kept for backward compatibility with existing screens. */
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
  vendorId?: string | null;
  userRole?: string;
  // Joined from employee_form_templates:
  formName?: string;
  filloutFormId?: string;
  dueDate?: string;
  isSecure?: boolean;
  // Joined from users:
  employeeFirstName?: string;
  employeeLastName?: string;
  employeeEmail?: string;
};

export type AssignEmployeeFormToSchoolResponse = {
  schoolId: string;
  employeeFormTemplateId: string;
  totalActiveStaff: number;
  alreadyAssigned: number;
  newlyAssigned: number;
};

// ─── Mappers ─────────────────────────────────────────────────────────────────

function mapEmployee(raw: any): Employee {
  return {
    id: raw.id ?? '',
    userId: raw.user_id ?? '',
    firstName: raw.first_name ?? '',
    lastName: raw.last_name ?? '',
    email: raw.email ?? '',
    phone: raw.phone ?? '',
    phoneCountry: raw.phone_country ?? undefined,
    address: raw.address ?? '',
    employeeType: raw.employee_type ?? '',
    joinedOn: raw.joined_on ?? '',
    schoolId: raw.school_id ?? '',
    status: raw.is_active !== false ? 'active' : 'inactive',
    isVerified: raw.is_verified ?? undefined,
    salaryDate: raw.salary_date ?? undefined,
    taptimeEmployeeId: raw.taptime_employee_id ?? undefined,
    taptimePin: raw.taptime_pin ?? undefined,
    offerStatus: raw.offer_status ?? null,
    offerLetterCustomFields: raw.offer_letter_custom_fields ?? undefined,
    profilePicUrl: raw.profile_pic_url ?? null,
  };
}

function mapFormTemplate(raw: any): EmployeeFormTemplate {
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

function mapAssignment(raw: any): EmployeeFormAssignment {
  return {
    id: raw.id ?? '',
    employeeId: raw.employee_id ?? '',
    formId: raw.employee_form_template_id ?? '',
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
    vendorId: raw.vendor_id ?? undefined,
    userRole: raw.user_role ?? undefined,
    formName: raw.form_name ?? undefined,
    filloutFormId: raw.fillout_form_id ?? undefined,
    dueDate: raw.due_date ?? undefined,
    isSecure: raw.is_secure ?? false,
    employeeFirstName: raw.employee_first_name ?? undefined,
    employeeLastName: raw.employee_last_name ?? undefined,
    employeeEmail: raw.employee_email ?? undefined,
  };
}

// ─── Service ─────────────────────────────────────────────────────────────────

export const EmployeeService = {
  // ── Employee CRUD ────────────────────────────────────────────────────────

  async fetchEmployees(schoolId: string): Promise<Employee[]> {
    const data = await authedFetch(
      { method: 'GET', url: `/teachers?school_id=${schoolId}` },
      z.array(z.any()),
    );
    return data.map(mapEmployee);
  },

  async fetchCurrentEmployee(schoolId: string): Promise<Employee> {
    const data = await authedFetch(
      { method: 'GET', url: `/teachers/me?school_id=${schoolId}` },
      z.any(),
    );
    return mapEmployee(data);
  },

  async fetchEmployeeDetails(id: string, schoolId: string): Promise<Employee | null> {
    try {
      const data = await authedFetch(
        { method: 'GET', url: `/teachers/${id}?school_id=${schoolId}` },
        z.any(),
      );
      return mapEmployee(data);
    } catch (err: any) {
      if (err?.message?.includes('404') || err?.message?.toLowerCase().includes('not found')) {
        return null;
      }
      throw err;
    }
  },

  async inviteEmployee(employeeData: {
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    phoneCountry?: string;
    address?: string;
    employeeType?: string;
    joinedOn?: string;
    schoolId: string;
  }, profileFile?: File): Promise<{ employeeId: string; userId: string; inviteId: string; emailSent: boolean; message: string; offerLetterRequired?: boolean; offerLetterSent?: boolean }> {
    const payload = {
      school_id: employeeData.schoolId,
      first_name: employeeData.firstName,
      last_name: employeeData.lastName,
      email: employeeData.email,
      phone: employeeData.phone,
      phone_country: employeeData.phoneCountry,
      address: employeeData.address,
      employee_type: employeeData.employeeType,
      joined_on: employeeData.joinedOn,
    };
    const formData = new FormData();
    formData.append('data', JSON.stringify(payload));
    if (profileFile) formData.append('profile_pic', profileFile);
    const data = await authedFetch({ method: 'POST', url: '/teachers/invite', body: formData }, z.any());
    return {
      employeeId: data.employee_id,
      userId: data.user_id,
      inviteId: data.invite_id,
      emailSent: data.email_sent,
      message: data.message,
      offerLetterRequired: data.offer_letter_required ?? false,
      offerLetterSent: data.offer_letter_sent ?? undefined,
    };
  },

  async updateEmployee(
    id: string,
    schoolId: string,
    updates: { phone?: string; phoneCountry?: string; address?: string; employeeType?: string; joinedOn?: string; firstName?: string; lastName?: string },
  ): Promise<Employee> {
    const data = await authedFetch(
      {
        method: 'PATCH',
        url: `/teachers/${id}?school_id=${schoolId}`,
        body: {
          phone: updates.phone,
          phone_country: updates.phoneCountry,
          address: updates.address,
          employee_type: updates.employeeType,
          joined_on: updates.joinedOn,
          first_name: updates.firstName,
          last_name: updates.lastName,
        },
      },
      z.any(),
    );
    return mapEmployee(data);
  },

  async updateTapTimePin(goddardUserId: string, schoolId: string, pin: string): Promise<void> {
    await authedFetch(
      {
        method: 'PATCH',
        url: `/taptime/users/${goddardUserId}/pin?school_id=${schoolId}`,
        body: { pin },
      },
      z.any(),
    );
  },

  async resendEmployeeInvite(employeeId: string, schoolId: string): Promise<{ emailSent: boolean; message: string }> {
    const data = await authedFetch({ method: 'POST', url: `/teachers/${employeeId}/resend-invite`, body: { school_id: schoolId } }, z.any());
    return { emailSent: data.email_sent, message: data.message };
  },

  async deactivateEmployee(id: string, schoolId: string): Promise<void> {
    await authedFetch(
      { method: 'DELETE', url: `/teachers/${id}?school_id=${schoolId}` },
      z.any(),
    );
  },

  // ── Employee Form Templates ───────────────────────────────────────────────

  async fetchEmployeeFormTemplates(schoolId: string): Promise<EmployeeFormTemplate[]> {
    const data = await authedFetch(
      { method: 'GET', url: `/staff-form-templates?school_id=${schoolId}` },
      z.array(z.any()),
    );
    return data.map(mapFormTemplate);
  },

  async createEmployeeFormTemplate(req: {
    schoolId: string;
    formName: string;
    formType?: string;
    filloutFormId?: string;
    dueDate?: string;
    status?: string;
    isRequired?: boolean;
    isSecure?: boolean;
    displayOrder?: number;
  }): Promise<EmployeeFormTemplate> {
    const data = await authedFetch(
      {
        method: 'POST',
        url: '/staff-form-templates',
        body: {
          school_id: req.schoolId,
          form_name: req.formName,
          form_type: req.formType,
          fillout_form_id: req.filloutFormId,
          due_date: req.dueDate || undefined,
          status: req.status,
          is_required: req.isRequired,
          is_secure: req.isSecure,
          display_order: req.displayOrder,
        },
      },
      z.any(),
    );
    return mapFormTemplate(data);
  },

  async updateEmployeeFormTemplate(req: {
    id: string;
    schoolId: string;
    formName: string;
    formType?: string;
    filloutFormId?: string;
    dueDate?: string;
    status?: string;
    isRequired?: boolean;
    isSecure?: boolean;
    displayOrder?: number;
  }): Promise<EmployeeFormTemplate> {
    const data = await authedFetch(
      {
        method: 'PUT',
        url: '/staff-form-templates',
        body: {
          id: req.id,
          school_id: req.schoolId,
          form_name: req.formName,
          form_type: req.formType,
          fillout_form_id: req.filloutFormId,
          due_date: req.dueDate || undefined,
          status: req.status,
          is_required: req.isRequired,
          is_secure: req.isSecure,
          display_order: req.displayOrder,
        },
      },
      z.any(),
    );
    return mapFormTemplate(data);
  },

  async deleteEmployeeFormTemplate(formId: string, schoolId: string): Promise<void> {
    await authedFetch(
      { method: 'DELETE', url: `/staff-form-templates?form_id=${formId}&school_id=${schoolId}` },
      z.any(),
    );
  },

  async uploadEmployeeFormTemplatePdf(formId: string, schoolId: string, file: File): Promise<void> {
    const intent = await authedFetch({ method: 'POST', url: `/staff-form-templates/${encodeURIComponent(formId)}/pdf/upload-intent?school_id=${encodeURIComponent(schoolId)}`, body: { file_name: file.name, content_type: file.type, file_size_bytes: file.size } }, z.any()) as { storage_key: string; upload_url: string };
    const uploaded = await fetch(intent.upload_url, { method: 'PUT', headers: { 'Content-Type': file.type }, body: file });
    if (!uploaded.ok) throw new Error('Failed to upload PDF template');
    await authedFetch({ method: 'POST', url: `/staff-form-templates/${encodeURIComponent(formId)}/pdf/complete-upload?school_id=${encodeURIComponent(schoolId)}`, body: { storage_key: intent.storage_key, file_name: file.name, content_type: file.type, file_size_bytes: file.size } }, z.any());
  },

  async getEmployeeFormTemplatePdfUrl(formId: string, schoolId: string, download = false): Promise<string> {
    const result = await authedFetch({ method: 'GET', url: `/staff-form-templates/${encodeURIComponent(formId)}/pdf?school_id=${encodeURIComponent(schoolId)}&download=${download}` }, z.any()) as { url: string };
    return result.url;
  },

  async removeEmployeeFormTemplatePdf(formId: string, schoolId: string): Promise<void> {
    await authedFetch({ method: 'DELETE', url: `/staff-form-templates/${encodeURIComponent(formId)}/pdf?school_id=${encodeURIComponent(schoolId)}` }, z.any());
  },

  // ── Employee Form Assignments ─────────────────────────────────────────────

  async fetchEmployeeFormAssignments(employeeId: string): Promise<EmployeeFormAssignment[]> {
    const data = await authedFetch(
      { method: 'GET', url: `/staff-form-assignments?employee_id=${employeeId}` },
      z.array(z.any()),
    );
    return data.map(mapAssignment);
  },

  async fetchFormAssignmentsByUserId(userId: string): Promise<EmployeeFormAssignment[]> {
    const data = await authedFetch(
      { method: 'GET', url: `/staff-form-assignments?user_id=${userId}` },
      z.array(z.any()),
    );
    return data.map(mapAssignment);
  },

  async fetchSchoolFormAssignments(schoolId: string): Promise<EmployeeFormAssignment[]> {
    const data = await authedFetch(
      { method: 'GET', url: `/staff-form-assignments?school_id=${schoolId}` },
      z.array(z.any()),
    );
    return data.map(mapAssignment);
  },

  async assignFormToEmployee(
    employeeId: string,
    formTemplateId: string,
    schoolId: string,
    _assignedBy?: string,
  ): Promise<EmployeeFormAssignment> {
    const data = await authedFetch(
      {
        method: 'POST',
        url: '/staff-form-assignments',
        body: {
          employee_id: employeeId,
          employee_form_template_id: formTemplateId,
          school_id: schoolId,
        },
      },
      z.any(),
    );
    return mapAssignment(data);
  },

  async assignFormToAllEmployees(
    schoolId: string,
    formTemplateId: string,
    isRequired = true,
  ): Promise<AssignEmployeeFormToSchoolResponse> {
    const data = await authedFetch(
      {
        method: 'POST',
        url: '/staff-form-assignments/assign-to-school',
        body: {
          school_id: schoolId,
          employee_form_template_id: formTemplateId,
          is_required: isRequired,
        },
      },
      z.any(),
    );
    return {
      schoolId: data.school_id,
      employeeFormTemplateId: data.employee_form_template_id,
      totalActiveStaff: data.total_active_staff,
      alreadyAssigned: data.already_assigned,
      newlyAssigned: data.newly_assigned,
    };
  },

  async assignFormToAllStaff(
    schoolId: string,
    formTemplateId: string,
    isRequired = true,
  ): Promise<AssignEmployeeFormToSchoolResponse> {
    const data = await authedFetch(
      {
        method: 'POST',
        url: '/staff-form-assignments/assign-to-school',
        body: {
          school_id: schoolId,
          employee_form_template_id: formTemplateId,
          is_required: isRequired,
        },
      },
      z.any(),
    );
    return {
      schoolId: data.school_id,
      employeeFormTemplateId: data.employee_form_template_id,
      totalActiveStaff: data.total_active_staff,
      alreadyAssigned: data.already_assigned,
      newlyAssigned: data.newly_assigned,
    };
  },

  async reviewEmployeeForm(
    assignmentId: string,
    schoolId: string,
    status: string,
    notes?: string,
    approvedFormName?: string,
  ): Promise<EmployeeFormAssignment> {
    const body: Record<string, unknown> = {
      assignment_id: assignmentId,
      school_id: schoolId,
      status,
      notes,
    };
    if (status === 'approved' && approvedFormName) {
      body.approved_form_name = approvedFormName;
    }
    const data = await authedFetch(
      { method: 'PUT', url: '/staff-form-assignments/review', body },
      z.any(),
    );
    return mapAssignment(data);
  },

  async deleteEmployeeFormAssignment(assignmentId: string, schoolId: string): Promise<void> {
    await authedFetch(
      { method: 'DELETE', url: `/staff-form-assignments?assignment_id=${assignmentId}&school_id=${schoolId}` },
      z.any(),
    );
  },

  async employeeManualPdfUploadIntent(assignmentId: string, schoolId: string, file: File): Promise<{ storage_key: string; upload_url: string }> {
    return await authedFetch({
      method: 'POST',
      url: `/staff-form-assignments/${encodeURIComponent(assignmentId)}/manual-pdf/upload-intent?school_id=${encodeURIComponent(schoolId)}`,
      body: {
        assignment_id: assignmentId,
        school_id: schoolId,
        file_size_bytes: file.size,
        content_type: file.type
      }
    }, z.object({ storage_key: z.string(), upload_url: z.string() }));
  },

  async employeeManualPdfCompleteUpload(assignmentId: string, schoolId: string, storageKey: string, fileName: string, fileSizeBytes: number, uploadedBy: string): Promise<void> {
    await authedFetch({
      method: 'POST',
      url: `/staff-form-assignments/${encodeURIComponent(assignmentId)}/manual-pdf/complete-upload?school_id=${encodeURIComponent(schoolId)}`,
      body: {
        storage_key: storageKey,
        file_name: fileName,
        file_size_bytes: fileSizeBytes,
        uploaded_by: uploadedBy
      }
    }, z.any());
  },

  async getEmployeeManualPdfUrl(assignmentId: string, schoolId: string): Promise<string> {
    const result = await authedFetch({
      method: 'GET',
      url: `/staff-form-assignments/${encodeURIComponent(assignmentId)}/manual-pdf?school_id=${encodeURIComponent(schoolId)}`
    }, z.object({ url: z.string() }));
    return result.url;
  },

  async deleteEmployeeManualPdf(assignmentId: string, schoolId: string): Promise<void> {
    await authedFetch({
      method: 'DELETE',
      url: `/staff-form-assignments/${encodeURIComponent(assignmentId)}/manual-pdf?school_id=${encodeURIComponent(schoolId)}`
    }, z.any());
  },

  async submitEmployeeForm(_assignmentId: string, _formData: any): Promise<EmployeeFormAssignment> {
    throw new Error('Form submission is handled by Fillout directly via webhook.');
  },
};

export const revokeEmployeeFormAssignment = (
  assignmentId: string,
  notes: string,
  revokedBy: string,
  targetStatus: 'in_progress' | 'rejected' = 'in_progress',
) => authedFetch({
  method: 'POST',
  url: '/staff-form-assignments/revoke',
  body: { assignment_id: assignmentId, notes, revoked_by: revokedBy, target_status: targetStatus },
}, z.any()) as Promise<EmployeeFormAssignment>;

export const updateApprovedEmployeeFormMetadata = (
  assignmentId: string,
  schoolId: string,
  approvedFormName?: string,
) => authedFetch({
  method: 'PATCH',
  url: `/staff-form-assignments/${assignmentId}/approved-metadata`,
  body: { school_id: schoolId, ...(approvedFormName !== undefined && { approved_form_name: approvedFormName }) },
}, z.any()) as Promise<EmployeeFormAssignment>;

export type EmployeeFormAssignmentDetailItem = {
  id: string;
  employee_id: string;
  employee_form_template_id: string;
  form_name: string;
  status: string | null;
  employee_name: string;
  employee_email: string | null;
  assigned_at: string | null;
  assignee_type?: string;
  is_secure?: boolean;
  profile_pic_url?: string | null;
};

export async function fetchEmployeeFormAssignmentsByTemplate(
  schoolId: string,
  formTemplateId: string,
  status?: string,
  search?: string,
): Promise<EmployeeFormAssignmentDetailItem[]> {
  const params = new URLSearchParams({ school_id: schoolId, form_template_id: formTemplateId });
  if (status) params.set('status', status);
  if (search) params.set('search', search);
  return authedFetch({ method: 'GET', url: `/staff-form-assignments/list?${params}` }, z.any());
}

export async function fetchMyFormAssignments(schoolId: string): Promise<EmployeeFormAssignment[]> {
  const data = await authedFetch(
    { method: 'GET', url: `/my-form-assignments?school_id=${schoolId}` },
    z.array(z.any()),
  );
  return data.map(mapAssignment);
}

export async function fetchAdminUsers(schoolId: string): Promise<{ id: string; firstName: string; lastName: string; email: string }[]> {
  const data = await authedFetch({ method: 'GET', url: `/users/admin?school_id=${schoolId}` }, z.object({ data: z.array(z.any()) }));
  return (data.data as any[]).map(u => ({
    id: u.id as string,
    firstName: (u.first_name || u.firstName || '') as string,
    lastName: (u.last_name || u.lastName || '') as string,
    email: (u.email || '') as string,
  }));
}

export async function fetchSchoolMembers(schoolId: string): Promise<{ id: string; firstName: string; lastName: string; email: string; role: string; memberType: 'employee' | 'admin' | 'vendor'; profilePicUrl?: string | null }[]> {
  const data = await authedFetch({ method: 'GET', url: `/school-members?school_id=${schoolId}` }, z.array(z.any()));
  return (data as any[]).map(u => ({
    id: u.id as string,
    firstName: (u.first_name || '') as string,
    lastName: (u.last_name || '') as string,
    email: (u.email || '') as string,
    role: (u.role || '') as string,
    memberType: (u.member_type || 'employee') as 'employee' | 'admin' | 'vendor',
    profilePicUrl: u.profile_pic_url ?? null,
  }));
}

export async function assignFormToVendor(
  vendorId: string,
  formTemplateId: string,
  schoolId: string,
): Promise<EmployeeFormAssignment> {
  const data = await authedFetch(
    {
      method: 'POST',
      url: '/vendor-employee-form-assignments',
      body: {
        vendor_id: vendorId,
        employee_form_template_id: formTemplateId,
        school_id: schoolId,
      },
    },
    z.any(),
  );
  return mapAssignment(data);
}

export async function assignFormToAdmin(
  adminUserId: string,
  formTemplateId: string,
  schoolId: string,
): Promise<EmployeeFormAssignment> {
  const data = await authedFetch(
    {
      method: 'POST',
      url: '/admin-form-assignments',
      body: {
        admin_user_id: adminUserId,
        employee_form_template_id: formTemplateId,
        school_id: schoolId,
      },
    },
    z.any(),
  );
  return mapAssignment(data);
}


export async function hardDeleteEmployeeFormAssignment(assignmentId: string, schoolId: string, reason: string): Promise<void> {
  await authedFetch({
    method: 'DELETE',
    url: `/staff-form-assignments/${encodeURIComponent(assignmentId)}/revoke`,
    body: { school_id: schoolId, reason },
  }, z.any());
}

export async function updateEmployeeFormAssignmentSecure(id: string, schoolId: string, isSecure: boolean): Promise<void> {
  await authedFetch({
    method: 'PATCH',
    url: `/staff-form-assignments/${encodeURIComponent(id)}/secure`,
    body: { school_id: schoolId, is_secure: isSecure },
  }, z.any());
}

export async function updateEmployeeFormAssignmentSecureSelf(id: string, schoolId: string, isSecure: boolean): Promise<void> {
  await authedFetch({
    method: 'PATCH',
    url: `/staff-form-assignments/${encodeURIComponent(id)}/my-secure`,
    body: { school_id: schoolId, is_secure: isSecure },
  }, z.any());
}

export async function bulkSecureEmployeeFormAssignments(assignmentIds: string[], schoolId: string, isSecure: boolean): Promise<{ updated_count: number }> {
  return authedFetch({
    method: 'PATCH',
    url: '/staff-form-assignments/bulk-secure',
    body: { assignment_ids: assignmentIds, school_id: schoolId, is_secure: isSecure },
  }, z.object({ updated_count: z.number() }));
}
