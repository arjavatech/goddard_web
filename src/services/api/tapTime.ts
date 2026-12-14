import { z } from './common';
import { getAuthToken, getImpersonationToken, getSupabaseToken, getImpersonationTapTimeEmpId } from '../auth/session';

const tapTimeBaseUrl = (import.meta.env.VITE_TAPTIME_API_BASE_URL || '').replace(/\/$/, '');

export type AttendanceReport = { emp_id?: string; name?: string; email?: string; pin?: string; date?: string; check_in_time?: string; check_out_time?: string; time_worked?: string; type?: string; last_modified_by?: string; check_in_snap?: string; check_out_snap?: string };

async function tapTimeFetch<T>(path: string, schema: z.ZodType<T>, init: RequestInit = {}): Promise<T> {
  if (!tapTimeBaseUrl) throw new Error('TapTime integration is not configured for this environment.');

  if (getImpersonationToken() && path.startsWith('/me/')) {
    // /me/* endpoints require the teacher's own Supabase JWT (not available during impersonation).
    // Use the super admin's Supabase JWT + call the equivalent admin endpoint filtered by
    // the teacher's TapTime employee_id — calls the real TapTime URL directly.
    const empId = getImpersonationTapTimeEmpId();
    const token = await getSupabaseToken();
    if (!empId || !token) throw new Error('TapTime data not available in view-as mode.');
    const adminPath = path.replace(/^\/me/, '');
    const separator = adminPath.includes('?') ? '&' : '?';
    const url = `${tapTimeBaseUrl}/v1/integrations${adminPath}${separator}employee_id=${empId}`;
    const response = await fetch(url, {
      ...init,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(init.headers || {}) },
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.detail || `TapTime request failed: ${response.status}`);
    return schema.parse(body);
  }

  const token = await getAuthToken();
  const response = await fetch(`${tapTimeBaseUrl}/v1/integrations${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(init.headers || {}) },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.detail || `TapTime request failed: ${response.status}`);
  return schema.parse(body);
}

export const TapTimeService = {
  connection: () => tapTimeFetch('/connection', z.any()),
  updateMyPin: (pin: string) => tapTimeFetch('/me/pin', z.any(), { method: 'PATCH', headers: { 'Idempotency-Key': crypto.randomUUID() }, body: JSON.stringify({ pin }) }),
  myReports: (params: URLSearchParams) => tapTimeFetch(`/me/reports?${params}`, z.object({ items: z.array(z.any()) })),
  myPending: () => tapTimeFetch('/me/pending-checkouts', z.object({ items: z.array(z.any()) })),
  schoolReports: (params: URLSearchParams) => tapTimeFetch(`/reports?${params}`, z.object({ items: z.array(z.any()) })),
  pending: () => tapTimeFetch('/pending-checkouts', z.object({ items: z.array(z.any()) })),
  employmentTypes: () => tapTimeFetch('/attendance/employment-types', z.object({ items: z.array(z.string()) })),
  correctReport: (empId: string, body: { original_check_in_time: string; check_in_time: string; check_out_time: string | null; type_id: string | null }) =>
    tapTimeFetch(`/attendance/reports/${encodeURIComponent(empId)}`, z.any(), { method: 'PATCH', headers: { 'Idempotency-Key': crypto.randomUUID() }, body: JSON.stringify(body) }),
  deleteReport: (empId: string, originalCheckInTime: string) =>
    tapTimeFetch(`/attendance/reports/${encodeURIComponent(empId)}`, z.any(), { method: 'DELETE', headers: { 'Idempotency-Key': crypto.randomUUID() }, body: JSON.stringify({ original_check_in_time: originalCheckInTime }) }),
  createManualReport: (body: Record<string, unknown>) => tapTimeFetch('/attendance/reports', z.any(), { method: 'POST', headers: { 'Idempotency-Key': crypto.randomUUID() }, body: JSON.stringify(body) }),
  updateManualReport: (body: Record<string, unknown>) => tapTimeFetch('/attendance/reports', z.any(), { method: 'PATCH', headers: { 'Idempotency-Key': crypto.randomUUID() }, body: JSON.stringify(body) }),
  recipients: () => tapTimeFetch('/report-settings/recipients', z.object({ items: z.array(z.any()) })),
  createRecipient: (body: Record<string, unknown>) => tapTimeFetch('/report-settings/recipients', z.any(), { method: 'POST', headers: { 'Idempotency-Key': crypto.randomUUID() }, body: JSON.stringify(body) }),
  updateRecipient: (email: string, body: Record<string, unknown>) => tapTimeFetch(`/report-settings/recipients/${encodeURIComponent(email)}`, z.any(), { method: 'PUT', headers: { 'Idempotency-Key': crypto.randomUUID() }, body: JSON.stringify(body) }),
  deleteRecipient: (email: string) => tapTimeFetch(`/report-settings/recipients/${encodeURIComponent(email)}`, z.any(), { method: 'DELETE', headers: { 'Idempotency-Key': crypto.randomUUID() } }),
  viewFrequency: () => tapTimeFetch('/report-settings/view-frequency', z.object({ frequency: z.string(), salary_report_start_date: z.string().or(z.null()).transform(v => v || '') })),
  updateViewFrequency: (frequency: string, salary_report_start_date?: string) => tapTimeFetch('/report-settings/view-frequency', z.any(), { method: 'PUT', headers: { 'Idempotency-Key': crypto.randomUUID() }, body: JSON.stringify({ frequency, salary_report_start_date }) }),
  weeklyNotifications: () => tapTimeFetch('/report-settings/weekly-notifications', z.object({ enabled: z.boolean() })),
  setWeeklyNotifications: (enabled: boolean) => tapTimeFetch('/report-settings/weekly-notifications', z.any(), { method: 'PUT', headers: { 'Idempotency-Key': crypto.randomUUID() }, body: JSON.stringify({ enabled }) }),
  companyCC: () => tapTimeFetch('/report-settings/company-cc', z.object({ items: z.array(z.any()) })),
  addCompanyCC: (cc_email: string) => tapTimeFetch('/report-settings/company-cc', z.any(), { method: 'POST', headers: { 'Idempotency-Key': crypto.randomUUID() }, body: JSON.stringify({ cc_email }) }),
  removeCompanyCC: (ccId: string) => tapTimeFetch(`/report-settings/company-cc/${encodeURIComponent(ccId)}`, z.any(), { method: 'DELETE', headers: { 'Idempotency-Key': crypto.randomUUID() } }),
  checkinReminder: () => tapTimeFetch('/report-settings/checkin-reminder', z.object({ enabled: z.boolean() })),
  setCheckinReminder: (enabled: boolean) => tapTimeFetch('/report-settings/checkin-reminder', z.any(), { method: 'PUT', headers: { 'Idempotency-Key': crypto.randomUUID() }, body: JSON.stringify({ enabled }) }),
  checkinRecipients: () => tapTimeFetch('/report-settings/checkin-reminder/recipients', z.object({ to: z.array(z.object({ id: z.string(), email: z.string() })), cc: z.array(z.object({ id: z.string(), email: z.string() })) })),
  addCheckinRecipient: (email: string, recipient_type: 'to' | 'cc') => tapTimeFetch('/report-settings/checkin-reminder/recipients', z.any(), { method: 'POST', headers: { 'Idempotency-Key': crypto.randomUUID() }, body: JSON.stringify({ email, recipient_type }) }),
  removeCheckinRecipient: (recipientId: string) => tapTimeFetch(`/report-settings/checkin-reminder/recipients/${encodeURIComponent(recipientId)}`, z.any(), { method: 'DELETE', headers: { 'Idempotency-Key': crypto.randomUUID() } }),
  autoCheckout: () => tapTimeFetch('/report-settings/auto-checkout', z.object({ is_auto_checkout_enabled: z.boolean(), auto_checkout_time: z.string().or(z.null()) })),
  setAutoCheckout: (enabled: boolean, auto_checkout_time?: string) => tapTimeFetch('/report-settings/auto-checkout', z.any(), { method: 'PUT', headers: { 'Idempotency-Key': crypto.randomUUID() }, body: JSON.stringify({ enabled, auto_checkout_time }) }),
  recoveryTracker: () => tapTimeFetch('/report-settings/recovery-tracker', z.object({ enabled: z.boolean() })),
  setRecoveryTracker: (enabled: boolean) => tapTimeFetch('/report-settings/recovery-tracker', z.any(), { method: 'PUT', headers: { 'Idempotency-Key': crypto.randomUUID() }, body: JSON.stringify({ enabled }) }),
  recoveryTrackerRecipients: () => tapTimeFetch('/report-settings/recovery-tracker/recipients', z.object({ to: z.array(z.object({ id: z.string(), email: z.string() })), cc: z.array(z.object({ id: z.string(), email: z.string() })) })),
  addRecoveryTrackerRecipient: (email: string, recipient_type: 'to' | 'cc') => tapTimeFetch('/report-settings/recovery-tracker/recipients', z.any(), { method: 'POST', headers: { 'Idempotency-Key': crypto.randomUUID() }, body: JSON.stringify({ email, recipient_type }) }),
  removeRecoveryTrackerRecipient: (recipientId: string) => tapTimeFetch(`/report-settings/recovery-tracker/recipients/${encodeURIComponent(recipientId)}`, z.any(), { method: 'DELETE', headers: { 'Idempotency-Key': crypto.randomUUID() } }),
  salaryReportCurrent: () => tapTimeFetch('/salary-report/current', z.any()),
  salaryReportHistory: () => tapTimeFetch('/salary-report/history', z.any()),
  salaryReportPeriod: (start_date: string, end_date: string) => tapTimeFetch(`/salary-report/period?start_date=${start_date}&end_date=${end_date}`, z.any()),
  weeklyReportCurrent: () => tapTimeFetch('/weekly-time-report/current', z.any()),
  weeklyReportHistory: () => tapTimeFetch('/weekly-time-report/history', z.any()),
  weeklyReportPeriod: (start_date: string, end_date: string) => tapTimeFetch(`/weekly-time-report/period?start_date=${start_date}&end_date=${end_date}`, z.any()),
  mySalaryReportCurrent: () =>
    tapTimeFetch('/me/salary-report/current', z.object({
      data: z.object({
        frequency: z.string(),
        period: z.object({ start_date: z.string(), end_date: z.string(), is_current: z.boolean() }),
        next_period_start: z.string(),
        time_worked: z.string(),
        days: z.number(),
        items: z.array(z.object({
          date: z.string().nullable(),
          check_in_time: z.string().nullable(),
          check_out_time: z.string().nullable(),
          time_worked: z.string().nullable(),
        })),
      }),
    })),
  mySalaryReportHistory: () =>
    tapTimeFetch('/me/salary-report/history', z.object({
      data: z.object({
        frequency: z.string(),
        periods: z.array(z.object({ start_date: z.string(), end_date: z.string(), is_current: z.boolean() })),
      }),
    })),
  mySalaryReportPeriod: (start_date: string, end_date: string) =>
    tapTimeFetch(`/me/salary-report/period?start_date=${start_date}&end_date=${end_date}`, z.object({
      data: z.object({
        frequency: z.string(),
        period: z.object({ start_date: z.string(), end_date: z.string(), is_current: z.boolean() }),
        time_worked: z.string(),
        days: z.number(),
        items: z.array(z.object({
          date: z.string().nullable(),
          check_in_time: z.string().nullable(),
          check_out_time: z.string().nullable(),
          time_worked: z.string().nullable(),
        })),
      }),
    })),
  myWeeklyReportCurrent: () => tapTimeFetch('/me/weekly-time-report/current', z.any()),
  myWeeklyReportHistory: () => tapTimeFetch('/me/weekly-time-report/history', z.any()),
  myWeeklyReportPeriod: (start_date: string, end_date: string) => tapTimeFetch(`/me/weekly-time-report/period?start_date=${start_date}&end_date=${end_date}`, z.any()),
  reportHistory: (empId: string, checkInTime: string) =>
    tapTimeFetch(
      `/attendance/reports/${encodeURIComponent(empId)}/history?check_in_time=${encodeURIComponent(checkInTime)}`,
      z.object({
        record_id: z.string(),
        items: z.array(z.object({
          history_id:            z.string(),
          sequence_num:          z.number(),
          operation:             z.string(),
          before_check_in_time:  z.string().nullable(),
          before_check_out_time: z.string().nullable(),
          before_time_worked:    z.string().nullable(),
          before_type_id:        z.string().nullable(),
          before_is_active:      z.boolean().nullable(),
          after_check_in_time:   z.string().nullable(),
          after_check_out_time:  z.string().nullable(),
          after_time_worked:     z.string().nullable(),
          after_type_id:         z.string().nullable(),
          after_is_active:       z.boolean().nullable(),
          changes:               z.record(z.any()),
          modified_by:           z.string(),
          modified_at:           z.string(),
          emp_id:                z.string(),
          c_id:                  z.string(),
        }))
      })
    ),
};
