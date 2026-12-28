import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Calendar, Paperclip, CheckSquare, Star, BookMarked, HelpCircle, Settings2, ScrollText, TrendingUp, CalendarDays, Send, FileCheck, ShieldCheck, Wrench, UserPlus, GraduationCap, ChevronsUp, ChevronUp, Minus, ChevronDown } from 'lucide-react';
import { cn } from '../../lib/utils';
import type { TaskItem } from '../../services/api/tasks';
import { LabelChip } from './LabelChip';

const TYPE_CONFIG: Record<string, { Icon: React.ElementType; color: string; bg: string; border: string }> = {
  task:          { Icon: CheckSquare,   color: 'text-blue-500',    bg: 'bg-blue-50',    border: 'border-blue-100' },
  feature:       { Icon: Star,          color: 'text-yellow-500',  bg: 'bg-yellow-50',  border: 'border-yellow-100' },
  improvement:   { Icon: TrendingUp,    color: 'text-emerald-500', bg: 'bg-emerald-50', border: 'border-emerald-100' },
  event:         { Icon: CalendarDays,  color: 'text-violet-500',  bg: 'bg-violet-50',  border: 'border-violet-100' },
  communication: { Icon: Send,          color: 'text-sky-500',     bg: 'bg-sky-50',     border: 'border-sky-100' },
  review:        { Icon: FileCheck,     color: 'text-teal-500',    bg: 'bg-teal-50',    border: 'border-teal-100' },
  compliance:    { Icon: ShieldCheck,   color: 'text-amber-500',   bg: 'bg-amber-50',   border: 'border-amber-100' },
  maintenance:   { Icon: Wrench,        color: 'text-orange-500',  bg: 'bg-orange-50',  border: 'border-orange-100' },
  hiring:        { Icon: UserPlus,      color: 'text-green-500',   bg: 'bg-green-50',   border: 'border-green-100' },
  training:      { Icon: GraduationCap, color: 'text-indigo-500',  bg: 'bg-indigo-50',  border: 'border-indigo-100' },
  education:     { Icon: BookMarked,    color: 'text-purple-500',  bg: 'bg-purple-50',  border: 'border-purple-100' },
  qa:            { Icon: HelpCircle,    color: 'text-red-500',     bg: 'bg-red-50',     border: 'border-red-100' },
  operations:    { Icon: Settings2,     color: 'text-slate-500',   bg: 'bg-slate-100',  border: 'border-slate-200' },
  policies:      { Icon: ScrollText,    color: 'text-rose-500',    bg: 'bg-rose-50',    border: 'border-rose-100' },
};

const PRIORITY_ICON: Record<string, { Icon: React.ElementType; color: string }> = {
  urgent: { Icon: ChevronsUp,  color: 'text-red-500' },
  high:   { Icon: ChevronUp,   color: 'text-orange-500' },
  medium: { Icon: Minus,       color: 'text-amber-400' },
  low:    { Icon: ChevronDown, color: 'text-slate-400' },
};

export function avatarColor(name: string): string {
  const colors = [
    'bg-blue-500', 'bg-indigo-500', 'bg-purple-500', 'bg-pink-500',
    'bg-teal-500', 'bg-green-500', 'bg-orange-500', 'bg-red-500',
  ];
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return colors[Math.abs(hash) % colors.length];
}

export function initials(name: string): string {
  return name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
}

type ChecklistItem = { done: boolean };

const STATUS_BADGE: Record<string, string> = {
  scheduled:   'bg-indigo-50 text-indigo-600',
  todo:        'bg-sky-100 text-sky-600',
  in_progress: 'bg-amber-100 text-amber-600',
  in_review:   'bg-violet-100 text-violet-600',
};

const STATUS_LABEL: Record<string, string> = {
  scheduled:   'Scheduled',
  todo:        'To Do',
  in_progress: 'In Progress',
  in_review:   'In Review',
};

interface Props {
  task: TaskItem;
  onClick: () => void;
  labelColorMap?: Record<string, string>;
  showStatus?: boolean;
}

export function TaskCard({ task, onClick, labelColorMap, showStatus }: Props) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task.id });

  const style = { transform: CSS.Transform.toString(transform), transition };

  const isOverdue = task.dueDate && new Date(task.dueDate) < new Date() && task.status !== 'done';

  const checklist = (task.checklist as ChecklistItem[] | null) ?? [];
  const checklistTotal = checklist.length;
  const checklistDone  = checklist.filter(i => i.done).length;

  const typeKey = task.taskType ?? 'task';
  const typeConf = TYPE_CONFIG[typeKey] ?? TYPE_CONFIG.task;
  const TypeIcon = typeConf.Icon;

  const priorityConf = PRIORITY_ICON[task.priority] ?? PRIORITY_ICON.medium;
  const PriorityIcon = priorityConf.Icon;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={onClick}
      className={cn(
        typeConf.bg, typeConf.border,
        'rounded-lg border px-3.5 py-3 cursor-pointer select-none',
        'hover:shadow-sm hover:brightness-95 transition-all duration-150',
        isDragging && 'opacity-50 shadow-lg'
      )}
    >
      {/* Labels */}
      {task.labels.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-2">
          {task.labels.slice(0, task.labels.length > 3 ? 2 : 3).map(label => (
            <LabelChip key={label} name={label} color={labelColorMap?.[label] ?? '#64748b'} size="sm" />
          ))}
          {task.labels.length > 3 && (
            <span className="text-[10px] text-slate-400 font-medium px-1.5 py-0.5">+{task.labels.length - 2} more</span>
          )}
        </div>
      )}

      {/* Title */}
      <p className="text-sm font-medium text-slate-800 leading-snug mb-3 line-clamp-2">{task.title}</p>

      {/* Bottom row */}
      <div className="flex items-center gap-2 text-[11px] text-slate-400">
        {/* Type icon + task number */}
        <div className="flex items-center gap-1 flex-shrink-0">
          <TypeIcon className={cn('w-3.5 h-3.5', typeConf.color)} />
          <span className="font-mono">#{task.taskNumber}</span>
        </div>

        {/* Meta */}
        {checklistTotal > 0 && (
          <span className={cn('flex items-center gap-0.5', checklistDone === checklistTotal ? 'text-green-600' : '')}>
            <CheckSquare className="w-3 h-3" />
            {checklistDone}/{checklistTotal}
          </span>
        )}
        {task.attachmentCount > 0 && (
          <span className="flex items-center gap-0.5">
            <Paperclip className="w-3 h-3" />
            {task.attachmentCount}
          </span>
        )}
        {task.dueDate && (
          <span className={cn('flex items-center gap-0.5', isOverdue ? 'text-red-500 font-medium' : '')}>
            <Calendar className="w-3 h-3" />
            {new Date(task.dueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
          </span>
        )}

        {/* Status badge (users view) */}
        {showStatus && STATUS_LABEL[task.status] && (
          <span className={cn('rounded px-1.5 py-0.5 text-[10px] font-semibold leading-none flex-shrink-0', STATUS_BADGE[task.status])}>
            {STATUS_LABEL[task.status]}
          </span>
        )}

        {/* Priority + avatar — push to right */}
        <div className="ml-auto flex items-center gap-1.5 flex-shrink-0">
          <PriorityIcon className={cn('w-3.5 h-3.5', priorityConf.color)} />
          {task.assignedToName ? (
            <span
              className={cn('w-6 h-6 rounded-full flex items-center justify-center text-white text-[10px] font-bold', avatarColor(task.assignedToName))}
              title={task.assignedToName}
            >
              {initials(task.assignedToName)}
            </span>
          ) : (
            <span
              className="w-6 h-6 rounded-full border-2 border-dashed border-slate-200 flex items-center justify-center"
              title="Unassigned"
            />
          )}
        </div>
      </div>
    </div>
  );
}
