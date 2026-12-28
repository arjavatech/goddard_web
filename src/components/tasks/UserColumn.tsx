import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { User } from 'lucide-react';
import { cn } from '../../lib/utils';
import { TaskCard, avatarColor, initials } from './TaskCard';
import type { TaskItem } from '../../services/api/tasks';

interface Props {
  userId: string | null;
  userName: string;
  userEmail?: string | null;
  tasks: TaskItem[];
  onTaskClick: (task: TaskItem) => void;
  labelColorMap?: Record<string, string>;
}

export function UserColumn({ userId, userName, userEmail, tasks, onTaskClick, labelColorMap }: Props) {
  const columnId = userId ?? 'unassigned';
  const { setNodeRef, isOver } = useDroppable({ id: columnId });

  const displayName = userName || userEmail || 'Unknown';
  const isUnassigned = userId === null;

  return (
    <div className="flex flex-col min-w-[280px] w-[280px] flex-shrink-0 bg-white rounded-2xl shadow-sm min-h-[calc(100vh-260px)] overflow-hidden">
      {/* Column header */}
      <div className="flex items-center gap-2.5 px-4 pt-4 pb-3 border-b border-slate-200">
        {isUnassigned ? (
          <span className="w-7 h-7 rounded-full border-2 border-dashed border-slate-300 flex items-center justify-center flex-shrink-0">
            <User className="w-3.5 h-3.5 text-slate-400" />
          </span>
        ) : (
          <span
            className={cn(
              'w-7 h-7 rounded-full flex items-center justify-center text-white text-[11px] font-bold flex-shrink-0',
              avatarColor(displayName)
            )}
          >
            {initials(displayName)}
          </span>
        )}
        <span className="text-[11px] font-bold uppercase tracking-widest text-slate-500 truncate flex-1">
          {isUnassigned ? 'Unassigned' : displayName}
        </span>
        <span className="text-[11px] font-semibold text-slate-400 flex-shrink-0">{tasks.length}</span>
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
            <TaskCard
              key={task.id}
              task={task}
              onClick={() => onTaskClick(task)}
              labelColorMap={labelColorMap}
              showStatus
            />
          ))}
        </SortableContext>
      </div>
    </div>
  );
}
