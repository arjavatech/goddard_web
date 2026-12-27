import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../../../lib/utils';
import type { TaskItem } from '../../../services/api/tasks';

interface Props {
  tasks: TaskItem[];
  onTaskClick: (taskId: string) => void;
}

const PRIORITY_COLOR: Record<string, string> = {
  critical: 'bg-red-200 text-red-800',
  high: 'bg-orange-200 text-orange-800',
  medium: 'bg-yellow-200 text-yellow-800',
  low: 'bg-blue-100 text-blue-700',
  none: 'bg-slate-100 text-slate-500',
};

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

interface CalDay {
  date: Date;
  inMonth: boolean;
}

function getCalendarDays(year: number, month: number): CalDay[] {
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = getDaysInMonth(year, month);
  const prevMonthDays = getDaysInMonth(year, month - 1);

  const days: CalDay[] = [];

  for (let i = firstDay - 1; i >= 0; i--) {
    days.push({ date: new Date(year, month - 1, prevMonthDays - i), inMonth: false });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    days.push({ date: new Date(year, month, d), inMonth: true });
  }
  const remaining = 42 - days.length;
  for (let d = 1; d <= remaining; d++) {
    days.push({ date: new Date(year, month + 1, d), inMonth: false });
  }

  return days;
}

export function ProjectCalendarView({ tasks, onTaskClick }: Props) {
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());

  const goBack = () => {
    if (month === 0) { setMonth(11); setYear(y => y - 1); }
    else setMonth(m => m - 1);
  };
  const goForward = () => {
    if (month === 11) { setMonth(0); setYear(y => y + 1); }
    else setMonth(m => m + 1);
  };
  const goToday = () => { setYear(today.getFullYear()); setMonth(today.getMonth()); };

  const calDays = getCalendarDays(year, month);
  const tasksWithDue = tasks.filter(t => t.dueDate);

  const tasksForDay = (day: Date): TaskItem[] =>
    tasksWithDue.filter(t => isSameDay(new Date(t.dueDate!), day));

  return (
    <div className="flex flex-col h-full px-2 py-3">
      <div className="flex items-center justify-between mb-4 px-2">
        <div className="flex items-center gap-2">
          <button
            onClick={goBack}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-slate-800 transition-all"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <h2 className="text-base font-semibold text-slate-800 min-w-[150px] text-center">
            {MONTH_NAMES[month]} {year}
          </h2>
          <button
            onClick={goForward}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-slate-800 transition-all"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
        <button
          onClick={goToday}
          className="text-xs font-medium text-[#0F2D52] hover:text-[#0F2D52]/80 border border-[#0F2D52]/30 rounded-lg px-3 py-1.5 hover:bg-[#0F2D52]/5 transition-all"
        >
          Today
        </button>
      </div>

      <div className="grid grid-cols-7 mb-1">
        {DAY_NAMES.map(d => (
          <div key={d} className="text-center text-xs font-semibold text-slate-400 uppercase tracking-wide py-1">
            {d}
          </div>
        ))}
      </div>

      <div className="flex-1 grid grid-cols-7 auto-rows-fr gap-px bg-slate-200 border border-slate-200 rounded-xl overflow-hidden">
        {calDays.map(({ date, inMonth }) => {
          const dayTasks = tasksForDay(date);
          const visible = dayTasks.slice(0, 3);
          const overflow = dayTasks.length - 3;
          const isToday = isSameDay(date, today);

          return (
            <div
              key={date.toISOString()}
              className={cn('bg-white p-1.5 min-h-[80px] flex flex-col', !inMonth && 'bg-slate-50/70')}
            >
              <div className="flex justify-center mb-1">
                <span className={cn(
                  'text-xs font-medium w-6 h-6 flex items-center justify-center rounded-full',
                  isToday ? 'bg-[#0F2D52] text-white' : inMonth ? 'text-slate-700' : 'text-slate-300'
                )}>
                  {date.getDate()}
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                {visible.map(task => (
                  <button
                    key={task.id}
                    onClick={() => onTaskClick(task.id)}
                    className={cn(
                      'text-[10px] font-medium rounded px-1 py-0.5 text-left truncate w-full leading-tight',
                      PRIORITY_COLOR[task.priority] ?? 'bg-slate-100 text-slate-500'
                    )}
                    title={task.title}
                  >
                    {task.title}
                  </button>
                ))}
                {overflow > 0 && (
                  <span className="text-[10px] text-slate-400 font-medium pl-1">+{overflow} more</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
