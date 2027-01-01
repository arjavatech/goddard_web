import { authedFetch, z } from './common';

export const COLOR_SWATCHES = [
  '#1a73e8', '#d50000', '#f6bf26', '#8e24aa',
  '#0b8043', '#e67c73', '#33b679', '#039be5',
  '#616161', '#f4511e', '#e4c441', '#51b749',
  '#dc2127', '#a79b8e', '#7ae28c', '#dbadff',
];

export type ActivityTag = {
  id: string;
  school_id: string;
  name: string;
  color: string;
  is_system: boolean;
  created_at: string;
  visible_to: string[] | null;
};

export type RecurrenceRule = {
  type: 'daily' | 'weekly' | 'monthly' | 'yearly';
  interval?: number;
  days?: string[];
  end_type?: 'never' | 'date' | 'count';
  end_date?: string;
  count?: number;
};

export type SchoolActivity = {
  id: string;
  school_id: string;
  tag_id?: string | null;
  tag_name?: string | null;
  tag_color?: string | null;
  title: string;
  description?: string | null;
  start_date: string;
  end_date?: string | null;
  start_time?: string | null;
  end_time?: string | null;
  is_all_day: boolean;
  location?: string | null;
  meeting_url?: string | null;
  recurrence_group_id?: string | null;
  recurrence_rule?: RecurrenceRule | null;
  created_by?: string | null;
  created_at: string;
  updated_at: string;
};

export type CreateActivityInput = {
  school_id: string;
  tag_id?: string | null;
  title: string;
  description?: string | null;
  start_date: string;
  end_date?: string | null;
  start_time?: string | null;
  end_time?: string | null;
  is_all_day?: boolean;
  location?: string | null;
  meeting_url?: string | null;
  recurrence_rule?: RecurrenceRule | null;
};

export type UpdateActivityInput = Partial<Omit<CreateActivityInput, 'school_id' | 'recurrence_rule'>>;

export const fetchActivityTags = (schoolId: string): Promise<ActivityTag[]> =>
  authedFetch({ method: 'GET', url: `/school-activity-tags?school_id=${schoolId}` }, z.array(z.any())) as Promise<ActivityTag[]>;

export const createActivityTag = (body: { school_id: string; name: string; color: string; visible_to?: string[] }): Promise<ActivityTag> =>
  authedFetch({ method: 'POST', url: '/school-activity-tags', body }, z.any()) as Promise<ActivityTag>;

export const updateActivityTag = (id: string, body: { name?: string; color?: string; visible_to?: string[] }): Promise<ActivityTag> =>
  authedFetch({ method: 'PATCH', url: `/school-activity-tags/${id}`, body }, z.any()) as Promise<ActivityTag>;

export const deleteActivityTag = (id: string): Promise<void> =>
  authedFetch({ method: 'DELETE', url: `/school-activity-tags/${id}` }, z.any()) as Promise<void>;

export const fetchSchoolActivities = (
  schoolId: string,
  startDate?: string,
  endDate?: string,
): Promise<SchoolActivity[]> => {
  const params = new URLSearchParams({ school_id: schoolId });
  if (startDate) params.set('start_date', startDate);
  if (endDate) params.set('end_date', endDate);
  return authedFetch({ method: 'GET', url: `/school-activities?${params}` }, z.array(z.any())) as Promise<SchoolActivity[]>;
};

export const createSchoolActivity = (body: CreateActivityInput): Promise<SchoolActivity> =>
  authedFetch({ method: 'POST', url: '/school-activities', body }, z.any()) as Promise<SchoolActivity>;

export const updateSchoolActivity = (
  id: string,
  body: UpdateActivityInput,
  scope: 'this' | 'all' = 'this',
): Promise<SchoolActivity> =>
  authedFetch({ method: 'PATCH', url: `/school-activities/${id}?scope=${scope}`, body }, z.any()) as Promise<SchoolActivity>;

export const deleteSchoolActivity = (
  id: string,
  scope: 'this' | 'all' = 'this',
): Promise<void> =>
  authedFetch({ method: 'DELETE', url: `/school-activities/${id}?scope=${scope}` }, z.any()) as Promise<void>;

// ── Calendar tasks (separate from project management tasks) ──────────────────

export type SchoolCalendarTask = {
  id: string;
  school_id: string;
  title: string;
  description?: string | null;
  due_date: string;
  priority: string;
  created_by?: string | null;
  created_at: string;
  updated_at: string;
};

export type CreateCalendarTaskInput = {
  school_id: string;
  title: string;
  description?: string | null;
  due_date: string;
  priority?: string;
};

export type UpdateCalendarTaskInput = {
  title?: string;
  description?: string | null;
  due_date?: string;
  priority?: string;
};

export const fetchCalendarTasks = (
  schoolId: string,
  startDate?: string,
  endDate?: string,
): Promise<SchoolCalendarTask[]> => {
  const params = new URLSearchParams({ school_id: schoolId });
  if (startDate) params.set('start_date', startDate);
  if (endDate) params.set('end_date', endDate);
  return authedFetch({ method: 'GET', url: `/school-calendar-tasks?${params}` }, z.array(z.any())) as Promise<SchoolCalendarTask[]>;
};

export const createCalendarTask = (body: CreateCalendarTaskInput): Promise<SchoolCalendarTask> =>
  authedFetch({ method: 'POST', url: '/school-calendar-tasks', body }, z.any()) as Promise<SchoolCalendarTask>;

export const updateCalendarTask = (id: string, body: UpdateCalendarTaskInput): Promise<SchoolCalendarTask> =>
  authedFetch({ method: 'PATCH', url: `/school-calendar-tasks/${id}`, body }, z.any()) as Promise<SchoolCalendarTask>;

export const deleteCalendarTask = (id: string): Promise<void> =>
  authedFetch({ method: 'DELETE', url: `/school-calendar-tasks/${id}` }, z.any()) as Promise<void>;
