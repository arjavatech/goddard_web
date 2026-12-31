import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowDown, ArrowUp, Calendar, CheckCircle, Eye, Filter, LayoutGrid, List, Search, ShieldCheck, SlidersHorizontal, X } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Checkbox } from '../../components/ui/checkbox';
import { Input } from '../../components/ui/input';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../../components/ui/dropdown-menu';
import { Pagination, MobilePagination } from '../../components/ui/pagination';
import { PageSizeSelector } from '../../components/ui/page-size-selector';
import { BulkActionBar } from '../../components/ui/BulkActionBar';
import { ApproveFormModal } from '../../components/admin/ApproveFormModal';
import { usePagination } from '../../hooks/usePagination';
import { usePageSize } from '../../hooks/usePageSize';
import { useUserContext } from '../../contexts/UserContext';
import { useToast } from '../../contexts/ToastContext';
import { bulkReviewStudentFormAssignments, bulkDeleteStudentFormAssignments, bulkReviewEmployeeFormAssignments, bulkDeleteEmployeeFormAssignments } from '../../services/api/admin';
import { updateEmployeeFormAssignmentSecure } from '../../services/api/employee';
import { fetchEmployeeFormReviewQueue, fetchStudentFormReviewQueue, type ReviewQueueItem } from '../../services/api/formReviewQueue';
import { formatSchoolDateTime } from '../../lib/schoolTime';

type Props = { kind: 'student' | 'teacher' };
type SortBy = 'date' | 'name';
type SortDirection = 'asc' | 'desc';

// Review timestamps are returned as a school-local wall-clock value. Do not
// let the browser reinterpret them in the reviewer's device timezone.
const displayDate = (value: string) => formatSchoolDateTime(value);
const initials = (name?: string) => (name || '').split(' ').filter(Boolean).map(part => part[0]).join('').slice(0, 2).toUpperCase() || '—';

export function FormReviewQueue({ kind }: Props) {
  const { userData, schoolSubdomain } = useUserContext();
  const { showToast } = useToast();
  const schoolId = userData?.schoolId;
  const isSuperAdminOrOwner = userData?.role?.toLowerCase() === 'superadmin';
  const storageKey = `${kind}FormReviewQueueView`;
  const [allItems, setItems] = useState<ReviewQueueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [formId, setFormId] = useState('');
  const [classroomId, setClassroomId] = useState('');
  const [sortBy, setSortBy] = useState<SortBy>('date');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [showFilters, setShowFilters] = useState(false);
  const [view, setView] = useState<'table' | 'card'>(() => (localStorage.getItem(storageKey) as 'table' | 'card') || 'table');
  const [itemsPerPage, setItemsPerPage] = usePageSize(`${kind}FormReviewQueue`, 10);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkApproveOpen, setBulkApproveOpen] = useState(false);
  const [bulkRejectOpen, setBulkRejectOpen] = useState(false);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [bulkRejectReason, setBulkRejectReason] = useState('');
  const [isBulkLoading, setIsBulkLoading] = useState(false);
  const [roleFilter, setRoleFilter] = useState<string>('');
  const [isSecureFilter, setIsSecureFilter] = useState<'' | 'true' | 'false'>('');
  const [pendingRowSecure, setPendingRowSecure] = useState<{ rowId: string; name: string; newVal: boolean } | null>(null);
  const [isRowSecureLoading, setIsRowSecureLoading] = useState(false);

  useEffect(() => {
    if (!schoolId) return;
    let isMounted = true;
    (async () => {
      setLoading(true);
      try {
        const options = { schoolId };
        const response = kind === 'student' ? await fetchStudentFormReviewQueue(options) : await fetchEmployeeFormReviewQueue(options);
        if (isMounted) setItems(response);
      } finally { if (isMounted) setLoading(false); }
    })();
    return () => { isMounted = false; };
  }, [schoolId, kind]);

  const forms = useMemo(() => Array.from(new Map(allItems.map(item => [item.formTemplateId, item.formName])).entries()), [allItems]);
  const classrooms = useMemo(() => Array.from(new Map(allItems.filter(item => item.classroomId).map(item => [item.classroomId!, item.classroomName!])).entries()), [allItems]);
  const filteredItems = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const next = allItems.filter(item => {
      const matchesForm = !formId || item.formTemplateId === formId;
      const matchesClassroom = kind !== 'student' || !classroomId || item.classroomId === classroomId;
      const matchesRole = kind !== 'teacher' || !roleFilter || item.assigneeType === roleFilter;
      const matchesSecure = kind === 'student' || !isSecureFilter || item.isSecure === (isSecureFilter === 'true');
      const searchable = kind === 'student'
        ? `${item.formName} ${item.studentName} ${item.parentName} ${item.parentEmail}`
        : `${item.formName} ${item.employeeName} ${item.employeeEmail}`;
      return matchesForm && matchesClassroom && matchesRole && matchesSecure && (!needle || searchable.toLowerCase().includes(needle));
    });
    next.sort((left, right) => {
      const leftValue = sortBy === 'name'
        ? (kind === 'student' ? left.studentName || '' : left.employeeName || '')
        : left.submittedAt;
      const rightValue = sortBy === 'name'
        ? (kind === 'student' ? right.studentName || '' : right.employeeName || '')
        : right.submittedAt;
      const comparison = leftValue.localeCompare(rightValue);
      return sortDirection === 'asc' ? comparison : -comparison;
    });
    return next;
  }, [allItems, search, formId, classroomId, roleFilter, isSecureFilter, sortBy, sortDirection, kind]);
  const {
    currentPage,
    totalPages,
    paginatedData: paginatedItems,
    setCurrentPage,
  } = usePagination({ data: filteredItems, itemsPerPage });
  const items = filteredItems;
  const activeFilters = Number(Boolean(formId)) + Number(kind === 'student' && Boolean(classroomId)) + Number(kind === 'teacher' && Boolean(roleFilter)) + Number(kind === 'teacher' && Boolean(isSecureFilter));
  const title = kind === 'student' ? 'Student Forms to Review' : 'Teacher Forms to Review';
  const subtitle = kind === 'student' ? 'Review submitted parent and guardian forms awaiting a decision' : 'Review submitted teacher forms awaiting a decision';
  const reviewPath = kind === 'teacher'
    ? `/${schoolSubdomain || 'goddard'}/admin/staff-forms/view`
    : `/${schoolSubdomain || 'goddard'}/admin/forms/view`;
  const clearFilters = () => { setFormId(''); setClassroomId(''); setRoleFilter(''); setIsSecureFilter(''); };
  const setViewMode = (next: 'table' | 'card') => { setView(next); localStorage.setItem(storageKey, next); };
  const handleSelectAll = (checked: boolean) => setSelectedIds(checked ? paginatedItems.map(r => r.assignmentId) : []);
  const handleToggleRow = (id: string, checked: boolean) => setSelectedIds(prev => checked ? [...new Set([...prev, id])] : prev.filter(x => x !== id));
  const handleBulkApprove = async (data: { formAcademicYear?: string; approvedFormName: string }) => {
    if (!schoolId || !selectedIds.length) return;
    setIsBulkLoading(true);
    try {
      if (kind === 'teacher') {
        await bulkReviewEmployeeFormAssignments(schoolId, selectedIds, 'approved');
      } else {
        await bulkReviewStudentFormAssignments(schoolId, selectedIds, 'approved', undefined, data.formAcademicYear || undefined, data.approvedFormName || undefined);
      }
      setItems(prev => prev.filter(r => !selectedIds.includes(r.assignmentId)));
      setSelectedIds([]); setBulkApproveOpen(false);
    } finally { setIsBulkLoading(false); }
  };
  const handleBulkReject = async () => {
    if (!schoolId || !selectedIds.length || !bulkRejectReason.trim()) return;
    setIsBulkLoading(true);
    try {
      if (kind === 'teacher') {
        await bulkReviewEmployeeFormAssignments(schoolId, selectedIds, 'rejected', bulkRejectReason.trim());
      } else {
        await bulkReviewStudentFormAssignments(schoolId, selectedIds, 'rejected', bulkRejectReason.trim());
      }
      setItems(prev => prev.filter(r => !selectedIds.includes(r.assignmentId)));
      setSelectedIds([]); setBulkRejectOpen(false); setBulkRejectReason('');
    } finally { setIsBulkLoading(false); }
  };
  const handleBulkDelete = async () => {
    if (!schoolId || !selectedIds.length) return;
    setIsBulkLoading(true);
    try {
      if (kind === 'teacher') {
        await bulkDeleteEmployeeFormAssignments(schoolId, selectedIds);
      } else {
        await bulkDeleteStudentFormAssignments(schoolId, selectedIds);
      }
      setItems(prev => prev.filter(r => !selectedIds.includes(r.assignmentId)));
      setSelectedIds([]); setBulkDeleteOpen(false);
    } finally { setIsBulkLoading(false); }
  };
  const handleConfirmRowSecure = async () => {
    if (!pendingRowSecure || !schoolId) return;
    const { rowId, newVal } = pendingRowSecure;
    setIsRowSecureLoading(true);
    setItems(prev => prev.map(i => i.assignmentId === rowId ? { ...i, isSecure: newVal } : i));
    try {
      await updateEmployeeFormAssignmentSecure(rowId, schoolId, newVal);
      setPendingRowSecure(null);
      showToast('success', newVal ? 'Marked as Secure' : 'Secure flag removed');
    } catch {
      setItems(prev => prev.map(i => i.assignmentId === rowId ? { ...i, isSecure: !newVal } : i));
      showToast('error', 'Failed to update secure flag');
    } finally { setIsRowSecureLoading(false); }
  };
  const sortLabel = sortBy === 'name' ? `Name — ${sortDirection === 'asc' ? 'A–Z' : 'Z–A'}` : `Date — ${sortDirection === 'desc' ? 'Recent First' : 'Recent Last'}`;
  const reviewState = (item: ReviewQueueItem) => ({
    form: { id: item.assignmentId, title: item.formName, status: item.status, lastUpdated: item.submittedAt, link: item.filloutFormId, recentEditLink: item.recentEditLink, recentPdfLink: item.recentPdfLink },
    childName: item.studentName, parentEmail: item.parentEmail, classDetails: item.classroomName, employeeName: item.employeeName,
    returnPath: `/${schoolSubdomain || 'goddard'}/admin/${kind === 'student' ? 'forms/review' : 'staff-forms/review'}`,
    filloutFormId: item.filloutFormId, recentEditLink: item.recentEditLink, recentPdfLink: item.recentPdfLink,
    ...(kind === 'teacher' ? { employeeFormAssignmentId: item.assignmentId } : { studentFormAssignmentId: item.assignmentId }),
    schoolId: item.schoolId, isEmployeeForm: kind === 'teacher',
    submissionSource: item.submissionSource,
  });

  if (loading && allItems.length === 0) return (<div className="flex items-center justify-center min-h-[400px] bg-white rounded-2xl border border-slate-100 shadow-xs mt-12 sm:mt-10 p-12 mx-auto"><div className="text-center animate-pulse"><div className="animate-spin rounded-full border-b-2 border-[#0F2D52] mx-auto mb-3 h-8 w-8" /><p className="text-slate-500 text-sm font-semibold">Loading forms to review...</p></div></div>);

  return (<>
    {bulkApproveOpen && kind === 'student' && (
      <ApproveFormModal
        open={bulkApproveOpen}
        onClose={() => setBulkApproveOpen(false)}
        onConfirm={handleBulkApprove}
        isEmployee={false}
        formTemplateName="Selected Forms"
        personName={`${selectedIds.length} Student${selectedIds.length !== 1 ? 's' : ''}`}
        isEditable={true}
        isSubmitting={isBulkLoading}
      />
    )}
    {bulkApproveOpen && kind === 'teacher' && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
        <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
          <h2 className="text-base font-extrabold text-slate-900">Approve {selectedIds.length} Form{selectedIds.length !== 1 ? 's' : ''}</h2>
          <p className="text-sm text-slate-500">The approved name will be generated as: <span className="font-semibold text-slate-700">[Form Name] – [Employee Name]</span></p>
          <div className="flex gap-3 justify-end">
            <Button variant="outline" size="sm" className="rounded-xl" onClick={() => setBulkApproveOpen(false)} disabled={isBulkLoading}>Cancel</Button>
            <Button size="sm" className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white" onClick={() => void handleBulkApprove({ approvedFormName: '' })} disabled={isBulkLoading}>{isBulkLoading ? 'Approving...' : 'Approve'}</Button>
          </div>
        </div>
      </div>
    )}
    {bulkRejectOpen && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
        <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
          <h2 className="text-base font-extrabold text-slate-900">Reject {selectedIds.length} Form{selectedIds.length !== 1 ? 's' : ''}</h2>
          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Reason <span className="text-red-500">*</span></label>
            <textarea className="w-full border border-slate-200 rounded-xl p-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500" rows={3} placeholder="Explain why these forms are being rejected..." value={bulkRejectReason} onChange={e => setBulkRejectReason(e.target.value)} />
          </div>
          <div className="flex gap-3 justify-end">
            <Button variant="outline" size="sm" className="rounded-xl" onClick={() => setBulkRejectOpen(false)} disabled={isBulkLoading}>Cancel</Button>
            <Button size="sm" className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white" onClick={() => void handleBulkReject()} disabled={!bulkRejectReason.trim() || isBulkLoading}>{isBulkLoading ? 'Rejecting...' : 'Reject'}</Button>
          </div>
        </div>
      </div>
    )}
    {bulkDeleteOpen && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
        <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
          <h2 className="text-base font-extrabold text-slate-900">Delete {selectedIds.length} Assignment{selectedIds.length !== 1 ? 's' : ''}?</h2>
          <p className="text-sm text-slate-600">This permanently removes these assignments and cannot be undone.</p>
          <div className="flex gap-3 justify-end">
            <Button variant="outline" size="sm" className="rounded-xl" onClick={() => setBulkDeleteOpen(false)} disabled={isBulkLoading}>Cancel</Button>
            <Button size="sm" className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white" onClick={() => void handleBulkDelete()} disabled={isBulkLoading}>{isBulkLoading ? 'Deleting...' : 'Delete'}</Button>
          </div>
        </div>
      </div>
    )}
  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="container mx-auto px-2 sm:px-4 py-0 sm:pt-12 space-y-6 pb-12">
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mt-16 sm:mt-4 bg-white p-6 rounded-2xl border border-slate-100 shadow-xs">
      <div><h1 className="text-xl sm:text-2xl font-extrabold text-slate-950 tracking-tight">{title}</h1><p className="text-xs sm:text-sm text-slate-400 font-semibold mt-0.5">{subtitle}</p></div>
    </div>

    <div className="grid grid-cols-2 gap-4 sm:gap-6">
      <Card className="h-full rounded-2xl border border-slate-100 hover:shadow-md transition-all duration-300 shadow-xs bg-white"><CardContent className="p-4 sm:p-5"><div className="flex items-center justify-between"><div className="min-w-0 flex-1"><p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1 truncate">Ready for Review</p><p className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">{items.length}</p></div><div className="p-2.5 bg-[#EFF5FB] rounded-xl flex-shrink-0 ml-2"><Calendar className="h-4 w-4 text-[#0F2D52]" /></div></div></CardContent></Card>
      <Card className="h-full rounded-2xl border border-slate-100 hover:shadow-md transition-all duration-300 shadow-xs bg-white"><CardContent className="p-4 sm:p-5"><div className="flex items-center justify-between"><div className="min-w-0 flex-1"><p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1 truncate">Action Needed</p><p className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">{items.length}</p></div><div className="p-2.5 bg-blue-50 rounded-xl flex-shrink-0 ml-2"><CheckCircle className="h-4 w-4 text-blue-600" /></div></div></CardContent></Card>
    </div>

    <div className="bg-white rounded-2xl border border-slate-100 shadow-xs hover:shadow-md transition-all duration-300"><CardContent className="p-5">
      <div className="flex items-center gap-3">
        <div className="relative flex-1"><Search className={`absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 ${search ? 'text-[#0F2D52]' : 'text-slate-400'}`} /><Input value={search} onChange={e => setSearch(e.target.value)} placeholder={kind === 'student' ? 'Search forms, students, or parents...' : 'Search forms, teachers, or emails...'} className="pl-9 h-10 rounded-xl border-slate-200 bg-white text-sm" /></div>
        <div className="flex gap-2"><Button variant="outline" size="sm" onClick={() => setShowFilters(value => !value)} className="h-10 rounded-xl bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 text-xs font-bold relative">{showFilters ? <><X className="h-4 w-4 sm:mr-1.5" /><span className="hidden sm:inline">Hide Filters</span></> : <><Filter className="h-4 w-4 sm:mr-1.5 text-slate-400" /><span className="hidden sm:inline">Filters</span></>}{!showFilters && activeFilters > 0 && <span className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-[10px] font-extrabold text-white">{activeFilters}</span>}</Button>
          <DropdownMenu><DropdownMenuTrigger asChild><Button variant="outline" size="sm" className="h-10 rounded-xl bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 text-xs font-bold">{sortDirection === 'asc' ? <ArrowUp className="h-3.5 w-3.5 sm:mr-1.5 text-slate-400" /> : <ArrowDown className="h-3.5 w-3.5 sm:mr-1.5 text-slate-400" />}<span className="hidden sm:inline">{sortLabel}</span></Button></DropdownMenuTrigger><DropdownMenuContent align="end" className="bg-white rounded-xl border border-slate-100 shadow-xl"><DropdownMenuItem className="cursor-pointer text-xs" onClick={() => { setSortBy('date'); setSortDirection('desc'); }}>Date — Recent First</DropdownMenuItem><DropdownMenuItem className="cursor-pointer text-xs" onClick={() => { setSortBy('date'); setSortDirection('asc'); }}>Date — Recent Last</DropdownMenuItem><DropdownMenuItem className="cursor-pointer text-xs" onClick={() => { setSortBy('name'); setSortDirection('asc'); }}>Name — A–Z</DropdownMenuItem><DropdownMenuItem className="cursor-pointer text-xs" onClick={() => { setSortBy('name'); setSortDirection('desc'); }}>Name — Z–A</DropdownMenuItem></DropdownMenuContent></DropdownMenu></div>
      </div>
      {showFilters && <div className="p-4 bg-slate-50/50 border border-slate-100 rounded-xl space-y-3 mt-3">{activeFilters > 0 && <div className="flex items-center justify-between border-b border-slate-100 pb-2"><span className="text-xs text-slate-500 font-bold">{activeFilters} {activeFilters === 1 ? 'filter' : 'filters'} applied</span><Button variant="outline" size="sm" onClick={clearFilters} className="h-8 rounded-lg bg-white border-slate-200 text-slate-600 text-[10px] font-extrabold"><X className="h-3.5 w-3.5 mr-1" />Clear All</Button></div>}<div className="grid gap-4 sm:grid-cols-3"><div className="space-y-1.5"><label className="text-xs font-bold uppercase tracking-wider text-slate-500">Form</label><select className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold" value={formId} onChange={e => setFormId(e.target.value)}><option value="">Select form</option>{forms.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></div>{kind === 'student' && <div className="space-y-1.5"><label className="text-xs font-bold uppercase tracking-wider text-slate-500">Classroom</label><select className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold" value={classroomId} onChange={e => setClassroomId(e.target.value)}><option value="">Select classroom</option>{classrooms.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></div>}{kind === 'teacher' && <div className="space-y-1.5"><label className="text-xs font-bold uppercase tracking-wider text-slate-500">Role</label><select className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold" value={roleFilter} onChange={e => setRoleFilter(e.target.value)}><option value="">All roles</option><option value="employee">Teacher</option><option value="vendor">Vendor</option><option value="admin">Admin</option><option value="owner">Owner</option><option value="super_admin">SuperAdmin</option></select></div>}{kind === 'teacher' && <div className="space-y-1.5"><label className="text-xs font-bold uppercase tracking-wider text-slate-500">Security</label><select className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold" value={isSecureFilter} onChange={e => setIsSecureFilter(e.target.value as '' | 'true' | 'false')}><option value="">All</option><option value="true">Secure Only</option></select></div>}</div></div>}
    </CardContent></div>

    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden hover:shadow-md transition-all duration-300"><CardHeader className="flex flex-col gap-3 pb-3 border-b border-slate-50 bg-slate-50/50 px-5"><div className="flex flex-wrap items-center justify-between gap-2"><CardTitle className="text-sm font-bold text-slate-900">Forms to Review ({items.length})</CardTitle><div className="flex items-center gap-1 bg-slate-100/80 p-1 rounded-xl border border-slate-200/50 shadow-xs"><button type="button" onClick={() => setViewMode('table')} className={`flex items-center gap-1 px-2.5 sm:px-3 py-2 rounded-lg text-[10px] font-bold transition-all ${view === 'table' ? 'bg-white text-[#0F2D52] shadow-xs' : 'text-slate-500'}`}><List className="h-3.5 w-3.5" /><span className="hidden sm:inline">Table View</span></button><button type="button" onClick={() => setViewMode('card')} className={`flex items-center gap-1 px-2.5 sm:px-3 py-2 rounded-lg text-[10px] font-bold transition-all ${view === 'card' ? 'bg-white text-[#0F2D52] shadow-xs' : 'text-slate-500'}`}><LayoutGrid className="h-3.5 w-3.5" /><span className="hidden sm:inline">Card View</span></button></div></div></CardHeader>
      <div className="flex justify-end items-center px-4 py-3 border-b border-slate-50 bg-slate-50/20"><PageSizeSelector pageSize={itemsPerPage} onPageSizeChange={setItemsPerPage} options={[10, 25, 50, 100]} /></div>
      <CardContent className="p-0">
        {loading ? <div className="py-14 text-center text-slate-500"><div className="mx-auto mb-3 h-6 w-6 animate-spin rounded-full border-2 border-[#0F2D52] border-t-transparent" />Refreshing forms...</div>
          : items.length === 0 ? <div className="py-14 text-center text-slate-500"><SlidersHorizontal className="mx-auto mb-3 h-8 w-8 text-slate-300" />No forms are ready for review.</div>
          : view === 'table' ? <><div className="overflow-x-auto"><table className="w-full text-sm"><thead className="bg-slate-50/60 border-b border-slate-100 text-left text-[10px] uppercase tracking-wider font-bold text-slate-400"><tr><th className="p-4 w-10"><Checkbox checked={paginatedItems.length > 0 && paginatedItems.every(r => selectedIds.includes(r.assignmentId))} indeterminate={selectedIds.length > 0 && paginatedItems.some(r => selectedIds.includes(r.assignmentId)) && !paginatedItems.every(r => selectedIds.includes(r.assignmentId))} onCheckedChange={checked => handleSelectAll(Boolean(checked))} /></th><th className="p-4">{kind === 'student' ? 'Student / Parent' : 'Staff'}</th>{kind === 'teacher' && <th className="p-4">Role</th>}<th className="p-4">Form</th>{kind === 'teacher' && <th className="p-4">Secure</th>}{kind === 'student' && <th className="p-4">Class</th>}<th className="p-4">Submitted</th><th className="p-4" /></tr></thead><tbody>{paginatedItems.map(item => <tr key={item.assignmentId} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/40"><td className="p-4 w-10" onClick={e => e.stopPropagation()}><Checkbox checked={selectedIds.includes(item.assignmentId)} onCheckedChange={checked => handleToggleRow(item.assignmentId, Boolean(checked))} /></td><td className="p-4"><div className="font-bold text-slate-800">{kind === 'student' ? item.studentName : item.employeeName}</div><div className="text-xs font-medium text-slate-400">{kind === 'student' ? `${item.parentName} · ${item.parentEmail}` : item.employeeEmail}</div></td>{kind === 'teacher' && <td className="p-4"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${{ admin: 'bg-purple-50 text-purple-700', super_admin: 'bg-indigo-50 text-indigo-700', owner: 'bg-blue-50 text-blue-700', vendor: 'bg-orange-50 text-orange-700', employee: 'bg-teal-50 text-teal-700' }[item.assigneeType ?? ''] ?? 'bg-teal-50 text-teal-700'}`}>{{ employee: 'Teacher', admin: 'Admin', super_admin: 'SuperAdmin', owner: 'Owner', vendor: 'Vendor' }[item.assigneeType ?? ''] ?? item.assigneeType}</span></td>}<td className="p-4 font-semibold text-slate-700">
              <div className="flex items-center gap-2 flex-wrap">
                {item.formName}
                {item.submissionSource === 'manual_upload' && (
                  <span className="inline-block px-2 py-0.5 text-[10px] font-bold bg-amber-100 text-amber-800 rounded">Manual</span>
                )}
              </div>
            </td>{kind === 'teacher' && <td className="p-4">{isSuperAdminOrOwner ? (<button type="button" onClick={e => { e.stopPropagation(); setPendingRowSecure({ rowId: item.assignmentId, name: item.employeeName, newVal: !item.isSecure }); }} className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded cursor-pointer transition-colors ${item.isSecure ? 'bg-amber-100 text-amber-800 hover:bg-amber-200' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}><ShieldCheck className="h-3 w-3" />{item.isSecure ? 'Secure' : 'Not Secure'}</button>) : item.isSecure ? (<span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold bg-amber-100 text-amber-800 rounded"><ShieldCheck className="h-3 w-3" />Secure</span>) : <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded bg-slate-100 text-slate-500"><ShieldCheck className="h-3 w-3" />Not Secure</span>}</td>}{kind === 'student' && <td className="p-4 text-slate-600">{item.classroomName}</td>}<td className="p-4 whitespace-nowrap text-xs text-slate-500">{displayDate(item.submittedAt)}</td><td className="p-4 text-right">{kind === 'teacher' && item.isSecure && !isSuperAdminOrOwner ? (<Button size="sm" variant="outline" disabled className="h-8 px-3 text-xs rounded-xl bg-slate-100 text-slate-400 border border-slate-200 font-bold cursor-not-allowed opacity-60"><Eye className="mr-1 h-3.5 w-3.5" />Review</Button>) : (<Link to={`${reviewPath}/${item.assignmentId}`} state={reviewState(item)}><Button size="sm" variant="outline" className="h-8 px-3 text-xs rounded-xl bg-gradient-to-br from-[#0F2D52] to-[#1E4B83] text-white hover:opacity-90 hover:text-white border border-[#0F2D52] transition-all duration-200 font-bold"><Eye className="mr-1 h-3.5 w-3.5" />Review</Button></Link>)}</td></tr>)}</tbody></table></div><div className="px-5 py-4 border-t border-slate-50"><Pagination currentPage={currentPage} totalPages={totalPages} totalItems={items.length} itemsPerPage={itemsPerPage} onPageSizeChange={setItemsPerPage} onPageChange={setCurrentPage} className="flex" /></div></>
          : <div className="p-4 space-y-4"><div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">{paginatedItems.map(item => {
            const subjectName = kind === 'student' ? item.studentName : item.employeeName;
            return <Card key={item.assignmentId} className="p-5 rounded-2xl border border-slate-100 shadow-xs bg-white flex flex-col justify-between hover:shadow-md transition-all duration-300 hover:-translate-y-1 space-y-4"><CardContent className="p-0">
              <div className="flex items-start gap-2.5 min-w-0 flex-1 pb-3 border-b border-slate-100">
                <div onClick={e => e.stopPropagation()}><Checkbox checked={selectedIds.includes(item.assignmentId)} onCheckedChange={checked => handleToggleRow(item.assignmentId, Boolean(checked))} /></div>
                <div className="w-9 h-9 rounded-xl bg-[#044ba0] text-white flex items-center justify-center font-extrabold text-xs flex-shrink-0 border border-slate-100">{initials(subjectName)}</div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-bold text-slate-900 text-sm truncate">{item.formName}</p>
                    {kind === 'teacher' && (isSuperAdminOrOwner ? (<button type="button" onClick={e => { e.stopPropagation(); setPendingRowSecure({ rowId: item.assignmentId, name: item.employeeName, newVal: !item.isSecure }); }} className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded cursor-pointer transition-colors flex-shrink-0 ${item.isSecure ? 'bg-amber-100 text-amber-800 hover:bg-amber-200' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}><ShieldCheck className="h-3 w-3" />{item.isSecure ? 'Secure' : 'Not Secure'}</button>) : item.isSecure ? (<span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold bg-amber-100 text-amber-800 rounded flex-shrink-0"><ShieldCheck className="h-3 w-3" />Secure</span>) : <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded bg-slate-100 text-slate-500 flex-shrink-0"><ShieldCheck className="h-3 w-3" />Not Secure</span>)}
                    {item.submissionSource === 'manual_upload' && (
                      <span className="inline-block px-2 py-0.5 text-[10px] font-bold bg-amber-100 text-amber-800 rounded flex-shrink-0">Manual</span>
                    )}
                  </div>
                  <p className="text-[10px] font-extrabold text-slate-400 truncate mt-0.5 uppercase tracking-wider">{subjectName}{kind === 'student' && ` • ${item.classroomName}`}</p>
                </div>
              </div>
              <div className="space-y-1.5 text-xs pt-3">
                {kind === 'student' ? <><div className="flex items-center justify-between gap-2"><span className="text-slate-400 font-semibold">Parent:</span><span className="font-bold text-slate-700 truncate max-w-[60%] text-right">{item.parentName}</span></div><div className="flex items-center justify-between gap-2"><span className="text-slate-400 font-semibold">Email:</span><span className="font-bold text-slate-700 truncate max-w-[60%] text-right">{item.parentEmail}</span></div></> : <div className="flex items-center justify-between gap-2"><span className="text-slate-400 font-semibold">Email:</span><span className="font-bold text-slate-700 truncate max-w-[60%] text-right">{item.employeeEmail}</span></div>}
                <div className="flex items-center justify-between gap-2"><span className="text-slate-400 font-semibold">Submitted:</span><span className="font-bold text-slate-700 text-right">{displayDate(item.submittedAt)}</span></div>
              </div>
              <div className="pt-3 border-t border-slate-100 mt-4">{kind === 'teacher' && item.isSecure && !isSuperAdminOrOwner ? (<Button variant="outline" disabled className="w-full h-9 text-xs font-bold rounded-xl bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed opacity-60"><Eye className="mr-1 h-4 w-4" />Review</Button>) : (<Link to={`${reviewPath}/${item.assignmentId}`} state={reviewState(item)}><Button variant="outline" className="w-full h-9 text-xs font-bold rounded-xl bg-gradient-to-br from-[#0F2D52] to-[#1E4B83] text-white hover:opacity-90 hover:text-white border border-[#0F2D52] transition-all duration-200" size="sm"><Eye className="mr-1 h-4 w-4" />Review</Button></Link>)}</div>
            </CardContent></Card>;
          })}</div><MobilePagination currentPage={currentPage} totalPages={totalPages} totalItems={items.length} itemsPerPage={itemsPerPage} onPageSizeChange={setItemsPerPage} onPageChange={setCurrentPage} /></div>}
      </CardContent>
    </div>
  </motion.div>
  {kind === 'teacher' && pendingRowSecure !== null && (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
        <h2 className="text-base font-extrabold text-slate-900">{pendingRowSecure.newVal ? 'Mark as Secure' : 'Remove Secure Flag'}</h2>
        <p className="text-sm text-slate-600">{pendingRowSecure.newVal ? <><span>This will mark </span><span className="font-semibold">{pendingRowSecure.name}</span><span>'s assignment as confidential, hiding it from regular Admins.</span></> : <><span>This will remove the confidential flag from </span><span className="font-semibold">{pendingRowSecure.name}</span><span>'s assignment.</span></>}</p>
        <div className="flex gap-3 justify-end">
          <Button variant="outline" size="sm" className="rounded-xl" onClick={() => setPendingRowSecure(null)} disabled={isRowSecureLoading}>Cancel</Button>
          <Button size="sm" className={`rounded-xl text-white ${pendingRowSecure.newVal ? 'bg-amber-600 hover:bg-amber-700' : 'bg-slate-600 hover:bg-slate-700'}`} onClick={() => void handleConfirmRowSecure()} disabled={isRowSecureLoading}>{isRowSecureLoading ? 'Saving...' : pendingRowSecure.newVal ? 'Mark Secure' : 'Remove Secure'}</Button>
        </div>
      </div>
    </div>
  )}
  <BulkActionBar
    count={selectedIds.length}
    reviewableCount={selectedIds.length}
    onApprove={() => setBulkApproveOpen(true)}
    onReject={() => setBulkRejectOpen(true)}
    onDelete={() => setBulkDeleteOpen(true)}
    onClear={() => setSelectedIds([])}
    loading={isBulkLoading}
    hasSecureInSelection={kind === 'teacher' && !isSuperAdminOrOwner && items.some(r => selectedIds.includes(r.assignmentId) && r.isSecure)}
  />
  </>);
}
