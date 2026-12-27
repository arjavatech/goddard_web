import { useEffect, useState, useCallback } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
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
import { arrayMove } from '@dnd-kit/sortable';
import { ArrowLeft, Plus, Users, LayoutList, Calendar, Trello } from 'lucide-react';
import {
  getProject, listTasks, moveTask, updateTask,
  type TaskProjectDetail, type TaskItem, type TaskDetailFull,
} from '../../../services/api/tasks';
import { useToast } from '../../../contexts/ToastContext';
import { useUserContext } from '../../../contexts/UserContext';
import { KanbanColumn } from '../../../components/tasks/KanbanColumn';
import { TaskCard } from '../../../components/tasks/TaskCard';
import { TaskDetailDrawer } from '../../../components/tasks/TaskDetailDrawer';
import { CreateTaskModal } from '../../../components/tasks/CreateTaskModal';
import { ProjectMembersModal } from '../../../components/tasks/ProjectMembersModal';
import { ProjectListView } from './ProjectListView';
import { ProjectCalendarView } from './ProjectCalendarView';
import { Button } from '../../../components/ui/button';
import { cn } from '../../../lib/utils';

const COLUMNS = ['todo', 'in_progress', 'in_review', 'done'];

export function ProjectBoard() {
  const { schoolSlug, projectId } = useParams<{ schoolSlug: string; projectId: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { userData } = useUserContext();
  const { showToast } = useToast();

  const view = (searchParams.get('view') ?? 'board') as 'board' | 'list' | 'calendar';
  const selectedTaskId = searchParams.get('task');

  const [project, setProject] = useState<TaskProjectDetail | null>(null);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTask, setActiveTask] = useState<TaskItem | null>(null);
  const [createModalStatus, setCreateModalStatus] = useState<string | null>(null);
  const [membersOpen, setMembersOpen] = useState(false);

  const setView = (v: string) => setSearchParams(p => { const n = new URLSearchParams(p); n.set('view', v); n.delete('task'); return n; });
  const handleTaskClick = (taskId: string) => setSearchParams(p => { const n = new URLSearchParams(p); n.set('task', taskId); return n; });
  const closeDrawer = () => setSearchParams(p => { const n = new URLSearchParams(p); n.delete('task'); return n; });

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  );

  useEffect(() => {
    if (!projectId) return;
    setLoading(true);
    Promise.all([getProject(projectId), listTasks(projectId)])
      .then(([proj, taskList]) => {
        setProject(proj);
        setTasks(taskList);
      })
      .catch(() => showToast('error', 'Failed to load project'))
      .finally(() => setLoading(false));
  }, [projectId]); // eslint-disable-line react-hooks/exhaustive-deps

  const getColumnTasks = useCallback((status: string) =>
    tasks.filter(t => t.status === status).sort((a, b) => a.boardPosition - b.boardPosition),
  [tasks]);

  const handleDragStart = (e: DragStartEvent) => {
    const task = tasks.find(t => t.id === e.active.id);
    if (task) setActiveTask(task);
  };

  const handleDragOver = (e: DragOverEvent) => {
    const { active, over } = e;
    if (!over) return;
    const activeId = String(active.id);
    const overId = String(over.id);
    if (activeId === overId) return;

    const activeTask = tasks.find(t => t.id === activeId);
    if (!activeTask) return;

    // over a column id directly
    if (COLUMNS.includes(overId) && activeTask.status !== overId) {
      setTasks(prev => prev.map(t => t.id === activeId ? { ...t, status: overId } : t));
      return;
    }

    // over another task
    const overTask = tasks.find(t => t.id === overId);
    if (overTask && activeTask.status !== overTask.status) {
      setTasks(prev => prev.map(t => t.id === activeId ? { ...t, status: overTask.status } : t));
    }
  };

  const handleDragEnd = async (e: DragEndEvent) => {
    setActiveTask(null);
    const { active, over } = e;
    if (!over) return;

    const activeId = String(active.id);
    const overId = String(over.id);
    const draggedTask = tasks.find(t => t.id === activeId);
    if (!draggedTask) return;

    // Determine target status
    const targetStatus = COLUMNS.includes(overId) ? overId : (tasks.find(t => t.id === overId)?.status ?? draggedTask.status);

    // Reorder within column
    const colTasks = tasks.filter(t => t.status === targetStatus);
    const oldIndex = colTasks.findIndex(t => t.id === activeId);
    const newIndex = colTasks.findIndex(t => t.id === overId);

    let position: number | undefined;
    if (oldIndex !== -1 && newIndex !== -1 && oldIndex !== newIndex) {
      const reordered = arrayMove(colTasks, oldIndex, newIndex);
      const idx = reordered.findIndex(t => t.id === activeId);
      const prev = reordered[idx - 1]?.boardPosition ?? 0;
      const next = reordered[idx + 1]?.boardPosition ?? (prev + 2);
      position = (prev + next) / 2;
    }

    try {
      const updated = await moveTask(activeId, { status: targetStatus, position });
      setTasks(prev => prev.map(t => t.id === activeId ? updated : t));
    } catch {
      showToast('error', 'Failed to move task');
      // Reload to fix state
      if (projectId) listTasks(projectId).then(setTasks).catch(() => null);
    }
  };

  const handleTaskUpdated = (updated: TaskDetailFull) => {
    setTasks(prev => prev.map(t => t.id === updated.id ? { ...updated } : t));
  };

  const handleTaskDeleted = (taskId: string) => {
    setTasks(prev => prev.filter(t => t.id !== taskId));
  };

  const handleTaskCreated = (task: TaskItem) => {
    setTasks(prev => [...prev, task]);
    setCreateModalStatus(null);
  };

  const handleListUpdate = async (taskId: string, update: { status?: string; priority?: string; assignedTo?: string | null }) => {
    try {
      const updated = await updateTask(taskId, update);
      setTasks(prev => prev.map(t => t.id === taskId ? updated : t));
    } catch {
      showToast('error', 'Failed to update task');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-[#0F2D52]" />
      </div>
    );
  }

  const viewTabs = [
    { key: 'board', label: 'Board', Icon: Trello },
    { key: 'list', label: 'List', Icon: LayoutList },
    { key: 'calendar', label: 'Calendar', Icon: Calendar },
  ] as const;

  return (
    <div className="flex flex-col h-full">
      {/* Board header */}
      <div className="px-6 py-4 border-b border-slate-200 bg-white flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate(`/${schoolSlug}/admin/tasks`)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-all"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-lg font-semibold text-slate-900">{project?.name}</h1>
            {project?.description && <p className="text-xs text-slate-500">{project.description}</p>}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setMembersOpen(true)}
            className="flex items-center gap-1.5 text-xs text-[#0F2D52] border border-[#0F2D52]/30 rounded-lg px-2.5 py-1.5 hover:bg-[#EFF5FB] transition-all"
          >
            <Users className="w-3.5 h-3.5" />
            {project?.members.length ?? 0} members
          </button>
          <Button
            onClick={() => setCreateModalStatus('todo')}
            className="flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Add Task
          </Button>
        </div>
      </div>

      {/* View toggle */}
      <div className="px-6 py-2 border-b border-slate-100 bg-white flex items-center gap-1 flex-shrink-0">
        {viewTabs.map(({ key, label, Icon }) => (
          <button
            key={key}
            onClick={() => setView(key)}
            className={cn(
              'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all',
              view === key ? 'bg-[#0F2D52] text-white' : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'
            )}
          >
            <Icon className="w-3.5 h-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* Views */}
      {view === 'board' && (
        <div className="flex-1 overflow-x-auto px-6 py-4">
          <DndContext
            sensors={sensors}
            collisionDetection={closestCorners}
            onDragStart={handleDragStart}
            onDragOver={handleDragOver}
            onDragEnd={handleDragEnd}
          >
            <div className="flex gap-4 h-full items-start">
              {COLUMNS.map(status => (
                <KanbanColumn
                  key={status}
                  status={status}
                  tasks={getColumnTasks(status)}
                  onTaskClick={task => handleTaskClick(task.id)}
                  onAddTask={() => setCreateModalStatus(status)}
                />
              ))}
            </div>
            <DragOverlay>
              {activeTask && (
                <TaskCard task={activeTask} onClick={() => null} />
              )}
            </DragOverlay>
          </DndContext>
        </div>
      )}

      {view === 'list' && (
        <div className="flex-1 overflow-hidden">
          <ProjectListView
            tasks={tasks}
            onTaskClick={handleTaskClick}
            onTaskUpdate={handleListUpdate}
          />
        </div>
      )}

      {view === 'calendar' && (
        <div className="flex-1 overflow-hidden">
          <ProjectCalendarView tasks={tasks} onTaskClick={handleTaskClick} />
        </div>
      )}

      {/* Task detail drawer */}
      <TaskDetailDrawer
        taskId={selectedTaskId}
        members={project?.members ?? []}
        currentUserId={userData?.schoolId ?? undefined}
        onClose={closeDrawer}
        onTaskUpdated={handleTaskUpdated}
        onTaskDeleted={handleTaskDeleted}
      />

      {/* Create task modal */}
      <CreateTaskModal
        open={!!createModalStatus}
        onClose={() => setCreateModalStatus(null)}
        projectId={projectId!}
        defaultStatus={createModalStatus ?? 'todo'}
        members={project?.members ?? []}
        onCreated={handleTaskCreated}
      />

      {/* Members modal */}
      <ProjectMembersModal
        open={membersOpen}
        onClose={() => setMembersOpen(false)}
        projectId={projectId!}
      />
    </div>
  );
}
