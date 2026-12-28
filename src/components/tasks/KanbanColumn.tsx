import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { Plus } from 'lucide-react';
import { cn } from '../../lib/utils';
import { TaskCard } from './TaskCard';
import type { TaskItem } from '../../services/api/tasks';

const COLUMN_LABELS: Record<string, string> = {
  scheduled:   'Scheduled',
  todo:        'To Do',
  in_progress: 'In Progress',
  in_review:   'In Review',
  done:        'Done',
  cancelled:   'Cancelled',
};

interface Props {
  status: string;
  tasks: TaskItem[];
  onTaskClick: (task: TaskItem) => void;
  onAddTask: () => void;
  labelColorMap?: Record<string, string>;
  membersMap?: Record<string, string | null>;
}

export function KanbanColumn({ status, tasks, onTaskClick, onAddTask, labelColorMap, membersMap }: Props) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  const label = COLUMN_LABELS[status] ?? status;

  return (
    <div className="flex flex-col min-w-[280px] w-[280px] flex-shrink-0 bg-white rounded-2xl shadow-sm min-h-[calc(100vh-220px)] overflow-hidden">
      {/* Column header */}
      <div className="flex items-center gap-2 px-4 pt-4 pb-3 border-b border-slate-200">
        <span className="text-[11px] font-bold uppercase tracking-widest text-slate-500">{label}</span>
        <span className="text-[11px] font-semibold text-slate-400">{tasks.length}</span>
        <div className="flex-1" />
        <button
          onClick={onAddTask}
          className="p-1 rounded-md text-slate-400 hover:text-[#0F2D52] hover:bg-slate-100 transition-all"
          title={`Add task to ${label}`}
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Task list — droppable area */}
      <div
        ref={setNodeRef}
        className={cn(
          'flex-1 space-y-2 min-h-[200px] px-2 pt-3 pb-3 overflow-y-auto transition-colors',
          isOver && 'bg-blue-50/40'
        )}
      >
        <SortableContext items={tasks.map(t => t.id)} strategy={verticalListSortingStrategy}>
          {tasks.map(task => (
            <TaskCard key={task.id} task={task} onClick={() => onTaskClick(task)} labelColorMap={labelColorMap} assigneePicUrl={membersMap?.[task.assignedTo ?? ''] ?? null} />
          ))}
        </SortableContext>
      </div>
    </div>
  );
}
