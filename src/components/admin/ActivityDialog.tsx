import { useState, useEffect } from 'react';
import { X, Clock, Tag, MapPin, AlignLeft, Plus } from 'lucide-react';
import { Dialog, DialogContent } from '../ui/dialog';
import {
  ActivityTag, SchoolActivity, SchoolCalendarTask,
  COLOR_SWATCHES, CreateActivityInput, UpdateActivityInput,
  createSchoolActivity, updateSchoolActivity, deleteSchoolActivity,
  createActivityTag,
  createCalendarTask, updateCalendarTask, deleteCalendarTask,
} from '../../services/api/schoolActivities';
import { useToast } from '../../contexts/ToastContext';

interface Props {
  open: boolean;
  onClose: () => void;
  schoolId: string;
  tags: ActivityTag[];
  onTagsChange: (tags: ActivityTag[]) => void;
  onActivityCreated: (a: SchoolActivity) => void;
  onActivityUpdated: (a: SchoolActivity) => void;
  onActivityDeleted: (id: string) => void;
  defaultDate?: string;
  editActivity?: SchoolActivity | null;
  defaultTab?: 'activity' | 'task';
  editCalendarTask?: SchoolCalendarTask | null;
  onCalendarTaskCreated?: (t: SchoolCalendarTask) => void;
  onCalendarTaskUpdated?: (t: SchoolCalendarTask) => void;
  onCalendarTaskDeleted?: (id: string) => void;
}

const MONTH_ABBR = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const DAY_ABBR = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

const PRIORITIES = [
  { value: 'critical', label: 'Critical', color: '#ef4444' },
  { value: 'high', label: 'High', color: '#f97316' },
  { value: 'medium', label: 'Medium', color: '#eab308' },
  { value: 'low', label: 'Low', color: '#3b82f6' },
  { value: 'none', label: 'None', color: '#94a3b8' },
];

function formatDateLabel(dateStr: string) {
  const d = new Date(dateStr + 'T00:00:00');
  return `${DAY_ABBR[d.getDay()]}, ${MONTH_ABBR[d.getMonth()]} ${d.getDate()}`;
}

export function ActivityDialog({
  open, onClose, schoolId, tags, onTagsChange,
  onActivityCreated, onActivityUpdated, onActivityDeleted,
  defaultDate, editActivity,
  defaultTab = 'activity',
  editCalendarTask,
  onCalendarTaskCreated, onCalendarTaskUpdated, onCalendarTaskDeleted,
}: Props) {
  const { showToast } = useToast();
  const isEditActivity = !!editActivity;
  const isEditTask = !!editCalendarTask;
  const isEdit = isEditActivity || isEditTask;

  const today = new Date().toISOString().split('T')[0];

  // Active tab: forced when editing
  const [activeTab, setActiveTab] = useState<'activity' | 'task'>(defaultTab);

  // Shared
  const [title, setTitle] = useState('');

  // Activity fields
  const [selectedTagId, setSelectedTagId] = useState<string | null>(null);
  const [isAllDay, setIsAllDay] = useState(true);
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');

  // Calendar task fields
  const [taskDueDate, setTaskDueDate] = useState('');
  const [taskPriority, setTaskPriority] = useState('none');
  const [taskDescription, setTaskDescription] = useState('');

  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // Create tag sub-form
  const [showCreateTag, setShowCreateTag] = useState(false);
  const [newTagName, setNewTagName] = useState('');
  const [newTagColor, setNewTagColor] = useState(COLOR_SWATCHES[0]);
  const [savingTag, setSavingTag] = useState(false);

  useEffect(() => {
    if (!open) return;

    if (isEditActivity) {
      setActiveTab('activity');
      setTitle(editActivity!.title);
      setSelectedTagId(editActivity!.tag_id ?? null);
      setIsAllDay(editActivity!.is_all_day);
      setStartDate(editActivity!.start_date);
      setEndDate(editActivity!.end_date ?? '');
      setStartTime(editActivity!.start_time ?? '09:00');
      setEndTime(editActivity!.end_time ?? '10:00');
      setLocation(editActivity!.location ?? '');
      setDescription(editActivity!.description ?? '');
    } else if (isEditTask) {
      setActiveTab('task');
      setTitle(editCalendarTask!.title);
      setTaskDueDate(editCalendarTask!.due_date);
      setTaskPriority(editCalendarTask!.priority ?? 'none');
      setTaskDescription(editCalendarTask!.description ?? '');
    } else {
      setActiveTab(defaultTab);
      setTitle('');
      setSelectedTagId(null);
      setIsAllDay(true);
      setStartDate(defaultDate ?? today);
      setEndDate('');
      setStartTime('09:00');
      setEndTime('10:00');
      setLocation('');
      setDescription('');
      setTaskDueDate(defaultDate ?? '');
      setTaskPriority('none');
      setTaskDescription('');
    }

    setShowCreateTag(false);
    setNewTagName('');
    setNewTagColor(COLOR_SWATCHES[0]);
    setShowDeleteConfirm(false);
  }, [open, editActivity, editCalendarTask, defaultDate, defaultTab]);

  async function handleSave() {
    if (activeTab === 'task') {
      if (!title.trim()) { showToast('error', 'Title is required'); return; }
      setSaving(true);
      try {
        if (isEditTask && editCalendarTask) {
          const updated = await updateCalendarTask(editCalendarTask.id, {
            title: title.trim(),
            description: taskDescription.trim() || null,
            due_date: taskDueDate || undefined,
            priority: taskPriority,
          });
          onCalendarTaskUpdated?.(updated);
          showToast('success', 'Task updated');
        } else {
          const created = await createCalendarTask({
            school_id: schoolId,
            title: title.trim(),
            description: taskDescription.trim() || null,
            due_date: taskDueDate,
            priority: taskPriority,
          });
          onCalendarTaskCreated?.(created);
          showToast('success', 'Task created');
        }
        onClose();
      } catch {
        showToast('error', 'Failed to save task');
      } finally {
        setSaving(false);
      }
      return;
    }

    // Activity save
    if (!title.trim()) { showToast('error', 'Title is required'); return; }
    setSaving(true);
    try {
      const payload: CreateActivityInput & UpdateActivityInput = {
        school_id: schoolId,
        tag_id: selectedTagId ?? null,
        title: title.trim(),
        description: description.trim() || null,
        start_date: startDate,
        end_date: endDate || null,
        start_time: isAllDay ? null : startTime,
        end_time: isAllDay ? null : endTime,
        is_all_day: isAllDay,
        location: location.trim() || null,
      };
      if (isEditActivity && editActivity) {
        const updated = await updateSchoolActivity(editActivity.id, payload);
        onActivityUpdated(updated);
        showToast('success', 'Activity updated');
      } else {
        const created = await createSchoolActivity(payload as CreateActivityInput);
        onActivityCreated(created);
        showToast('success', 'Activity created');
      }
      onClose();
    } catch {
      showToast('error', 'Failed to save activity');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (isEditTask && editCalendarTask) {
      setDeleting(true);
      try {
        await deleteCalendarTask(editCalendarTask.id);
        onCalendarTaskDeleted?.(editCalendarTask.id);
        showToast('success', 'Task deleted');
        onClose();
      } catch {
        showToast('error', 'Failed to delete task');
      } finally {
        setDeleting(false);
        setShowDeleteConfirm(false);
      }
      return;
    }

    if (!editActivity) return;
    setDeleting(true);
    try {
      await deleteSchoolActivity(editActivity.id);
      onActivityDeleted(editActivity.id);
      showToast('success', 'Activity deleted');
      onClose();
    } catch {
      showToast('error', 'Failed to delete activity');
    } finally {
      setDeleting(false);
      setShowDeleteConfirm(false);
    }
  }

  async function handleCreateTag() {
    if (!newTagName.trim()) return;
    setSavingTag(true);
    try {
      const created = await createActivityTag({ school_id: schoolId, name: newTagName.trim(), color: newTagColor });
      onTagsChange([...tags, created]);
      setSelectedTagId(created.id);
      setShowCreateTag(false);
      setNewTagName('');
      setNewTagColor(COLOR_SWATCHES[0]);
      showToast('success', 'Tag created');
    } catch {
      showToast('error', 'Failed to create tag');
    } finally {
      setSavingTag(false);
    }
  }

  const selectedTag = tags.find(t => t.id === selectedTagId);

  const deleteLabel = isEditTask ? 'Delete task?' : 'Delete this activity?';
  const saveLabel = saving
    ? 'Saving…'
    : activeTab === 'task'
      ? (isEditTask ? 'Update' : 'Create Task')
      : (isEditActivity ? 'Update' : 'Save');

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-lg p-0 rounded-2xl overflow-hidden border-0 shadow-2xl" hideCloseButton>
        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-4 pb-2">
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="flex items-center gap-2">
            {isEdit && !showDeleteConfirm && (
              <button
                onClick={() => setShowDeleteConfirm(true)}
                className="px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
              >
                Delete
              </button>
            )}
            {isEdit && showDeleteConfirm && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500">{deleteLabel}</span>
                <button
                  onClick={handleDelete}
                  disabled={deleting}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition-colors disabled:opacity-60"
                >
                  {deleting ? 'Deleting…' : 'Confirm'}
                </button>
                <button
                  onClick={() => setShowDeleteConfirm(false)}
                  className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                >
                  Cancel
                </button>
              </div>
            )}
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-4 py-1.5 text-sm font-semibold text-white bg-[#0F2D52] hover:bg-[#163e6b] rounded-xl transition-colors disabled:opacity-60"
            >
              {saveLabel}
            </button>
          </div>
        </div>

        {/* Tab bar — only shown when creating (not editing) */}
        {!isEdit && (
          <div className="flex gap-1 px-5 pb-2">
            {(['activity', 'task'] as const).map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-4 py-1.5 rounded-full text-sm font-semibold transition-colors ${
                  activeTab === tab
                    ? 'bg-[#0F2D52] text-white'
                    : 'text-slate-500 hover:bg-slate-100'
                }`}
              >
                {tab === 'activity' ? 'Activity' : 'Task'}
              </button>
            ))}
          </div>
        )}

        <div className="px-5 pb-5 space-y-4 max-h-[80vh] overflow-y-auto">
          {/* Title — shared between tabs */}
          <input
            autoFocus
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="Add title"
            className="w-full text-xl font-semibold text-slate-900 placeholder:text-slate-300 border-0 outline-none bg-transparent focus:ring-0 py-1"
            onKeyDown={e => e.key === 'Enter' && handleSave()}
          />

          <div className="border-t border-slate-100" />

          {/* ── Activity form ── */}
          {activeTab === 'activity' && (
            <>
              <div className="flex items-start gap-3">
                <Clock className="h-4 w-4 text-slate-400 mt-1 flex-shrink-0" />
                <div className="flex-1 space-y-2">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <div
                      onClick={() => setIsAllDay(v => !v)}
                      className={`relative w-9 h-5 rounded-full transition-colors ${isAllDay ? 'bg-[#0F2D52]' : 'bg-slate-200'}`}
                    >
                      <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${isAllDay ? 'translate-x-4' : 'translate-x-0.5'}`} />
                    </div>
                    <span className="text-sm text-slate-700">All day</span>
                  </label>

                  <div className="flex items-center gap-2">
                    <div className="text-sm font-medium text-slate-700 w-20 shrink-0">
                      {startDate ? formatDateLabel(startDate) : 'Start date'}
                    </div>
                    <input
                      type="date"
                      value={startDate}
                      onChange={e => setStartDate(e.target.value)}
                      className="text-xs text-slate-500 border border-slate-200 rounded-lg px-2 py-1 focus:outline-none focus:ring-1 focus:ring-[#0F2D52]"
                    />
                    {!isAllDay && (
                      <input
                        type="time"
                        value={startTime}
                        onChange={e => setStartTime(e.target.value)}
                        className="text-xs text-slate-500 border border-slate-200 rounded-lg px-2 py-1 focus:outline-none focus:ring-1 focus:ring-[#0F2D52]"
                      />
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="text-sm font-medium text-slate-700 w-20 shrink-0">
                      {endDate ? formatDateLabel(endDate) : <span className="text-slate-400">End date</span>}
                    </div>
                    <input
                      type="date"
                      value={endDate}
                      min={startDate}
                      onChange={e => setEndDate(e.target.value)}
                      className="text-xs text-slate-500 border border-slate-200 rounded-lg px-2 py-1 focus:outline-none focus:ring-1 focus:ring-[#0F2D52]"
                    />
                    {!isAllDay && (
                      <input
                        type="time"
                        value={endTime}
                        onChange={e => setEndTime(e.target.value)}
                        className="text-xs text-slate-500 border border-slate-200 rounded-lg px-2 py-1 focus:outline-none focus:ring-1 focus:ring-[#0F2D52]"
                      />
                    )}
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-100" />

              <div className="flex items-start gap-3">
                <Tag className="h-4 w-4 text-slate-400 mt-0.5 flex-shrink-0" />
                <div className="flex-1">
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {tags.map(tag => (
                      <button
                        key={tag.id}
                        onClick={() => setSelectedTagId(selectedTagId === tag.id ? null : tag.id)}
                        style={{
                          borderColor: tag.color,
                          backgroundColor: selectedTagId === tag.id ? tag.color : 'transparent',
                          color: selectedTagId === tag.id ? 'white' : tag.color,
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold border-2 transition-all"
                      >
                        <span
                          className="w-2 h-2 rounded-full flex-shrink-0"
                          style={{ backgroundColor: selectedTagId === tag.id ? 'white' : tag.color }}
                        />
                        {tag.name}
                      </button>
                    ))}
                    {!showCreateTag && (
                      <button
                        onClick={() => setShowCreateTag(true)}
                        className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold border-2 border-dashed border-slate-300 text-slate-500 hover:border-slate-400 transition-colors"
                      >
                        <Plus className="h-3 w-3" />
                        Create tag
                      </button>
                    )}
                  </div>

                  {showCreateTag && (
                    <div className="border border-slate-200 rounded-xl p-3 bg-slate-50 space-y-2">
                      <input
                        autoFocus
                        value={newTagName}
                        onChange={e => setNewTagName(e.target.value)}
                        placeholder="Tag name"
                        className="w-full text-sm border border-slate-200 rounded-lg px-3 py-1.5 bg-white focus:outline-none focus:ring-1 focus:ring-[#0F2D52]"
                        onKeyDown={e => e.key === 'Enter' && handleCreateTag()}
                      />
                      <div className="flex flex-wrap gap-1.5">
                        {COLOR_SWATCHES.map(c => (
                          <button
                            key={c}
                            onClick={() => setNewTagColor(c)}
                            style={{ backgroundColor: c }}
                            className={`w-6 h-6 rounded-full transition-all ${newTagColor === c ? 'ring-2 ring-offset-1 ring-slate-700 scale-110' : 'hover:scale-110'}`}
                          />
                        ))}
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-white"
                          style={{ backgroundColor: newTagColor }}
                        >
                          {newTagName || 'Preview'}
                        </span>
                        <div className="flex-1" />
                        <button
                          onClick={() => { setShowCreateTag(false); setNewTagName(''); }}
                          className="text-xs text-slate-500 hover:text-slate-700 px-2 py-1"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={handleCreateTag}
                          disabled={savingTag || !newTagName.trim()}
                          className="text-xs font-semibold text-white bg-[#0F2D52] hover:bg-[#163e6b] rounded-lg px-3 py-1 disabled:opacity-50"
                        >
                          {savingTag ? 'Saving…' : 'Save tag'}
                        </button>
                      </div>
                    </div>
                  )}

                  {selectedTag && (
                    <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: selectedTag.color }} />
                      <span>{selectedTag.name} selected</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="border-t border-slate-100" />

              <div className="flex items-center gap-3">
                <MapPin className="h-4 w-4 text-slate-400 flex-shrink-0" />
                <input
                  value={location}
                  onChange={e => setLocation(e.target.value)}
                  placeholder="Add location"
                  className="flex-1 text-sm text-slate-700 placeholder:text-slate-400 border-0 outline-none bg-transparent focus:ring-0"
                />
              </div>

              <div className="border-t border-slate-100" />

              <div className="flex items-start gap-3">
                <AlignLeft className="h-4 w-4 text-slate-400 mt-1 flex-shrink-0" />
                <textarea
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="Add description"
                  rows={3}
                  className="flex-1 text-sm text-slate-700 placeholder:text-slate-400 border-0 outline-none bg-transparent focus:ring-0 resize-none"
                />
              </div>
            </>
          )}

          {/* ── Calendar task form ── */}
          {activeTab === 'task' && (
            <>
              <div className="flex items-center gap-3">
                <Clock className="h-4 w-4 text-slate-400 flex-shrink-0" />
                <div className="flex-1 space-y-1">
                  <div className="text-xs font-medium text-slate-500">Due date</div>
                  <input
                    type="date"
                    value={taskDueDate}
                    onChange={e => setTaskDueDate(e.target.value)}
                    className="text-sm text-slate-700 border border-slate-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-[#0F2D52]"
                  />
                </div>
              </div>

              <div className="border-t border-slate-100" />

              <div className="space-y-2">
                <div className="text-xs font-medium text-slate-500">Priority</div>
                <div className="flex flex-wrap gap-1.5">
                  {PRIORITIES.map(p => (
                    <button
                      key={p.value}
                      onClick={() => setTaskPriority(p.value)}
                      style={
                        taskPriority === p.value
                          ? { backgroundColor: p.color, borderColor: p.color, color: 'white' }
                          : { borderColor: p.color, color: p.color }
                      }
                      className="px-3 py-1 rounded-full text-xs font-semibold border-2 transition-all"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="border-t border-slate-100" />

              <div className="flex items-start gap-3">
                <AlignLeft className="h-4 w-4 text-slate-400 mt-1 flex-shrink-0" />
                <textarea
                  value={taskDescription}
                  onChange={e => setTaskDescription(e.target.value)}
                  placeholder="Add description"
                  rows={3}
                  className="flex-1 text-sm text-slate-700 placeholder:text-slate-400 border-0 outline-none bg-transparent focus:ring-0 resize-none"
                />
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
