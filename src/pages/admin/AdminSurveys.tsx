import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ClipboardList, CheckCircle, Clock, ChevronRight, Calendar, Search, Filter, X, Eye
} from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../components/ui/select';
import { SortDropdown, sortItems } from '../../components/ui/sort-dropdown';
import { usePagination } from '../../hooks/usePagination';
import { usePageSize } from '../../hooks/usePageSize';
import { listMySurveys, type MySurveyItem, AUDIENCE_LABELS, type SurveyAudience } from '../../services/api/surveys';
import { useUserContext } from '../../contexts/UserContext';
import { cn } from '../../lib/utils';

const AUDIENCE_COLOR: Record<SurveyAudience, string> = {
  parents: 'bg-blue-50 text-blue-700',
  employees: 'bg-purple-50 text-purple-700',
  admins: 'bg-rose-50 text-rose-700',
  all_staff: 'bg-indigo-50 text-indigo-700',
  classroom: 'bg-teal-50 text-teal-700',
  everyone: 'bg-violet-50 text-violet-700',
  owners_only: 'bg-amber-50 text-amber-700',
  superadmin_only: 'bg-indigo-100 text-indigo-800',
  admin_leadership: 'bg-violet-50 text-violet-700',
  vendors: 'bg-teal-100 text-teal-800',
  employee_vendors: 'bg-cyan-50 text-cyan-700',
  all_staff_full: 'bg-slate-100 text-slate-700',
};

function formatDate(iso: string | undefined): string {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

const SORT_OPTIONS = [
  { label: 'Title A–Z', sortBy: 'title', sortOrder: 'asc' as const },
  { label: 'Title Z–A', sortBy: 'title', sortOrder: 'desc' as const },
  { label: 'Expires Soonest', sortBy: 'expires', sortOrder: 'asc' as const },
  { label: 'Expires Latest', sortBy: 'expires', sortOrder: 'desc' as const },
  { label: 'Newest First', sortBy: 'created', sortOrder: 'desc' as const },
  { label: 'Oldest First', sortBy: 'created', sortOrder: 'asc' as const },
];
const SORT_LABELS: Record<string, string> = { title: 'Title', expires: 'Expires', created: 'Created' };

export function AdminSurveys() {
  const navigate = useNavigate();
  const { schoolSlug } = useParams<{ schoolSlug: string }>();
  const { userData, schoolSubdomain } = useUserContext();
  const schoolPrefix = `/${schoolSlug || schoolSubdomain || userData?.schoolId || 'goddard'}`;

  const [tab, setTab] = useState<'pending' | 'completed'>('pending');
  const [search, setSearch] = useState('');
  const [audienceFilter, setAudienceFilter] = useState('all');
  const [showFilters, setShowFilters] = useState(false);
  const [sortBy, setSortBy] = useState('title');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [itemsPerPage, setItemsPerPage] = usePageSize('admin-surveys', 10);
  const [surveys, setSurveys] = useState<MySurveyItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const schoolId = userData?.schoolId;
    if (!schoolId) return;
    setLoading(true);
    listMySurveys({ schoolId, audience: audienceFilter === 'all' ? undefined : audienceFilter })
      .then(data => { setSurveys(data); setLoading(false); })
      .catch(() => setLoading(false));
  }, [userData?.schoolId, audienceFilter]);

  const completedSurveys = surveys.filter(s => s.has_responded);
  const pendingSurveys = surveys.filter(s => s.status === 'published' && !s.has_responded);
  const displaySurveys = tab === 'pending' ? pendingSurveys : completedSurveys;

  const filtered = displaySurveys.filter(s => {
    const q = search.toLowerCase();
    return !q || s.title.toLowerCase().includes(q) || (s.description ?? '').toLowerCase().includes(q);
  });

  const sorted = sortItems(filtered, sortBy, sortOrder, (s, key) => {
    if (key === 'expires') return s.expires_at ?? '';
    if (key === 'created') return s.created_at ?? '';
    return s.title;
  });

  const { currentPage, totalPages, paginatedData: pagedSurveys, setCurrentPage } =
    usePagination({ data: sorted, itemsPerPage });

  useEffect(() => { setCurrentPage(1); }, [tab, search, audienceFilter, sortBy, sortOrder]);

  const hasFilter = audienceFilter !== 'all';

  return (
    
      <div className="container mx-auto px-2 sm:px-4 py-0 pb-12 space-y-4">

        {/* Header */}
        <div className="flex items-center gap-3 mt-16 sm:mt-4 bg-white p-4 sm:p-5 rounded-2xl border border-slate-100 shadow-xs">
          <div className="h-10 w-10 rounded-xl bg-[#EFF5FB] flex items-center justify-center shrink-0">
            <ClipboardList className="h-5 w-5 text-[#0F2D52]" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold text-[#0F2D52]">My Surveys</h1>
            <p className="text-xs text-slate-500 mt-0.5">Surveys from your school that require your personal response</p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 border-b border-slate-100">
          <button
            onClick={() => setTab('pending')}
            className={cn(
              'flex items-center gap-2 px-4 py-2.5 text-sm font-semibold transition-all duration-150 border-b-2 -mb-px',
              tab === 'pending' ? 'border-[#0F2D52] text-[#0F2D52]' : 'border-transparent text-slate-400 hover:text-slate-700'
            )}
          >
            <Clock className="h-4 w-4" /> Pending
            {pendingSurveys.length > 0 && (
              <span className="bg-red-500 text-white text-[10px] font-bold rounded-full px-1.5 py-0.5 min-w-[18px] text-center">
                {pendingSurveys.length}
              </span>
            )}
          </button>
          <button
            onClick={() => setTab('completed')}
            className={cn(
              'flex items-center gap-2 px-4 py-2.5 text-sm font-semibold transition-all duration-150 border-b-2 -mb-px',
              tab === 'completed' ? 'border-[#0F2D52] text-[#0F2D52]' : 'border-transparent text-slate-400 hover:text-slate-700'
            )}
          >
            <CheckCircle className="h-4 w-4" /> Completed
          </button>
        </div>

        {/* Search + Controls */}
        <div className="flex gap-2 items-center flex-wrap">
          <div className="relative flex-1 min-w-[180px]">
            <Search className={cn('absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 transition-colors', search ? 'text-[#0F2D52]' : 'text-slate-400')} />
            <Input
              placeholder="Search surveys..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-10 pr-8 h-9 rounded-xl text-sm border-slate-200 bg-white"
            />
            {search && (
              <button onClick={() => setSearch('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowFilters(p => !p)}
            className="h-9 rounded-xl bg-white text-[#0F2D52] border-slate-200 font-bold text-xs px-3 relative shrink-0"
          >
            {showFilters ? <X className="h-4 w-4 sm:mr-1.5" /> : <Filter className="h-4 w-4 sm:mr-1.5" />}
            <span className="hidden sm:inline">{showFilters ? 'Hide Filters' : 'Filters'}</span>
            {!showFilters && hasFilter && (
              <span className="absolute -top-1.5 -right-1.5 h-4 w-4 rounded-full bg-[#0F2D52] text-[9px] text-white font-bold flex items-center justify-center">1</span>
            )}
          </Button>
          <SortDropdown
            currentSortBy={sortBy}
            currentSortOrder={sortOrder}
            options={SORT_OPTIONS}
            labels={SORT_LABELS}
            onSort={(by, order) => { setSortBy(by); setSortOrder(order); }}
          />
        </div>

        {/* Filter Panel */}
        {showFilters && (
          <div className="p-4 bg-white rounded-xl border border-slate-100 shadow-sm space-y-3">
            {hasFilter && (
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400 font-bold uppercase tracking-wider">1 filter applied</span>
                <Button variant="outline" size="sm" onClick={() => setAudienceFilter('all')} className="h-8 text-xs rounded-lg">
                  <X className="h-3.5 w-3.5 mr-1" /> Clear All
                </Button>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-500">Audience</label>
                <Select value={audienceFilter} onValueChange={v => { setAudienceFilter(v); setCurrentPage(1); }}>
                  <SelectTrigger className="h-9 rounded-xl text-sm border-slate-200">
                    <SelectValue placeholder="All audiences" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All</SelectItem>
                    <SelectItem value="admins">{AUDIENCE_LABELS['admins']}</SelectItem>
                    <SelectItem value="all_staff">{AUDIENCE_LABELS['all_staff']}</SelectItem>
                    <SelectItem value="owners_only">{AUDIENCE_LABELS['owners_only']}</SelectItem>
                    <SelectItem value="superadmin_only">{AUDIENCE_LABELS['superadmin_only']}</SelectItem>
                    <SelectItem value="admin_leadership">{AUDIENCE_LABELS['admin_leadership']}</SelectItem>
                    <SelectItem value="vendors">{AUDIENCE_LABELS['vendors']}</SelectItem>
                    <SelectItem value="employee_vendors">{AUDIENCE_LABELS['employee_vendors']}</SelectItem>
                    <SelectItem value="all_staff_full">{AUDIENCE_LABELS['all_staff_full']}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        )}

        {/* Survey Cards Container with white background */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 animate-pulse">
                <div className="flex items-start gap-3">
                  <div className="h-10 w-10 rounded-xl bg-slate-200 shrink-0" />
                  <div className="flex-1 space-y-2 pt-1">
                    <div className="h-4 bg-slate-200 rounded w-3/4" />
                    <div className="h-3 bg-slate-200 rounded w-1/2" />
                  </div>
                </div>
                <div className="flex gap-2 mt-4">
                  <div className="h-5 bg-slate-200 rounded-full w-20" />
                  <div className="h-5 bg-slate-200 rounded-full w-16" />
                </div>
                <div className="mt-4 h-9 bg-slate-200 rounded-xl w-full" />
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
            {/* Records per page selector - Top right */}
            {sorted.length > 0 && (
              <div className="flex justify-end items-center px-4 py-3 border-b border-slate-200 bg-white">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500 font-medium">Records per page:</span>
                  <Select value={String(itemsPerPage)} onValueChange={v => { setItemsPerPage(Number(v)); setCurrentPage(1); }}>
                    <SelectTrigger className="h-8 w-16 rounded-lg text-xs border-slate-200">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {[5, 10, 25].map(n => <SelectItem key={n} value={String(n)}>{n}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}

            {/* Survey Cards */}
            {sorted.length === 0 ? (
              <div className="p-14 text-center">
                <ClipboardList className="h-10 w-10 mx-auto mb-4 text-slate-200" />
                <p className="font-semibold text-slate-500">
                  {search || hasFilter ? 'No surveys match your search' : tab === 'pending' ? 'No pending surveys' : 'No completed surveys yet'}
                </p>
                <p className="text-sm text-slate-400 mt-1">
                  {search || hasFilter ? 'Try clearing your filters.' : tab === 'pending' ? "You're all caught up! Check back when new surveys are published." : 'Surveys you respond to will appear here.'}
                </p>
              </div>
            ) : (
              <div className="p-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {pagedSurveys.map(survey => {
                    const isExpired = survey.status === 'expired';
                    return (
                      <div key={survey.id} className="bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-all duration-200 overflow-hidden flex flex-col">
                        <div className="p-5 space-y-4 flex-1">
                          <div className="flex items-start gap-3">
                            <div className="h-10 w-10 rounded-xl bg-[#EFF5FB] flex items-center justify-center shrink-0 mt-0.5">
                              <ClipboardList className="h-5 w-5 text-[#0F2D52]" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <h3 className="font-extrabold text-slate-900 leading-snug line-clamp-2">{survey.title}</h3>
                              <p className="text-xs text-slate-400 mt-1 line-clamp-2 min-h-[2.5rem]">{survey.description}</p>
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${AUDIENCE_COLOR[survey.audience as SurveyAudience]}`}>
                              {AUDIENCE_LABELS[survey.audience as SurveyAudience]}
                            </span>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-600">
                              {survey.question_count} questions
                            </span>
                            {survey.expires_at && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700">
                                <Calendar className="h-3 w-3" />
                                {isExpired ? 'Expired' : 'Expires'} {formatDate(survey.expires_at)}
                              </span>
                            )}
                            {tab === 'completed' && survey.submitted_at && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700">
                                <CheckCircle className="h-3 w-3" /> Submitted {formatDate(survey.submitted_at)}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="px-5 pb-4">
                          {tab === 'pending' && !isExpired ? (
                            <Button
                              className="w-full rounded-xl bg-[#0F2D52] hover:bg-[#1a3a6b] text-white gap-1.5 shadow-sm"
                              onClick={() => navigate(`${schoolPrefix}/admin/surveys/${survey.id}/respond`)}
                            >
                              Fill Out <ChevronRight className="h-4 w-4" />
                            </Button>
                          ) : isExpired ? (
                            <Button variant="outline" className="w-full rounded-xl text-slate-500" disabled>
                              <Clock className="h-4 w-4 mr-2 text-slate-400" /> Survey Expired
                            </Button>
                          ) : survey.is_anonymous ? (
                            <Button variant="outline" className="w-full rounded-xl text-slate-500" disabled>
                              <CheckCircle className="h-4 w-4 mr-2 text-emerald-500" /> Response Submitted
                            </Button>
                          ) : (
                            <Button
                              variant="outline"
                              className="w-full rounded-xl text-slate-600 hover:bg-[#EFF5FB] hover:text-[#0F2D52] hover:border-[#0F2D52]"
                              onClick={() => navigate(`${schoolPrefix}/admin/surveys/${survey.id}/my-response`)}
                            >
                              <Eye className="h-4 w-4 mr-2" /> View My Response
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Footer: Pagination footer - Always visible when surveys exist */}
            {sorted.length > 0 && (
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-4 py-3 border-t border-slate-200 bg-white">
                <div className="text-xs text-slate-500 text-center sm:text-left">
                  Showing <span className="font-semibold text-slate-900">{sorted.length === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1}</span>–<span className="font-semibold text-slate-900">{Math.min(currentPage * itemsPerPage, sorted.length)}</span> of <span className="font-semibold text-slate-900">{sorted.length}</span>
                </div>
                <div className="flex items-center justify-center sm:justify-end gap-1.5">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage(Math.max(currentPage - 1, 1))}
                    disabled={currentPage === 1 || totalPages === 0}
                    className="h-8 px-3 rounded-xl text-xs font-bold border-slate-200"
                  >
                    Prev
                  </Button>
                  <span className="text-xs text-slate-500 font-semibold px-1 whitespace-nowrap">
                    {totalPages === 0 ? '0 / 0' : `${currentPage} / ${totalPages}`}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage(Math.min(currentPage + 1, totalPages))}
                    disabled={currentPage === totalPages || totalPages === 0}
                    className="h-8 px-3 rounded-xl text-xs font-bold border-slate-200"
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    
  );
}
