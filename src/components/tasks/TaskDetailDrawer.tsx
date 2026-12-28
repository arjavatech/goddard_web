import { useEffect, useRef, useState } from 'react';
import { X, Paperclip, MessageSquare, User, AlertTriangle, Trash2, Pencil, Check, Upload, Tag, CheckSquare, Plus, Star, BookMarked, HelpCircle, Settings2, ScrollText, TrendingUp, CalendarDays, Send, FileCheck, ShieldCheck, Wrench, UserPlus, GraduationCap, ChevronDown } from 'lucide-react';
import { cn } from '../../lib/utils';
import {
  getTaskFull, updateTask, deleteTask,
  addComment, editComment, deleteComment,
  uploadTaskAttachment, deleteAttachment,
  listLabels,
  type TaskItem, type TaskDetailFull, type TaskActivity, type TaskAttachment, type ProjectMember, type TaskLabel,
} from '../../services/api/tasks';
import { useToast } from '../../contexts/ToastContext';
import { Button } from '../ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '../ui/dialog';
import { LabelChip } from './LabelChip';
import { avatarColor, initials } from './TaskCard';

type ChecklistItem = { id: string; title: string; done: boolean; order: number };

type Draft = {
  title: string;
  description: string;
  status: string;
  priority: string;
  taskType: string;
  assignedTo: string | null;
  dueDate: string | null;
  labels: string[];
  checklist: ChecklistItem[];
  notes: string;
};

const TASK_TYPES = [
  { value: 'task',          label: 'Task',          Icon: CheckSquare,   color: 'text-blue-600 bg-blue-50 border-blue-200' },
  { value: 'feature',       label: 'Feature',       Icon: Star,          color: 'text-yellow-600 bg-yellow-50 border-yellow-200' },
  { value: 'improvement',   label: 'Improvement',   Icon: TrendingUp,    color: 'text-emerald-600 bg-emerald-50 border-emerald-200' },
  { value: 'event',         label: 'Event',         Icon: CalendarDays,  color: 'text-violet-600 bg-violet-50 border-violet-200' },
  { value: 'communication', label: 'Communication', Icon: Send,          color: 'text-sky-600 bg-sky-50 border-sky-200' },
  { value: 'review',        label: 'Review',        Icon: FileCheck,     color: 'text-teal-600 bg-teal-50 border-teal-200' },
  { value: 'compliance',    label: 'Compliance',    Icon: ShieldCheck,   color: 'text-amber-600 bg-amber-50 border-amber-200' },
  { value: 'maintenance',   label: 'Maintenance',   Icon: Wrench,        color: 'text-orange-600 bg-orange-50 border-orange-200' },
  { value: 'hiring',        label: 'Hiring',        Icon: UserPlus,      color: 'text-green-600 bg-green-50 border-green-200' },
  { value: 'training',      label: 'Training',      Icon: GraduationCap, color: 'text-indigo-600 bg-indigo-50 border-indigo-200' },
  { value: 'education',     label: 'Education',     Icon: BookMarked,    color: 'text-purple-600 bg-purple-50 border-purple-200' },
  { value: 'qa',            label: 'Q&A',           Icon: HelpCircle,    color: 'text-red-600 bg-red-50 border-red-200' },
  { value: 'operations',    label: 'Operations',    Icon: Settings2,     color: 'text-slate-600 bg-slate-100 border-slate-200' },
  { value: 'policies',      label: 'Policies',      Icon: ScrollText,    color: 'text-rose-600 bg-rose-50 border-rose-200' },
] as const;

const PRIORITY_COLOR: Record<string, string> = {
  urgent: 'bg-red-100 text-red-700 border-red-200',
  high: 'bg-orange-100 text-orange-700 border-orange-200',
  medium: 'bg-yellow-100 text-yellow-700 border-yellow-200',
  low: 'bg-slate-100 text-slate-500 border-slate-200',
};

const STATUSES = ['scheduled', 'todo', 'in_progress', 'in_review', 'done', 'cancelled'];
const PRIORITIES = ['low', 'medium', 'high', 'urgent'];

interface Props {
  taskId: string | null;
  initialTask?: TaskItem;
  members: ProjectMember[];
  currentUserId?: string;
  onClose: () => void;
  onTaskUpdated: (task: TaskDetailFull) => void;
  onTaskDeleted: (taskId: string) => void;
}

function draftFromTask(t: TaskDetailFull | TaskItem): Draft {
  return {
    title: t.title,
    description: t.description ?? '',
    status: t.status,
    priority: t.priority,
    taskType: t.taskType ?? 'task',
    assignedTo: t.assignedTo ?? null,
    dueDate: t.dueDate ? t.dueDate.substring(0, 10) : null,
    labels: t.labels ?? [],
    checklist: (t.checklist as ChecklistItem[] | null) ?? [],
    notes: t.notes ?? '',
  };
}

export function TaskDetailDrawer({ taskId, initialTask, members, currentUserId, onClose, onTaskUpdated, onTaskDeleted }: Props) {
  const [task, setTask] = useState<TaskDetailFull | null>(null);
  const [loading, setLoading] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingCommentText, setEditingCommentText] = useState('');
  const [uploadingFile, setUploadingFile] = useState(false);
  const [schoolLabels, setSchoolLabels] = useState<TaskLabel[]>([]);
  const [showLabelPicker, setShowLabelPicker] = useState(false);
  const [newChecklistText, setNewChecklistText] = useState('');
  const [showChecklistInput, setShowChecklistInput] = useState(false);
  const [showAssigneePicker, setShowAssigneePicker] = useState(false);
  const [assigneeSearch, setAssigneeSearch] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const assigneePickerRef = useRef<HTMLDivElement>(null);
  const { showToast } = useToast();

  useEffect(() => {
    if (!taskId) { setTask(null); setDraft(null); return; }
    if (initialTask) {
      setTask({ ...initialTask, attachments: [], activity: [] });
      setDraft(draftFromTask(initialTask));
    } else {
      setLoading(true);
    }
    getTaskFull(taskId)
      .then(t => { setTask(t); setDraft(draftFromTask(t)); })
      .catch(() => showToast('error', 'Failed to load task'))
      .finally(() => setLoading(false));
  }, [taskId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    listLabels().then(setSchoolLabels).catch(() => null);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (assigneePickerRef.current && !assigneePickerRef.current.contains(e.target as Node)) {
        setShowAssigneePicker(false);
        setAssigneeSearch('');
      }
    };
    if (showAssigneePicker) document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showAssigneePicker]);

  useEffect(() => {
    document.body.style.overflow = taskId ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [taskId]);

  if (!taskId) return null;

  const refresh = async () => {
    if (!taskId) return;
    const updated = await getTaskFull(taskId);
    setTask(updated);
    setDraft(draftFromTask(updated));
    onTaskUpdated(updated);
  };

  const handleSave = async () => {
    if (!task || !draft) return;
    if (draft.status === 'scheduled') {
      const threshold = new Date();
      threshold.setDate(threshold.getDate() + 30);
      if (!draft.dueDate) {
        showToast('error', 'Scheduled tasks require a due date.');
        return;
      }
      if (new Date(draft.dueDate) <= threshold) {
        showToast('error', 'Scheduled tasks must have a due date more than 30 days in the future.');
        return;
      }
    }
    setSaving(true);
    try {
      await updateTask(task.id, {
        title: draft.title.trim() || task.title,
        description: draft.description.trim() || undefined,
        status: draft.status,
        priority: draft.priority,
        taskType: draft.taskType,
        assignedTo: draft.assignedTo,
        dueDate: draft.dueDate ? new Date(draft.dueDate).toISOString() : null,
        labels: draft.labels,
        checklist: draft.checklist,
        notes: draft.notes || undefined,
      });
      await refresh();
    } catch {
      showToast('error', 'Failed to save changes');
    } finally {
      setSaving(false);
    }
  };

  const handleDiscard = () => {
    if (!task) return;
    setDraft(draftFromTask(task));
  };

  const handleDelete = () => {
    if (!task) return;
    setConfirmDeleteOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!task) return;
    try {
      await deleteTask(task.id);
      setConfirmDeleteOpen(false);
      onTaskDeleted(task.id);
      onClose();
    } catch {
      showToast('error', 'Failed to delete task');
    }
  };

  const handleAddComment = async () => {
    if (!task || !commentText.trim()) return;
    try {
      await addComment(task.id, commentText.trim());
      setCommentText('');
      await refresh();
    } catch {
      showToast('error', 'Failed to add comment');
    }
  };

  const handleEditComment = async (comment: TaskActivity) => {
    if (!task || !editingCommentText.trim()) return;
    try {
      await editComment(task.id, comment.id, editingCommentText.trim());
      setEditingCommentId(null);
      await refresh();
    } catch {
      showToast('error', 'Failed to edit comment');
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!task) return;
    try {
      await deleteComment(task.id, commentId);
      await refresh();
    } catch {
      showToast('error', 'Failed to delete comment');
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !task) return;
    setUploadingFile(true);
    try {
      await uploadTaskAttachment(task.id, file);
      await refresh();
    } catch {
      showToast('error', 'Failed to upload file');
    } finally {
      setUploadingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDeleteAttachment = async (attachment: TaskAttachment) => {
    if (!task) return;
    try {
      await deleteAttachment(task.id, attachment.id);
      await refresh();
    } catch {
      showToast('error', 'Failed to delete attachment');
    }
  };

  const handleLabelAdd = (labelName: string) => {
    setShowLabelPicker(false);
    setDraft(d => ({ ...d!, labels: [...d!.labels, labelName] }));
  };

  const handleLabelRemove = (labelName: string) => {
    setDraft(d => ({ ...d!, labels: d!.labels.filter(l => l !== labelName) }));
  };

  const checklist = draft?.checklist ?? [];

  const handleChecklistToggle = (id: string) => {
    setDraft(d => ({ ...d!, checklist: d!.checklist.map(item => item.id === id ? { ...item, done: !item.done } : item) }));
  };

  const handleChecklistDelete = (id: string) => {
    setDraft(d => ({ ...d!, checklist: d!.checklist.filter(item => item.id !== id) }));
  };

  const handleChecklistAdd = () => {
    const title = newChecklistText.trim();
    if (!title) return;
    const newItem: ChecklistItem = { id: crypto.randomUUID(), title, done: false, order: draft!.checklist.length };
    setNewChecklistText('');
    setShowChecklistInput(false);
    setDraft(d => ({ ...d!, checklist: [...d!.checklist, newItem] }));
  };

  const comments = task?.activity.filter(a => a.eventType === 'comment') ?? [];
  const isOverdue = task?.dueDate && new Date(task.dueDate) < new Date() && task.status !== 'done' && task.status !== 'cancelled';
  const availableLabels = schoolLabels.filter(l => !draft?.labels.includes(l.name));
  const checklistDone = checklist.filter(i => i.done).length;

  const isDirty = draft !== null && task !== null && (
    draft.title !== task.title ||
    draft.description !== (task.description ?? '') ||
    draft.status !== task.status ||
    draft.priority !== task.priority ||
    draft.taskType !== (task.taskType ?? 'task') ||
    draft.assignedTo !== (task.assignedTo ?? null) ||
    draft.dueDate !== (task.dueDate ? task.dueDate.substring(0, 10) : null) ||
    JSON.stringify(draft.labels) !== JSON.stringify(task.labels ?? []) ||
    JSON.stringify(draft.checklist) !== JSON.stringify((task.checklist as ChecklistItem[] | null) ?? []) ||
    draft.notes !== (task.notes ?? '')
  );

  const draftAssigneeMember = draft?.assignedTo
    ? members.find(m => m.userId === draft.assignedTo)
    : null;
  const draftAssigneeName = draftAssigneeMember
    ? (draftAssigneeMember.userName ?? draftAssigneeMember.userEmail ?? draftAssigneeMember.userId)
    : null;

  return (
    <>
    <div className="fixed inset-0 z-50 flex justify-end" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="bg-white w-full max-w-xl h-full shadow-2xl flex flex-col border-l border-slate-200 overflow-hidden animate-in slide-in-from-right duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 flex-shrink-0">
          <span className="text-xs font-mono text-slate-400">{task ? `#${task.taskNumber}` : '…'}</span>
          <div className="flex items-center gap-2">
            <button
              onClick={handleDelete}
              className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-all"
              title="Delete task"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-all">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {loading || !task || !draft ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-[#0F2D52]" />
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto">
              {/* Title + Description — always editable, drafts until Update */}
              <div className="px-6 pt-5 pb-3 space-y-3">
                <div>
                  <span className="text-xs font-medium text-slate-400 uppercase tracking-wide block mb-1">Title</span>
                  <input
                    className="w-full text-lg font-semibold text-slate-900 rounded-xl border border-slate-200 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] placeholder:text-slate-300"
                    value={draft.title}
                    onChange={e => setDraft(d => ({ ...d!, title: e.target.value }))}
                    placeholder="Task title"
                  />
                </div>
                <div>
                  <span className="text-xs font-medium text-slate-400 uppercase tracking-wide block mb-1">Description</span>
                  <textarea
                    className="w-full text-sm text-slate-600 rounded-xl border border-slate-200 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] resize-none placeholder:text-slate-300"
                    rows={3}
                    value={draft.description}
                    onChange={e => setDraft(d => ({ ...d!, description: e.target.value }))}
                    placeholder="Add a description…"
                  />
                </div>
              </div>

              {/* Metadata grid */}
              <div className="px-6 pb-4 grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
                {/* Task type — full width */}
                <div className="col-span-2">
                  <span className="text-xs font-medium text-slate-400 uppercase tracking-wide block mb-1.5">Type</span>
                  <div className="flex flex-wrap gap-1.5">
                    {TASK_TYPES.map(({ value, label, Icon, color }) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setDraft(d => ({ ...d!, taskType: value }))}
                        className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-semibold transition-all ${
                          draft.taskType === value ? color : 'text-slate-400 bg-white border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <Icon className="w-3 h-3" />
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <span className="text-xs font-medium text-slate-400 uppercase tracking-wide">Status</span>
                  <select
                    className="mt-1 block w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15"
                    value={draft.status}
                    onChange={e => setDraft(d => ({ ...d!, status: e.target.value }))}
                  >
                    {STATUSES.map(s => <option key={s} value={s}>{s.replace('_', ' ').replace(/\b\w/g, c => c.toUpperCase())}</option>)}
                  </select>
                </div>
                <div>
                  <span className="text-xs font-medium text-slate-400 uppercase tracking-wide">Priority</span>
                  <select
                    className={cn('mt-1 block w-full rounded-lg border px-2.5 py-1.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15', PRIORITY_COLOR[draft.priority] ?? 'border-slate-200')}
                    value={draft.priority}
                    onChange={e => setDraft(d => ({ ...d!, priority: e.target.value }))}
                  >
                    {PRIORITIES.map(p => <option key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</option>)}
                  </select>
                </div>
                <div>
                  <span className="text-xs font-medium text-slate-400 uppercase tracking-wide">Assignee</span>
                  <div ref={assigneePickerRef} className="relative mt-1">
                    <button
                      type="button"
                      onClick={() => { setShowAssigneePicker(p => !p); setAssigneeSearch(''); }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-sm text-left focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 transition-all"
                    >
                      {draftAssigneeName ? (
                        <>
                          <span className={cn('w-5 h-5 rounded-full flex items-center justify-center text-white text-[9px] font-bold flex-shrink-0', avatarColor(draftAssigneeName))}>
                            {initials(draftAssigneeName)}
                          </span>
                          <span className="flex-1 text-slate-700">{draftAssigneeName}</span>
                        </>
                      ) : (
                        <span className="flex-1 text-slate-400">Unassigned</span>
                      )}
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                    </button>
                    {showAssigneePicker && (
                      <div className="absolute z-20 top-full left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden">
                        <div className="p-2 border-b border-slate-100">
                          <input
                            autoFocus
                            type="text"
                            placeholder="@Search members..."
                            value={assigneeSearch}
                            onChange={e => setAssigneeSearch(e.target.value)}
                            className="w-full px-2.5 py-1.5 text-sm border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52]"
                          />
                        </div>
                        <div className="max-h-48 overflow-y-auto py-1">
                          <button
                            type="button"
                            onClick={() => { setDraft(d => ({ ...d!, assignedTo: null })); setShowAssigneePicker(false); }}
                            className="w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-slate-50 text-left"
                          >
                            <span className="w-5 h-5 rounded-full border-2 border-dashed border-slate-300 flex-shrink-0" />
                            <span className="text-slate-400 flex-1">Unassigned</span>
                            {!draft.assignedTo && <Check className="w-3.5 h-3.5 text-[#0F2D52]" />}
                          </button>
                          {members
                            .filter(m => !assigneeSearch || (m.userName ?? m.userEmail ?? '').toLowerCase().includes(assigneeSearch.replace('@', '').toLowerCase()))
                            .map(m => {
                              const name = m.userName ?? m.userEmail ?? m.userId;
                              const isSelected = draft.assignedTo === m.userId;
                              return (
                                <button
                                  key={m.userId}
                                  type="button"
                                  onClick={() => { setDraft(d => ({ ...d!, assignedTo: m.userId })); setShowAssigneePicker(false); setAssigneeSearch(''); }}
                                  className="w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-slate-50 text-left"
                                >
                                  <span className={cn('w-5 h-5 rounded-full flex items-center justify-center text-white text-[9px] font-bold flex-shrink-0', avatarColor(name))}>
                                    {initials(name)}
                                  </span>
                                  <span className={cn('flex-1', isSelected ? 'font-semibold text-slate-900' : 'text-slate-700')}>{name}</span>
                                  {isSelected && <Check className="w-3.5 h-3.5 text-[#0F2D52]" />}
                                </button>
                              );
                            })}
                          {members.length === 0 && (
                            <p className="text-xs text-slate-400 text-center py-3">No members yet</p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
                <div>
                  <span className={cn('text-xs font-medium uppercase tracking-wide', isOverdue ? 'text-red-500' : 'text-slate-400')}>
                    {isOverdue ? <span className="flex items-center gap-1"><AlertTriangle className="w-3 h-3" />Overdue</span> : 'Due Date'}
                  </span>
                  <input
                    type="date"
                    className="mt-1 block w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15"
                    value={draft.dueDate ?? ''}
                    onChange={e => setDraft(d => ({ ...d!, dueDate: e.target.value || null }))}
                  />
                  {draft.status === 'scheduled' && (
                    <p className="mt-1 text-xs text-indigo-600 leading-snug">
                      This task is scheduled. It will automatically move to <strong>To Do</strong> 30 days before the due date.
                    </p>
                  )}
                  {draft.status === 'scheduled' && (() => {
                    if (!draft.dueDate) return <p className="mt-1 text-xs text-red-500">Scheduled tasks require a due date.</p>;
                    const t = new Date(); t.setDate(t.getDate() + 30);
                    if (new Date(draft.dueDate) <= t) return <p className="mt-1 text-xs text-red-500">Due date must be more than 30 days in the future.</p>;
                    return null;
                  })()}
                </div>
              </div>

              {/* Notes */}
              <div className="px-6 py-3 border-t border-slate-100">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide block mb-2">Notes</span>
                <textarea
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] resize-none"
                  rows={3}
                  value={draft.notes}
                  onChange={e => setDraft(d => ({ ...d!, notes: e.target.value }))}
                  placeholder="Add internal notes…"
                />
              </div>

              {/* Labels */}
              <div className="px-6 py-3 border-t border-slate-100">
                <div className="flex items-center gap-2 mb-2">
                  <Tag className="w-3.5 h-3.5 text-slate-400" />
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Labels</span>
                </div>
                <div className="flex flex-wrap gap-1.5 items-center">
                  {draft.labels.map(name => {
                    const lbl = schoolLabels.find(l => l.name === name);
                    return <LabelChip key={name} name={name} color={lbl?.color ?? '#64748b'} onRemove={() => handleLabelRemove(name)} />;
                  })}
                  <div className="relative">
                    <button
                      onClick={() => setShowLabelPicker(p => !p)}
                      className="text-xs text-slate-400 hover:text-[#0F2D52] border border-dashed border-slate-300 hover:border-[#0F2D52]/40 rounded-full px-2 py-0.5 transition-all"
                    >
                      + Add label
                    </button>
                    {showLabelPicker && availableLabels.length > 0 && (
                      <div className="absolute z-10 top-full left-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-lg min-w-[160px] py-1">
                        {availableLabels.map(l => (
                          <button
                            key={l.id}
                            onClick={() => handleLabelAdd(l.name)}
                            className="w-full flex items-center gap-2 px-3 py-1.5 text-sm hover:bg-slate-50 text-left"
                          >
                            <span className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: l.color }} />
                            {l.name}
                          </button>
                        ))}
                      </div>
                    )}
                    {showLabelPicker && availableLabels.length === 0 && (
                      <div className="absolute z-10 top-full left-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-lg px-3 py-2 text-xs text-slate-400 whitespace-nowrap">
                        All labels added
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Checklist */}
              <div className="px-6 py-4 border-t border-slate-100">
                <div className="flex items-center justify-between mb-2">
                  <span className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                    <CheckSquare className="w-4 h-4" />
                    Checklist
                    {checklist.length > 0 && <span className="text-xs text-slate-400">({checklistDone}/{checklist.length})</span>}
                  </span>
                </div>
                {checklist.length > 0 && (
                  <div className="mb-3">
                    <div className="flex items-center gap-2 mb-1">
                      <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#0F2D52] rounded-full transition-all"
                          style={{ width: `${checklist.length > 0 ? (checklistDone / checklist.length) * 100 : 0}%` }}
                        />
                      </div>
                      <span className="text-xs text-slate-400 flex-shrink-0">{checklist.length > 0 ? Math.round((checklistDone / checklist.length) * 100) : 0}%</span>
                    </div>
                  </div>
                )}
                <div className="space-y-1.5 mb-2">
                  {checklist.map(item => (
                    <div key={item.id} className="group flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={item.done}
                        onChange={() => handleChecklistToggle(item.id)}
                        className="w-3.5 h-3.5 rounded border-slate-300 accent-[#0F2D52] cursor-pointer flex-shrink-0"
                      />
                      <span className={cn('text-sm flex-1', item.done && 'line-through text-slate-400')}>{item.title}</span>
                      <button
                        onClick={() => handleChecklistDelete(item.id)}
                        className="opacity-0 group-hover:opacity-100 p-1 rounded text-slate-400 hover:text-red-500 hover:bg-red-50 transition-all flex-shrink-0"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
                {showChecklistInput ? (
                  <div className="flex gap-2 mt-2">
                    <input
                      autoFocus
                      className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15"
                      placeholder="New checklist item…"
                      value={newChecklistText}
                      onChange={e => setNewChecklistText(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleChecklistAdd(); } if (e.key === 'Escape') { setShowChecklistInput(false); setNewChecklistText(''); } }}
                    />
                    <button onClick={handleChecklistAdd} className="p-1.5 rounded-lg bg-[#0F2D52] text-white hover:bg-[#0F2D52]/90"><Check className="w-3.5 h-3.5" /></button>
                    <button onClick={() => { setShowChecklistInput(false); setNewChecklistText(''); }} className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50"><X className="w-3.5 h-3.5" /></button>
                  </div>
                ) : (
                  <button
                    onClick={() => setShowChecklistInput(true)}
                    className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-[#0F2D52] transition-colors mt-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add checklist item
                  </button>
                )}
              </div>

              {/* Attachments */}
              <div className="px-6 py-4 border-t border-slate-100">
                <div className="flex items-center justify-between mb-3">
                  <span className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                    <Paperclip className="w-4 h-4" />
                    Attachments
                    <span className="text-xs text-slate-400">({task.attachments.length})</span>
                  </span>
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadingFile}
                    className="flex items-center gap-1 text-xs text-[#0F2D52] hover:text-[#0F2D52]/80 font-medium disabled:opacity-50"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {uploadingFile ? 'Uploading…' : 'Upload'}
                  </button>
                  <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileUpload} />
                </div>
                {task.attachments.length === 0 ? (
                  <p className="text-xs text-slate-400">No attachments yet</p>
                ) : (
                  <div className="space-y-2">
                    {task.attachments.map(att => (
                      <div key={att.id} className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-50 border border-slate-200">
                        <div className="flex-1 min-w-0">
                          {att.url ? (
                            <a href={att.url} target="_blank" rel="noopener noreferrer" className="text-sm text-[#0F2D52] hover:underline truncate block">
                              {att.fileName}
                            </a>
                          ) : (
                            <span className="text-sm text-slate-700 truncate block">{att.fileName}</span>
                          )}
                          {att.fileSizeBytes && (
                            <span className="text-xs text-slate-400">{(att.fileSizeBytes / 1024).toFixed(0)} KB</span>
                          )}
                        </div>
                        <button
                          onClick={() => handleDeleteAttachment(att)}
                          className="p-1 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 transition-all flex-shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Comments */}
              <div className="px-6 py-4 border-t border-slate-100">
                <span className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-3">
                  <MessageSquare className="w-4 h-4" />
                  Comments
                  <span className="text-xs text-slate-400">({comments.length})</span>
                </span>
                <div className="space-y-3 mb-4">
                  {comments.map(c => (
                    <div key={c.id} className="group">
                      <div className="flex items-start gap-2">
                        <div className="w-7 h-7 rounded-full bg-[#0F2D52] text-white text-xs flex items-center justify-center flex-shrink-0 font-semibold">
                          {c.userName ? c.userName.charAt(0).toUpperCase() : <User className="w-3.5 h-3.5" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-0.5">
                            <span className="text-xs font-semibold text-slate-700">{c.userName ?? 'Unknown'}</span>
                            <span className="text-xs text-slate-400">{new Date(c.createdAt).toLocaleDateString()}</span>
                            {c.isEdited && <span className="text-xs text-slate-400 italic">(edited)</span>}
                          </div>
                          {editingCommentId === c.id ? (
                            <div className="flex gap-2">
                              <input
                                className="flex-1 rounded-lg border border-slate-200 px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15"
                                value={editingCommentText}
                                onChange={e => setEditingCommentText(e.target.value)}
                                autoFocus
                              />
                              <button onClick={() => handleEditComment(c)} className="p-1.5 rounded-lg bg-[#0F2D52] text-white hover:bg-[#0F2D52]/90 transition-all">
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button onClick={() => setEditingCommentId(null)} className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 transition-all">
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <p className="text-sm text-slate-700 whitespace-pre-wrap">{c.content}</p>
                          )}
                        </div>
                        {currentUserId === c.userId && editingCommentId !== c.id && (
                          <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                              onClick={() => { setEditingCommentId(c.id); setEditingCommentText(c.content ?? ''); }}
                              className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                            <button
                              onClick={() => handleDeleteComment(c.id)}
                              className="p-1 rounded text-slate-400 hover:text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                {/* Comment input — Enter to send */}
                <textarea
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] resize-none"
                  rows={2}
                  placeholder="Add a comment… (Enter to send)"
                  value={commentText}
                  onChange={e => setCommentText(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleAddComment(); } }}
                />
              </div>
            </div>

            {/* Sticky footer — only shown when draft has unsaved changes */}
            {isDirty && (
              <div className="flex-shrink-0 flex items-center justify-end gap-2 px-6 py-3 border-t border-slate-200 bg-white shadow-[0_-2px_8px_rgba(0,0,0,0.06)]">
                <Button variant="outline" onClick={handleDiscard} className="rounded-xl">
                  Cancel
                </Button>
                <Button onClick={handleSave} disabled={saving} className="rounded-xl bg-[#0F2D52] hover:bg-[#0F2D52]/90 text-white">
                  {saving ? 'Updating…' : 'Update'}
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>

    <Dialog open={confirmDeleteOpen} onOpenChange={v => { if (!v) setConfirmDeleteOpen(false); }}>
      <DialogContent className="w-[95vw] max-w-sm rounded-2xl bg-white p-6">
        <DialogHeader className="mb-4">
          <DialogTitle className="text-base font-bold text-slate-900">Delete Task</DialogTitle>
          <p className="text-xs text-slate-500 mt-1">Delete this task? This cannot be undone.</p>
        </DialogHeader>
        <DialogFooter className="flex flex-col sm:flex-row gap-2">
          <Button variant="outline" onClick={() => setConfirmDeleteOpen(false)} className="rounded-xl">Cancel</Button>
          <Button onClick={handleConfirmDelete} className="rounded-xl bg-red-600 hover:bg-red-700 text-white">Delete</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </>
  );
}
