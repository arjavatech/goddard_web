import { authedFetch, z } from './common';

// ── Types ──────────────────────────────────────────────────────────────────────

export interface TaskProjectItem {
  id: string;
  schoolId: string;
  name: string;
  description: string | null;
  createdBy: string;
  isActive: boolean;
  taskCount: number;
  memberCount: number;
  userAccessLevel: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectMember {
  projectId: string;
  userId: string;
  accessLevel: string;
  addedBy: string | null;
  addedAt: string;
  userName: string | null;
  userEmail: string | null;
  userRole: string | null;
  profilePicUrl?: string | null;
}

export interface TaskProjectDetail extends TaskProjectItem {
  members: ProjectMember[];
}

export interface TaskItem {
  id: string;
  projectId: string;
  schoolId: string;
  taskNumber: number;
  title: string;
  description: string | null;
  taskType: string;
  status: string;
  priority: string;
  createdBy: string;
  createdByName: string | null;
  assignedTo: string | null;
  assignedToName: string | null;
  dueDate: string | null;
  boardPosition: number;
  watchers: string[];
  labels: string[];
  checklist: unknown;
  notes: string | null;
  attachmentCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface TaskAttachment {
  id: string;
  taskId: string;
  s3Key: string;
  fileName: string;
  fileType: string | null;
  fileSizeBytes: number | null;
  uploadedBy: string | null;
  uploadedByName: string | null;
  url: string | null;
  createdAt: string;
}

export interface TaskActivity {
  id: string;
  taskId: string;
  userId: string | null;
  userName: string | null;
  eventType: string;
  content: string | null;
  fieldName: string | null;
  oldValue: string | null;
  newValue: string | null;
  isEdited: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TaskDetailFull extends TaskItem {
  attachments: TaskAttachment[];
  activity: TaskActivity[];
}

export interface AttachmentUploadIntentResponse {
  storageKey: string;
  uploadUrl: string;
  expiresInSeconds: number;
}

// ── Zod schemas ────────────────────────────────────────────────────────────────

const projectMemberSchema = z.object({
  projectId: z.string(),
  userId: z.string(),
  accessLevel: z.string(),
  addedBy: z.string().nullable().optional(),
  addedAt: z.string(),
  userName: z.string().nullable().optional(),
  userEmail: z.string().nullable().optional(),
  userRole: z.string().nullable().optional(),
}).passthrough();

const projectItemSchema = z.object({
  id: z.string(),
  schoolId: z.string(),
  name: z.string(),
  description: z.string().nullable().optional(),
  createdBy: z.string(),
  isActive: z.boolean(),
  taskCount: z.number(),
  memberCount: z.number(),
  userAccessLevel: z.string().nullable().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
}).passthrough();

const projectDetailSchema = projectItemSchema.extend({
  members: z.array(projectMemberSchema),
});

const taskItemSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  schoolId: z.string(),
  taskNumber: z.number(),
  title: z.string(),
  description: z.string().nullable().optional(),
  taskType: z.string().optional().default('task'),
  status: z.string(),
  priority: z.string(),
  createdBy: z.string(),
  createdByName: z.string().nullable().optional(),
  assignedTo: z.string().nullable().optional(),
  assignedToName: z.string().nullable().optional(),
  dueDate: z.string().nullable().optional(),
  boardPosition: z.number(),
  watchers: z.array(z.string()),
  labels: z.array(z.string()),
  checklist: z.unknown(),
  notes: z.string().nullable().optional(),
  attachmentCount: z.number(),
  createdAt: z.string(),
  updatedAt: z.string(),
}).passthrough();

const attachmentSchema = z.object({
  id: z.string(),
  taskId: z.string(),
  s3Key: z.string(),
  fileName: z.string(),
  fileType: z.string().nullable().optional(),
  fileSizeBytes: z.number().nullable().optional(),
  uploadedBy: z.string().nullable().optional(),
  uploadedByName: z.string().nullable().optional(),
  url: z.string().nullable().optional(),
  createdAt: z.string(),
}).passthrough();

const activitySchema = z.object({
  id: z.string(),
  taskId: z.string(),
  userId: z.string().nullable().optional(),
  userName: z.string().nullable().optional(),
  eventType: z.string(),
  content: z.string().nullable().optional(),
  fieldName: z.string().nullable().optional(),
  oldValue: z.string().nullable().optional(),
  newValue: z.string().nullable().optional(),
  isEdited: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
}).passthrough();

const taskDetailFullSchema = taskItemSchema.extend({
  attachments: z.array(attachmentSchema),
  activity: z.array(activitySchema),
});

const uploadIntentSchema = z.object({
  storageKey: z.string(),
  uploadUrl: z.string(),
  expiresInSeconds: z.number(),
}).passthrough();

// ── Projects ───────────────────────────────────────────────────────────────────

export async function listProjects(schoolId?: string): Promise<TaskProjectItem[]> {
  const url = schoolId ? `/task-projects?schoolId=${schoolId}` : '/task-projects';
  return authedFetch({ method: 'GET', url }, z.array(projectItemSchema)) as Promise<TaskProjectItem[]>;
}

export async function createProject(body: { name: string; description?: string; schoolId?: string }): Promise<TaskProjectItem> {
  return authedFetch({ method: 'POST', url: '/task-projects', body }, projectItemSchema) as Promise<TaskProjectItem>;
}

export async function getProject(projectId: string): Promise<TaskProjectDetail> {
  return authedFetch({ method: 'GET', url: `/task-projects/${projectId}` }, projectDetailSchema) as Promise<TaskProjectDetail>;
}

export async function updateProject(projectId: string, body: { name?: string; description?: string }): Promise<TaskProjectItem> {
  return authedFetch({ method: 'PATCH', url: `/task-projects/${projectId}`, body }, projectItemSchema) as Promise<TaskProjectItem>;
}

export async function deleteProject(projectId: string): Promise<void> {
  await authedFetch({ method: 'DELETE', url: `/task-projects/${projectId}` }, z.unknown());
}

// ── Members ────────────────────────────────────────────────────────────────────

export async function listMembers(projectId: string): Promise<ProjectMember[]> {
  return authedFetch({ method: 'GET', url: `/task-projects/${projectId}/members` }, z.array(projectMemberSchema)) as Promise<ProjectMember[]>;
}

export async function addMember(projectId: string, body: { userId: string; accessLevel?: string }): Promise<ProjectMember> {
  return authedFetch({ method: 'POST', url: `/task-projects/${projectId}/members`, body }, projectMemberSchema) as Promise<ProjectMember>;
}

export async function updateMember(projectId: string, userId: string, body: { accessLevel: string }): Promise<ProjectMember> {
  return authedFetch({ method: 'PATCH', url: `/task-projects/${projectId}/members/${userId}`, body }, projectMemberSchema) as Promise<ProjectMember>;
}

export async function removeMember(projectId: string, userId: string): Promise<void> {
  await authedFetch({ method: 'DELETE', url: `/task-projects/${projectId}/members/${userId}` }, z.unknown());
}

// ── Tasks ──────────────────────────────────────────────────────────────────────

export async function listTasks(projectId: string, query?: { status?: string; assignedTo?: string; priority?: string }): Promise<TaskItem[]> {
  const params = new URLSearchParams();
  if (query?.status) params.set('status', query.status);
  if (query?.assignedTo) params.set('assignedTo', query.assignedTo);
  if (query?.priority) params.set('priority', query.priority);
  const qs = params.toString();
  const url = `/task-projects/${projectId}/tasks${qs ? `?${qs}` : ''}`;
  return authedFetch({ method: 'GET', url }, z.array(taskItemSchema)) as Promise<TaskItem[]>;
}

export async function createTask(projectId: string, body: {
  title: string;
  description?: string;
  taskType?: string;
  status?: string;
  priority?: string;
  assignedTo?: string;
  dueDate?: string;
  labels?: string[];
  checklist?: unknown;
  notes?: string;
}): Promise<TaskItem> {
  return authedFetch({ method: 'POST', url: `/task-projects/${projectId}/tasks`, body }, taskItemSchema) as Promise<TaskItem>;
}

export async function getTaskFull(taskId: string): Promise<TaskDetailFull> {
  return authedFetch({ method: 'GET', url: `/tasks/${taskId}` }, taskDetailFullSchema) as Promise<TaskDetailFull>;
}

export async function updateTask(taskId: string, body: {
  title?: string;
  description?: string;
  taskType?: string;
  status?: string;
  priority?: string;
  assignedTo?: string | null;
  dueDate?: string | null;
  labels?: string[];
  checklist?: unknown;
  notes?: string;
}): Promise<TaskItem> {
  return authedFetch({ method: 'PATCH', url: `/tasks/${taskId}`, body }, taskItemSchema) as Promise<TaskItem>;
}

export async function moveTask(taskId: string, body: { status: string; position?: number }): Promise<TaskItem> {
  return authedFetch({ method: 'PATCH', url: `/tasks/${taskId}/move`, body }, taskItemSchema) as Promise<TaskItem>;
}

export async function deleteTask(taskId: string): Promise<void> {
  await authedFetch({ method: 'DELETE', url: `/tasks/${taskId}` }, z.unknown());
}

export async function getMyTasks(schoolId?: string): Promise<TaskItem[]> {
  const url = schoolId ? `/my-tasks?schoolId=${schoolId}` : '/my-tasks';
  return authedFetch({ method: 'GET', url }, z.array(taskItemSchema)) as Promise<TaskItem[]>;
}

export async function fetchSchoolTasks(
  schoolId: string,
  startDate?: string,
  endDate?: string,
): Promise<TaskItem[]> {
  const params = new URLSearchParams({ schoolId });
  if (startDate) params.set('startDate', startDate);
  if (endDate) params.set('endDate', endDate);
  return authedFetch({ method: 'GET', url: `/school-tasks?${params}` }, z.array(taskItemSchema)) as Promise<TaskItem[]>;
}

// ── Attachments ────────────────────────────────────────────────────────────────

export async function getAttachmentUploadIntent(taskId: string, body: {
  fileName: string;
  fileType: string;
  fileSizeBytes: number;
}): Promise<AttachmentUploadIntentResponse> {
  return authedFetch({ method: 'POST', url: `/tasks/${taskId}/attachments/upload-url`, body }, uploadIntentSchema) as Promise<AttachmentUploadIntentResponse>;
}

export async function registerAttachment(taskId: string, body: {
  storageKey: string;
  fileName: string;
  fileType?: string;
  fileSizeBytes?: number;
}): Promise<TaskAttachment> {
  return authedFetch({ method: 'POST', url: `/tasks/${taskId}/attachments`, body }, attachmentSchema) as Promise<TaskAttachment>;
}

export async function deleteAttachment(taskId: string, attachmentId: string): Promise<void> {
  await authedFetch({ method: 'DELETE', url: `/tasks/${taskId}/attachments/${attachmentId}` }, z.unknown());
}

export async function uploadTaskAttachment(taskId: string, file: File): Promise<TaskAttachment> {
  const intent = await getAttachmentUploadIntent(taskId, {
    fileName: file.name,
    fileType: file.type,
    fileSizeBytes: file.size,
  });
  await fetch(intent.uploadUrl, {
    method: 'PUT',
    body: file,
    headers: { 'Content-Type': file.type },
  });
  return registerAttachment(taskId, {
    storageKey: intent.storageKey,
    fileName: file.name,
    fileType: file.type,
    fileSizeBytes: file.size,
  });
}

// ── Comments ───────────────────────────────────────────────────────────────────

export async function addComment(taskId: string, content: string): Promise<TaskActivity> {
  return authedFetch({ method: 'POST', url: `/tasks/${taskId}/comments`, body: { content } }, activitySchema) as Promise<TaskActivity>;
}

export async function editComment(taskId: string, commentId: string, content: string): Promise<TaskActivity> {
  return authedFetch({ method: 'PATCH', url: `/tasks/${taskId}/comments/${commentId}`, body: { content } }, activitySchema) as Promise<TaskActivity>;
}

export async function deleteComment(taskId: string, commentId: string): Promise<void> {
  await authedFetch({ method: 'DELETE', url: `/tasks/${taskId}/comments/${commentId}` }, z.unknown());
}

// ── Watchers ───────────────────────────────────────────────────────────────────

export async function addWatcher(taskId: string, userId: string): Promise<void> {
  await authedFetch({ method: 'POST', url: `/tasks/${taskId}/watchers`, body: { userId } }, z.unknown());
}

export async function removeWatcher(taskId: string, userId: string): Promise<void> {
  await authedFetch({ method: 'DELETE', url: `/tasks/${taskId}/watchers/${userId}` }, z.unknown());
}

// ── Labels ─────────────────────────────────────────────────────────────────────

export const TaskLabelSchema = z.object({
  id: z.string(),
  schoolId: z.string(),
  name: z.string(),
  color: z.string(),
  createdAt: z.string(),
}).passthrough();
export type TaskLabel = z.infer<typeof TaskLabelSchema>;

export async function listLabels(): Promise<TaskLabel[]> {
  return authedFetch({ method: 'GET', url: '/task-labels' }, z.array(TaskLabelSchema)) as Promise<TaskLabel[]>;
}

export async function createLabel(data: { name: string; color: string }): Promise<TaskLabel> {
  return authedFetch({ method: 'POST', url: '/task-labels', body: data }, TaskLabelSchema) as Promise<TaskLabel>;
}

export async function updateLabel(labelId: string, data: { name?: string; color?: string }): Promise<TaskLabel> {
  return authedFetch({ method: 'PATCH', url: `/task-labels/${labelId}`, body: data }, TaskLabelSchema) as Promise<TaskLabel>;
}

export async function deleteLabel(labelId: string): Promise<void> {
  await authedFetch({ method: 'DELETE', url: `/task-labels/${labelId}` }, z.unknown());
}
