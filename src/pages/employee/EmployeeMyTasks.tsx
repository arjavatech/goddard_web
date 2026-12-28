import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CheckSquare, Layers, Calendar, AlertCircle } from 'lucide-react';
import { listProjects, getMyTasks, listMembers, TaskProjectItem, TaskItem, ProjectMember, TaskDetailFull } from '../../services/api/tasks';
import { TaskDetailDrawer } from '../../components/tasks/TaskDetailDrawer';
import { useAuth } from '../../services/auth/useAuth';
import { cn } from '../../lib/utils';

const STATUS_BADGE: Record<string, string> = {
  backlog:    'bg-slate-100 text-slate-500',
  todo:       'bg-blue-50 text-blue-600',
  in_progress:'bg-amber-50 text-amber-700',
  in_review:  'bg-purple-50 text-purple-700',
  done:       'bg-emerald-50 text-emerald-700',
  cancelled:  'bg-slate-100 text-slate-400',
};

function statusLabel(s: string) {
  return s.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

function isOverdue(task: TaskItem) {
  if (!task.dueDate) return false;
  if (task.status === 'done' || task.status === 'cancelled') return false;
  return new Date(task.dueDate) < new Date();
}

export function EmployeeMyTasks() {
  const { schoolSlug } = useParams<{ schoolSlug: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [projects, setProjects]           = useState<TaskProjectItem[]>([]);
  const [tasks, setTasks]                 = useState<TaskItem[]>([]);
  const [members, setMembers]             = useState<ProjectMember[]>([]);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [loading, setLoading]             = useState(true);
  const [error, setError]                 = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    Promise.all([listProjects(), getMyTasks()])
      .then(([p, t]) => { setProjects(p); setTasks(t); })
      .catch(() => setError('Failed to load tasks'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!selectedTaskId) { setMembers([]); return; }
    const task = tasks.find(t => t.id === selectedTaskId);
    if (!task) return;
    listMembers(task.projectId).then(setMembers).catch(() => {});
  }, [selectedTaskId, tasks]);

  function handleTaskUpdated(updated: TaskDetailFull) {
    setTasks(prev => prev.map(t => t.id === updated.id ? { ...t, ...updated } : t));
  }

  function handleTaskDeleted(taskId: string) {
    setTasks(prev => prev.filter(t => t.id !== taskId));
    setSelectedTaskId(null);
  }

  const projectMap = Object.fromEntries(projects.map(p => [p.id, p]));

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#0F2D52]" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-2 text-slate-500">
        <AlertCircle className="h-8 w-8 text-red-400" />
        <p>{error}</p>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-8">
      {/* My Projects */}
      <section>
        <h2 className="text-base font-semibold text-[#0F2D52] mb-3 flex items-center gap-2">
          <Layers className="h-4 w-4" /> My Projects
        </h2>
        {projects.length === 0 ? (
          <p className="text-sm text-slate-400">You are not a member of any projects yet.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {projects.map(p => (
              <button
                key={p.id}
                onClick={() => navigate(`/${schoolSlug}/admin/tasks/${p.id}`)}
                className="text-left border border-slate-200 rounded-xl p-4 bg-white hover:border-[#0F2D52]/30 hover:shadow-sm transition-all"
              >
                <p className="font-semibold text-slate-800 text-sm truncate">{p.name}</p>
                {p.description && <p className="text-xs text-slate-400 mt-0.5 line-clamp-2">{p.description}</p>}
                <div className="flex items-center gap-3 mt-3 text-xs text-slate-500">
                  <span className="flex items-center gap-1">
                    <CheckSquare className="h-3.5 w-3.5" /> {p.taskCount} tasks
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-3.5 h-3.5 rounded-full bg-slate-200 flex items-center justify-center text-[9px] font-bold">
                      {p.memberCount}
                    </span> members
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* My Assigned Tasks */}
      <section>
        <h2 className="text-base font-semibold text-[#0F2D52] mb-3 flex items-center gap-2">
          <CheckSquare className="h-4 w-4" /> My Assigned Tasks
        </h2>
        {tasks.length === 0 ? (
          <p className="text-sm text-slate-400">No tasks assigned to you.</p>
        ) : (
          <div className="border border-slate-200 rounded-xl overflow-hidden bg-white divide-y divide-slate-100">
            {tasks.map(task => {
              const proj = projectMap[task.projectId];
              const overdue = isOverdue(task);
              return (
                <button
                  key={task.id}
                  onClick={() => setSelectedTaskId(task.id)}
                  className="w-full text-left px-4 py-3 hover:bg-[#EFF5FB] transition-colors flex items-start gap-3"
                >
                  {/* Priority dot */}
                  <div className={cn('mt-1.5 w-2 h-2 rounded-full flex-shrink-0',
                    task.priority === 'critical' ? 'bg-red-500' :
                    task.priority === 'high'     ? 'bg-orange-400' :
                    task.priority === 'medium'   ? 'bg-amber-400' : 'bg-slate-300'
                  )} />
                  <div className="flex-1 min-w-0">
                    <p className={cn('text-sm font-medium truncate', overdue ? 'text-red-600' : 'text-slate-800')}>
                      {task.title}
                    </p>
                    {proj && <p className="text-xs text-slate-400 mt-0.5 truncate">{proj.name}</p>}
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                    <span className={cn('text-[10px] font-semibold px-2 py-0.5 rounded-full', STATUS_BADGE[task.status] ?? 'bg-slate-100 text-slate-500')}>
                      {statusLabel(task.status)}
                    </span>
                    {task.dueDate && (
                      <span className={cn('text-xs flex items-center gap-0.5', overdue ? 'text-red-500' : 'text-slate-400')}>
                        <Calendar className="h-3 w-3" />
                        {new Date(task.dueDate).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <TaskDetailDrawer
        taskId={selectedTaskId}
        members={members}
        currentUserId={user?.id}
        onClose={() => setSelectedTaskId(null)}
        onTaskUpdated={handleTaskUpdated}
        onTaskDeleted={handleTaskDeleted}
      />
    </div>
  );
}
