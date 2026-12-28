import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { CheckSquare, Users, Search, X, List, LayoutGrid, ArrowUpDown } from 'lucide-react';
import { listProjects, type TaskProjectItem } from '../../services/api/tasks';
import { DataGrid, type ColumnDef } from '../../components/ui/data-grid';
import { usePagination } from '../../hooks/usePagination';
import { usePageSize } from '../../hooks/usePageSize';
import { Input } from '../../components/ui/input';
import { Button } from '../../components/ui/button';
import { cn } from '../../lib/utils';

type SortKey = 'name' | 'taskCount' | 'memberCount';

export function EmployeeMyTasks() {
  const { schoolSlug } = useParams<{ schoolSlug: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const portal = location.pathname.includes('/vendor/') ? 'vendor' : 'teacher';

  const [projects, setProjects]   = useState<TaskProjectItem[]>([]);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortKey, setSortKey]     = useState<SortKey>('name');
  const [viewMode, setViewMode]   = useState<'table' | 'card'>(
    () => (localStorage.getItem('employeeProjectViewMode') as 'table' | 'card') || 'card'
  );
  const [itemsPerPage, setItemsPerPage] = usePageSize('employeeProject', 10);

  const handleViewModeChange = (mode: 'table' | 'card') => {
    setViewMode(mode);
    localStorage.setItem('employeeProjectViewMode', mode);
  };

  useEffect(() => {
    setLoading(true);
    listProjects()
      .then(setProjects)
      .catch(() => setError('Failed to load projects'))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    let list = projects;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      list = list.filter(p =>
        p.name.toLowerCase().includes(q) || p.description?.toLowerCase().includes(q)
      );
    }
    return [...list].sort((a, b) => {
      if (sortKey === 'taskCount')   return b.taskCount - a.taskCount;
      if (sortKey === 'memberCount') return b.memberCount - a.memberCount;
      return a.name.localeCompare(b.name);
    });
  }, [projects, searchQuery, sortKey]);

  const { currentPage, totalPages, paginatedData, setCurrentPage } = usePagination({
    data: filtered,
    itemsPerPage,
  });

  const goToProject = (p: TaskProjectItem) =>
    navigate(`/${schoolSlug}/${portal}/my-tasks/${p.id}`);

  if (error) {
    return (
      <div className="p-6 max-w-6xl mx-auto">
        <p className="text-sm text-red-500">{error}</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="p-6 max-w-6xl mx-auto">
        <div className="mb-6">
          <div className="h-8 w-40 bg-slate-200 rounded-lg animate-pulse mb-1" />
          <div className="h-4 w-56 bg-slate-100 rounded animate-pulse" />
        </div>
        <div className="h-9 w-72 bg-slate-100 rounded-xl animate-pulse mb-6" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="bg-white rounded-2xl border border-slate-200 p-5 animate-pulse">
              <div className="h-5 w-3/4 bg-slate-200 rounded mb-2" />
              <div className="h-4 w-full bg-slate-100 rounded mb-1" />
              <div className="h-4 w-2/3 bg-slate-100 rounded mb-5" />
              <div className="flex items-center gap-4">
                <div className="h-3.5 w-16 bg-slate-100 rounded" />
                <div className="h-3.5 w-16 bg-slate-100 rounded" />
                <div className="ml-auto h-5 w-14 bg-slate-100 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const columns: ColumnDef<TaskProjectItem>[] = [
    {
      id: 'name',
      header: 'Project',
      cell: (p) => (
        <span className="font-semibold text-[#0F2D52] cursor-pointer hover:underline">{p.name}</span>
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
  ];

  return (
    <div className="p-6 max-w-6xl mx-auto">
      {/* Page header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">My Projects</h1>
        <p className="text-sm text-slate-500 mt-0.5">Projects you have access to</p>
      </div>

      {/* Controls bar */}
      <div className="flex flex-col gap-3 mb-4">
        <div className="flex items-center gap-2">
          {/* Search */}
          <div className="relative flex-1 min-w-0">
            <Search className={cn('absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 transition-colors', searchQuery ? 'text-[#0F2D52]' : 'text-slate-400')} />
            <Input
              placeholder="Search projects..."
              className="pl-10 pr-4 h-9 rounded-xl focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] bg-white border-slate-200 text-sm placeholder:text-slate-400"
              value={searchQuery}
              onChange={e => { setSearchQuery(e.target.value); setCurrentPage(1); }}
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

          {/* Sort */}
          <div className="flex items-center gap-1.5 flex-shrink-0">
            <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />
            <select
              value={sortKey}
              onChange={e => { setSortKey(e.target.value as SortKey); setCurrentPage(1); }}
              className="h-9 rounded-xl border border-slate-200 bg-white text-xs font-medium px-2 text-slate-700 focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] outline-none"
            >
              <option value="name">Name</option>
              <option value="taskCount">Most Tasks</option>
              <option value="memberCount">Most Members</option>
            </select>
          </div>

          {/* View toggle */}
          <div className="flex items-center gap-1 bg-slate-100/80 p-1 rounded-xl border border-slate-200/50 shadow-xs flex-shrink-0">
            <button
              onClick={() => handleViewModeChange('table')}
              className={cn(
                'flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-all',
                viewMode === 'table' ? 'bg-white text-[#0F2D52] shadow-xs' : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50/50'
              )}
            >
              <List className="h-3.5 w-3.5" />
              <span>Table</span>
            </button>
            <button
              onClick={() => handleViewModeChange('card')}
              className={cn(
                'flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-all',
                viewMode === 'card' ? 'bg-white text-[#0F2D52] shadow-xs' : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50/50'
              )}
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
      </div>

      {/* Data grid with pagination */}
      <DataGrid
        data={paginatedData}
        columns={columns}
        viewMode={viewMode}
        loading={false}
        loadingMessage="Loading projects..."
        emptyMessage={
          searchQuery
            ? 'No projects match your search.'
            : 'You are not a member of any projects yet.'
        }
        currentPage={currentPage}
        totalPages={totalPages}
        totalItems={filtered.length}
        itemsPerPage={itemsPerPage}
        onPageChange={setCurrentPage}
        onPageSizeChange={setItemsPerPage}
        gridClassName="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
        onRowClick={goToProject}
        renderCard={(project) => (
          <div
            key={project.id}
            onClick={() => goToProject(project)}
            className={cn(
              'relative bg-white rounded-2xl border border-slate-200 p-5 cursor-pointer',
              'hover:border-[#0F2D52]/30 hover:shadow-sm transition-all duration-150'
            )}
          >
            <h3 className="text-base font-semibold text-slate-900 mb-1">{project.name}</h3>
            {project.description && (
              <p className="text-sm text-slate-500 mb-4 line-clamp-2">{project.description}</p>
            )}
            <div className="flex items-center gap-4 mt-3">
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
    </div>
  );
}
