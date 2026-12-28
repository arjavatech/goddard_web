import { useState, useEffect, useCallback } from 'react';
import {
  DndContext,
  DragEndEvent,
  DragOverEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
  closestCorners,
} from '@dnd-kit/core';
import { Search } from 'lucide-react';
import { updateTask, type TaskItem, type ProjectMember } from '../../../services/api/tasks';
import { useToast } from '../../../contexts/ToastContext';
import { UserColumn } from '../../../components/tasks/UserColumn';
import { TaskCard } from '../../../components/tasks/TaskCard';

const ACTIVE_STATUSES = ['scheduled', 'todo', 'in_progress', 'in_review'];

interface Props {
  tasks: TaskItem[];
  members: ProjectMember[];
  onTaskClick: (taskId: string) => void;
  onTaskUpdated: (updated: TaskItem) => void;
  labelColorMap?: Record<string, string>;
}

export function ProjectUsersView({ tasks, members, onTaskClick, onTaskUpdated, labelColorMap }: Props) {
  const { showToast } = useToast();
  const [localTasks, setLocalTasks] = useState<TaskItem[]>(tasks);
  const [activeTask, setActiveTask] = useState<TaskItem | null>(null);
  const [searchText, setSearchText] = useState('');

  useEffect(() => {
    setLocalTasks(tasks);
  }, [tasks]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  );

  const userColumnIds = ['unassigned', ...members.map(m => m.userId)];

  const getColumnTasks = useCallback(
    (userId: string | null) =>
      localTasks
        .filter(t => ACTIVE_STATUSES.includes(t.status))
        .filter(t => userId === null ? t.assignedTo == null : t.assignedTo === userId)
        .filter(t => !searchText || t.title.toLowerCase().includes(searchText.toLowerCase()))
        .sort((a, b) => a.boardPosition - b.boardPosition),
    [localTasks, searchText]
  );

  const resolveTargetAssignee = (overId: string): string | null | undefined => {
    if (userColumnIds.includes(overId)) {
      return overId === 'unassigned' ? null : overId;
    }
    const overTask = localTasks.find(t => t.id === overId);
    return overTask ? overTask.assignedTo : undefined;
  };

  const handleDragStart = (e: DragStartEvent) => {
    const task = localTasks.find(t => t.id === e.active.id);
    if (task) setActiveTask(task);
  };

  const handleDragOver = (e: DragOverEvent) => {
    const { active, over } = e;
    if (!over) return;
    const activeId = String(active.id);
    const overId = String(over.id);
    if (activeId === overId) return;

    const draggedTask = localTasks.find(t => t.id === activeId);
    if (!draggedTask) return;

    const newAssignee = resolveTargetAssignee(overId);
    if (newAssignee === undefined) return;
    if (newAssignee === draggedTask.assignedTo) return;

    setLocalTasks(prev =>
      prev.map(t => t.id === activeId ? { ...t, assignedTo: newAssignee } : t)
    );
  };

  const handleDragEnd = async (e: DragEndEvent) => {
    const { active, over } = e;
    setActiveTask(null);
    if (!over) return;

    const activeId = String(active.id);
    const overId = String(over.id);
    const original = tasks.find(t => t.id === activeId);
    if (!original) return;

    const targetAssignee = resolveTargetAssignee(overId);
    if (targetAssignee === undefined) return;
    if (targetAssignee === original.assignedTo) return;

    try {
      const updated = await updateTask(activeId, { assignedTo: targetAssignee });
      onTaskUpdated(updated);
    } catch {
      showToast('error', 'Failed to reassign task');
      setLocalTasks(prev => prev.map(t => t.id === activeId ? original : t));
    }
  };

  const columns: Array<{ userId: string | null; userName: string; userEmail?: string | null; userProfilePicUrl?: string | null }> = [
    { userId: null, userName: 'Unassigned' },
    ...members.map(m => ({
      userId: m.userId,
      userName: m.userName ?? '',
      userEmail: m.userEmail,
      userProfilePicUrl: m.profilePicUrl,
    })),
  ];

  return (
    <div className="flex flex-col h-full">
      {/* Search bar */}
      <div className="px-6 py-2 border-b border-slate-100 bg-white flex items-center gap-4 flex-shrink-0">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
          <input
            type="text"
            placeholder="Search tasks..."
            value={searchText}
            onChange={e => setSearchText(e.target.value)}
            className="pl-8 pr-3 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 w-44 bg-white"
          />
        </div>
      </div>

      {/* Columns */}
      <div className="flex-1 overflow-x-auto bg-slate-100 px-6 py-5">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
        >
          <div className="flex gap-2 h-full items-stretch">
            {columns.map(col => (
              <UserColumn
                key={col.userId ?? 'unassigned'}
                userId={col.userId}
                userName={col.userName}
                userEmail={col.userEmail}
                userProfilePicUrl={col.userProfilePicUrl}
                tasks={getColumnTasks(col.userId)}
                onTaskClick={task => onTaskClick(task.id)}
                labelColorMap={labelColorMap}
              />
            ))}
          </div>
          <DragOverlay>
            {activeTask && (
              <TaskCard task={activeTask} onClick={() => null} labelColorMap={labelColorMap} showStatus />
            )}
          </DragOverlay>
        </DndContext>
      </div>
    </div>
  );
}
