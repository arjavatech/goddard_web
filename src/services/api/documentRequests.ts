import { authedFetch, z } from './common';

export type DocumentRequest = { id:string; school_id:string; audience:'student'|'employee'; document_name:string; instructions?:string; due_date?:string; status:string; submitted:number; pending:number; approved:number; rejected:number; total:number; validity_period_value?:number|null; validity_period_unit?:string|null; expiry_reminder_days?:number|null; is_secure:boolean };
export type ExpiryStatus = 'expired'|'expiring_today'|'expiring_tomorrow'|'expiring_in_2_days'|'expiring_soon'|'valid';
export type DocumentAssignment = { id:string; request_id:string; school_id:string; audience:'student'|'employee'; document_name:string; instructions?:string; due_date?:string; request_status:string; status:string; derived_status:string; subject_name:string; parent_name?:string; parent_email?:string; classroom_name?:string; employee_email?:string; submitted_at?:string; reviewed_at?:string; rejection_reason?:string; latest_submission_id?:string; latest_file_name?:string; latest_content_type?:string; latest_file_size_bytes?:number; version_count:number; form_academic_year?:string|null; approved_form_name?:string|null; child_id?:string; employee_id?:string; admin_user_id?:string; assignee_type?:string; parent_id?:string; validity_period_value?:number|null; validity_period_unit?:string|null; document_issued_on?:string|null; document_expires_on?:string|null; expiry_status?:ExpiryStatus|null; is_secure:boolean };
export type AssignmentPage = { items:DocumentAssignment[]; total:number; page:number; limit:number };
export type DocumentRecipient = { id:string; name:string; email?:string; classroom_name?:string; recipientType?:'student'|'employee'|'admin'|'vendor'; role?:string };
export type DocumentReminderResponse = { total_sent:number; total_failed:number; failed_emails:string[]; message:string };
export type ExpiringAssignmentsResponse = { expired:DocumentAssignment[]; expiring_today:DocumentAssignment[]; expiring_tomorrow:DocumentAssignment[]; expiring_in_2_days:DocumentAssignment[]; expiring_soon:DocumentAssignment[] };

const query = (values:Record<string, string | number | undefined>) => {
  const params = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => { if (value !== undefined && value !== '') params.set(key, String(value)); });
  return params.toString();
};

export const fetchDocumentRequests = (schoolId:string, audience?:string) => authedFetch({ method:'GET', url:`/document-requests?${query({school_id:schoolId,audience})}` }, z.array(z.any())) as Promise<DocumentRequest[]>;
export const fetchDocumentRecipients = async (schoolId:string, audience:'student'|'employee'): Promise<DocumentRecipient[]> => {
  try {
    const data = await authedFetch({ method:'GET', url:`/document-request-recipients?school_id=${schoolId}&audience=${audience}` }, z.array(z.any())) as any[];
    return data.map((r:any) => ({
      id: r.id,
      name: r.name,
      email: r.email ?? undefined,
      classroom_name: r.classroom_name ?? undefined,
      recipientType: (r.recipient_type ?? (audience === 'student' ? 'student' : 'employee')) as 'student'|'employee'|'admin'|'vendor',
      role: r.role ?? undefined,
    })).filter((r:DocumentRecipient) => r.id);
  } catch (error) {
    console.error('fetchDocumentRecipients error:', error);
    return [];
  }
};
export const fetchDocumentAssignments = (options:Record<string, string | number | undefined>, review = false) => authedFetch({ method:'GET', url:`/${review ? 'document-assignments/review-queue' : 'document-assignments'}?${query(options)}` }, z.any()) as Promise<AssignmentPage>;
export const createDocumentRequest = (body:unknown) => authedFetch({ method:'POST', url:'/document-requests', body }, z.any()) as Promise<DocumentRequest>;
export const publishDocumentRequest = (id:string) => authedFetch({ method:'POST', url:`/document-requests/${id}/publish` }, z.any()) as Promise<DocumentRequest>;
export const reviewDocument = (id:string, status:'approved'|'rejected', reason?:string, formAcademicYear?:string, approvedFormName?:string) => {
  const body: Record<string, unknown> = { status, reason };
  if (status === 'approved') {
    if (formAcademicYear) body.form_academic_year = formAcademicYear;
    if (approvedFormName) body.approved_form_name = approvedFormName;
  }
  return authedFetch({ method:'POST', url:`/document-assignments/${id}/review`, body }, z.any()) as Promise<DocumentAssignment>;
};
export const documentFileUrl = (submissionId:string, download = false) => authedFetch({ method:'GET', url:`/document-submissions/${submissionId}/file?download=${download}` }, z.any()) as Promise<{url:string}>;
export const fetchMyDocumentAssignments = (options:Record<string, string | number | undefined>) => authedFetch({ method:'GET', url:`/my-document-assignments?${query(options)}` }, z.any()) as Promise<AssignmentPage>;
export const documentUploadIntent = (id:string, file:File) => authedFetch({ method:'POST', url:`/document-assignments/${id}/upload-intent`, body:{file_name:file.name,content_type:file.type,file_size_bytes:file.size} }, z.any()) as Promise<{storage_key:string;upload_url:string}>;
export const completeDocumentUpload = (id:string, body:{storage_key:string;file_name:string;content_type:string;file_size_bytes:number;checksum_sha256?:string;auto_approve?:boolean;approved_form_name?:string;form_academic_year?:string;document_issued_on?:string}) => authedFetch({ method:'POST', url:`/document-assignments/${id}/complete-upload`, body }, z.any()) as Promise<DocumentAssignment>;
export const sendDocumentReminders = (schoolId:string, assignmentIds:string[]) => authedFetch({ method:'POST', url:'/document-assignments/reminders', body:{school_id:schoolId,assignment_ids:assignmentIds} }, z.any()) as Promise<DocumentReminderResponse>;
export const updateDocumentMetadata = (id:string, body:{school_id:string;form_academic_year?:string;approved_form_name?:string}) => authedFetch({ method:'PATCH', url:`/document-assignments/${id}/metadata`, body }, z.any()) as Promise<DocumentAssignment>;
export const changeDocumentStatus = (id:string, body:{status:string;reason?:string}) => authedFetch({ method:'POST', url:`/document-assignments/${id}/change-status`, body }, z.any()) as Promise<DocumentAssignment>;
export const fetchDocumentHistory = (id:string) => authedFetch({ method:'GET', url:`/document-assignments/${id}/history` }, z.array(z.any())) as Promise<Array<{id:string;event_type:string;actor_name?:string;reason?:string;created_at:string}>>;
export const updateDocumentRequest = (id:string, body:{school_id:string;document_name:string;instructions?:string|null;due_date?:string|null;validity_period_value?:number|null;validity_period_unit?:string|null;is_secure?:boolean}) => authedFetch({ method:'PATCH', url:`/document-requests/${id}`, body }, z.any()) as Promise<DocumentRequest>;
export const assignDocumentRecipients = (id:string, body:{school_id:string;target:'all'|'selected';child_ids?:string[];employee_ids?:string[];admin_user_ids?:string[];vendor_ids?:string[]}) => authedFetch({ method:'POST', url:`/document-requests/${id}/assign`, body }, z.any()) as Promise<{newly_assigned:number}>;
export const fetchRecipientsForRequest = async (schoolId:string, audience:'student'|'employee', requestId:string): Promise<(DocumentRecipient & {is_assigned:boolean})[]> => {
  const data = await authedFetch({ method:'GET', url:`/document-request-recipients?school_id=${schoolId}&audience=${audience}&request_id=${requestId}` }, z.array(z.any())) as any[];
  return data.map((r:any) => ({
    id: r.id,
    name: r.name,
    email: r.email ?? undefined,
    classroom_name: r.classroom_name ?? undefined,
    recipientType: (r.recipient_type ?? (audience === 'student' ? 'student' : 'employee')) as 'student'|'employee'|'admin',
    role: r.role ?? undefined,
    is_assigned: r.is_assigned ?? false,
  }));
};

export const revokeDocumentAssignment = (assignmentId: string, reason: string): Promise<void> =>
  authedFetch({ method: 'DELETE', url: `/document-assignments/${encodeURIComponent(assignmentId)}/revoke`, body: { reason } }, z.any()) as Promise<void>;
export const setDocumentExpiry = (assignmentId: string, data: { schoolId: string; issuedOn: string; expiresOn?: string | null }) =>
  authedFetch({ method: 'PATCH', url: `/document-assignments/${assignmentId}/expiry`, body: { school_id: data.schoolId, issued_on: data.issuedOn, expires_on: data.expiresOn ?? null } }, z.any()) as Promise<DocumentAssignment>;
export const fetchExpiringAssignments = (schoolId: string, audience?: string) =>
  authedFetch({ method: 'GET', url: `/document-assignments/expiring?${query({ school_id: schoolId, audience })}` }, z.any()) as Promise<ExpiringAssignmentsResponse>;
export const sendDocumentExpiryReminders = (schoolId: string, assignmentIds: string[]) =>
  authedFetch({ method: 'POST', url: '/document-assignments/expiry-reminders', body: { school_id: schoolId, assignment_ids: assignmentIds } }, z.any()) as Promise<DocumentReminderResponse>;
export const bulkReviewDocumentAssignments = (schoolId: string, assignmentIds: string[], status: 'approved' | 'rejected', reason?: string, formAcademicYear?: string, approvedFormName?: string) => {
  const body: Record<string, unknown> = { assignment_ids: assignmentIds, school_id: schoolId, status };
  if (reason) body.reason = reason;
  if (status === 'approved') {
    if (formAcademicYear) body.form_academic_year = formAcademicYear;
    if (approvedFormName) body.approved_form_name = approvedFormName;
  }
  return authedFetch({ method: 'POST', url: '/document-assignments/bulk-review', body }, z.any()) as Promise<{ updated_count: number }>;
};
export const bulkDeleteDocumentAssignments = (schoolId: string, assignmentIds: string[]) =>
  authedFetch({ method: 'DELETE', url: '/document-assignments/bulk', body: { school_id: schoolId, assignment_ids: assignmentIds } }, z.any()) as Promise<{ updated_count: number }>;
export const updateDocumentAssignmentSecureSelf = (id: string, schoolId: string, isSecure: boolean): Promise<void> =>
  authedFetch({ method: 'PATCH', url: `/document-assignments/${encodeURIComponent(id)}/my-secure`, body: { school_id: schoolId, is_secure: isSecure } }, z.any()) as Promise<void>;
export const bulkSecureDocumentAssignments = (assignmentIds: string[], schoolId: string, isSecure: boolean): Promise<{ updated_count: number }> =>
  authedFetch({ method: 'PATCH', url: '/document-assignments/bulk-secure', body: { assignment_ids: assignmentIds, school_id: schoolId, is_secure: isSecure } }, z.any()) as Promise<{ updated_count: number }>;
