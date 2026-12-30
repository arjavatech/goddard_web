import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Plus, Users, CheckSquare, MoreVertical, Trash2, Pencil,
  List, LayoutGrid, Search, X, Filter,
} from 'lucide-react';
import { listProjects, deleteProject, type TaskProjectItem } from '../../../services/api/tasks';
import { useUserContext } from '../../../contexts/UserContext';
import { useToast } from '../../../contexts/ToastContext';
import { CreateProjectModal } from '../../../components/tasks/CreateProjectModal';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { DataGrid, type ColumnDef } from '../../../components/ui/data-grid';
import { usePagination } from '../../../hooks/usePagination';
import { usePageSize } from '../../../hooks/usePageSize';
import { cn } from '../../../lib/utils';

export function ProjectsHome() {
  const { schoolSlug } = useParams<{ schoolSlug: string }>();
  const navigate = useNavigate();
  const { userData } = useUserContext();
  const { showToast } = useToast();
  const [projects, setProjects] = useState<TaskProjectItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [editProject, setEditProject] = useState<TaskProjectItem | null>(null);
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);

  // Search / filter / view
  const [searchQuery, setSearchQuery] = useState('');
  const [accessLevelFilter, setAccessLevelFilter] = useState('all');
  const [showFilters, setShowFilters] = useState(false);
  const [viewMode, setViewMode] = useState<'table' | 'card'>(
    () => (localStorage.getItem('taskProjectViewMode') as 'table' | 'card') || 'card'
  );
  const handleViewModeChange = (mode: 'table' | 'card') => {
    setViewMode(mode);
    localStorage.setItem('taskProjectViewMode', mode);
  };
  const [itemsPerPage, setItemsPerPage] = usePageSize('taskProject', 10);

  useEffect(() => { loadProjects(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const loadProjects = async () => {
    setLoading(true);
    try {
      const data = await listProjects(userData?.schoolId ?? undefined);
      setProjects(data);
    } catch {
      showToast('error', 'Failed to load projects');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (project: TaskProjectItem) => {
    if (!confirm(`Delete "${project.name}"? All tasks will be permanently removed.`)) return;
    try {
      await deleteProject(project.id);
      setProjects(prev => prev.filter(p => p.id !== project.id));
      showToast('success', 'Project deleted');
    } catch {
      showToast('error', 'Failed to delete project');
    }
    setMenuOpenId(null);
  };

  const filtered = useMemo(() => {
    let list = projects;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      list = list.filter(p =>
        p.name.toLowerCase().includes(q) || p.description?.toLowerCase().includes(q)
      );
    }
    if (accessLevelFilter !== 'all') {
      list = list.filter(p => p.userAccessLevel === accessLevelFilter);
    }
    return list;
  }, [projects, searchQuery, accessLevelFilter]);

  const { currentPage, totalPages, paginatedData, setCurrentPage } = usePagination({
    data: filtered,
    itemsPerPage,
  });

  const activeFilterCount = accessLevelFilter !== 'all' ? 1 : 0;

  const columns: ColumnDef<TaskProjectItem>[] = [
    {
      id: 'name',
      header: 'Project',
      cell: (p) => (
        <span className="font-semibold text-[#0F2D52] cursor-pointer hover:underline">
          {p.name}
        </span>
      ),
    },
    {
      id: 'description',
      header: 'Description',
      cell: (p) => (
        <span className="text-slate-500 text-sm line-clamp-1">{p.description || '—'}</span>
      ),
    },
    {
      id: 'taskCount',
      header: 'Tasks',
      className: 'w-24',
      cell: (p) => (
        <span className="flex items-center gap-1.5 text-sm text-slate-600">
          <CheckSquare className="w-3.5 h-3.5 text-slate-400" />
          {p.taskCount}
        </span>
      ),
    },
    {
      id: 'memberCount',
      header: 'Members',
      className: 'w-24',
      cell: (p) => (
        <span className="flex items-center gap-1.5 text-sm text-slate-600">
          <Users className="w-3.5 h-3.5 text-slate-400" />
          {p.memberCount}
        </span>
      ),
    },
    {
      id: 'userAccessLevel',
      header: 'Access',
      className: 'w-28',
      cell: (p) => p.userAccessLevel ? (
        <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-[#EFF5FB] text-[#0F2D52]">
          {p.userAccessLevel}
        </span>
      ) : null,
    },
    {
      id: 'actions',
      header: '',
      className: 'w-20',
      hideInCardBody: true,
      cell: (p) => (
        <div className="flex items-center gap-1">
          <button
            className="p-1.5 rounded-lg text-slate-400 hover:text-[#0F2D52] hover:bg-slate-100 transition-colors"
            onClick={(e) => { e.stopPropagation(); setEditProject(p); }}
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
            onClick={(e) => { e.stopPropagation(); handleDelete(p); }}
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="p-6 max-w-6xl mx-auto">
      {/* Page header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Task Projects</h1>
          <p className="text-sm text-slate-500 mt-0.5">Manage and track team tasks across projects</p>
        </div>
        <Button onClick={() => setShowCreate(true)} className="flex items-center gap-2">
          <Plus className="w-4 h-4" />
          New Project
        </Button>
      </div>

      {/* Controls bar */}
      <div className="flex flex-col gap-3 mb-4">
        <div className="flex items-center gap-2">
          {/* Search */}
          <div className="relative flex-1 min-w-0">
            <Search className={`absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 transition-colors ${searchQuery ? 'text-[#0F2D52]' : 'text-slate-400'}`} />
            <Input
              placeholder="Search projects..."
              className="pl-10 pr-4 h-9 rounded-xl focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] bg-white border-slate-200 text-sm placeholder:text-slate-400"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <Button
                variant="ghost"
                size="icon"
                className="absolute right-2 top-1/2 -translate-y-1/2 h-6 w-6 text-slate-400 hover:text-slate-600 rounded-md"
                onClick={() => setSearchQuery('')}
              >
                <X className="h-3 w-3" />
              </Button>
            )}
          </div>

          {/* Filter toggle */}
          <Button
            variant="outline"
            onClick={() => setShowFilters(v => !v)}
            size="sm"
            className="h-9 rounded-xl bg-white text-[#0F2D52] border border-slate-200 hover:bg-slate-50 transition-all duration-200 relative font-bold text-xs px-3 flex-shrink-0"
          >
            {showFilters ? <X className="h-4 w-4 sm:mr-1.5" /> : <Filter className="h-4 w-4 sm:mr-1.5" />}
            <span className="hidden sm:inline">{showFilters ? 'Hide Filters' : 'Filters'}</span>
            {!showFilters && activeFilterCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#0F2D52] text-[9px] font-bold text-white">
                {activeFilterCount}
              </span>
            )}
          </Button>

          {/* View toggle */}
          <div className="flex items-center gap-1 bg-slate-100/80 p-1 rounded-xl border border-slate-200/50 shadow-xs flex-shrink-0">
            <button
              type="button"
              onClick={() => handleViewModeChange('table')}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-all ${
                viewMode === 'table'
                  ? 'bg-white text-[#0F2D52] shadow-xs'
                  : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50/50'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              <span>Table</span>
            </button>
            <button
              type="button"
              onClick={() => handleViewModeChange('card')}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-all ${
                viewMode === 'card'
                  ? 'bg-white text-[#0F2D52] shadow-xs'
                  : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50/50'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>Cards</span>
            </button>
          </div>
        </div>

        {/* Result count */}
        {!loading && (
          <div className="text-xs text-slate-500">
            {filtered.length} of {projects.length} project{projects.length !== 1 ? 's' : ''}
          </div>
        )}

        {/* Filter panel */}
        {showFilters && (
          <div className="bg-slate-50/80 border border-slate-200 rounded-xl p-4 flex flex-wrap items-end gap-4">
            <div className="flex flex-col gap-1 min-w-[160px]">
              <label className="text-xs font-semibold text-slate-600">Access Level</label>
              <select
                value={accessLevelFilter}
                onChange={e => setAccessLevelFilter(e.target.value)}
                className="h-9 rounded-xl border border-slate-200 bg-white text-sm px-3 text-slate-700 focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] outline-none"
              >
                <option value="all">All</option>
                <option value="admin">Admin</option>
                <option value="member">Member</option>
                <option value="viewer">Viewer</option>
              </select>
            </div>
            {activeFilterCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                className="h-9 text-xs text-slate-500 hover:text-red-600"
                onClick={() => setAccessLevelFilter('all')}
              >
                Clear filters
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Data grid */}
      <DataGrid
        data={paginatedData}
        columns={columns}
        viewMode={viewMode}
        loading={loading}
        loadingMessage="Loading projects..."
        emptyMessage={
          searchQuery || accessLevelFilter !== 'all'
            ? 'No projects match the current filters.'
            : 'No projects yet. Create your first project to start tracking tasks.'
        }
        currentPage={currentPage}
        totalPages={totalPages}
        totalItems={filtered.length}
        itemsPerPage={itemsPerPage}
        onPageChange={setCurrentPage}
        onPageSizeChange={setItemsPerPage}
        gridClassName="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
        onRowClick={(p) => navigate(`/${schoolSlug}/admin/tasks/${p.id}`)}
        renderCard={(project) => (
          <div
            key={project.id}
            className={cn(
              'relative bg-white rounded-2xl border border-slate-200 p-5 cursor-pointer',
              'hover:border-[#0F2D52]/30 hover:shadow-sm transition-all duration-150 group'
            )}
            onClick={() => navigate(`/${schoolSlug}/admin/tasks/${project.id}`)}
          >
            {/* Menu button */}
            <button
              className="absolute top-3 right-3 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 opacity-0 group-hover:opacity-100 transition-all"
              onClick={e => { e.stopPropagation(); setMenuOpenId(menuOpenId === project.id ? null : project.id); }}
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            {/* Dropdown */}
            {menuOpenId === project.id && (
              <div
                className="absolute top-10 right-3 z-20 bg-white border border-slate-200 rounded-xl shadow-lg py-1 min-w-[140px]"
                onClick={e => e.stopPropagation()}
              >
                <button
                  onClick={() => { setEditProject(project); setMenuOpenId(null); }}
                  className="flex items-center gap-2 w-full px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  <Pencil className="w-4 h-4" />
                  Edit project
                </button>
                <button
                  onClick={() => handleDelete(project)}
                  className="flex items-center gap-2 w-full px-3 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                  Delete project
                </button>
              </div>
            )}

            <h3 className="text-base font-semibold text-slate-900 mb-1 pr-6">{project.name}</h3>
            {project.description && (
              <p className="text-sm text-slate-500 mb-4 line-clamp-2">{project.description}</p>
            )}

            <div className="flex items-center gap-4 mt-auto">
              <span className="flex items-center gap-1.5 text-xs text-slate-500">
                <CheckSquare className="w-3.5 h-3.5" />
                {project.taskCount} tasks
              </span>
              <span className="flex items-center gap-1.5 text-xs text-slate-500">
                <Users className="w-3.5 h-3.5" />
                {project.memberCount} members
              </span>
              {project.userAccessLevel && (
                <span className="ml-auto text-xs font-medium px-2 py-0.5 rounded-full bg-[#EFF5FB] text-[#0F2D52]">
                  {project.userAccessLevel}
                </span>
              )}
            </div>
          </div>
        )}
      />

      {/* Click-outside to close card menu */}
      {menuOpenId && (
        <div className="fixed inset-0 z-10" onClick={() => setMenuOpenId(null)} />
      )}

      <CreateProjectModal
        open={showCreate || !!editProject}
        onClose={() => { setShowCreate(false); setEditProject(null); }}
        schoolId={userData?.schoolId ?? undefined}
        onCreated={async () => {
          const updated = await listProjects(userData?.schoolId ?? undefined);
          setProjects(updated);
        }}
        editProject={editProject}
        onUpdated={project => setProjects(prev => prev.map(p => p.id === project.id ? project : p))}
      />
    </div>
  );
}
