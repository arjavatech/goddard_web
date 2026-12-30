import { useState, useEffect } from 'react';
import { X, Clock, Tag, MapPin, AlignLeft, Plus, Repeat2, Video } from 'lucide-react';
import { Dialog, DialogContent } from '../ui/dialog';
import {
  ActivityTag, SchoolActivity, SchoolCalendarTask,
  COLOR_SWATCHES, CreateActivityInput, UpdateActivityInput,
  createSchoolActivity, updateSchoolActivity, deleteSchoolActivity,
  createActivityTag,
  createCalendarTask, updateCalendarTask, deleteCalendarTask,
  RecurrenceRule,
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
  onReloadActivities?: () => void;
  defaultDate?: string;
  editActivity?: SchoolActivity | null;
  defaultTab?: 'activity' | 'task';
  editCalendarTask?: SchoolCalendarTask | null;
  onCalendarTaskCreated?: (t: SchoolCalendarTask) => void;
  onCalendarTaskUpdated?: (t: SchoolCalendarTask) => void;
  onCalendarTaskDeleted?: (id: string) => void;
}

const MONTH_ABBR = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const DAY_NAMES_FULL = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

const PRIORITIES = [
  { value: 'critical', label: 'Critical', color: '#ef4444' },
  { value: 'high',     label: 'High',     color: '#f97316' },
  { value: 'medium',   label: 'Medium',   color: '#eab308' },
  { value: 'low',      label: 'Low',      color: '#3b82f6' },
  { value: 'none',     label: 'None',     color: '#94a3b8' },
];

const DAY_CHIPS = [
  { abbr: 'SUN', label: 'S' }, { abbr: 'MON', label: 'M' }, { abbr: 'TUE', label: 'T' },
  { abbr: 'WED', label: 'W' }, { abbr: 'THU', label: 'T' }, { abbr: 'FRI', label: 'F' },
  { abbr: 'SAT', label: 'S' },
];

type RepeatType = 'none' | 'daily' | 'weekly' | 'weekday' | 'monthly' | 'yearly' | 'custom';

function localDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatDateLabel(dateStr: string) {
  const d = new Date(dateStr + 'T00:00:00');
  return `${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d.getDay()]}, ${MONTH_ABBR[d.getMonth()]} ${d.getDate()}`;
}

function ordinal(n: number): string {
  if (n >= 11 && n <= 13) return `${n}th`;
  const s = n % 10;
  if (s === 1) return `${n}st`;
  if (s === 2) return `${n}nd`;
  if (s === 3) return `${n}rd`;
  return `${n}th`;
}

export function ActivityDialog({
  open, onClose, schoolId, tags, onTagsChange,
  onActivityCreated, onActivityUpdated, onActivityDeleted, onReloadActivities,
  defaultDate, editActivity,
  defaultTab = 'activity',
  editCalendarTask,
  onCalendarTaskCreated, onCalendarTaskUpdated, onCalendarTaskDeleted,
}: Props) {
  const { showToast } = useToast();
  const isEditActivity = !!editActivity;
  const isEditTask = !!editCalendarTask;
  const isEdit = isEditActivity || isEditTask;

  const todayD = new Date();
  const todayStr = localDateStr(todayD);
  const tomorrowD = new Date(todayD); tomorrowD.setDate(tomorrowD.getDate() + 1);
  const tomorrowStr = localDateStr(tomorrowD);
  const nextWeekD = new Date(todayD); nextWeekD.setDate(nextWeekD.getDate() + 7);
  const nextWeekStr = localDateStr(nextWeekD);

  // Active tab
  const [activeTab, setActiveTab] = useState<'activity' | 'task'>(defaultTab);

  // Shared
  const [title, setTitle] = useState('');

  // Activity fields
  const [selectedTagId, setSelectedTagId] = useState<string | null>(null);
  const [isAllDay, setIsAllDay] = useState(true);
  const [startDate, setStartDate] = useState(todayStr);
  const [endDate, setEndDate] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');

  // Meeting link
  const [meetingEnabled, setMeetingEnabled] = useState(false);
  const [meetingUrl, setMeetingUrl] = useState('');

  // Recurrence (create only)
  const [repeatType, setRepeatType] = useState<RepeatType>('none');
  const [customInterval, setCustomInterval] = useState(1);
  const [customUnit, setCustomUnit] = useState<'days' | 'weeks' | 'months'>('weeks');
  const [customDays, setCustomDays] = useState<string[]>([]);
  const [endType, setEndType] = useState<'never' | 'date' | 'count'>('never');
  const [recEndDate, setRecEndDate] = useState('');
  const [endCount, setEndCount] = useState(10);

  // Edit scope (recurring events)
  const [editScope, setEditScope] = useState<'this' | 'all'>('this');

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
      setMeetingEnabled(!!(editActivity!.meeting_url));
      setMeetingUrl(editActivity!.meeting_url ?? '');
      setEditScope('this');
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
      setStartDate(defaultDate ?? todayStr);
      setEndDate('');
      setStartTime('09:00');
      setEndTime('10:00');
      setLocation('');
      setDescription('');
      setMeetingEnabled(false);
      setMeetingUrl('');
      setTaskDueDate(defaultDate ?? '');
      setTaskPriority('none');
      setTaskDescription('');
    }

    // Always reset recurrence state on open
    setRepeatType('none');
    setCustomInterval(1);
    setCustomUnit('weeks');
    setCustomDays([]);
    setEndType('never');
    setRecEndDate('');
    setEndCount(10);
    setShowCreateTag(false);
    setNewTagName('');
    setNewTagColor(COLOR_SWATCHES[0]);
    setShowDeleteConfirm(false);
  }, [open, editActivity, editCalendarTask, defaultDate, defaultTab]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Derived values ───────────────────────────────────────────────────────────

  const startD = new Date(startDate + 'T00:00:00');
  const startDayName = DAY_NAMES_FULL[startD.getDay()];
  const startDayAbbr = DAY_CHIPS[startD.getDay()].abbr;

  function buildRecurrenceRule(): RecurrenceRule | null {
    if (repeatType === 'none') return null;

    const endFields: Partial<RecurrenceRule> = {
      end_type: endType,
      end_date: endType === 'date' && recEndDate ? recEndDate : undefined,
      count: endType === 'count' ? Math.max(1, endCount) : undefined,
    };

    switch (repeatType) {
      case 'daily':
        return { type: 'daily', interval: 1, ...endFields };
      case 'weekly':
        return { type: 'weekly', interval: 1, days: [startDayAbbr], ...endFields };
      case 'weekday':
        return { type: 'weekly', interval: 1, days: ['MON','TUE','WED','THU','FRI'], ...endFields };
      case 'monthly':
        return { type: 'monthly', interval: 1, ...endFields };
      case 'yearly':
        return { type: 'yearly', interval: 1, ...endFields };
      case 'custom': {
        const interval = Math.max(1, customInterval);
        if (customUnit === 'days')
          return { type: 'daily', interval, ...endFields };
        if (customUnit === 'weeks')
          return { type: 'weekly', interval, days: customDays.length ? customDays : [startDayAbbr], ...endFields };
        return { type: 'monthly', interval, ...endFields };
      }
      default:
        return null;
    }
  }

  function getRecurrenceSummary(): string {
    if (repeatType === 'none') return '';

    let prefix = '';
    switch (repeatType) {
      case 'daily':   prefix = 'Daily'; break;
      case 'weekly':  prefix = `Weekly on ${startDayName}`; break;
      case 'weekday': prefix = 'Every weekday (Mon–Fri)'; break;
      case 'monthly': prefix = `Monthly on the ${ordinal(startD.getDate())}`; break;
      case 'yearly': {
        prefix = `Annually on ${MONTH_ABBR[startD.getMonth()]} ${startD.getDate()}`;
        break;
      }
      case 'custom': {
        const n = Math.max(1, customInterval);
        const unit = n === 1 ? customUnit.slice(0, -1) : customUnit;
        prefix = `Every ${n} ${unit}`;
        break;
      }
    }

    if (endType === 'date' && recEndDate) {
      const ed = new Date(recEndDate + 'T00:00:00');
      return `${prefix}, until ${MONTH_ABBR[ed.getMonth()]} ${ed.getDate()}, ${ed.getFullYear()}`;
    }
    if (endType === 'count') {
      const n = Math.max(1, endCount);
      return `${prefix}, ${n} occurrence${n !== 1 ? 's' : ''}`;
    }
    return prefix;
  }

  // ── Handlers ─────────────────────────────────────────────────────────────────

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
        meeting_url: meetingEnabled && meetingUrl.trim() ? meetingUrl.trim() : null,
      };

      if (isEditActivity && editActivity) {
        const updated = await updateSchoolActivity(editActivity.id, payload, editScope);
        if (editScope === 'all') {
          onReloadActivities?.();
        } else {
          onActivityUpdated(updated);
        }
        showToast('success', 'Activity updated');
      } else {
        const rule = buildRecurrenceRule();
        const created = await createSchoolActivity({ ...payload, recurrence_rule: rule } as CreateActivityInput);
        onActivityCreated(created);
        if (rule) {
          // Reload to show all generated instances
          onReloadActivities?.();
        }
        showToast('success', rule ? 'Recurring events created' : 'Activity created');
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
      await deleteSchoolActivity(editActivity.id, editScope);
      if (editScope === 'all') {
        onReloadActivities?.();
      } else {
        onActivityDeleted(editActivity.id);
      }
      showToast('success', editScope === 'all' ? 'All events in series deleted' : 'Activity deleted');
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

  function toggleCustomDay(abbr: string) {
    setCustomDays(prev =>
      prev.includes(abbr) ? prev.filter(d => d !== abbr) : [...prev, abbr]
    );
  }

  const selectedTag = tags.find(t => t.id === selectedTagId);
  const accentColor = selectedTag?.color ?? '#0F2D52';

  const deleteLabel = isEditTask ? 'Delete task?' : editActivity?.recurrence_group_id ? 'Delete event(s)?' : 'Delete this activity?';
  const saveLabel = saving
    ? 'Saving…'
    : activeTab === 'task'
      ? (isEditTask ? 'Update' : 'Create Task')
      : (isEditActivity ? 'Update' : 'Save');

  const recurrenceSummary = getRecurrenceSummary();
  const isBirthday = editActivity?.tag_name === 'Birthday';
  const isRecurringEdit = isEditActivity && !!(editActivity?.recurrence_group_id) && !isBirthday;

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-lg p-0 rounded-2xl overflow-hidden border-0 shadow-2xl" hideCloseButton>
        {/* Category color accent bar */}
        <div style={{ backgroundColor: accentColor, height: 4 }} />

        {/* Top bar: close button (top-right) + optional tab bar */}
        <div className="flex items-center justify-between px-5 pt-3 pb-1">
          {/* Tab bar — only shown when creating */}
          {!isEdit ? (
            <div className="flex gap-1">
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
          ) : (
            <div />
          )}

          {/* Close button — top right */}
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-5 pb-0 space-y-4 max-h-[70vh] overflow-y-auto">
          {/* Title — shared */}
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
              {/* Scope banner for recurring events */}
              {isRecurringEdit && (
                <div className="bg-blue-50 border border-blue-100 rounded-xl p-3 space-y-2">
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-blue-800">
                    <Repeat2 className="h-3.5 w-3.5" />
                    Recurring event
                  </div>
                  <div className="space-y-1.5">
                    {(['this', 'all'] as const).map(s => (
                      <label key={s} className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name="edit-scope"
                          checked={editScope === s}
                          onChange={() => setEditScope(s)}
                          className="accent-[#0F2D52]"
                        />
                        <span className="text-sm text-slate-700">
                          {s === 'this' ? 'This event only' : 'All events in series'}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {/* Date / time */}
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

              {/* Recurrence (create only) */}
              {!isEditActivity && (
                <>
                  <div className="border-t border-slate-100" />
                  <div className="flex items-start gap-3">
                    <Repeat2 className="h-4 w-4 text-slate-400 mt-1 flex-shrink-0" />
                    <div className="flex-1 space-y-2">
                      <select
                        value={repeatType}
                        onChange={e => setRepeatType(e.target.value as RepeatType)}
                        className="text-sm text-slate-700 border border-slate-200 rounded-lg px-2.5 py-1.5 w-full focus:outline-none focus:ring-1 focus:ring-[#0F2D52] bg-white"
                      >
                        <option value="none">Does not repeat</option>
                        <option value="daily">Daily</option>
                        <option value="weekly">Weekly on {startDayName}</option>
                        <option value="weekday">Every weekday (Mon–Fri)</option>
                        <option value="monthly">Monthly on the {ordinal(startD.getDate())}</option>
                        <option value="yearly">Annually on {MONTH_ABBR[startD.getMonth()]} {startD.getDate()}</option>
                        <option value="custom">Custom…</option>
                      </select>

                      {repeatType !== 'none' && (
                        <>
                          {/* Custom panel */}
                          {repeatType === 'custom' && (
                            <div className="bg-slate-50 rounded-xl p-3 space-y-3">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs text-slate-600">Repeat every</span>
                                <input
                                  type="number"
                                  min={1}
                                  max={99}
                                  value={customInterval}
                                  onChange={e => setCustomInterval(Math.max(1, Number(e.target.value)))}
                                  className="w-14 text-sm text-center border border-slate-200 rounded-lg px-2 py-1 focus:outline-none focus:ring-1 focus:ring-[#0F2D52]"
                                />
                                <select
                                  value={customUnit}
                                  onChange={e => setCustomUnit(e.target.value as 'days' | 'weeks' | 'months')}
                                  className="text-sm border border-slate-200 rounded-lg px-2 py-1.5 bg-white focus:outline-none focus:ring-1 focus:ring-[#0F2D52]"
                                >
                                  <option value="days">Days</option>
                                  <option value="weeks">Weeks</option>
                                  <option value="months">Months</option>
                                </select>
                              </div>

                              {customUnit === 'weeks' && (
                                <div className="flex gap-1">
                                  {DAY_CHIPS.map(({ abbr, label }) => (
                                    <button
                                      key={abbr}
                                      onClick={() => toggleCustomDay(abbr)}
                                      className={`w-7 h-7 text-[11px] font-semibold rounded-md transition-colors ${
                                        customDays.includes(abbr)
                                          ? 'bg-[#0F2D52] text-white'
                                          : 'bg-white border border-slate-200 text-slate-500 hover:border-slate-400'
                                      }`}
                                    >
                                      {label}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}

                          {/* Ends section */}
                          <div className="bg-slate-50 rounded-xl p-3 space-y-2">
                            <div className="text-xs font-medium text-slate-500">Ends</div>
                            <div className="space-y-1.5">
                              <label className="flex items-center gap-2 cursor-pointer">
                                <input type="radio" name="end-type" checked={endType === 'never'} onChange={() => setEndType('never')} className="accent-[#0F2D52]" />
                                <span className="text-sm text-slate-700">Never</span>
                              </label>
                              <label className="flex items-center gap-2 cursor-pointer">
                                <input type="radio" name="end-type" checked={endType === 'date'} onChange={() => setEndType('date')} className="accent-[#0F2D52]" />
                                <span className="text-sm text-slate-700 flex items-center gap-2">
                                  On date
                                  {endType === 'date' && (
                                    <input
                                      type="date"
                                      value={recEndDate}
                                      min={startDate}
                                      onChange={e => setRecEndDate(e.target.value)}
                                      className="text-xs border border-slate-200 rounded-lg px-2 py-0.5 focus:outline-none focus:ring-1 focus:ring-[#0F2D52]"
                                    />
                                  )}
                                </span>
                              </label>
                              <label className="flex items-center gap-2 cursor-pointer">
                                <input type="radio" name="end-type" checked={endType === 'count'} onChange={() => setEndType('count')} className="accent-[#0F2D52]" />
                                <span className="text-sm text-slate-700 flex items-center gap-2">
                                  After
                                  {endType === 'count' && (
                                    <input
                                      type="number"
                                      min={1}
                                      max={500}
                                      value={endCount}
                                      onChange={e => setEndCount(Math.max(1, Number(e.target.value)))}
                                      className="w-14 text-center text-xs border border-slate-200 rounded-lg px-2 py-0.5 focus:outline-none focus:ring-1 focus:ring-[#0F2D52]"
                                    />
                                  )}
                                  times
                                </span>
                              </label>
                            </div>
                          </div>

                          {recurrenceSummary && (
                            <p className="text-xs text-slate-500 italic">{recurrenceSummary}</p>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </>
              )}

              <div className="border-t border-slate-100" />

              {/* Category */}
              <div className="flex items-start gap-3">
                <Tag className="h-4 w-4 text-slate-400 mt-0.5 flex-shrink-0" />
                <div className="flex-1">
                  <div className="text-xs font-medium text-slate-500 mb-1.5">Category</div>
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

              {/* Location */}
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

              {/* Meeting link */}
              <div className="flex items-start gap-3">
                <Video className="h-4 w-4 text-slate-400 mt-1 flex-shrink-0" />
                <div className="flex-1 space-y-2">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <div
                      onClick={() => { setMeetingEnabled(v => !v); if (meetingEnabled) setMeetingUrl(''); }}
                      className={`relative w-9 h-5 rounded-full transition-colors ${meetingEnabled ? 'bg-[#0F2D52]' : 'bg-slate-200'}`}
                    >
                      <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${meetingEnabled ? 'translate-x-4' : 'translate-x-0.5'}`} />
                    </div>
                    <span className="text-sm text-slate-700">Online meeting</span>
                  </label>
                  {meetingEnabled && (
                    <input
                      value={meetingUrl}
                      onChange={e => setMeetingUrl(e.target.value)}
                      placeholder="Paste Zoom / Meet / Teams link…"
                      className="w-full text-sm text-slate-700 placeholder:text-slate-400 border border-slate-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-[#0F2D52]"
                    />
                  )}
                </div>
              </div>

              <div className="border-t border-slate-100" />

              {/* Description */}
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
              <div className="flex items-start gap-3">
                <Clock className="h-4 w-4 text-slate-400 flex-shrink-0 mt-1" />
                <div className="flex-1 space-y-2">
                  <div className="text-xs font-medium text-slate-500">Due date</div>
                  <div className="flex gap-1.5">
                    {[
                      { label: 'Today',    date: todayStr },
                      { label: 'Tomorrow', date: tomorrowStr },
                      { label: '+1 Week',  date: nextWeekStr },
                    ].map(chip => (
                      <button
                        key={chip.label}
                        onClick={() => setTaskDueDate(chip.date)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                          taskDueDate === chip.date
                            ? 'bg-[#0F2D52] text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>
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

        {/* Bottom footer: delete (left) + save (right) */}
        <div className="flex items-center justify-between px-5 py-3 border-t border-slate-100">
          <div>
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
          </div>

          <button
            onClick={handleSave}
            disabled={saving}
            className="px-5 py-2 text-sm font-semibold text-white bg-[#0F2D52] hover:bg-[#163e6b] rounded-xl transition-colors disabled:opacity-60"
          >
            {saveLabel}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
