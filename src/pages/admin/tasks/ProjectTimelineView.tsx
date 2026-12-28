import { useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Calendar } from 'lucide-react';
import { cn } from '../../../lib/utils';
import type { TaskItem } from '../../../services/api/tasks';

const PRIORITY_PILL: Record<string, string> = {
  urgent: 'bg-red-500 text-white',
  high:   'bg-orange-400 text-white',
  medium: 'bg-yellow-400 text-slate-800',
  low:    'bg-slate-200 text-slate-600',
};

const DAY_WIDTH = 38;

function avatarColor(name: string): string {
  const colors = ['bg-blue-500','bg-indigo-500','bg-purple-500','bg-pink-500','bg-teal-500','bg-green-500','bg-orange-500','bg-red-500'];
  let h = 0;
  for (let i = 0; i < name.length; i++) h = name.charCodeAt(i) + ((h << 5) - h);
  return colors[Math.abs(h) % colors.length];
}

function initials(name: string): string {
  return name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
}

interface Props {
  tasks: TaskItem[];
  onTaskClick: (taskId: string) => void;
}

export function ProjectTimelineView({ tasks, onTaskClick }: Props) {
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth()); // 0-indexed
  const scrollRef = useRef<HTMLDivElement>(null);

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  const goToToday = () => {
    setYear(today.getFullYear());
    setMonth(today.getMonth());
  };

  const prevMonth = () => {
    if (month === 0) { setYear(y => y - 1); setMonth(11); }
    else setMonth(m => m - 1);
  };

  const nextMonth = () => {
    if (month === 11) { setYear(y => y + 1); setMonth(0); }
    else setMonth(m => m + 1);
  };

  const monthLabel = new Date(year, month, 1).toLocaleString('en-US', { month: 'long', year: 'numeric' });

  // Group tasks by assignee
  const { groups, unassigned } = useMemo(() => {
    const map = new Map<string, TaskItem[]>();
    const noAssignee: TaskItem[] = [];

    for (const t of tasks) {
      if (t.assignedToName) {
        const existing = map.get(t.assignedToName) ?? [];
        map.set(t.assignedToName, [...existing, t]);
      } else {
        noAssignee.push(t);
      }
    }

    const sorted = [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
    return { groups: sorted, unassigned: noAssignee };
  }, [tasks]);

  const tasksForDay = (taskList: TaskItem[], day: number): TaskItem[] => {
    return taskList.filter(t => {
      if (!t.dueDate) return false;
      const d = new Date(t.dueDate);
      return d.getFullYear() === year && d.getMonth() === month && d.getDate() === day;
    });
  };

  const isToday = (day: number) =>
    today.getFullYear() === year && today.getMonth() === month && today.getDate() === day;

  const isWeekend = (day: number) => {
    const dow = new Date(year, month, day).getDay();
    return dow === 0 || dow === 6;
  };

  const LEFT_COL = 160;

  return (
    <div className="flex flex-col h-full bg-white">
      {/* Timeline header controls */}
      <div className="flex items-center justify-between px-6 py-3 border-b border-slate-200 flex-shrink-0">
        <div className="flex items-center gap-2">
          <button onClick={prevMonth} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 transition-all">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-sm font-semibold text-slate-800 w-40 text-center">{monthLabel}</span>
          <button onClick={nextMonth} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 transition-all">
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
        <button
          onClick={goToToday}
          className="flex items-center gap-1.5 text-xs font-medium text-[#0F2D52] border border-[#0F2D52]/30 px-3 py-1.5 rounded-lg hover:bg-[#EFF5FB] transition-all"
        >
          <Calendar className="w-3.5 h-3.5" />
          Today
        </button>
      </div>

      {/* Grid */}
      <div className="flex-1 overflow-auto" ref={scrollRef}>
        {/* Sticky day header row */}
        <div className="sticky top-0 z-10 flex bg-white border-b border-slate-200">
          {/* left col spacer */}
          <div className="flex-shrink-0 border-r border-slate-200 bg-white" style={{ width: LEFT_COL }} />
          {/* day headers */}
          <div className="flex">
            {days.map(d => (
              <div
                key={d}
                style={{ width: DAY_WIDTH }}
                className={cn(
                  'flex-shrink-0 flex flex-col items-center justify-center py-1.5 border-r border-slate-100 text-xs select-none',
                  isWeekend(d) && 'bg-slate-50',
                  isToday(d) && 'bg-[#EFF5FB]'
                )}
              >
                <span className={cn('font-semibold', isToday(d) ? 'text-[#0F2D52]' : 'text-slate-400')}>
                  {new Date(year, month, d).toLocaleString('en-US', { weekday: 'narrow' })}
                </span>
                <span className={cn(
                  'w-6 h-6 flex items-center justify-center rounded-full text-xs font-bold mt-0.5',
                  isToday(d) ? 'bg-[#0F2D52] text-white' : 'text-slate-600'
                )}>
                  {d}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Rows */}
        {[...groups, ...(unassigned.length > 0 ? [['Unassigned', unassigned] as [string, TaskItem[]]] : [])].map(([name, memberTasks]) => (
          <div key={name} className="flex border-b border-slate-100 hover:bg-slate-50/50 transition-colors min-h-[52px]">
            {/* Assignee cell */}
            <div
              className="flex-shrink-0 flex items-center gap-2 px-3 border-r border-slate-200"
              style={{ width: LEFT_COL }}
            >
              {name === 'Unassigned' ? (
                <span className="w-7 h-7 rounded-full bg-slate-200 flex items-center justify-center text-slate-400 text-xs font-bold flex-shrink-0">?</span>
              ) : (
                <span className={cn('w-7 h-7 rounded-full flex items-center justify-center text-white text-[11px] font-bold flex-shrink-0', avatarColor(name))}>
                  {initials(name)}
                </span>
              )}
              <span className="text-xs font-medium text-slate-700 truncate">{name}</span>
            </div>

            {/* Day cells */}
            <div className="flex items-center">
              {days.map(d => {
                const dayTasks = tasksForDay(memberTasks as TaskItem[], d);
                return (
                  <div
                    key={d}
                    style={{ width: DAY_WIDTH }}
                    className={cn(
                      'flex-shrink-0 flex flex-col gap-0.5 px-0.5 py-1 border-r border-slate-100 self-stretch justify-center',
                      isWeekend(d) && 'bg-slate-50/70',
                      isToday(d) && 'bg-[#EFF5FB]/60'
                    )}
                  >
                    {dayTasks.map(t => (
                      <button
                        key={t.id}
                        onClick={() => onTaskClick(t.id)}
                        title={t.title}
                        className={cn(
                          'w-full text-[10px] font-semibold truncate rounded px-1 py-0.5 text-left leading-tight transition-opacity hover:opacity-80',
                          PRIORITY_PILL[t.priority] ?? 'bg-slate-200 text-slate-600'
                        )}
                      >
                        {t.title}
                      </button>
                    ))}
                  </div>
                );
              })}
            </div>
          </div>
        ))}

        {groups.length === 0 && unassigned.length === 0 && (
          <div className="flex items-center justify-center py-20 text-sm text-slate-400">
            No tasks in this project yet
          </div>
        )}
      </div>
    </div>
  );
}
