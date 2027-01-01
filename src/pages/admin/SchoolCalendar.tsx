import { useState, useEffect, useCallback, useRef } from 'react';
import { ChevronLeft, ChevronRight, Plus, ChevronDown, Pencil, Trash2, Lock, Check, X, Video, Calendar as CalendarIcon } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useUserContext } from '../../contexts/UserContext';
import { ActivityDialog } from '../../components/admin/ActivityDialog';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../components/ui/dialog';
import {
  ActivityTag, SchoolActivity, SchoolCalendarTask,
  fetchActivityTags, fetchSchoolActivities, fetchCalendarTasks,
  createActivityTag, updateActivityTag, deleteActivityTag, COLOR_SWATCHES,
} from '../../services/api/schoolActivities';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const PRIORITY_COLOR: Record<string, string> = {
  critical: '#ef4444',
  high:     '#f97316',
  medium:   '#eab308',
  low:      '#3b82f6',
  none:     '#94a3b8',
};

function getDaysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

interface CalDay { date: Date; inMonth: boolean; }

function getCalendarDays(year: number, month: number): CalDay[] {
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = getDaysInMonth(year, month);
  const prevMonthDays = getDaysInMonth(year, month - 1);
  const days: CalDay[] = [];
  for (let i = firstDay - 1; i >= 0; i--)
    days.push({ date: new Date(year, month - 1, prevMonthDays - i), inMonth: false });
  for (let d = 1; d <= daysInMonth; d++)
    days.push({ date: new Date(year, month, d), inMonth: true });
  const remaining = 42 - days.length;
  for (let d = 1; d <= remaining; d++)
    days.push({ date: new Date(year, month + 1, d), inMonth: false });
  return days;
}

function toLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function isSameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear()
    && a.getMonth() === b.getMonth()
    && a.getDate() === b.getDate();
}

function activityOccursOn(activity: SchoolActivity, day: Date): boolean {
  const start = toLocalDate(activity.start_date);
  const end = activity.end_date ? toLocalDate(activity.end_date) : start;
  const d = new Date(day.getFullYear(), day.getMonth(), day.getDate()); // normalize to midnight
  return d >= start && d <= end;
}

function calendarTaskOccursOn(task: SchoolCalendarTask, day: Date): boolean {
  return isSameDay(toLocalDate(task.due_date), day);
}

function dateToStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Convert a hex color to rgba with given opacity */
function hexAlpha(hex: string, alpha: number): string {
  const h = hex.replace('#', '');
  const r = parseInt(h.substring(0, 2), 16);
  const g = parseInt(h.substring(2, 4), 16);
  const b = parseInt(h.substring(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

export function SchoolCalendar({ readOnly = false }: { readOnly?: boolean }) {
  const { userData } = useUserContext();
  const schoolId = userData?.schoolId ?? null;
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());

  const [activities, setActivities] = useState<SchoolActivity[]>([]);
  const [tags, setTags] = useState<ActivityTag[]>([]);
  const [calendarTasks, setCalendarTasks] = useState<SchoolCalendarTask[]>([]);
  const [loading, setLoading] = useState(true);

  const [viewActivity, setViewActivity] = useState<SchoolActivity | null>(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editActivity, setEditActivity] = useState<SchoolActivity | null>(null);
  const [editCalendarTask, setEditCalendarTask] = useState<SchoolCalendarTask | null>(null);
  const [defaultDate, setDefaultDate] = useState<string | undefined>(undefined);
  const [createTab, setCreateTab] = useState<'activity' | 'task'>('activity');
  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const [manageTagsOpen, setManageTagsOpen] = useState(false);
  const [editingTagId,   setEditingTagId]   = useState<string | null>(null);
  const [editName,       setEditName]       = useState('');
  const [editColor,      setEditColor]      = useState('');
  const [editVisibleTo,  setEditVisibleTo]  = useState<string[]>([]);
  const [editTagModalOpen, setEditTagModalOpen] = useState(false);

  const [addTagModalOpen,  setAddTagModalOpen]  = useState(false);
  const [newTagName,       setNewTagName]       = useState('');
  const [newTagColor,      setNewTagColor]      = useState(COLOR_SWATCHES[0]);
  const [newTagVisibleTo,  setNewTagVisibleTo]  = useState<string[]>([]);
  const [savingNewTag,     setSavingNewTag]     = useState(false);
  const [savingTag,        setSavingTag]        = useState(false);
  const [deleteTagId,      setDeleteTagId]      = useState<string | null>(null);
  const [deletingTag,      setDeletingTag]      = useState(false);

  const [showMonthPicker, setShowMonthPicker] = useState(false);
  const [showYearPicker,  setShowYearPicker]  = useState(false);
  const pickerRef  = useRef<HTMLDivElement>(null);
  const yearListRef = useRef<HTMLDivElement>(null);

  type ViewMode = 'month' | 'day';
  const [viewMode,    setViewMode]    = useState<ViewMode>('month');
  const [selectedDay, setSelectedDay] = useState<Date>(today);

  const isAdmin = userData?.role?.toLowerCase() === 'admin'
    || userData?.role?.toLowerCase() === 'superadmin'
    || userData?.role?.toLowerCase() === 'owner';

  const fetchData = useCallback(async () => {
    if (!schoolId) return;
    try {
      const [acts, tgs, tasks] = await Promise.all([
        fetchSchoolActivities(schoolId),
        fetchActivityTags(schoolId),
        readOnly ? Promise.resolve([]) : fetchCalendarTasks(schoolId),
      ]);
      setActivities(acts);
      setTags(tgs);
      setCalendarTasks(tasks);
    } finally {
      setLoading(false);
    }
  }, [schoolId, readOnly]);

  useEffect(() => { fetchData(); }, [fetchData]);

  useEffect(() => {
    if (!createMenuOpen) return;
    function handleClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node))
        setCreateMenuOpen(false);
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [createMenuOpen]);

  useEffect(() => {
    if (!showMonthPicker && !showYearPicker) return;
    function handleClick(e: MouseEvent) {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setShowMonthPicker(false);
        setShowYearPicker(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [showMonthPicker, showYearPicker]);

  useEffect(() => {
    if (!showYearPicker || !yearListRef.current) return;
    const btn = yearListRef.current.querySelector(`[data-year="${year}"]`);
    btn?.scrollIntoView({ block: 'center' });
  }, [showYearPicker, year]);

  const goBack = () => {
    if (viewMode === 'day') {
      const prev = new Date(selectedDay);
      prev.setDate(prev.getDate() - 1);
      setSelectedDay(prev);
      setYear(prev.getFullYear());
      setMonth(prev.getMonth());
    } else {
      if (month === 0) { setMonth(11); setYear(y => y - 1); } else setMonth(m => m - 1);
    }
  };
  const goForward = () => {
    if (viewMode === 'day') {
      const next = new Date(selectedDay);
      next.setDate(next.getDate() + 1);
      setSelectedDay(next);
      setYear(next.getFullYear());
      setMonth(next.getMonth());
    } else {
      if (month === 11) { setMonth(0); setYear(y => y + 1); } else setMonth(m => m + 1);
    }
  };
  const goToday = () => {
    setYear(today.getFullYear());
    setMonth(today.getMonth());
    if (viewMode === 'day') setSelectedDay(new Date(today));
  };

  function switchToDay(date: Date) {
    setSelectedDay(date);
    setYear(date.getFullYear());
    setMonth(date.getMonth());
    setViewMode('day');
  }

  const calDays = getCalendarDays(year, month);
  const isCurrentMonth = year === today.getFullYear() && month === today.getMonth();
  const isToday_day    = isSameDay(selectedDay, today);

  function openCreate(tab: 'activity' | 'task', date?: Date) {
    setEditActivity(null); setEditCalendarTask(null);
    setCreateTab(tab);
    setDefaultDate(date ? dateToStr(date) : undefined);
    setDialogOpen(true);
  }
  function openViewActivity(activity: SchoolActivity) {
    setViewActivity(activity);
  }

  function openEditActivity(activity: SchoolActivity) {
    setEditActivity(activity); setEditCalendarTask(null);
    setDefaultDate(undefined); setDialogOpen(true);
  }
  function openEditTask(task: SchoolCalendarTask) {
    setEditCalendarTask(task); setEditActivity(null);
    setDefaultDate(undefined); setDialogOpen(true);
  }

  return (
    <div className="flex flex-col h-full bg-slate-50/60 min-h-0">

      {/* ── Top bar ── */}
      <div className="flex items-center justify-between px-6 py-3.5 bg-white border-b border-slate-100 shadow-sm">
        <div className="flex items-center gap-3">
          {/* Nav arrows */}
          <div className="flex items-center gap-0.5">
            <button
              onClick={goBack}
              className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-all"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={goForward}
              className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-all"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Month/Year pickers (month view) OR Day label (day view) */}
          {viewMode === 'month' ? (
            <div className="relative flex items-center gap-1" ref={pickerRef}>
              <button
                onClick={() => { setShowMonthPicker(v => !v); setShowYearPicker(false); }}
                className="text-xl font-bold text-slate-800 tracking-tight hover:text-[#0F2D52] transition-colors px-1 rounded-lg hover:bg-slate-100"
              >
                {MONTH_NAMES[month]}
              </button>
              <button
                onClick={() => { setShowYearPicker(v => !v); setShowMonthPicker(false); }}
                className="text-lg font-normal text-slate-400 hover:text-[#0F2D52] transition-colors px-1 rounded-lg hover:bg-slate-100"
              >
                {year}
              </button>

              {showMonthPicker && (
                <div className="absolute left-0 top-full mt-2 bg-white rounded-xl shadow-xl border border-slate-100 p-2 z-30 w-56">
                  <div className="grid grid-cols-3 gap-1">
                    {MONTH_NAMES.map((name, i) => (
                      <button
                        key={i}
                        onClick={() => { setMonth(i); setShowMonthPicker(false); }}
                        className={cn(
                          'py-1.5 text-sm font-medium rounded-lg transition-colors',
                          i === month ? 'bg-[#0F2D52] text-white' : 'text-slate-600 hover:bg-slate-100',
                        )}
                      >
                        {name.slice(0, 3)}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {showYearPicker && (
                <div className="absolute left-20 top-full mt-2 bg-white rounded-xl shadow-xl border border-slate-100 p-2 z-30 w-28">
                  <div ref={yearListRef} className="flex flex-col gap-0.5 max-h-56 overflow-y-auto">
                    {Array.from({ length: 151 }, (_, i) => 1950 + i).map(y => (
                      <button
                        key={y}
                        data-year={y}
                        onClick={() => { setYear(y); setShowYearPicker(false); }}
                        className={cn(
                          'py-1.5 text-sm font-medium rounded-lg transition-colors w-full text-center',
                          y === year ? 'bg-[#0F2D52] text-white' : 'text-slate-600 hover:bg-slate-100',
                        )}
                      >
                        {y}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <h2 className="text-xl font-bold text-slate-800 tracking-tight">
              {DAY_NAMES[selectedDay.getDay()]},&nbsp;
              {MONTH_NAMES[selectedDay.getMonth()].slice(0, 3)}&nbsp;
              {selectedDay.getDate()}
              <span className="ml-2 text-slate-400 font-normal text-lg">{selectedDay.getFullYear()}</span>
            </h2>
          )}

          {(viewMode === 'month' ? !isCurrentMonth : !isToday_day) && (
            <button
              onClick={goToday}
              className="text-xs font-semibold text-[#0F2D52] border border-[#0F2D52]/30 rounded-lg px-3 py-1.5 hover:bg-[#0F2D52]/5 transition-colors"
            >
              Today
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* View toggle */}
          <div className="flex rounded-xl border border-slate-200 overflow-hidden text-xs font-semibold">
            <button
              onClick={() => setViewMode('month')}
              className={cn(
                'px-3 py-1.5 transition-colors',
                viewMode === 'month' ? 'bg-[#0F2D52] text-white' : 'bg-white text-slate-500 hover:bg-slate-50',
              )}
            >
              Month
            </button>
            <button
              onClick={() => setViewMode('day')}
              className={cn(
                'px-3 py-1.5 border-l border-slate-200 transition-colors',
                viewMode === 'day' ? 'bg-[#0F2D52] text-white' : 'bg-white text-slate-500 hover:bg-slate-50',
              )}
            >
              Day
            </button>
          </div>

          {isAdmin && (
          <div className="relative" ref={menuRef}>
            <button
              onClick={() => setCreateMenuOpen(v => !v)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#0F2D52] text-white text-sm font-semibold rounded-xl hover:bg-[#163e6b] transition-colors shadow-sm"
            >
              <Plus className="h-4 w-4" />
              Create
              <ChevronDown className="h-3.5 w-3.5 opacity-70" />
            </button>
            {createMenuOpen && (
              <div className="absolute right-0 top-full mt-1.5 w-44 bg-white rounded-xl shadow-xl border border-slate-100 py-1.5 z-20">
                <button
                  onClick={() => { openCreate('activity'); setCreateMenuOpen(false); }}
                  className="w-full text-left px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50 transition-colors flex items-center gap-2.5"
                >
                  <span className="w-2 h-2 rounded-full bg-[#1a73e8] flex-shrink-0" />
                  Activity
                </button>
                <button
                  onClick={() => { openCreate('task'); setCreateMenuOpen(false); }}
                  className="w-full text-left px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50 transition-colors flex items-center gap-2.5"
                >
                  <span className="w-3.5 h-3.5 rounded border-2 border-slate-300 flex-shrink-0" />
                  Task
                </button>
              </div>
            )}
          </div>
          )}
        </div>
      </div>

      {/* ── Day view ── */}
      {viewMode === 'day' && (() => {
        const dayActivities = activities.filter(a => activityOccursOn(a, selectedDay));
        const dayTasks      = calendarTasks.filter(t => calendarTaskOccursOn(t, selectedDay));
        const isSelectedToday = isSameDay(selectedDay, today);
        return (
          <div className="flex-1 overflow-y-auto min-h-0 mx-4 my-4 bg-white rounded-2xl shadow-sm flex flex-col">
            {/* Compact day header */}
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center gap-3">
              <div className={cn(
                'w-10 h-10 rounded-xl flex items-center justify-center text-base font-black flex-shrink-0',
                isSelectedToday ? 'bg-[#0F2D52] text-white' : 'bg-slate-100 text-slate-700',
              )}>
                {selectedDay.getDate()}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-bold text-slate-800 leading-tight">{DAY_NAMES[selectedDay.getDay()]}</div>
                <div className="text-xs text-slate-400 leading-tight">{MONTH_NAMES[selectedDay.getMonth()]} {selectedDay.getFullYear()}</div>
              </div>
              {isAdmin && (
                <button
                  onClick={() => openCreate('activity', selectedDay)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-[#0F2D52] text-xs font-semibold rounded-lg transition-colors border border-[#0F2D52]/20 hover:bg-[#0F2D52]/5 flex-shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" /> Add event
                </button>
              )}
            </div>

            {/* Event list */}
            <div className="px-4 py-3 flex flex-col gap-1 flex-1">
              {loading ? (
                <div className="flex justify-center py-10">
                  <div className="h-7 w-7 animate-spin rounded-full border-2 border-slate-100 border-t-[#0F2D52]" />
                </div>
              ) : dayActivities.length === 0 && (readOnly || dayTasks.length === 0) ? (
                <div className="flex flex-col items-center justify-center py-12 text-slate-400">
                  <CalendarIcon className="w-9 h-9 mb-2.5 opacity-20" />
                  <p className="text-sm font-semibold text-slate-500">No events on this day</p>
                  {isAdmin && (
                    <button
                      onClick={() => openCreate('activity', selectedDay)}
                      className="mt-2 text-xs font-semibold text-[#0F2D52] hover:underline"
                    >
                      + Add an event
                    </button>
                  )}
                </div>
              ) : (
                <>
                  {dayActivities.map(a => {
                    const color = a.tag_color ?? '#616161';
                    return (
                      <button
                        key={`a-${a.id}`}
                        onClick={isAdmin ? () => openEditActivity(a) : () => openViewActivity(a)}
                        style={{ borderLeftColor: color, backgroundColor: hexAlpha(color, 0.06) }}
                        className="border-l-[3px] rounded-lg px-3 py-[15px] text-left w-full hover:brightness-95 transition-all flex items-center gap-3 min-w-0"
                      >
                        <span
                          className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full flex-shrink-0"
                          style={{ color, backgroundColor: hexAlpha(color, 0.14) }}
                        >
                          {a.tag_name ?? 'Activity'}
                        </span>
                        <span className="text-sm font-semibold text-slate-800 flex-1 truncate">{a.title}</span>
                        {a.description && (
                          <span className="text-xs text-slate-400 truncate max-w-[200px] hidden sm:block">{a.description}</span>
                        )}
                        {a.recurrence_group_id && a.tag_name !== 'Birthday' && (
                          <span className="text-[11px] text-slate-400 flex-shrink-0">↻</span>
                        )}
                        {a.meeting_url && (
                          <Video className="w-3.5 h-3.5 text-blue-400 flex-shrink-0" />
                        )}
                      </button>
                    );
                  })}
                  {!readOnly && dayTasks.map(t => {
                    const color = PRIORITY_COLOR[t.priority] ?? '#94a3b8';
                    return (
                      <button
                        key={`t-${t.id}`}
                        onClick={() => openEditTask(t)}
                        style={{ borderLeftColor: color, backgroundColor: hexAlpha(color, 0.06) }}
                        className="border-l-[3px] rounded-lg px-3 py-[15px] text-left w-full hover:brightness-95 transition-all flex items-center gap-3 min-w-0"
                      >
                        <span
                          className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full flex-shrink-0"
                          style={{ color, backgroundColor: hexAlpha(color, 0.14) }}
                        >
                          Task
                        </span>
                        <span className="text-sm font-semibold text-slate-800 flex-1 truncate">
                          <span className="text-xs opacity-50 mr-1">✓</span>{t.title}
                        </span>
                        {t.description && (
                          <span className="text-xs text-slate-400 truncate max-w-[200px] hidden sm:block">{t.description}</span>
                        )}
                        <span
                          className="text-[10px] font-bold uppercase flex-shrink-0"
                          style={{ color }}
                        >
                          {t.priority}
                        </span>
                      </button>
                    );
                  })}
                </>
              )}
            </div>
          </div>
        );
      })()}

      {/* ── Month view ── */}
      {/* bg-slate-300 on the wrapper acts as the gap color between cells */}
      {viewMode === 'month' && <div className="flex-1 flex flex-col min-h-0 overflow-hidden mx-4 my-4 bg-slate-300 rounded-2xl shadow-sm">

        {/* Day-of-week header — weekend cols share the same bg as weekend cells */}
        <div className="grid grid-cols-7 gap-px">
          {DAY_NAMES.map((d, i) => {
            const isWknd = i === 0 || i === 6;
            return (
              <div
                key={d}
                className={cn(
                  'text-center text-[11px] font-bold uppercase tracking-widest py-3 border-b border-slate-300',
                  isWknd
                    ? 'bg-slate-50 text-slate-400'
                    : 'bg-white text-slate-500',
                  i === 0 && 'rounded-tl-2xl',
                  i === 6 && 'rounded-tr-2xl',
                )}
              >
                {d}
              </div>
            );
          })}
        </div>

        {/* Calendar grid */}
        {loading ? (
          <div className="flex-1 flex items-center justify-center bg-white rounded-b-2xl">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-100 border-t-[#0F2D52]" />
          </div>
        ) : (
          <div className="flex-1 grid grid-cols-7 grid-rows-6 gap-px">
            {calDays.map(({ date, inMonth }, idx) => {
              const isToday   = isSameDay(date, today);
              const isWeekend = idx % 7 === 0 || idx % 7 === 6;
              const isLastRow = idx >= 35;
              const col       = idx % 7;
              const dayActivities = activities.filter(a => activityOccursOn(a, date));
              const dayTasks      = calendarTasks.filter(t => calendarTaskOccursOn(t, date));
              const combined = [
                ...dayActivities.map(a => ({ type: 'activity' as const, item: a })),
                ...dayTasks.map(t => ({ type: 'task' as const, item: t })),
              ];
              const visible  = combined.slice(0, 3);
              const overflow = combined.length - 3;

              return (
                <div
                  key={date.toISOString()}
                  onClick={() => isAdmin ? openCreate('activity', date) : switchToDay(date)}
                  className={cn(
                    'relative flex flex-col pt-2 pb-1.5 px-1.5 group transition-colors duration-150',
                    // base cell bg — all nearly white, weekend just barely off
                    isToday
                      ? 'bg-blue-50'
                      : isWeekend
                        ? 'bg-slate-50'
                        : 'bg-white',
                    // out-of-month: same subtle off-white as weekend
                    !inMonth && 'bg-slate-50',
                    // rounded bottom corners for last row edges
                    isLastRow && col === 0 && 'rounded-bl-2xl',
                    isLastRow && col === 6 && 'rounded-br-2xl',
                    isAdmin ? 'cursor-pointer hover:bg-sky-50' : 'cursor-pointer hover:bg-slate-50/80',
                  )}
                >
                  {/* Date number — click to drill into day view */}
                  <div className="flex items-start justify-between mb-1.5">
                    <button
                      onClick={e => { e.stopPropagation(); switchToDay(date); }}
                      className={cn(
                        'text-sm flex items-center justify-center rounded-full transition-all leading-none flex-shrink-0',
                        isToday
                          ? 'w-7 h-7 bg-[#0F2D52] text-white font-bold shadow-sm hover:bg-[#163e6b]'
                          : inMonth
                            ? 'w-6 h-6 text-slate-700 font-semibold hover:bg-[#0F2D52]/10 hover:text-[#0F2D52]'
                            : 'w-6 h-6 text-slate-400 font-normal hover:bg-slate-200/60'
                      )}
                    >
                      {date.getDate()}
                    </button>
                    {isAdmin && inMonth && (
                      <span className="opacity-0 group-hover:opacity-100 transition-opacity text-[10px] text-slate-300 font-bold leading-none mt-0.5">
                        +
                      </span>
                    )}
                  </div>

                  {/* Events */}
                  <div className="flex flex-col gap-[3px] overflow-hidden">
                    {visible.map(entry => {
                      if (entry.type === 'activity') {
                        const a     = entry.item as SchoolActivity;
                        const color = a.tag_color ?? '#616161';
                        return (
                          <button
                            key={`a-${a.id}`}
                            onClick={e => { e.stopPropagation(); isAdmin ? openEditActivity(a) : openViewActivity(a); }}
                            style={{
                              borderLeftColor: color,
                              backgroundColor: hexAlpha(color, 0.1),
                              color,
                            }}
                            className="border-l-[3px] rounded-r-md text-[10px] font-semibold px-1.5 py-[3px] text-left w-full leading-tight hover:brightness-95 transition-all flex items-center gap-0.5 min-w-0"
                            title={a.title}
                          >
                            <span className="truncate flex-1">{a.title}</span>
                            {a.recurrence_group_id && a.tag_name !== 'Birthday' && (
                              <span className="flex-shrink-0 opacity-70 text-[9px]">↻</span>
                            )}
                          </button>
                        );
                      }
                      const t     = entry.item as SchoolCalendarTask;
                      const color = PRIORITY_COLOR[t.priority] ?? '#94a3b8';
                      return (
                        <button
                          key={`t-${t.id}`}
                          onClick={e => { e.stopPropagation(); openEditTask(t); }}
                          style={{
                            borderLeftColor: color,
                            backgroundColor: hexAlpha(color, 0.08),
                            color,
                          }}
                          className="border-l-[3px] rounded-r-md text-[10px] font-medium px-1.5 py-[3px] text-left w-full leading-tight hover:brightness-95 transition-all flex items-center gap-1 min-w-0 truncate"
                          title={t.title}
                        >
                          <span className="text-[9px] flex-shrink-0 opacity-80">✓</span>
                          <span className="truncate">{t.title}</span>
                        </button>
                      );
                    })}
                    {overflow > 0 && (
                      <button
                        onClick={e => { e.stopPropagation(); switchToDay(date); }}
                        className="text-[10px] text-[#0F2D52] font-semibold pl-1.5 leading-tight hover:underline text-left"
                      >
                        +{overflow} more
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>}

      {/* ── Categories / Tag Management ── */}
      {tags.length > 0 && (
        <div className="px-6 pb-5 border-t border-slate-100 pt-4">
          <div className="flex items-center gap-3 mb-3">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Categories</span>
            {isAdmin && (
              <button
                onClick={() => { setManageTagsOpen(v => !v); setEditingTagId(null); }}
                className={cn(
                  'inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg border transition-colors',
                  manageTagsOpen
                    ? 'bg-[#0F2D52]/10 text-[#0F2D52] border-[#0F2D52]/30 hover:bg-[#0F2D52]/20'
                    : 'bg-white text-slate-500 border-slate-200 hover:border-[#0F2D52]/40 hover:text-[#0F2D52]',
                )}
              >
                {manageTagsOpen ? <><X className="w-3 h-3" /> Cancel</> : <><Pencil className="w-3 h-3" /> Manage</>}
              </button>
            )}
          </div>

          {!manageTagsOpen ? (
            /* View mode: pill chips */
            <div className="flex flex-wrap gap-2">
              {tags.map(tag => (
                <span
                  key={tag.id}
                  style={{ backgroundColor: hexAlpha(tag.color, 0.12), color: tag.color, borderColor: hexAlpha(tag.color, 0.3) }}
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full border"
                >
                  <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: tag.color }} />
                  {tag.name}
                </span>
              ))}
            </div>
          ) : (
            /* Manage mode: compact grid */
            <div className="grid grid-cols-3 gap-1.5">
              {tags.map(tag => {
                const inUse = activities.some(a => a.tag_id === tag.id);

                return (
                  <div
                    key={tag.id}
                    className="flex items-center gap-2 px-3 py-2 bg-white rounded-xl border border-slate-100 hover:border-slate-200 hover:shadow-sm transition-all"
                  >

                    <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: tag.color }} />
                    <span className="flex-1 text-xs font-semibold text-slate-700 truncate">{tag.name}</span>
                    {tag.is_system ? (
                      <div className="flex items-center gap-0.5 flex-shrink-0">
                        <Lock className="w-3 h-3 text-slate-300" aria-label="System category" />
                        <button
                          onClick={() => { setEditingTagId(tag.id); setEditVisibleTo(tag.visible_to ?? []); setEditTagModalOpen(true); }}
                          className="p-1 rounded-md text-slate-400 hover:text-[#0F2D52] hover:bg-slate-100 transition-colors"
                          title="Edit audience"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-0.5 flex-shrink-0">
                        <button
                          onClick={() => { setEditingTagId(tag.id); setEditName(tag.name); setEditColor(tag.color); setEditVisibleTo(tag.visible_to ?? []); setEditTagModalOpen(true); }}
                          className="p-1 rounded-md text-slate-400 hover:text-[#0F2D52] hover:bg-slate-100 transition-colors"
                          title="Edit"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        <button
                          disabled={inUse}
                          onClick={() => { if (!inUse) setDeleteTagId(tag.id); }}
                          className={cn(
                            'p-1 rounded-md transition-colors',
                            inUse
                              ? 'text-slate-200 cursor-not-allowed'
                              : 'text-slate-400 hover:text-red-500 hover:bg-red-50',
                          )}
                          title={inUse ? 'Remove from all events first' : 'Delete'}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
              {/* Add new tag card */}
              <button
                onClick={() => { setNewTagName(''); setNewTagColor(COLOR_SWATCHES[0]); setNewTagVisibleTo([]); setAddTagModalOpen(true); }}
                className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border-2 border-dashed border-slate-200 text-slate-400 hover:border-[#0F2D52]/40 hover:text-[#0F2D52] transition-colors text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                Add tag
              </button>
            </div>
          )}
        </div>
      )}

      {/* ── Delete tag confirmation ── */}
      {deleteTagId && (() => {
        const tag = tags.find(t => t.id === deleteTagId);
        return (
          <Dialog open onOpenChange={v => { if (!v && !deletingTag) setDeleteTagId(null); }}>
            <DialogContent className="max-w-sm rounded-2xl p-0 overflow-hidden border-0 shadow-2xl">
              <div className="h-1 bg-red-500" />
              <div className="px-5 pt-4 pb-5 space-y-3">
                <DialogHeader>
                  <DialogTitle className="text-base font-bold text-slate-900">Delete category?</DialogTitle>
                </DialogHeader>
                <p className="text-sm text-slate-500">
                  <span className="font-semibold text-slate-700">"{tag?.name}"</span> will be permanently deleted. This cannot be undone.
                </p>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    disabled={deletingTag}
                    onClick={() => setDeleteTagId(null)}
                    className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    disabled={deletingTag}
                    onClick={async () => {
                      setDeletingTag(true);
                      try {
                        await deleteActivityTag(deleteTagId);
                        setTags(prev => prev.filter(t => t.id !== deleteTagId));
                        setDeleteTagId(null);
                      } finally {
                        setDeletingTag(false);
                      }
                    }}
                    className="flex items-center gap-1 px-4 py-1.5 bg-red-500 text-white text-xs font-semibold rounded-lg hover:bg-red-600 transition-colors disabled:opacity-50"
                  >
                    <Trash2 className="w-3 h-3" /> {deletingTag ? 'Deleting…' : 'Delete'}
                  </button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        );
      })()}

      {/* ── Activity detail modal (read-only: parent / teacher / vendor) ── */}
      {viewActivity && (() => {
        const a = viewActivity;
        const color = a.tag_color ?? '#616161';
        const fmt = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
        const fmtTime = (t: string) => { const [h, m] = t.split(':').map(Number); const ampm = h >= 12 ? 'PM' : 'AM'; return `${((h % 12) || 12)}:${String(m).padStart(2, '0')} ${ampm}`; };
        const dateStr = a.is_all_day
          ? (a.end_date && a.end_date !== a.start_date ? `${fmt(a.start_date)} – ${fmt(a.end_date)}` : fmt(a.start_date))
          : fmt(a.start_date);
        const timeStr = a.is_all_day ? 'All day' : [a.start_time && fmtTime(a.start_time), a.end_time && fmtTime(a.end_time)].filter(Boolean).join(' – ');
        return (
          <Dialog open onOpenChange={v => { if (!v) setViewActivity(null); }}>
            <DialogContent className="max-w-sm rounded-2xl p-0 overflow-hidden border-0 shadow-2xl">
              <div style={{ backgroundColor: color, height: 4 }} />
              <div className="px-5 pt-4 pb-5 space-y-3">
                <DialogHeader>
                  <div className="flex items-start gap-2">
                    {a.tag_name && (
                      <span
                        className="mt-0.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0"
                        style={{ backgroundColor: hexAlpha(color, 0.12), color }}
                      >
                        <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: color }} />
                        {a.tag_name}
                      </span>
                    )}
                  </div>
                  <DialogTitle className="text-base font-bold text-slate-900 leading-snug mt-1">{a.title}</DialogTitle>
                </DialogHeader>

                <div className="space-y-2 text-sm text-slate-600">
                  <div className="flex items-center gap-2">
                    <CalendarIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>{dateStr}</span>
                  </div>
                  {timeStr && (
                    <div className="flex items-center gap-2">
                      <svg className="w-3.5 h-3.5 text-slate-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6l4 2"/></svg>
                      <span>{timeStr}</span>
                    </div>
                  )}
                  {a.location && (
                    <div className="flex items-center gap-2">
                      <svg className="w-3.5 h-3.5 text-slate-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"/><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
                      <span>{a.location}</span>
                    </div>
                  )}
                  {a.meeting_url && (
                    <div className="flex items-center gap-2">
                      <Video className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <a href={a.meeting_url} target="_blank" rel="noreferrer" className="text-[#0F2D52] font-medium hover:underline truncate">
                        Join meeting
                      </a>
                    </div>
                  )}
                  {a.recurrence_group_id && a.tag_name !== 'Birthday' && (
                    <div className="flex items-center gap-2 text-slate-400 text-xs">
                      <span>↻</span><span>Recurring event</span>
                    </div>
                  )}
                </div>

                {a.description && (
                  <>
                    <div className="border-t border-slate-100" />
                    <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">{a.description}</p>
                  </>
                )}

                <div className="flex justify-end pt-1">
                  <button
                    onClick={() => setViewActivity(null)}
                    className="px-4 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                  >
                    Close
                  </button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        );
      })()}

      {/* ── Add tag modal ── */}
      <Dialog open={addTagModalOpen} onOpenChange={v => { if (!v) setAddTagModalOpen(false); }}>
        <DialogContent className="max-w-sm rounded-2xl p-0 overflow-hidden border-0 shadow-2xl">
          <div style={{ backgroundColor: newTagColor, height: 4 }} />
          <div className="px-5 pt-4 pb-5 space-y-4">
            <DialogHeader>
              <DialogTitle className="text-base font-bold text-slate-900">New Category</DialogTitle>
            </DialogHeader>

            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: newTagColor }} />
              <input
                value={newTagName}
                onChange={e => setNewTagName(e.target.value)}
                autoFocus
                placeholder="Category name"
                className="flex-1 text-sm font-medium border-b border-slate-200 focus:border-[#0F2D52] bg-transparent outline-none text-slate-800 pb-0.5 placeholder:text-slate-300"
                onKeyDown={e => e.key === 'Enter' && !savingNewTag && newTagName.trim() && document.getElementById('add-tag-save-btn')?.click()}
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {COLOR_SWATCHES.map(c => (
                <button
                  key={c}
                  onClick={() => setNewTagColor(c)}
                  style={{ backgroundColor: c }}
                  className={cn(
                    'w-6 h-6 rounded-full transition-all',
                    c === newTagColor ? 'ring-2 ring-offset-1 ring-slate-500 scale-110' : 'hover:scale-110 opacity-70 hover:opacity-100',
                  )}
                />
              ))}
            </div>

            <div className="border-t border-slate-100" />

            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Visible to</p>
              <div className="flex gap-4">
                {(['parent', 'teacher', 'vendor'] as const).map(role => (
                  <label key={role} className="flex items-center gap-1.5 text-sm text-slate-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={newTagVisibleTo.includes(role)}
                      onChange={e => setNewTagVisibleTo(prev => e.target.checked ? [...prev, role] : prev.filter(v => v !== role))}
                      className="w-3.5 h-3.5 rounded accent-[#0F2D52]"
                    />
                    {role === 'parent' ? 'Parents' : role === 'teacher' ? 'Teachers' : 'Vendors'}
                  </label>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                onClick={() => setAddTagModalOpen(false)}
                className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                id="add-tag-save-btn"
                disabled={savingNewTag || !newTagName.trim()}
                onClick={async () => {
                  if (!newTagName.trim() || !schoolId) return;
                  setSavingNewTag(true);
                  try {
                    const created = await createActivityTag({ school_id: schoolId, name: newTagName.trim(), color: newTagColor, visible_to: newTagVisibleTo });
                    setTags(prev => [...prev, created]);
                    setAddTagModalOpen(false);
                  } finally {
                    setSavingNewTag(false);
                  }
                }}
                className="flex items-center gap-1 px-4 py-1.5 bg-[#0F2D52] text-white text-xs font-semibold rounded-lg hover:bg-[#163e6b] transition-colors disabled:opacity-50"
              >
                <Check className="w-3 h-3" /> {savingNewTag ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Tag edit modal ── */}
      {(() => {
        const editingTag = tags.find(t => t.id === editingTagId) ?? null;
        return (
          <Dialog
            open={editTagModalOpen}
            onOpenChange={v => { if (!v) { setEditTagModalOpen(false); setEditingTagId(null); } }}
          >
            <DialogContent className="max-w-sm rounded-2xl p-0 overflow-hidden border-0 shadow-2xl">
              {editingTag && (
                <>
                  <div style={{ backgroundColor: editingTag.color, height: 4 }} />
                  <div className="px-5 pt-4 pb-5 space-y-4">
                    <DialogHeader>
                      <DialogTitle className="text-base font-bold text-slate-900">Edit Category</DialogTitle>
                    </DialogHeader>

                    {!editingTag.is_system ? (
                      <>
                        <div className="flex items-center gap-2">
                          <span className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: editColor }} />
                          <input
                            value={editName}
                            onChange={e => setEditName(e.target.value)}
                            autoFocus
                            className="flex-1 text-sm font-medium border-b border-slate-200 focus:border-[#0F2D52] bg-transparent outline-none text-slate-800 pb-0.5"
                          />
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {COLOR_SWATCHES.map(c => (
                            <button
                              key={c}
                              onClick={() => setEditColor(c)}
                              style={{ backgroundColor: c }}
                              className={cn(
                                'w-6 h-6 rounded-full transition-all',
                                c === editColor ? 'ring-2 ring-offset-1 ring-slate-500 scale-110' : 'hover:scale-110 opacity-70 hover:opacity-100',
                              )}
                            />
                          ))}
                        </div>
                        <div className="border-t border-slate-100" />
                      </>
                    ) : (
                      <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                        <span className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: editingTag.color }} />
                        <span className="text-sm font-semibold text-slate-800">{editingTag.name}</span>
                        <span className="text-xs text-slate-400 ml-1">(system — name &amp; color locked)</span>
                      </div>
                    )}

                    <div className="space-y-2">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Visible to</p>
                      <div className="flex gap-4">
                        {(['parent', 'teacher', 'vendor'] as const).map(role => (
                          <label key={role} className="flex items-center gap-1.5 text-sm text-slate-700 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={editVisibleTo.includes(role)}
                              onChange={e => setEditVisibleTo(prev => e.target.checked ? [...prev, role] : prev.filter(v => v !== role))}
                              className="w-3.5 h-3.5 rounded accent-[#0F2D52]"
                            />
                            {role === 'parent' ? 'Parents' : role === 'teacher' ? 'Teachers' : 'Vendors'}
                          </label>
                        ))}
                      </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        onClick={() => { setEditTagModalOpen(false); setEditingTagId(null); }}
                        className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                      >
                        Cancel
                      </button>
                      <button
                        disabled={savingTag || (!editingTag.is_system && !editName.trim())}
                        onClick={async () => {
                          if (!editingTag.is_system && !editName.trim()) return;
                          setSavingTag(true);
                          try {
                            const updateBody = editingTag.is_system
                              ? { visible_to: editVisibleTo }
                              : { name: editName.trim(), color: editColor, visible_to: editVisibleTo };
                            await updateActivityTag(editingTag.id, updateBody);
                            setTags(prev => prev.map(t => t.id === editingTag.id
                              ? { ...t, ...(editingTag.is_system ? {} : { name: editName.trim(), color: editColor }), visible_to: editVisibleTo }
                              : t
                            ));
                            setEditTagModalOpen(false);
                            setEditingTagId(null);
                          } finally {
                            setSavingTag(false);
                          }
                        }}
                        className="flex items-center gap-1 px-4 py-1.5 bg-[#0F2D52] text-white text-xs font-semibold rounded-lg hover:bg-[#163e6b] transition-colors disabled:opacity-50"
                      >
                        <Check className="w-3 h-3" /> {savingTag ? 'Saving…' : 'Save'}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </DialogContent>
          </Dialog>
        );
      })()}

      <ActivityDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        schoolId={schoolId ?? ''}
        tags={tags}
        onTagsChange={setTags}
        defaultDate={defaultDate}
        defaultTab={createTab}
        editActivity={editActivity}
        editCalendarTask={editCalendarTask}
        onActivityCreated={a => setActivities(prev => [...prev, a])}
        onActivityUpdated={a => setActivities(prev => prev.map(x => x.id === a.id ? a : x))}
        onActivityDeleted={id => setActivities(prev => prev.filter(x => x.id !== id))}
        onReloadActivities={fetchData}
        onCalendarTaskCreated={t => setCalendarTasks(prev => [...prev, t])}
        onCalendarTaskUpdated={t => setCalendarTasks(prev => prev.map(x => x.id === t.id ? t : x))}
        onCalendarTaskDeleted={id => setCalendarTasks(prev => prev.filter(x => x.id !== id))}
      />
    </div>
  );
}
