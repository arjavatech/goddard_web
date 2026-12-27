import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { Plus } from 'lucide-react';
import { cn } from '../../lib/utils';
import { TaskCard } from './TaskCard';
import type { TaskItem } from '../../services/api/tasks';

const COLUMN_STYLES: Record<string, { header: string; dot: string }> = {
  todo:        { header: 'text-slate-600',  dot: 'bg-slate-400' },
  in_progress: { header: 'text-blue-600',   dot: 'bg-blue-500' },
  in_review:   { header: 'text-purple-600', dot: 'bg-purple-500' },
  done:        { header: 'text-green-600',  dot: 'bg-green-500' },
};

const COLUMN_LABELS: Record<string, string> = {
  todo:        'To Do',
  in_progress: 'In Progress',
  in_review:   'In Review',
  done:        'Done',
};

interface Props {
  status: string;
  tasks: TaskItem[];
  onTaskClick: (task: TaskItem) => void;
  onAddTask: () => void;
}

export function KanbanColumn({ status, tasks, onTaskClick, onAddTask }: Props) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  const style = COLUMN_STYLES[status] ?? { header: 'text-slate-600', dot: 'bg-slate-400' };
  const label = COLUMN_LABELS[status] ?? status;

  return (
    <div className={cn(
      'flex flex-col bg-slate-50 rounded-2xl border transition-colors min-w-[270px] w-[270px] flex-shrink-0',
      isOver ? 'border-[#0F2D52]/30 bg-[#EFF5FB]' : 'border-slate-200'
    )}>
      {/* Column header */}
      <div className="px-4 pt-4 pb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className={cn('w-2 h-2 rounded-full flex-shrink-0', style.dot)} />
          <span className={cn('text-sm font-semibold', style.header)}>{label}</span>
          <span className="text-xs text-slate-400 font-medium">{tasks.length}</span>
        </div>
        <button
          onClick={onAddTask}
          className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-all"
          title={`Add task to ${label}`}
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      {/* Task list */}
      <div ref={setNodeRef} className="flex-1 px-3 pb-4 space-y-2 min-h-[80px]">
        <SortableContext items={tasks.map(t => t.id)} strategy={verticalListSortingStrategy}>
          {tasks.map(task => (
            <TaskCard key={task.id} task={task} onClick={() => onTaskClick(task)} />
          ))}
        </SortableContext>
        {tasks.length === 0 && (
          <div className="h-16 rounded-xl border-2 border-dashed border-slate-200 flex items-center justify-center">
            <span className="text-xs text-slate-400">No tasks</span>
          </div>
        )}
      </div>
    </div>
  );
}
