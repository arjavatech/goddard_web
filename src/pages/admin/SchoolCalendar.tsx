import { useState, useEffect, useCallback, useRef } from 'react';
import { ChevronLeft, ChevronRight, Plus, ChevronDown, Pencil, Trash2, Lock, Check, X } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useUserContext } from '../../contexts/UserContext';
import { ActivityDialog } from '../../components/admin/ActivityDialog';
import {
  ActivityTag, SchoolActivity, SchoolCalendarTask,
  fetchActivityTags, fetchSchoolActivities, fetchCalendarTasks,
  updateActivityTag, deleteActivityTag, COLOR_SWATCHES,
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
  return day.getTime() >= start.getTime() && day.getTime() <= end.getTime();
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

export function SchoolCalendar() {
  const { userData } = useUserContext();
  const schoolId = userData?.schoolId ?? null;
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());

  const [activities, setActivities] = useState<SchoolActivity[]>([]);
  const [tags, setTags] = useState<ActivityTag[]>([]);
  const [calendarTasks, setCalendarTasks] = useState<SchoolCalendarTask[]>([]);
  const [loading, setLoading] = useState(true);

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

  const [showMonthPicker, setShowMonthPicker] = useState(false);
  const [showYearPicker,  setShowYearPicker]  = useState(false);
  const pickerRef  = useRef<HTMLDivElement>(null);
  const yearListRef = useRef<HTMLDivElement>(null);

  const isAdmin = userData?.role?.toLowerCase() === 'admin'
    || userData?.role?.toLowerCase() === 'superadmin'
    || userData?.role?.toLowerCase() === 'owner';

  const fetchData = useCallback(async () => {
    if (!schoolId) return;
    try {
      const [acts, tgs, tasks] = await Promise.all([
        fetchSchoolActivities(schoolId),
        fetchActivityTags(schoolId),
        fetchCalendarTasks(schoolId),
      ]);
      setActivities(acts);
      setTags(tgs);
      setCalendarTasks(tasks);
    } finally {
      setLoading(false);
    }
  }, [schoolId]);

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

  const goBack    = () => { if (month === 0) { setMonth(11); setYear(y => y - 1); } else setMonth(m => m - 1); };
  const goForward = () => { if (month === 11) { setMonth(0); setYear(y => y + 1); } else setMonth(m => m + 1); };
  const goToday   = () => { setYear(today.getFullYear()); setMonth(today.getMonth()); };

  const calDays = getCalendarDays(year, month);
  const isCurrentMonth = year === today.getFullYear() && month === today.getMonth();

  function openCreate(tab: 'activity' | 'task', date?: Date) {
    setEditActivity(null); setEditCalendarTask(null);
    setCreateTab(tab);
    setDefaultDate(date ? dateToStr(date) : undefined);
    setDialogOpen(true);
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

          {/* Month + Year pickers */}
          <div className="relative flex items-center gap-1" ref={pickerRef}>
            {/* Month button */}
            <button
              onClick={() => { setShowMonthPicker(v => !v); setShowYearPicker(false); }}
              className="text-xl font-bold text-slate-800 tracking-tight hover:text-[#0F2D52] transition-colors px-1 rounded-lg hover:bg-slate-100"
            >
              {MONTH_NAMES[month]}
            </button>
            {/* Year button */}
            <button
              onClick={() => { setShowYearPicker(v => !v); setShowMonthPicker(false); }}
              className="text-lg font-normal text-slate-400 hover:text-[#0F2D52] transition-colors px-1 rounded-lg hover:bg-slate-100"
            >
              {year}
            </button>

            {/* Month picker dropdown */}
            {showMonthPicker && (
              <div className="absolute left-0 top-full mt-2 bg-white rounded-xl shadow-xl border border-slate-100 p-2 z-30 w-56">
                <div className="grid grid-cols-3 gap-1">
                  {MONTH_NAMES.map((name, i) => (
                    <button
                      key={i}
                      onClick={() => { setMonth(i); setShowMonthPicker(false); }}
                      className={cn(
                        'py-1.5 text-sm font-medium rounded-lg transition-colors',
                        i === month
                          ? 'bg-[#0F2D52] text-white'
                          : 'text-slate-600 hover:bg-slate-100',
                      )}
                    >
                      {name.slice(0, 3)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Year picker dropdown */}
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
                        y === year
                          ? 'bg-[#0F2D52] text-white'
                          : 'text-slate-600 hover:bg-slate-100',
                      )}
                    >
                      {y}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {!isCurrentMonth && (
            <button
              onClick={goToday}
              className="text-xs font-semibold text-[#0F2D52] border border-[#0F2D52]/30 rounded-lg px-3 py-1.5 hover:bg-[#0F2D52]/5 transition-colors"
            >
              Today
            </button>
          )}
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

      {/* ── Calendar ── */}
      {/* bg-slate-200/70 on the wrapper acts as the gap color between cells */}
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden mx-4 my-4 bg-slate-300 rounded-2xl shadow-sm">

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
                  onClick={() => isAdmin && openCreate('activity', date)}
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
                    isAdmin && 'cursor-pointer hover:bg-sky-50',
                  )}
                >
                  {/* Date number */}
                  <div className="flex items-start justify-between mb-1.5">
                    <span
                      className={cn(
                        'text-sm flex items-center justify-center rounded-full transition-all leading-none flex-shrink-0',
                        isToday
                          ? 'w-7 h-7 bg-[#0F2D52] text-white font-bold shadow-sm'
                          : inMonth
                            ? 'w-6 h-6 text-slate-700 font-semibold group-hover:bg-white/80'
                            : 'w-6 h-6 text-slate-400 font-normal'
                      )}
                    >
                      {date.getDate()}
                    </span>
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
                            onClick={e => { e.stopPropagation(); openEditActivity(a); }}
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
                      <span className="text-[10px] text-slate-400 font-semibold pl-1.5 leading-tight">
                        +{overflow} more
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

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
                    ? 'bg-[#0F2D52] text-white border-[#0F2D52]'
                    : 'bg-white text-slate-500 border-slate-200 hover:border-[#0F2D52]/40 hover:text-[#0F2D52]',
                )}
              >
                {manageTagsOpen ? <><X className="w-3 h-3" /> Done</> : <><Pencil className="w-3 h-3" /> Manage</>}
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
                const isEditing = editingTagId === tag.id;

                if (isEditing) {
                  return (
                    <div key={tag.id} className="col-span-3 flex flex-col gap-2 p-3 bg-white rounded-xl border border-[#0F2D52]/20 shadow-sm">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: editColor }} />
                        <input
                          value={editName}
                          onChange={e => setEditName(e.target.value)}
                          className="flex-1 text-sm font-medium bg-transparent outline-none border-b border-slate-200 focus:border-[#0F2D52] text-slate-800 pb-0.5"
                          autoFocus
                        />
                        <button
                          onClick={async () => {
                            if (!editName.trim()) return;
                            await updateActivityTag(tag.id, { name: editName.trim(), color: editColor });
                            setTags(prev => prev.map(t => t.id === tag.id ? { ...t, name: editName.trim(), color: editColor } : t));
                            setEditingTagId(null);
                          }}
                          className="flex items-center gap-1 px-2.5 py-1 bg-[#0F2D52] text-white text-xs font-semibold rounded-lg hover:bg-[#163e6b] transition-colors flex-shrink-0"
                        >
                          <Check className="w-3 h-3" /> Save
                        </button>
                        <button
                          onClick={() => setEditingTagId(null)}
                          className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 transition-colors flex-shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1.5 pl-4">
                        {COLOR_SWATCHES.map(c => (
                          <button
                            key={c}
                            onClick={() => setEditColor(c)}
                            style={{ backgroundColor: c }}
                            className={cn(
                              'w-5 h-5 rounded-full transition-all',
                              c === editColor ? 'ring-2 ring-offset-1 ring-slate-500 scale-110' : 'hover:scale-110 opacity-70 hover:opacity-100',
                            )}
                          />
                        ))}
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={tag.id}
                    className="flex items-center gap-2 px-3 py-2 bg-white rounded-xl border border-slate-100 hover:border-slate-200 hover:shadow-sm transition-all"
                  >
                    <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: tag.color }} />
                    <span className="flex-1 text-xs font-semibold text-slate-700 truncate">{tag.name}</span>
                    {tag.is_system ? (
                      <Lock className="w-3 h-3 text-slate-300 flex-shrink-0" title="System category" />
                    ) : (
                      <div className="flex items-center gap-0.5 flex-shrink-0">
                        <button
                          onClick={() => { setEditingTagId(tag.id); setEditName(tag.name); setEditColor(tag.color); }}
                          className="p-1 rounded-md text-slate-400 hover:text-[#0F2D52] hover:bg-slate-100 transition-colors"
                          title="Edit"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        <button
                          disabled={inUse}
                          onClick={async () => {
                            if (inUse) return;
                            await deleteActivityTag(tag.id);
                            setTags(prev => prev.filter(t => t.id !== tag.id));
                          }}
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
            </div>
          )}
        </div>
      )}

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
