import { useState, useEffect, useCallback, useRef } from 'react';
import { ChevronLeft, ChevronRight, Plus, ChevronDown } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useUserContext } from '../../contexts/UserContext';
import { ActivityDialog } from '../../components/admin/ActivityDialog';
import {
  ActivityTag, SchoolActivity, SchoolCalendarTask,
  fetchActivityTags, fetchSchoolActivities, fetchCalendarTasks,
} from '../../services/api/schoolActivities';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const PRIORITY_COLOR: Record<string, string> = {
  critical: '#ef4444',
  high: '#f97316',
  medium: '#eab308',
  low: '#3b82f6',
  none: '#94a3b8',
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
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function activityOccursOn(activity: SchoolActivity, day: Date): boolean {
  const start = toLocalDate(activity.start_date);
  const end = activity.end_date ? toLocalDate(activity.end_date) : start;
  const dayTime = day.getTime();
  return dayTime >= start.getTime() && dayTime <= end.getTime();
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
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setCreateMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [createMenuOpen]);

  const goBack = () => { if (month === 0) { setMonth(11); setYear(y => y - 1); } else setMonth(m => m - 1); };
  const goForward = () => { if (month === 11) { setMonth(0); setYear(y => y + 1); } else setMonth(m => m + 1); };
  const goToday = () => { setYear(today.getFullYear()); setMonth(today.getMonth()); };

  const calDays = getCalendarDays(year, month);

  function openCreate(tab: 'activity' | 'task', date?: Date) {
    setEditActivity(null);
    setEditCalendarTask(null);
    setCreateTab(tab);
    setDefaultDate(date ? dateToStr(date) : undefined);
    setDialogOpen(true);
  }

  function openEditActivity(activity: SchoolActivity) {
    setEditActivity(activity);
    setEditCalendarTask(null);
    setDefaultDate(undefined);
    setDialogOpen(true);
  }

  function openEditTask(task: SchoolCalendarTask) {
    setEditCalendarTask(task);
    setEditActivity(null);
    setDefaultDate(undefined);
    setDialogOpen(true);
  }

  const isCurrentMonth = year === today.getFullYear() && month === today.getMonth();

  return (
    <div className="flex flex-col h-full bg-white min-h-0">
      {/* ── Top bar ── */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
        <div className="flex items-center gap-4">
          {/* Month nav */}
          <div className="flex items-center gap-1">
            <button
              onClick={goBack}
              className="w-8 h-8 flex items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={goForward}
              className="w-8 h-8 flex items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <h2 className="text-lg font-semibold text-slate-800 tracking-tight">
            {MONTH_NAMES[month]} <span className="text-slate-400 font-normal">{year}</span>
          </h2>

          {!isCurrentMonth && (
            <button
              onClick={goToday}
              className="text-xs font-semibold text-[#0F2D52] border border-[#0F2D52]/25 rounded-lg px-3 py-1 hover:bg-[#0F2D52]/5 transition-colors"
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
              <div className="absolute right-0 top-full mt-1.5 w-40 bg-white rounded-xl shadow-xl border border-slate-100 py-1.5 z-20">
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
                  <span className="text-slate-400 text-xs flex-shrink-0 font-bold">✓</span>
                  Task
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── Calendar ── */}
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        {/* Day headers */}
        <div className="grid grid-cols-7 border-b border-slate-100">
          {DAY_NAMES.map((d, i) => (
            <div
              key={d}
              className={cn(
                'text-center text-[11px] font-semibold uppercase tracking-widest py-2.5',
                i === 0 || i === 6 ? 'text-slate-400' : 'text-slate-500'
              )}
            >
              {d}
            </div>
          ))}
        </div>

        {/* Calendar grid */}
        {loading ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-[#0F2D52]" />
          </div>
        ) : (
          <div className="flex-1 grid grid-cols-7 grid-rows-6 divide-x divide-y divide-slate-100 border-b border-slate-100">
            {calDays.map(({ date, inMonth }, idx) => {
              const isToday = isSameDay(date, today);
              const isWeekend = idx % 7 === 0 || idx % 7 === 6;
              const dayActivities = activities.filter(a => activityOccursOn(a, date));
              const dayTasks = calendarTasks.filter(t => calendarTaskOccursOn(t, date));
              const combined = [
                ...dayActivities.map(a => ({ type: 'activity' as const, item: a })),
                ...dayTasks.map(t => ({ type: 'task' as const, item: t })),
              ];
              const visible = combined.slice(0, 3);
              const overflow = combined.length - 3;

              return (
                <div
                  key={date.toISOString()}
                  onClick={() => isAdmin && openCreate('activity', date)}
                  className={cn(
                    'relative flex flex-col pt-1.5 pb-1 px-1 group transition-colors min-h-[90px]',
                    isWeekend ? 'bg-slate-50/60' : 'bg-white',
                    !inMonth && 'opacity-40',
                    isAdmin && 'cursor-pointer hover:bg-blue-50/50',
                  )}
                >
                  {/* Date number */}
                  <div className="flex items-center justify-between mb-1 px-0.5">
                    <span
                      className={cn(
                        'text-xs font-semibold w-6 h-6 flex items-center justify-center rounded-full transition-colors flex-shrink-0',
                        isToday
                          ? 'bg-[#0F2D52] text-white'
                          : 'text-slate-600 group-hover:bg-slate-100'
                      )}
                    >
                      {date.getDate()}
                    </span>
                    {/* Add hint on hover */}
                    {isAdmin && (
                      <span className="opacity-0 group-hover:opacity-100 transition-opacity text-[9px] text-slate-400 font-medium pr-0.5">
                        +
                      </span>
                    )}
                  </div>

                  {/* Events */}
                  <div className="flex flex-col gap-0.5 overflow-hidden">
                    {visible.map(entry => {
                      if (entry.type === 'activity') {
                        const activity = entry.item as SchoolActivity;
                        return (
                          <button
                            key={`a-${activity.id}`}
                            onClick={e => { e.stopPropagation(); openEditActivity(activity); }}
                            style={{ backgroundColor: activity.tag_color ?? '#616161' }}
                            className="text-[10px] font-semibold rounded-sm px-1.5 py-0.5 text-left w-full leading-tight text-white hover:opacity-85 transition-opacity flex items-center gap-0.5 min-w-0"
                            title={activity.title}
                          >
                            <span className="truncate flex-1">{activity.title}</span>
                            {activity.recurrence_group_id && activity.tag_name !== 'Birthday' && (
                              <span className="flex-shrink-0 opacity-80 text-[9px]">↻</span>
                            )}
                          </button>
                        );
                      }
                      const task = entry.item as SchoolCalendarTask;
                      return (
                        <button
                          key={`t-${task.id}`}
                          onClick={e => { e.stopPropagation(); openEditTask(task); }}
                          style={{ borderLeftColor: PRIORITY_COLOR[task.priority] ?? '#94a3b8' }}
                          className="text-[10px] font-medium rounded-sm border-l-2 px-1.5 py-0.5 text-slate-600 truncate w-full text-left bg-white hover:bg-slate-50 transition-colors leading-tight border border-slate-200"
                          title={task.title}
                        >
                          ✓ {task.title}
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

      {/* ── Legend ── */}
      {tags.length > 0 && (
        <div className="px-6 py-3 border-t border-slate-100 flex flex-wrap gap-x-4 gap-y-1">
          {tags.map(tag => (
            <span key={tag.id} className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
              <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: tag.color }} />
              {tag.name}
            </span>
          ))}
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
