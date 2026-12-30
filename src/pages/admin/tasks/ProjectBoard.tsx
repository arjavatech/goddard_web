import { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { useNavigate, useParams, useSearchParams, useLocation } from 'react-router-dom';
import {
  DndContext,
  DragEndEvent,
  DragOverEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  closestCorners,
} from '@dnd-kit/core';
import { arrayMove } from '@dnd-kit/sortable';
import { ArrowLeft, Plus, Users, LayoutList, Calendar, Trello, GanttChart, Search } from 'lucide-react';
import {
  getProject, listTasks, moveTask, updateTask, listLabels,
  type TaskProjectDetail, type TaskItem, type TaskDetailFull,
} from '../../../services/api/tasks';
import { useToast } from '../../../contexts/ToastContext';
import { useUserContext } from '../../../contexts/UserContext';
import { KanbanColumn } from '../../../components/tasks/KanbanColumn';
import { TaskCard } from '../../../components/tasks/TaskCard';
import { UserAvatar } from '../../../components/ui/UserAvatar';
import { TaskDetailDrawer } from '../../../components/tasks/TaskDetailDrawer';
import { CreateTaskModal } from '../../../components/tasks/CreateTaskModal';
import { ProjectMembersModal } from '../../../components/tasks/ProjectMembersModal';
import { ProjectListView } from './ProjectListView';
import { ProjectCalendarView } from './ProjectCalendarView';
import { ProjectTimelineView } from './ProjectTimelineView';
import { ProjectUsersView } from './ProjectUsersView';
import { Button } from '../../../components/ui/button';
import { cn } from '../../../lib/utils';

const COLUMNS = ['scheduled', 'todo', 'in_progress', 'in_review', 'done'];

export function ProjectBoard() {
  const { schoolSlug, projectId } = useParams<{ schoolSlug: string; projectId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { userData } = useUserContext();
  const { showToast } = useToast();
  const role = userData?.role?.toLowerCase() ?? '';
  const portal = location.pathname.includes('/vendor/') ? 'vendor' : 'teacher';

  const view = (searchParams.get('view') ?? 'board') as 'board' | 'list' | 'calendar' | 'timeline' | 'users';
  const selectedTaskId = searchParams.get('task');

  const [project, setProject] = useState<TaskProjectDetail | null>(null);
  const canManageMembers =
    role === 'admin' ||
    role === 'superadmin' ||
    project?.userAccessLevel?.toLowerCase() === 'admin';
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [labelColorMap, setLabelColorMap] = useState<Record<string, string>>({});
  const [activeTask, setActiveTask] = useState<TaskItem | null>(null);
  const [createModalStatus, setCreateModalStatus] = useState<string | null>(null);
  const [membersOpen, setMembersOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [filterAssignee, setFilterAssignee] = useState<string | null>(null);
  const pendingMoveRef = useRef<Promise<TaskItem> | null>(null);

  const setView = (v: string) => setSearchParams(p => { const n = new URLSearchParams(p); n.set('view', v); n.delete('task'); return n; });
  const handleTaskClick = useCallback(async (taskId: string) => {
    if (pendingMoveRef.current) {
      try { await pendingMoveRef.current; } catch {}
    }
    setSearchParams(p => { const n = new URLSearchParams(p); n.set('task', taskId); return n; });
  }, [setSearchParams]);
  const closeDrawer = () => setSearchParams(p => { const n = new URLSearchParams(p); n.delete('task'); return n; });

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 5 } })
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

  useEffect(() => {
    listLabels()
      .then(labels => setLabelColorMap(Object.fromEntries(labels.map(l => [l.name, l.color]))))
      .catch(() => null);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const membersMap = useMemo<Record<string, string | null>>(() => {
    const map: Record<string, string | null> = {};
    for (const m of project?.members ?? []) {
      map[m.userId] = m.profilePicUrl ?? null;
    }
    return map;
  }, [project?.members]);

  const taskAssignees = useMemo(() => {
    const seen = new Set<string>();
    const result: { id: string; name: string; picUrl: string | null }[] = [];
    for (const t of tasks) {
      if (t.assignedTo && t.assignedToName && !seen.has(t.assignedTo)) {
        seen.add(t.assignedTo);
        result.push({ id: t.assignedTo, name: t.assignedToName, picUrl: membersMap[t.assignedTo] ?? null });
      }
    }
    return result;
  }, [tasks, membersMap]);

  const getColumnTasks = useCallback((status: string) =>
    tasks
      .filter(t => t.status === status)
      .filter(t => !searchText || t.title.toLowerCase().includes(searchText.toLowerCase()))
      .filter(t => !filterAssignee || t.assignedTo === filterAssignee)
      .sort((a, b) => a.boardPosition - b.boardPosition),
  [tasks, searchText, filterAssignee]);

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

    const movePromise = moveTask(activeId, { status: targetStatus, position });
    pendingMoveRef.current = movePromise;
    try {
      const updated = await movePromise;
      setTasks(prev => prev.map(t => t.id === activeId ? updated : t));
    } catch {
      showToast('error', 'Failed to move task');
      if (projectId) listTasks(projectId).then(setTasks).catch(() => null);
    } finally {
      pendingMoveRef.current = null;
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
      <div className="flex flex-col h-full animate-pulse">
        {/* Header skeleton */}
        <div className="px-6 py-4 border-b border-slate-200 bg-white flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-7 h-7 rounded-lg bg-slate-100" />
            <div>
              <div className="h-5 w-36 bg-slate-200 rounded mb-1" />
              <div className="h-3 w-24 bg-slate-100 rounded" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="h-8 w-24 bg-slate-100 rounded-lg" />
            <div className="h-8 w-24 bg-slate-200 rounded-lg" />
          </div>
        </div>
        {/* View tabs skeleton */}
        <div className="px-6 py-2 border-b border-slate-100 bg-white flex items-center gap-1 flex-shrink-0">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-8 w-20 bg-slate-100 rounded-lg" />
          ))}
        </div>
        {/* Columns skeleton */}
        <div className="flex-1 bg-slate-100 px-6 py-5 overflow-hidden">
          <div className="flex gap-2 h-full">
            {Array.from({ length: 5 }).map((_, ci) => (
              <div key={ci} className="flex flex-col min-w-[280px] w-[280px] bg-white rounded-2xl shadow-sm overflow-hidden">
                {/* Column header */}
                <div className="flex items-center gap-2 px-4 pt-4 pb-3 border-b border-slate-200">
                  <div className="h-3 w-20 bg-slate-200 rounded" />
                  <div className="h-3 w-5 bg-slate-100 rounded" />
                </div>
                {/* Cards */}
                <div className="space-y-2 px-2 pt-3 pb-3 min-h-[490px]">
                  {Array.from({ length: 5 }).map((_, ki) => (
                    <div key={ki} className="bg-slate-50 rounded-lg border border-slate-200 px-3.5 py-3">
                      <div className="h-3 w-16 bg-slate-200 rounded mb-2" />
                      <div className="h-4 w-full bg-slate-200 rounded mb-1" />
                      <div className="h-4 w-3/4 bg-slate-100 rounded mb-3" />
                      <div className="flex items-center justify-between">
                        <div className="h-3 w-20 bg-slate-100 rounded" />
                        <div className="h-5 w-5 bg-slate-200 rounded-full" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const viewTabs = [
    { key: 'board',    label: 'Board',    Icon: Trello },
    { key: 'list',     label: 'List',     Icon: LayoutList },
    { key: 'calendar', label: 'Calendar', Icon: Calendar },
    { key: 'timeline', label: 'Timeline', Icon: GanttChart },
    { key: 'users',    label: 'Users',    Icon: Users },
  ] as const;

  return (
    <div className="flex flex-col h-full">
      {/* Board header */}
      <div className="px-6 py-4 border-b border-slate-200 bg-white flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate(`/${schoolSlug}/${canManageMembers ? 'admin/tasks' : `${portal}/my-tasks`}`)}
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

      {/* Board filter toolbar */}
      {view === 'board' && (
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
          {taskAssignees.length > 0 && (
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-slate-400 mr-1">Assignee:</span>
              {taskAssignees.map(a => {
                const selected = filterAssignee === a.id;
                return (
                  <button
                    key={a.id}
                    onClick={() => setFilterAssignee(selected ? null : a.id)}
                    className={cn(
                      'rounded-full transition-all ring-offset-1',
                      selected ? 'ring-2 ring-[#0F2D52]' : 'hover:ring-2 hover:ring-slate-300'
                    )}
                    title={a.name}
                  >
                    <UserAvatar name={a.name} profilePicUrl={a.picUrl} size="xs" />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Views */}
      {view === 'board' && (
        <div className="flex-1 overflow-x-auto bg-slate-100 px-6 py-5">
          <DndContext
            sensors={sensors}
            collisionDetection={closestCorners}
            onDragStart={handleDragStart}
            onDragOver={handleDragOver}
            onDragEnd={handleDragEnd}
          >
            <div className="flex gap-2 h-full items-stretch">
              {COLUMNS.map(status => (
                <KanbanColumn
                  key={status}
                  status={status}
                  tasks={getColumnTasks(status)}
                  onTaskClick={task => handleTaskClick(task.id)}
                  onAddTask={() => setCreateModalStatus(status)}
                  labelColorMap={labelColorMap}
                  membersMap={membersMap}
                />
              ))}
            </div>
            <DragOverlay>
              {activeTask && (
                <TaskCard task={activeTask} onClick={() => null} labelColorMap={labelColorMap} />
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

      {view === 'timeline' && (
        <div className="flex-1 overflow-hidden">
          <ProjectTimelineView tasks={tasks} onTaskClick={handleTaskClick} />
        </div>
      )}

      {view === 'users' && (
        <div className="flex-1 overflow-x-auto">
          <ProjectUsersView
            tasks={tasks}
            members={project?.members ?? []}
            onTaskClick={handleTaskClick}
            onTaskUpdated={updated => setTasks(prev => prev.map(t => t.id === updated.id ? updated : t))}
            labelColorMap={labelColorMap}
          />
        </div>
      )}

      {/* Task detail drawer */}
      <TaskDetailDrawer
        taskId={selectedTaskId}
        initialTask={tasks.find(t => t.id === selectedTaskId)}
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
        onClose={() => {
          setMembersOpen(false);
          if (projectId) getProject(projectId).then(setProject).catch(() => null);
        }}
        projectId={projectId!}
        readOnly={!canManageMembers}
      />
    </div>
  );
}
