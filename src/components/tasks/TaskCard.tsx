import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Calendar, Paperclip, User } from 'lucide-react';
import { cn } from '../../lib/utils';
import type { TaskItem } from '../../services/api/tasks';
import { LabelChip } from './LabelChip';

const PRIORITY_COLOR: Record<string, string> = {
  urgent: 'bg-red-100 text-red-700',
  high: 'bg-orange-100 text-orange-700',
  medium: 'bg-yellow-100 text-yellow-700',
  low: 'bg-slate-100 text-slate-500',
};

interface Props {
  task: TaskItem;
  onClick: () => void;
}

export function TaskCard({ task, onClick }: Props) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const isOverdue = task.dueDate && new Date(task.dueDate) < new Date() && task.status !== 'done';

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={onClick}
      className={cn(
        'bg-white rounded-xl border border-slate-200 p-3 cursor-pointer select-none',
        'hover:border-[#0F2D52]/30 hover:shadow-sm transition-all duration-150',
        isDragging && 'opacity-50 shadow-lg'
      )}
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <span className="text-xs text-slate-400 font-mono">#{task.taskNumber}</span>
        <span className={cn('text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded-md', PRIORITY_COLOR[task.priority] ?? 'bg-slate-100 text-slate-500')}>
          {task.priority}
        </span>
      </div>

      <p className="text-sm font-medium text-slate-800 leading-snug mb-3 line-clamp-2">{task.title}</p>

      <div className="flex items-center gap-3 text-xs text-slate-400">
        {task.assignedToName && (
          <span className="flex items-center gap-1 truncate">
            <User className="w-3 h-3 flex-shrink-0" />
            <span className="truncate">{task.assignedToName}</span>
          </span>
        )}
        {task.dueDate && (
          <span className={cn('flex items-center gap-1 ml-auto flex-shrink-0', isOverdue && 'text-red-500')}>
            <Calendar className="w-3 h-3" />
            {new Date(task.dueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
          </span>
        )}
        {task.attachmentCount > 0 && (
          <span className="flex items-center gap-1 flex-shrink-0">
            <Paperclip className="w-3 h-3" />
            {task.attachmentCount}
          </span>
        )}
      </div>

      {task.labels.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-2">
          {task.labels.slice(0, task.labels.length > 3 ? 2 : 3).map(label => (
            <LabelChip key={label} name={label} color="#64748b" size="sm" />
          ))}
          {task.labels.length > 3 && (
            <span className="text-[10px] text-slate-400 font-medium px-1.5 py-0.5">+{task.labels.length - 2} more</span>
          )}
        </div>
      )}
    </div>
  );
}
