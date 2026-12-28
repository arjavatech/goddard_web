import { useEffect, useRef, useState } from 'react';
import { CheckSquare, Star, BookMarked, HelpCircle, Settings2, ScrollText, TrendingUp, X, Plus, CalendarDays, Send, FileCheck, ShieldCheck, Wrench, UserPlus, GraduationCap, Paperclip, ArrowRight, ArrowLeft, CheckCircle } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { Button } from '../ui/button';
import { AsyncButton } from '../ui/async-button';
import { createTask, listLabels, addComment, uploadTaskAttachment, type TaskItem, type ProjectMember, type TaskLabel } from '../../services/api/tasks';
import { useToast } from '../../contexts/ToastContext';
import { cn } from '../../lib/utils';
import { LabelChip } from './LabelChip';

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

const PRIORITIES = ['low', 'medium', 'high', 'urgent'];
const STATUSES   = ['scheduled', 'todo', 'in_progress', 'in_review', 'done', 'cancelled'];

function displayStatus(s: string) {
  return s.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

type ChecklistItem = { id: string; title: string; done: boolean; order: number };

interface Props {
  open: boolean;
  onClose: () => void;
  projectId: string;
  defaultStatus?: string;
  members?: ProjectMember[];
  onCreated: (task: TaskItem) => void;
}

function StepIndicator({ current }: { current: number }) {
  const steps = ['Basic Info', 'Details & Extras'];
  return (
    <div className="flex items-center justify-center gap-0 mb-1 mt-3">
      {steps.map((label, i) => {
        const step = i + 1;
        const done = step < current;
        const active = step === current;
        return (
          <div key={step} className="flex items-center">
            <div className="flex items-center gap-2">
              <div className={cn(
                'w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-all duration-200',
                done ? 'bg-[#0F2D52] text-white opacity-70' : active ? 'bg-[#0F2D52] text-white shadow-md' : 'bg-slate-100 text-slate-400'
              )}>
                {done ? <CheckCircle className="h-4 w-4" /> : step}
              </div>
              <span className={cn(
                'text-xs font-semibold',
                active ? 'text-[#0F2D52]' : done ? 'text-[#0F2D52] opacity-70' : 'text-slate-400'
              )}>{label}</span>
            </div>
            {i < steps.length - 1 && (
              <div className={cn('w-8 sm:w-12 h-0.5 mx-2', step < current ? 'bg-[#0F2D52] opacity-50' : 'bg-slate-200')} />
            )}
          </div>
        );
      })}
    </div>
  );
}

export function CreateTaskModal({ open, onClose, projectId, defaultStatus = 'todo', members = [], onCreated }: Props) {
  const [step, setStep]             = useState(1);
  const [title, setTitle]           = useState('');
  const [description, setDescription] = useState('');
  const [notes, setNotes]           = useState('');
  const [taskType, setTaskType]     = useState('task');
  const [status, setStatus]         = useState(defaultStatus);
  const [priority, setPriority]     = useState('medium');
  const [assignedTo, setAssignedTo] = useState('');
  const [dueDate, setDueDate]       = useState('');
  const [selectedLabels, setSelectedLabels] = useState<string[]>([]);
  const [allLabels, setAllLabels]   = useState<TaskLabel[]>([]);
  const [labelPickerOpen, setLabelPickerOpen] = useState(false);
  const availableLabels = allLabels.filter(l => !selectedLabels.includes(l.name));
  const [checklistItems, setChecklistItems] = useState<ChecklistItem[]>([]);
  const [checklistInput, setChecklistInput] = useState('');
  const [queuedFiles, setQueuedFiles] = useState<File[]>([]);
  const [initialComment, setInitialComment] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { showToast } = useToast();

  useEffect(() => {
    if (open) {
      setStep(1);
      setStatus(defaultStatus);
      listLabels().then(setAllLabels).catch(() => {});
    }
  }, [open, defaultStatus]);

  const reset = () => {
    setStep(1);
    setTitle(''); setDescription(''); setNotes(''); setTaskType('task');
    setStatus(defaultStatus); setPriority('medium');
    setAssignedTo(''); setDueDate(''); setSelectedLabels([]);
    setChecklistItems([]); setChecklistInput('');
    setQueuedFiles([]); setInitialComment('');
  };

  const handleClose = () => { reset(); onClose(); };

  const addChecklistItem = () => {
    const text = checklistInput.trim();
    if (!text) return;
    setChecklistItems(prev => [...prev, { id: crypto.randomUUID(), title: text, done: false, order: prev.length }]);
    setChecklistInput('');
  };

  const removeChecklistItem = (id: string) => setChecklistItems(prev => prev.filter(i => i.id !== id));

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    setQueuedFiles(prev => [...prev, ...files]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removeQueuedFile = (index: number) => setQueuedFiles(prev => prev.filter((_, i) => i !== index));

  const isScheduled = status === 'scheduled';
  const scheduledDueError = (() => {
    if (!isScheduled) return null;
    if (!dueDate) return 'Scheduled tasks require a due date.';
    const threshold = new Date();
    threshold.setDate(threshold.getDate() + 30);
    if (new Date(dueDate) <= threshold) return 'Scheduled tasks must have a due date more than 30 days in the future.';
    return null;
  })();

  const handleSubmit = async () => {
    if (!title.trim()) return;
    if (scheduledDueError) return;
    try {
      const task = await createTask(projectId, {
        title: title.trim(),
        description: description.trim() || undefined,
        notes: notes.trim() || undefined,
        taskType,
        status,
        priority,
        assignedTo: assignedTo || undefined,
        dueDate: dueDate ? new Date(dueDate).toISOString() : undefined,
        labels: selectedLabels.length > 0 ? selectedLabels : undefined,
        checklist: checklistItems.length > 0 ? checklistItems : undefined,
      });

      for (const file of queuedFiles) {
        try { await uploadTaskAttachment(task.id, file); }
        catch { showToast('error', `Failed to upload ${file.name}`); }
      }

      if (initialComment.trim()) {
        try { await addComment(task.id, initialComment.trim()); }
        catch { showToast('error', 'Failed to add comment'); }
      }

      onCreated(task);
      reset();
      onClose();
    } catch {
      showToast('error', 'Failed to create task');
    }
  };

  const toggleLabel = (name: string) => {
    setSelectedLabels(prev => prev.includes(name) ? prev.filter(l => l !== name) : [...prev, name]);
  };

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) handleClose(); }}>
      <DialogContent className="max-w-lg flex flex-col" style={{ maxHeight: '90vh' }}>
        <DialogHeader className="flex-shrink-0 pb-0">
          <DialogTitle className="text-lg font-bold text-slate-900">New Task</DialogTitle>
          <StepIndicator current={step} />
        </DialogHeader>

        {/* ── STEP 1: Basic Info ─────────────────────────────────── */}
        {step === 1 && (
          <div className="flex-1 overflow-y-auto space-y-4 py-3 pr-1">
            {/* Type pills */}
            <div>
              <label className="block text-xs font-bold uppercase text-slate-400 mb-2">Type</label>
              <div className="flex flex-wrap gap-1.5">
                {TASK_TYPES.map(({ value, label, Icon, color }) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setTaskType(value)}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold transition-all ${
                      taskType === value ? color : 'text-slate-500 bg-white border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className="w-3 h-3" />
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Title */}
            <div>
              <label className="block text-xs font-bold uppercase text-slate-400 mb-1.5">Title <span className="text-red-500">*</span></label>
              <input
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52]"
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="Task title…"
                autoFocus
                onKeyDown={e => { if (e.key === 'Enter' && title.trim()) setStep(2); }}
              />
            </div>

            {/* Description */}
            <div>
              <label className="block text-xs font-bold uppercase text-slate-400 mb-1.5">Description</label>
              <textarea
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] resize-none"
                rows={3}
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="Brief description of the task…"
              />
            </div>

            {/* Status + Priority */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-400 mb-1.5">Status</label>
                <select
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52]"
                  value={status}
                  onChange={e => setStatus(e.target.value)}
                >
                  {STATUSES.map(s => <option key={s} value={s}>{displayStatus(s)}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-400 mb-1.5">Priority</label>
                <select
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52]"
                  value={priority}
                  onChange={e => setPriority(e.target.value)}
                >
                  {PRIORITIES.map(p => <option key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</option>)}
                </select>
              </div>
            </div>

            {/* Assignee + Due Date */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-400 mb-1.5">Assignee</label>
                <select
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52]"
                  value={assignedTo}
                  onChange={e => setAssignedTo(e.target.value)}
                >
                  <option value="">Unassigned</option>
                  {members.map(m => (
                    <option key={m.userId} value={m.userId}>{m.userName ?? m.userEmail ?? m.userId}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-400 mb-1.5">Due Date</label>
                <input
                  type="date"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52]"
                  value={dueDate}
                  onChange={e => setDueDate(e.target.value)}
                />
              </div>
            </div>
            {isScheduled && (
              <p className="text-xs text-indigo-600 leading-snug -mt-1">
                This task is scheduled. It will automatically move to <strong>To Do</strong> 30 days before the due date.
              </p>
            )}
            {scheduledDueError && (
              <p className="text-xs text-red-500 -mt-1">{scheduledDueError}</p>
            )}
          </div>
        )}

        {/* ── STEP 2: Details & Extras ───────────────────────────── */}
        {step === 2 && (
          <div className="flex-1 overflow-y-auto space-y-4 py-3 pr-1">
            {/* Notes */}
            <div>
              <label className="block text-xs font-bold uppercase text-slate-400 mb-1.5">Notes</label>
              <textarea
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] resize-none"
                rows={3}
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="Internal notes, additional context…"
                autoFocus
              />
            </div>

            {/* Labels */}
            <div>
              <label className="block text-xs font-bold uppercase text-slate-400 mb-1.5">Labels</label>
              <div className="flex flex-wrap gap-1.5 items-center min-h-[32px]">
                {selectedLabels.map(name => {
                  const lbl = allLabels.find(l => l.name === name);
                  return (
                    <LabelChip
                      key={name}
                      name={name}
                      color={lbl?.color ?? '#64748b'}
                      onRemove={() => toggleLabel(name)}
                    />
                  );
                })}
                {allLabels.length > 0 && (
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setLabelPickerOpen(v => !v)}
                      className="text-xs text-slate-400 hover:text-[#0F2D52] border border-dashed border-slate-300 hover:border-[#0F2D52]/40 rounded-full px-2 py-0.5 transition-all"
                    >
                      + Add label
                    </button>
                    {labelPickerOpen && (
                      <>
                        <div className="fixed inset-0 z-10" onClick={() => setLabelPickerOpen(false)} />
                        <div className="absolute z-20 top-full left-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-lg min-w-[160px] py-1">
                          {availableLabels.length === 0 ? (
                            <p className="px-3 py-2 text-xs text-slate-400 whitespace-nowrap">All labels added</p>
                          ) : (
                            availableLabels.map(l => (
                              <button
                                key={l.id}
                                type="button"
                                onClick={() => { toggleLabel(l.name); setLabelPickerOpen(false); }}
                                className="w-full flex items-center gap-2 px-3 py-1.5 text-sm hover:bg-slate-50 text-left"
                              >
                                <span className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: l.color }} />
                                {l.name}
                              </button>
                            ))
                          )}
                        </div>
                      </>
                    )}
                  </div>
                )}
                {allLabels.length === 0 && (
                  <span className="text-xs text-slate-300">No labels configured</span>
                )}
              </div>
            </div>

            {/* Checklist */}
            <div>
              <label className="block text-xs font-bold uppercase text-slate-400 mb-1.5">Checklist</label>
              <div className="space-y-1.5 mb-2">
                {checklistItems.map(item => (
                  <div key={item.id} className="flex items-center gap-2 px-3 py-1.5 bg-slate-50 rounded-lg border border-slate-100">
                    <CheckSquare className="w-3.5 h-3.5 text-slate-300 flex-shrink-0" />
                    <span className="text-sm text-slate-700 flex-1">{item.title}</span>
                    <button onClick={() => removeChecklistItem(item.id)} className="text-slate-400 hover:text-red-500 transition-colors flex-shrink-0">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  className="flex-1 rounded-xl border border-slate-200 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52]"
                  placeholder="Add checklist item…"
                  value={checklistInput}
                  onChange={e => setChecklistInput(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addChecklistItem(); } }}
                />
                <button type="button" onClick={addChecklistItem} className="px-3 py-1.5 rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-700 transition-all flex items-center gap-1 text-sm">
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>
              </div>
            </div>

            {/* Attachments */}
            <div>
              <label className="block text-xs font-bold uppercase text-slate-400 mb-1.5">Attachments</label>
              <div className="space-y-1.5 mb-2">
                {queuedFiles.map((file, i) => (
                  <div key={i} className="flex items-center gap-2 px-3 py-1.5 bg-slate-50 rounded-lg border border-slate-100">
                    <Paperclip className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                    <span className="text-sm text-slate-700 flex-1 truncate">{file.name}</span>
                    <span className="text-xs text-slate-400 flex-shrink-0">{(file.size / 1024).toFixed(0)} KB</span>
                    <button onClick={() => removeQueuedFile(i)} className="text-slate-400 hover:text-red-500 transition-colors flex-shrink-0">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-2 px-3 py-2 rounded-xl border border-dashed border-slate-300 hover:border-[#0F2D52]/40 text-sm text-slate-500 hover:text-[#0F2D52] hover:bg-[#EFF5FB] transition-all w-full justify-center"
              >
                <Paperclip className="w-3.5 h-3.5" />
                Attach files
              </button>
              <input ref={fileInputRef} type="file" multiple className="hidden" onChange={handleFileSelect} />
            </div>

            {/* Initial comment */}
            <div>
              <label className="block text-xs font-bold uppercase text-slate-400 mb-1.5">Comment</label>
              <textarea
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] resize-none"
                rows={2}
                value={initialComment}
                onChange={e => setInitialComment(e.target.value)}
                placeholder="Add an initial comment…"
              />
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="flex gap-3 pt-3 border-t border-slate-100 flex-shrink-0">
          {step === 1 ? (
            <>
              <Button variant="outline" className="flex-1" onClick={handleClose}>Cancel</Button>
              <Button
                className="flex-1 flex items-center justify-center gap-2"
                onClick={() => setStep(2)}
                disabled={!title.trim() || !!scheduledDueError}
              >
                Next
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" className="flex-1 flex items-center justify-center gap-2" onClick={() => setStep(1)}>
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </Button>
              <AsyncButton className="flex-1" onClick={handleSubmit}>
                {queuedFiles.length > 0 ? `Create & Upload (${queuedFiles.length})` : 'Create Task'}
              </AsyncButton>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
