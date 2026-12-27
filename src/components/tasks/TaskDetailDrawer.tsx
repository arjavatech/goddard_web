import { useEffect, useRef, useState } from 'react';
import { X, Paperclip, MessageSquare, User, AlertTriangle, Trash2, Pencil, Check, Upload, Tag, CheckSquare, Plus } from 'lucide-react';
import { cn } from '../../lib/utils';
import {
  getTaskFull, updateTask, deleteTask,
  addComment, editComment, deleteComment,
  uploadTaskAttachment, deleteAttachment,
  listLabels,
  type TaskDetailFull, type TaskActivity, type TaskAttachment, type ProjectMember, type TaskLabel,
} from '../../services/api/tasks';
import { useToast } from '../../contexts/ToastContext';
import { Button } from '../ui/button';
import { LabelChip } from './LabelChip';

type ChecklistItem = { id: string; title: string; done: boolean; order: number };

const PRIORITY_COLOR: Record<string, string> = {
  urgent: 'bg-red-100 text-red-700 border-red-200',
  high: 'bg-orange-100 text-orange-700 border-orange-200',
  medium: 'bg-yellow-100 text-yellow-700 border-yellow-200',
  low: 'bg-slate-100 text-slate-500 border-slate-200',
};

const STATUSES = ['todo', 'in_progress', 'in_review', 'done'];
const PRIORITIES = ['low', 'medium', 'high', 'urgent'];

interface Props {
  taskId: string | null;
  members: ProjectMember[];
  currentUserId?: string;
  onClose: () => void;
  onTaskUpdated: (task: TaskDetailFull) => void;
  onTaskDeleted: (taskId: string) => void;
}

export function TaskDetailDrawer({ taskId, members, currentUserId, onClose, onTaskUpdated, onTaskDeleted }: Props) {
  const [task, setTask] = useState<TaskDetailFull | null>(null);
  const [loading, setLoading] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingCommentText, setEditingCommentText] = useState('');
  const [uploadingFile, setUploadingFile] = useState(false);
  const [schoolLabels, setSchoolLabels] = useState<TaskLabel[]>([]);
  const [showLabelPicker, setShowLabelPicker] = useState(false);
  const [newChecklistText, setNewChecklistText] = useState('');
  const [showChecklistInput, setShowChecklistInput] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { showToast } = useToast();

  useEffect(() => {
    if (!taskId) { setTask(null); return; }
    setLoading(true);
    getTaskFull(taskId)
      .then(setTask)
      .catch(() => showToast('error', 'Failed to load task'))
      .finally(() => setLoading(false));
  }, [taskId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    listLabels().then(setSchoolLabels).catch(() => null);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!taskId) return null;

  const refresh = async () => {
    if (!taskId) return;
    const updated = await getTaskFull(taskId);
    setTask(updated);
    onTaskUpdated(updated);
  };

  const handleFieldUpdate = async (fields: Parameters<typeof updateTask>[1]) => {
    if (!task) return;
    try {
      await updateTask(task.id, fields);
      await refresh();
    } catch {
      showToast('error', 'Failed to update task');
    }
  };

  const handleDelete = async () => {
    if (!task) return;
    if (!confirm('Delete this task? This cannot be undone.')) return;
    try {
      await deleteTask(task.id);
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

  const handleLabelAdd = async (labelName: string) => {
    if (!task) return;
    setShowLabelPicker(false);
    await handleFieldUpdate({ labels: [...task.labels, labelName] });
  };

  const handleLabelRemove = async (labelName: string) => {
    if (!task) return;
    await handleFieldUpdate({ labels: task.labels.filter(l => l !== labelName) });
  };

  const checklist = (task?.checklist as ChecklistItem[] | null) ?? [];

  const handleChecklistToggle = async (id: string) => {
    if (!task) return;
    await handleFieldUpdate({ checklist: checklist.map(item => item.id === id ? { ...item, done: !item.done } : item) });
  };

  const handleChecklistDelete = async (id: string) => {
    if (!task) return;
    await handleFieldUpdate({ checklist: checklist.filter(item => item.id !== id) });
  };

  const handleChecklistAdd = async () => {
    const title = newChecklistText.trim();
    if (!title || !task) return;
    const newItem: ChecklistItem = { id: crypto.randomUUID(), title, done: false, order: checklist.length };
    setNewChecklistText('');
    setShowChecklistInput(false);
    await handleFieldUpdate({ checklist: [...checklist, newItem] });
  };

  const comments = task?.activity.filter(a => a.eventType === 'comment') ?? [];
  const events = task?.activity.filter(a => a.eventType !== 'comment') ?? [];
  const isOverdue = task?.dueDate && new Date(task.dueDate) < new Date() && task.status !== 'done';
  const availableLabels = schoolLabels.filter(l => !task?.labels.includes(l.name));
  const checklistDone = checklist.filter(i => i.done).length;

  return (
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

        {loading || !task ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-[#0F2D52]" />
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto">
            {/* Title */}
            <div className="px-6 pt-5 pb-3">
              <h2 className="text-lg font-semibold text-slate-900 leading-snug">{task.title}</h2>
              {task.description && (
                <p className="mt-2 text-sm text-slate-600 whitespace-pre-wrap">{task.description}</p>
              )}
            </div>

            {/* Metadata grid */}
            <div className="px-6 pb-4 grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
              <div>
                <span className="text-xs font-medium text-slate-400 uppercase tracking-wide">Status</span>
                <select
                  className="mt-1 block w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15"
                  value={task.status}
                  onChange={e => handleFieldUpdate({ status: e.target.value })}
                >
                  {STATUSES.map(s => <option key={s} value={s}>{s.replace('_', ' ').replace(/\b\w/g, c => c.toUpperCase())}</option>)}
                </select>
              </div>
              <div>
                <span className="text-xs font-medium text-slate-400 uppercase tracking-wide">Priority</span>
                <select
                  className={cn('mt-1 block w-full rounded-lg border px-2.5 py-1.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15', PRIORITY_COLOR[task.priority] ?? 'border-slate-200')}
                  value={task.priority}
                  onChange={e => handleFieldUpdate({ priority: e.target.value })}
                >
                  {PRIORITIES.map(p => <option key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</option>)}
                </select>
              </div>
              <div>
                <span className="text-xs font-medium text-slate-400 uppercase tracking-wide">Assignee</span>
                <select
                  className="mt-1 block w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15"
                  value={task.assignedTo ?? ''}
                  onChange={e => handleFieldUpdate({ assignedTo: e.target.value || null })}
                >
                  <option value="">Unassigned</option>
                  {members.map(m => <option key={m.userId} value={m.userId}>{m.userName ?? m.userEmail ?? m.userId}</option>)}
                </select>
              </div>
              <div>
                <span className={cn('text-xs font-medium uppercase tracking-wide', isOverdue ? 'text-red-500' : 'text-slate-400')}>
                  {isOverdue ? <span className="flex items-center gap-1"><AlertTriangle className="w-3 h-3" />Overdue</span> : 'Due Date'}
                </span>
                <input
                  type="date"
                  className="mt-1 block w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15"
                  value={task.dueDate ? task.dueDate.substring(0, 10) : ''}
                  onChange={e => handleFieldUpdate({ dueDate: e.target.value ? new Date(e.target.value).toISOString() : null })}
                />
              </div>
            </div>

            {/* Labels */}
            <div className="px-6 py-3 border-t border-slate-100">
              <div className="flex items-center gap-2 mb-2">
                <Tag className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Labels</span>
              </div>
              <div className="flex flex-wrap gap-1.5 items-center">
                {task.labels.map(name => {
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
              <div className="flex gap-2">
                <input
                  className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52]"
                  placeholder="Add a comment…"
                  value={commentText}
                  onChange={e => setCommentText(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleAddComment(); } }}
                />
                <Button onClick={handleAddComment} disabled={!commentText.trim()} className="flex-shrink-0">Post</Button>
              </div>
            </div>

            {/* Activity log */}
            {events.length > 0 && (
              <div className="px-6 py-4 border-t border-slate-100">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Activity</span>
                <div className="mt-2 space-y-1">
                  {events.map(e => (
                    <div key={e.id} className="flex items-start gap-2 text-xs text-slate-500">
                      <span className="text-slate-300 mt-0.5">•</span>
                      <span>
                        <span className="font-medium text-slate-600">{e.userName ?? 'Someone'}</span>
                        {' '}{e.content ?? `changed ${e.fieldName}`}
                        {' '}
                        <span className="text-slate-400">{new Date(e.createdAt).toLocaleString()}</span>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
