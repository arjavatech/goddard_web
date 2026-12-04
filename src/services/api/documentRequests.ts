import { authedFetch, z } from './common';

export type DocumentRequest = { id:string; school_id:string; audience:'student'|'employee'; document_name:string; instructions?:string; due_date?:string; status:string; submitted:number; pending:number; approved:number; rejected:number; total:number };
export type DocumentAssignment = { id:string; request_id:string; school_id:string; audience:'student'|'employee'; document_name:string; instructions?:string; due_date?:string; request_status:string; status:string; derived_status:string; subject_name:string; parent_name?:string; parent_email?:string; classroom_name?:string; employee_email?:string; submitted_at?:string; reviewed_at?:string; rejection_reason?:string; latest_submission_id?:string; latest_file_name?:string; latest_content_type?:string; latest_file_size_bytes?:number; version_count:number; form_academic_year?:string|null; approved_form_name?:string|null; child_id?:string; employee_id?:string; admin_user_id?:string; assignee_type?:string; parent_id?:string };
export type AssignmentPage = { items:DocumentAssignment[]; total:number; page:number; limit:number };
export type DocumentRecipient = { id:string; name:string; email?:string; classroom_name?:string; recipientType?:'student'|'employee'|'admin' };
export type DocumentReminderResponse = { total_sent:number; total_failed:number; failed_emails:string[]; message:string };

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
      recipientType: (r.recipient_type ?? (audience === 'student' ? 'student' : 'employee')) as 'student'|'employee'|'admin',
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
export const completeDocumentUpload = (id:string, body:unknown) => authedFetch({ method:'POST', url:`/document-assignments/${id}/complete-upload`, body }, z.any()) as Promise<DocumentAssignment>;
export const sendDocumentReminders = (schoolId:string, assignmentIds:string[]) => authedFetch({ method:'POST', url:'/document-assignments/reminders', body:{school_id:schoolId,assignment_ids:assignmentIds} }, z.any()) as Promise<DocumentReminderResponse>;
export const updateDocumentMetadata = (id:string, body:{school_id:string;form_academic_year?:string;approved_form_name?:string}) => authedFetch({ method:'PATCH', url:`/document-assignments/${id}/metadata`, body }, z.any()) as Promise<DocumentAssignment>;
export const changeDocumentStatus = (id:string, body:{status:string;reason?:string}) => authedFetch({ method:'POST', url:`/document-assignments/${id}/change-status`, body }, z.any()) as Promise<DocumentAssignment>;
export const fetchDocumentHistory = (id:string) => authedFetch({ method:'GET', url:`/document-assignments/${id}/history` }, z.array(z.any())) as Promise<Array<{id:string;event_type:string;actor_name?:string;reason?:string;created_at:string}>>;
export const updateDocumentRequest = (id:string, body:{school_id:string;document_name:string;instructions?:string|null;due_date?:string|null}) => authedFetch({ method:'PATCH', url:`/document-requests/${id}`, body }, z.any()) as Promise<DocumentRequest>;
export const assignDocumentRecipients = (id:string, body:{school_id:string;target:'all'|'selected';child_ids?:string[];employee_ids?:string[];admin_user_ids?:string[]}) => authedFetch({ method:'POST', url:`/document-requests/${id}/assign`, body }, z.any()) as Promise<{newly_assigned:number}>;
export const fetchRecipientsForRequest = async (schoolId:string, audience:'student'|'employee', requestId:string): Promise<(DocumentRecipient & {is_assigned:boolean})[]> => {
  const data = await authedFetch({ method:'GET', url:`/document-request-recipients?school_id=${schoolId}&audience=${audience}&request_id=${requestId}` }, z.array(z.any())) as any[];
  return data.map((r:any) => ({
    id: r.id,
    name: r.name,
    email: r.email ?? undefined,
    classroom_name: r.classroom_name ?? undefined,
    recipientType: (r.recipient_type ?? (audience === 'student' ? 'student' : 'employee')) as 'student'|'employee'|'admin',
    is_assigned: r.is_assigned ?? false,
  }));
};

export const revokeDocumentAssignment = (assignmentId: string, reason: string): Promise<void> =>
  authedFetch({ method: 'DELETE', url: `/document-assignments/${encodeURIComponent(assignmentId)}/revoke`, body: { reason } }, z.any()) as Promise<void>;
