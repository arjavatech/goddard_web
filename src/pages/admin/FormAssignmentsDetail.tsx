import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle, ChevronRight, Clock, FileText, Search, ShieldCheck, Trash2, Users, X, XCircle, Filter, ArrowUp, ArrowDown, List, LayoutGrid } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Checkbox } from '../../components/ui/checkbox';
import { Input } from '../../components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../components/ui/select';
import { StatCard } from '../../components/ui/stat-card';
import { SortDropdown, SortOption, sortItems } from '../../components/ui/sort-dropdown';
import { Pagination } from '../../components/ui/pagination';
import { PageSizeSelector } from '../../components/ui/page-size-selector';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../../components/ui/dropdown-menu';
import { BulkActionBar } from '../../components/ui/BulkActionBar';
import { usePagination } from '../../hooks/usePagination';
import { usePageSize } from '../../hooks/usePageSize';
import { useUserContext } from '../../contexts/UserContext';
import { useToast } from '../../contexts/ToastContext';
import { fetchFormTemplates } from '../../services/api/dashboard';
import { fetchFormAssignmentsByTemplate, hardDeleteStudentFormAssignment, bulkReviewStudentFormAssignments, bulkReviewEmployeeFormAssignments, bulkDeleteStudentFormAssignments, bulkDeleteEmployeeFormAssignments, updateStudentFormAssignmentSecure, bulkSecureStudentFormAssignments, type FormAssignmentDetailItem } from '../../services/api/admin';
import { EmployeeService, fetchEmployeeFormAssignmentsByTemplate, hardDeleteEmployeeFormAssignment, updateEmployeeFormAssignmentSecure, bulkSecureEmployeeFormAssignments, type EmployeeFormAssignmentDetailItem } from '../../services/api/employee';

type Props = { audience: 'student' | 'employee' };

type RowItem = {
  id: string;
  name: string;
  email: string | null;
  parentName: string | null;
  parentEmail: string | null;
  classroom: string | null;
  status: string | null;
  parentId: string | null;
  childId: string | null;
  employeeId: string | null;
  assigneeType?: string;
  isSecure: boolean;
};

const STATUS_COLORS: Record<string, string> = {
  incomplete: 'bg-amber-50 text-amber-700',
  in_progress: 'bg-blue-50 text-blue-700',
  completed: 'bg-blue-50 text-blue-700',
  manually_uploaded: 'bg-purple-50 text-purple-700',
  approved: 'bg-emerald-50 text-emerald-700',
  rejected: 'bg-rose-50 text-rose-700',
};

const STATUS_LABELS: Record<string, string> = {
  incomplete: 'Incomplete',
  in_progress: 'In Progress',
  manually_uploaded: 'Admin Uploaded',
  approved: 'Approved',
  rejected: 'Rejected',
};

const SORT_OPTIONS: SortOption[] = [
  { label: 'Name A–Z', sortBy: 'name', sortOrder: 'asc' },
  { label: 'Name Z–A', sortBy: 'name', sortOrder: 'desc' },
  { label: 'Status A–Z', sortBy: 'status', sortOrder: 'asc' },
  { label: 'Status Z–A', sortBy: 'status', sortOrder: 'desc' },
];
const SORT_LABELS: Record<string, string> = { name: 'Name', status: 'Status' };

const STATUS_OPTIONS_STUDENT  = ['incomplete', 'in_progress', 'manually_uploaded', 'approved', 'rejected'];
const STATUS_OPTIONS_EMPLOYEE = ['incomplete', 'in_progress', 'manually_uploaded', 'approved', 'rejected'];

function getPresetAcademicYears(): string[] {
  const y = new Date().getFullYear();
  return [`${y - 3}-${y - 2}`, `${y - 2}-${y - 1}`, `${y - 1}-${y}`, `${y}-${y + 1}`];
}
const YEAR_RE = /^(\d{4})-(\d{4})$/;
function isValidCustomYear(val: string): boolean {
  const m = val.match(YEAR_RE);
  return !!m && parseInt(m[2]) === parseInt(m[1]) + 1;
}

function initials(name: string) {
  return name.split(' ').map(n => n[0] ?? '').slice(0, 2).join('').toUpperCase();
}

function mapStudentItem(item: FormAssignmentDetailItem): RowItem {
  return {
    id: item.id,
    name: item.student_name,
    email: item.parent_email,
    parentName: item.parent_name,
    parentEmail: item.parent_email,
    classroom: item.classroom_name ?? null,
    status: item.status ?? null,
    parentId: item.parent_id ?? null,
    childId: item.child_id,
    employeeId: null,
    isSecure: item.is_secure ?? false,
  };
}

function mapEmployeeItem(item: EmployeeFormAssignmentDetailItem): RowItem {
  return {
    id: item.id,
    name: item.employee_name,
    email: item.employee_email ?? null,
    parentName: null,
    parentEmail: null,
    classroom: null,
    status: item.status ?? null,
    parentId: null,
    childId: null,
    employeeId: item.employee_id,
    assigneeType: item.assignee_type ?? undefined,
    isSecure: item.is_secure ?? false,
  };
}

export function FormAssignmentsDetail({ audience }: Props) {
  const { schoolSlug, formId } = useParams<{ schoolSlug: string; formId: string }>();
  const navigate = useNavigate();
  const { userData, adminPermissions } = useUserContext();
  const { showToast } = useToast();
  const schoolId = userData?.schoolId;

  const role = userData?.role?.toLowerCase();
  const isSuperAdminOrOwner = role === 'superadmin';
  const canRevoke = isSuperAdminOrOwner || (
    audience === 'student'
      ? (adminPermissions.includes('student_forms') || adminPermissions.includes('manage_parents'))
      : (adminPermissions.includes('employee_forms') || adminPermissions.includes('manage_employees'))
  );

  const [formName, setFormName] = useState<string | null>(null);
  const [rows, setRows] = useState<RowItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [secureFilter, setSecureFilter] = useState('');
  const [sortBy, setSortBy] = useState('name');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [itemsPerPage, setItemsPerPage] = usePageSize(`form-assignments-${audience}`, 10);
  const [showFilters, setShowFilters] = useState(false);
  const [viewMode, setViewMode] = useState<'card' | 'table'>(() => (localStorage.getItem(`formAssignmentsViewMode-${audience}`) as 'card' | 'table') || 'table');
  const [assignmentToRevoke, setAssignmentToRevoke] = useState<RowItem | null>(null);
  const [revokeReason, setRevokeReason] = useState('');
  const [isRevoking, setIsRevoking] = useState(false);
  const [classroomFilter, setClassroomFilter] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkApproveOpen, setBulkApproveOpen] = useState(false);
  const [bulkRejectOpen, setBulkRejectOpen] = useState(false);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [bulkApproveYear, setBulkApproveYear] = useState(() => getPresetAcademicYears()[3]);
  const [bulkIsCustomYear, setBulkIsCustomYear] = useState(false);
  const [bulkCustomYearInput, setBulkCustomYearInput] = useState('');
  const [bulkRejectReason, setBulkRejectReason] = useState('');
  const [isBulkLoading, setIsBulkLoading] = useState(false);
  const [bulkSecureTarget, setBulkSecureTarget] = useState<boolean | null>(null);
  const [pendingRowSecure, setPendingRowSecure] = useState<{ rowId: string; name: string; newVal: boolean } | null>(null);
  const [isRowSecureLoading, setIsRowSecureLoading] = useState(false);

  const effectiveBulkYear = bulkIsCustomYear
    ? (isValidCustomYear(bulkCustomYearInput) ? bulkCustomYearInput : '')
    : bulkApproveYear;

  const handleViewModeChange = (mode: 'card' | 'table') => {
    setViewMode(mode);
    localStorage.setItem(`formAssignmentsViewMode-${audience}`, mode);
  };

  useEffect(() => {
    if (!schoolId || !formId) return;
    setLoading(true);
    if (audience === 'student') {
      Promise.all([
        fetchFormTemplates(schoolId),
        fetchFormAssignmentsByTemplate(schoolId, formId),
      ]).then(([templates, items]) => {
        const tpl = templates.find(t => t.id === formId);
        setFormName(tpl?.formName ?? null);
        setRows(items.map(mapStudentItem));
      }).finally(() => setLoading(false));
    } else {
      Promise.all([
        EmployeeService.fetchEmployeeFormTemplates(schoolId),
        fetchEmployeeFormAssignmentsByTemplate(schoolId, formId),
      ]).then(([templates, items]) => {
        const tpl = templates.find(t => t.id === formId);
        setFormName(tpl?.formName ?? null);
        setRows(items.map(mapEmployeeItem));
      }).finally(() => setLoading(false));
    }
  }, [schoolId, formId, audience]);

  const classrooms = useMemo(() =>
    audience === 'student' ? [...new Set(rows.map(r => r.classroom).filter(Boolean) as string[])].sort() : [],
    [rows, audience]
  );

  const filtered = useMemo(() => {
    let result = rows;
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(r =>
        r.name.toLowerCase().includes(q) ||
        (r.parentName ?? '').toLowerCase().includes(q) ||
        (r.parentEmail ?? '').toLowerCase().includes(q) ||
        (r.email ?? '').toLowerCase().includes(q)
      );
    }
    if (statusFilter) result = result.filter(r => r.status === statusFilter);
    if (typeFilter && audience === 'employee') result = result.filter(r => r.assigneeType === typeFilter);
    if (classroomFilter && audience === 'student') result = result.filter(r => r.classroom === classroomFilter);
    if (secureFilter) result = result.filter(r => secureFilter === 'secure' ? r.isSecure : !r.isSecure);
    return sortItems(result, sortBy, sortOrder, (item, key) => (item as Record<string, unknown>)[key] ?? '');
  }, [rows, search, statusFilter, typeFilter, classroomFilter, secureFilter, sortBy, sortOrder, audience]);

  const { currentPage, totalPages, paginatedData, setCurrentPage } = usePagination({ data: filtered, itemsPerPage });

  const counts = useMemo(() => ({
    total: rows.length,
    incomplete: rows.filter(r => r.status === 'incomplete').length,
    submitted: rows.filter(r => r.status === 'in_progress' || r.status === 'completed' || r.status === 'manually_uploaded').length,
    approved: rows.filter(r => r.status === 'approved').length,
    rejected: rows.filter(r => r.status === 'rejected').length,
  }), [rows]);

  const reviewableIds = useMemo(() =>
    selectedIds.filter(id => {
      const item = rows.find(r => r.id === id);
      return item && item.status !== 'incomplete';
    }),
    [selectedIds, rows]
  );

  const approveableIds = useMemo(() =>
    reviewableIds.filter(id => {
      const item = rows.find(r => r.id === id);
      return item && item.status !== 'approved';
    }),
    [reviewableIds, rows]
  );

  const hasSecureInSelection = useMemo(() =>
    !isSuperAdminOrOwner && selectedIds.some(id => rows.find(r => r.id === id)?.isSecure ?? false),
    [selectedIds, rows, isSuperAdminOrOwner]
  );

  const handleRowClick = (item: RowItem) => {
    if (audience === 'student' && item.parentId) {
      navigate(`/${schoolSlug}/admin/parents/${item.parentId}?childId=${item.childId}`);
    } else if (audience === 'employee' && item.employeeId) {
      navigate(`/${schoolSlug}/admin/teachers/${item.employeeId}`);
    }
  };

  const handleRevokeConfirm = async () => {
    if (!assignmentToRevoke || !revokeReason.trim() || !schoolId) return;
    setIsRevoking(true);
    try {
      if (audience === 'student') {
        await hardDeleteStudentFormAssignment(assignmentToRevoke.id, schoolId, revokeReason.trim());
      } else {
        await hardDeleteEmployeeFormAssignment(assignmentToRevoke.id, schoolId, revokeReason.trim());
      }
      setRows(prev => prev.filter(r => r.id !== assignmentToRevoke.id));
      setAssignmentToRevoke(null);
      setRevokeReason('');
      showToast('success', 'Assignment removed successfully');
    } catch {
      showToast('error', 'Failed to remove assignment');
    } finally {
      setIsRevoking(false);
    }
  };

  const handleSelectAll = (checked: boolean) =>
    setSelectedIds(checked ? paginatedData.map(r => r.id) : []);
  const handleToggleRow = (id: string, checked: boolean) =>
    setSelectedIds(prev => checked ? [...new Set([...prev, id])] : prev.filter(x => x !== id));

  const handleBulkApprove = async () => {
    if (!schoolId || !approveableIds.length) return;
    setIsBulkLoading(true);
    try {
      if (audience === 'employee' || audience === 'admin') {
        await bulkReviewEmployeeFormAssignments(schoolId, approveableIds, 'approved');
        setRows(prev => prev.map(r => approveableIds.includes(r.id) ? { ...r, status: 'approved' } : r));
      } else {
        await bulkReviewStudentFormAssignments(schoolId, approveableIds, 'approved', undefined, effectiveBulkYear || undefined, undefined);
        setRows(prev => prev.filter(r => !approveableIds.includes(r.id)));
      }
      setSelectedIds([]); setBulkApproveOpen(false); setBulkApproveYear(getPresetAcademicYears()[3]); setBulkIsCustomYear(false); setBulkCustomYearInput('');
      showToast('success', `${approveableIds.length} assignment(s) approved`);
    } catch { showToast('error', 'Failed to approve assignments'); }
    finally { setIsBulkLoading(false); }
  };
  const handleBulkReject = async () => {
    if (!schoolId || !reviewableIds.length || !bulkRejectReason.trim()) return;
    setIsBulkLoading(true);
    try {
      if (audience === 'employee' || audience === 'admin') {
        await bulkReviewEmployeeFormAssignments(schoolId, reviewableIds, 'rejected', bulkRejectReason.trim());
        setRows(prev => prev.map(r => reviewableIds.includes(r.id) ? { ...r, status: 'rejected' } : r));
      } else {
        await bulkReviewStudentFormAssignments(schoolId, reviewableIds, 'rejected', bulkRejectReason.trim());
        setRows(prev => prev.filter(r => !reviewableIds.includes(r.id)));
      }
      setSelectedIds([]); setBulkRejectOpen(false); setBulkRejectReason('');
      showToast('success', `${reviewableIds.length} assignment(s) rejected`);
    } catch { showToast('error', 'Failed to reject assignments'); }
    finally { setIsBulkLoading(false); }
  };
  const handleBulkDelete = async () => {
    if (!schoolId || !selectedIds.length) return;
    setIsBulkLoading(true);
    try {
      if (audience === 'employee') {
        await bulkDeleteEmployeeFormAssignments(schoolId, selectedIds);
      } else {
        await bulkDeleteStudentFormAssignments(schoolId, selectedIds);
      }
      setRows(prev => prev.filter(r => !selectedIds.includes(r.id)));
      setSelectedIds([]); setBulkDeleteOpen(false);
      showToast('success', `${selectedIds.length} assignment(s) deleted`);
    } catch { showToast('error', 'Failed to delete assignments'); }
    finally { setIsBulkLoading(false); }
  };

  const handleToggleRowSecure = async (rowId: string, current: boolean) => {
    if (!schoolId || !isSuperAdminOrOwner) return;
    const newVal = !current;
    setRows(prev => prev.map(r => r.id === rowId ? { ...r, isSecure: newVal } : r));
    try {
      if (audience === 'student') {
        await updateStudentFormAssignmentSecure(rowId, schoolId, newVal);
      } else {
        await updateEmployeeFormAssignmentSecure(rowId, schoolId, newVal);
      }
      showToast('success', newVal ? 'Marked as Secure' : 'Secure flag removed');
    } catch {
      setRows(prev => prev.map(r => r.id === rowId ? { ...r, isSecure: !newVal } : r));
      showToast('error', 'Failed to update secure flag');
    }
  };

  const handleBulkSecure = async (isSecure: boolean) => {
    if (!schoolId || !selectedIds.length || !isSuperAdminOrOwner) return;
    setIsBulkLoading(true);
    const prev = rows.map(r => ({ ...r }));
    setRows(r => r.map(row => selectedIds.includes(row.id) ? { ...row, isSecure } : row));
    try {
      if (audience === 'student') {
        await bulkSecureStudentFormAssignments(selectedIds, schoolId, isSecure);
      } else {
        await bulkSecureEmployeeFormAssignments(selectedIds, schoolId, isSecure);
      }
      setBulkSecureTarget(null);
      showToast('success', isSecure ? 'Marked as Secure' : 'Secure flag removed');
    } catch {
      setRows(prev);
      showToast('error', 'Failed to update secure flag');
    } finally {
      setIsBulkLoading(false);
    }
  };

  const handleConfirmRowSecure = async () => {
    if (!pendingRowSecure || !schoolId) return;
    const { rowId, newVal } = pendingRowSecure;
    setIsRowSecureLoading(true);
    setRows(prev => prev.map(r => r.id === rowId ? { ...r, isSecure: newVal } : r));
    try {
      if (audience === 'student') {
        await updateStudentFormAssignmentSecure(rowId, schoolId, newVal);
      } else {
        await updateEmployeeFormAssignmentSecure(rowId, schoolId, newVal);
      }
      setPendingRowSecure(null);
      showToast('success', newVal ? 'Marked as Secure' : 'Secure flag removed');
    } catch {
      setRows(prev => prev.map(r => r.id === rowId ? { ...r, isSecure: !newVal } : r));
      showToast('error', 'Failed to update secure flag');
    } finally {
      setIsRowSecureLoading(false);
    }
  };

  const backPath = `/${schoolSlug}/admin/${audience === 'student' ? 'forms' : 'staff-forms'}`;
  const statusOptions = audience === 'student' ? STATUS_OPTIONS_STUDENT : STATUS_OPTIONS_EMPLOYEE;
  const colSpan = audience === 'student' ? 8 : 7;
  const activeFilterCount = [statusFilter, typeFilter, classroomFilter, secureFilter].filter(Boolean).length;

  return (
    <>
      {/* Bulk Approve Dialog */}
      {bulkApproveOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
            <h2 className="text-base font-extrabold text-slate-900">Bulk Approve ({approveableIds.length})</h2>
            {approveableIds.length < selectedIds.length && (
              <p className="text-xs text-amber-600">{selectedIds.length - approveableIds.length} selected item(s) will be skipped (already approved or no submission).</p>
            )}
            <p className="text-sm text-slate-600">Approve {approveableIds.length} assignment(s). The approved name will be generated per person.</p>
            {audience === 'student' ? (
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Form Academic Year <span className="text-red-500">*</span></label>
                <Select
                  value={bulkIsCustomYear ? 'custom' : bulkApproveYear}
                  onValueChange={val => {
                    if (val === 'custom') { setBulkIsCustomYear(true); }
                    else { setBulkIsCustomYear(false); setBulkApproveYear(val); }
                  }}
                >
                  <SelectTrigger className="w-full h-10 rounded-xl border-slate-200 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-white rounded-xl border border-slate-100 shadow-xl">
                    {getPresetAcademicYears().map(y => <SelectItem key={y} value={y} className="text-xs">{y}</SelectItem>)}
                    <SelectItem value="custom" className="text-xs">Custom…</SelectItem>
                  </SelectContent>
                </Select>
                {bulkIsCustomYear && (
                  <div className="mt-1.5">
                    <Input
                      value={bulkCustomYearInput}
                      onChange={e => setBulkCustomYearInput(e.target.value)}
                      placeholder="e.g. 2021-2022"
                      className="w-full h-10 rounded-xl border-slate-200 text-sm"
                    />
                    {bulkCustomYearInput && !isValidCustomYear(bulkCustomYearInput) && (
                      <p className="text-xs text-red-500 mt-1">Enter as YYYY-YYYY with consecutive years.</p>
                    )}
                  </div>
                )}
                <p className="text-xs text-slate-400">Format: {formName} - [Student Name] - {effectiveBulkYear || 'Academic Year'}</p>
              </div>
            ) : (
              <p className="text-xs text-slate-400">Format: {formName} - [Employee Name]</p>
            )}
            <div className="flex gap-3 justify-end">
              <Button variant="outline" size="sm" className="rounded-xl" onClick={() => { setBulkApproveOpen(false); setBulkApproveYear(getPresetAcademicYears()[3]); setBulkIsCustomYear(false); setBulkCustomYearInput(''); }} disabled={isBulkLoading}>Cancel</Button>
              <Button size="sm" className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white" onClick={() => void handleBulkApprove()} disabled={isBulkLoading || (audience === 'student' && !effectiveBulkYear.trim())}>
                {isBulkLoading ? 'Approving...' : 'Approve All'}
              </Button>
            </div>
          </div>
        </div>
      )}
      {/* Bulk Reject Dialog */}
      {bulkRejectOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
            <h2 className="text-base font-extrabold text-slate-900">Bulk Reject ({reviewableIds.length})</h2>
            {reviewableIds.length < selectedIds.length && (
              <p className="text-xs text-amber-600">{selectedIds.length - reviewableIds.length} selected item(s) with no submission will be skipped.</p>
            )}
            <p className="text-sm text-slate-600">Reject {reviewableIds.length} reviewable assignment(s) with the same reason.</p>
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Reason (required)</label>
              <textarea className="w-full border border-slate-200 rounded-xl p-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500" rows={3} placeholder="Explain why these assignments are being rejected..." value={bulkRejectReason} onChange={e => setBulkRejectReason(e.target.value)} />
            </div>
            <div className="flex gap-3 justify-end">
              <Button variant="outline" size="sm" className="rounded-xl" onClick={() => { setBulkRejectOpen(false); setBulkRejectReason(''); }} disabled={isBulkLoading}>Cancel</Button>
              <Button size="sm" className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white" onClick={() => void handleBulkReject()} disabled={!bulkRejectReason.trim() || isBulkLoading}>
                {isBulkLoading ? 'Rejecting...' : 'Reject All'}
              </Button>
            </div>
          </div>
        </div>
      )}
      {/* Bulk Delete Dialog */}
      {bulkDeleteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
            <h2 className="text-base font-extrabold text-slate-900">Delete {selectedIds.length} Assignment(s)?</h2>
            <p className="text-sm text-slate-600">This permanently removes {selectedIds.length} selected assignment(s) and cannot be undone.</p>
            <div className="flex gap-3 justify-end">
              <Button variant="outline" size="sm" className="rounded-xl" onClick={() => setBulkDeleteOpen(false)} disabled={isBulkLoading}>Cancel</Button>
              <Button size="sm" className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white" onClick={() => void handleBulkDelete()} disabled={isBulkLoading}>
                {isBulkLoading ? 'Deleting...' : 'Delete All'}
              </Button>
            </div>
          </div>
        </div>
      )}
      {assignmentToRevoke && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
            <h2 className="text-base font-extrabold text-slate-900">Remove Assignment</h2>
            <p className="text-sm text-slate-600">
              This permanently removes <span className="font-semibold">{assignmentToRevoke.name}</span>'s assignment and cannot be undone.
            </p>
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Reason (required)</label>
              <textarea
                className="w-full border border-slate-200 rounded-xl p-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                rows={3}
                placeholder="Explain why this assignment is being removed..."
                value={revokeReason}
                onChange={e => setRevokeReason(e.target.value)}
              />
            </div>
            <div className="flex gap-3 justify-end">
              <Button variant="outline" size="sm" className="rounded-xl" onClick={() => { setAssignmentToRevoke(null); setRevokeReason(''); }} disabled={isRevoking}>
                Cancel
              </Button>
              <Button
                size="sm"
                className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white"
                onClick={handleRevokeConfirm}
                disabled={!revokeReason.trim() || isRevoking}
              >
                {isRevoking ? 'Removing...' : 'Remove Assignment'}
              </Button>
            </div>
          </div>
        </div>
      )}
      <div className="container mx-auto px-2 sm:px-4 py-0 sm:pt-12 space-y-6 pb-12">

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-16 sm:mt-4 bg-white p-4 sm:p-6 rounded-2xl border border-slate-100 shadow-xs">
          <div className="flex items-center gap-3 min-w-0">
            <Button variant="outline" size="sm" onClick={() => navigate(backPath)} className="rounded-xl shrink-0">
              <ArrowLeft className="h-4 w-4 mr-1" />Back
            </Button>
            <div className="min-w-0 flex items-center gap-2">
              <h1 className="text-lg font-extrabold text-[#0F2D52] truncate">
                {loading && !formName ? 'Loading...' : (formName ?? 'Form Assignments')}
              </h1>
            </div>
            <span className={`hidden sm:inline-flex px-2.5 py-1 rounded-full text-xs font-bold shrink-0 ${audience === 'student' ? 'bg-[#EFF5FB] text-[#0F2D52]' : 'bg-purple-50 text-purple-700'}`}>
              {audience === 'student' ? 'Students' : 'Teachers'}
            </span>
          </div>
        </div>

        {/* Stat cards */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 sm:gap-4">
          <StatCard label="Total" value={counts.total} icon={Users} iconBgClass="bg-[#EFF5FB]" iconColorClass="text-[#0F2D52]" />
          <StatCard label="Incomplete" value={counts.incomplete} icon={Clock} iconBgClass="bg-amber-50" iconColorClass="text-amber-600" />
          <StatCard label="In Progress" value={counts.submitted} icon={FileText} iconBgClass="bg-blue-50" iconColorClass="text-blue-600" />
          <StatCard label="Approved" value={counts.approved} icon={CheckCircle} iconBgClass="bg-emerald-50" iconColorClass="text-emerald-600" />
          <StatCard label="Rejected" value={counts.rejected} icon={XCircle} iconBgClass="bg-rose-50" iconColorClass="text-rose-600" />
        </div>

        {/* Table card */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden hover:shadow-md transition-all duration-300">

          {/* Controls - Matching Student Due Forms structure */}
          <div className="p-5">
            {/* Search bar with Filter and Sort buttons */}
            <div className="flex flex-col sm:flex-row gap-3 mb-4">
              <div className="relative flex-1">
                <Search className={`absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 transition-colors ${search ? 'text-[#0F2D52]' : 'text-slate-400'}`} />
                <Input
                  placeholder={`Search ${audience === 'student' ? 'students or parents' : 'employees'}...`}
                  className="pl-9 h-10 rounded-xl border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] transition-all"
                  value={search}
                  onChange={e => { setSearch(e.target.value); setCurrentPage(1); }}
                />
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() => setShowFilters(prev => !prev)}
                  size="sm"
                  className="h-10 rounded-xl bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 text-xs font-bold transition-all relative"
                >
                  {showFilters ? (
                    <><X className="h-4 w-4 sm:mr-1.5" /><span className="hidden sm:inline"> Hide Filters</span></>
                  ) : (
                    <><Filter className="h-4 w-4 sm:mr-1.5 text-slate-400" /><span className="hidden sm:inline"> Filters</span></>
                  )}
                  {!showFilters && activeFilterCount > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-[10px] font-extrabold text-white animate-pulse">
                      {activeFilterCount}
                    </span>
                  )}
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm" className="h-10 rounded-xl bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 text-xs font-bold transition-all">
                      {sortOrder === 'asc' ? <ArrowUp className="h-3.5 w-3.5 sm:mr-1.5 text-slate-400" /> : <ArrowDown className="h-3.5 w-3.5 sm:mr-1.5 text-slate-400" />}
                      <span className="hidden sm:inline">
                        {sortBy === 'name' ? (sortOrder === 'asc' ? 'Name A-Z' : 'Name Z-A') : (sortOrder === 'asc' ? 'Status A-Z' : 'Status Z-A')}
                      </span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="bg-white rounded-xl border border-slate-100 shadow-xl">
                    <DropdownMenuItem className="cursor-pointer text-xs" onClick={() => { setSortBy('name'); setSortOrder('asc'); }}>Name A-Z</DropdownMenuItem>
                    <DropdownMenuItem className="cursor-pointer text-xs" onClick={() => { setSortBy('name'); setSortOrder('desc'); }}>Name Z-A</DropdownMenuItem>
                    <DropdownMenuItem className="cursor-pointer text-xs" onClick={() => { setSortBy('status'); setSortOrder('asc'); }}>Status A-Z</DropdownMenuItem>
                    <DropdownMenuItem className="cursor-pointer text-xs" onClick={() => { setSortBy('status'); setSortOrder('desc'); }}>Status Z-A</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>

            {/* Filter panel - matching Student Due Forms */}
            {showFilters && (
              <div className="p-4 bg-slate-50/50 border border-slate-100 rounded-xl mt-4">
                {activeFilterCount > 0 && (
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-3">
                    <span className="text-xs text-slate-500 font-bold">
                      {activeFilterCount} filter{activeFilterCount > 1 ? 's' : ''} applied
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => { setStatusFilter(''); setTypeFilter(''); setClassroomFilter(''); setSecureFilter(''); }}
                      className="h-8 rounded-lg bg-white border-slate-200 text-slate-600 hover:bg-slate-50 text-[10px] font-extrabold transition-all"
                    >
                      <X className="h-3.5 w-3.5 mr-1" />
                      Clear All
                    </Button>
                  </div>
                )}
                <div className={`grid gap-3 ${(audience === 'student' && classrooms.length > 0) || audience === 'employee' ? 'grid-cols-3' : 'grid-cols-2'}`}>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Status</label>
                    <Select value={statusFilter || 'all'} onValueChange={(v) => setStatusFilter(v === 'all' ? '' : v)}>
                      <SelectTrigger className="w-full h-10 rounded-xl border-slate-200 text-xs font-semibold bg-white focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52]">
                        <SelectValue placeholder="All statuses" />
                      </SelectTrigger>
                      <SelectContent className="bg-white rounded-xl border border-slate-100 shadow-xl">
                        <SelectItem value="all" className="cursor-pointer text-xs">All statuses</SelectItem>
                        {statusOptions.map(s => (
                          <SelectItem key={s} value={s} className="cursor-pointer text-xs">
                            {STATUS_LABELS[s] ?? s.replace('_', ' ')}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  {audience === 'student' && classrooms.length > 0 && (
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Class</label>
                      <Select value={classroomFilter || 'all'} onValueChange={(v) => setClassroomFilter(v === 'all' ? '' : v)}>
                        <SelectTrigger className="w-full h-10 rounded-xl border-slate-200 text-xs font-semibold bg-white focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52]">
                          <SelectValue placeholder="All classes" />
                        </SelectTrigger>
                        <SelectContent className="bg-white rounded-xl border border-slate-100 shadow-xl">
                          <SelectItem value="all" className="cursor-pointer text-xs">All classes</SelectItem>
                          {classrooms.map(c => (
                            <SelectItem key={c} value={c} className="cursor-pointer text-xs">{c}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  {audience === 'employee' && (
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Type</label>
                      <Select value={typeFilter || 'all'} onValueChange={(v) => setTypeFilter(v === 'all' ? '' : v)}>
                        <SelectTrigger className="w-full h-10 rounded-xl border-slate-200 text-xs font-semibold bg-white focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52]">
                          <SelectValue placeholder="All types" />
                        </SelectTrigger>
                        <SelectContent className="bg-white rounded-xl border border-slate-100 shadow-xl">
                          <SelectItem value="all" className="cursor-pointer text-xs">All types</SelectItem>
                          <SelectItem value="employee" className="cursor-pointer text-xs">Teacher</SelectItem>
                          <SelectItem value="vendor" className="cursor-pointer text-xs">Vendor</SelectItem>
                          <SelectItem value="admin" className="cursor-pointer text-xs">Admin</SelectItem>
                          <SelectItem value="super_admin" className="cursor-pointer text-xs">SuperAdmin</SelectItem>
                          <SelectItem value="owner" className="cursor-pointer text-xs">Owner</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Secure</label>
                    <Select value={secureFilter || 'all'} onValueChange={(v) => setSecureFilter(v === 'all' ? '' : v)}>
                      <SelectTrigger className="w-full h-10 rounded-xl border-slate-200 text-xs font-semibold bg-white focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52]">
                        <SelectValue placeholder="All" />
                      </SelectTrigger>
                      <SelectContent className="bg-white rounded-xl border border-slate-100 shadow-xl">
                        <SelectItem value="all" className="cursor-pointer text-xs">All</SelectItem>
                        <SelectItem value="secure" className="cursor-pointer text-xs">Secure</SelectItem>
                        <SelectItem value="not_secure" className="cursor-pointer text-xs">Not Secure</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Table header with view toggle - matching Student Due Forms */}
          <div className="flex items-center justify-between px-5 py-3 border-b border-slate-50 bg-slate-50/50">
            <h3 className="text-sm font-bold text-slate-900">
              Assignments ({filtered.length})
            </h3>
            <div className="flex items-center gap-1 bg-slate-100/80 p-1 rounded-xl border border-slate-200/50 shadow-xs">
              <button
                type="button"
                onClick={() => handleViewModeChange('table')}
                className={`flex items-center gap-1 px-2.5 sm:px-3 py-2 rounded-lg text-[10px] font-bold transition-all ${
                  viewMode === 'table'
                    ? 'bg-white text-[#0F2D52] shadow-xs'
                    : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50/50'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Table View</span>
              </button>
              <button
                type="button"
                onClick={() => handleViewModeChange('card')}
                className={`flex items-center gap-1 px-2.5 sm:px-3 py-2 rounded-lg text-[10px] font-bold transition-all ${
                  viewMode === 'card'
                    ? 'bg-white text-[#0F2D52] shadow-xs'
                    : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50/50'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Card View</span>
              </button>
            </div>
          </div>
          <div className="flex justify-end px-5 py-2 border-b border-slate-100">
            <PageSizeSelector pageSize={itemsPerPage} onPageSizeChange={size => { setItemsPerPage(size); setCurrentPage(1); }} />
          </div>

          {/* Table/Card View Content */}
          {viewMode === 'table' ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-left text-[10px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="p-4 w-10">
                      <Checkbox
                        checked={paginatedData.length > 0 && paginatedData.every(r => selectedIds.includes(r.id))}
                        indeterminate={selectedIds.length > 0 && paginatedData.some(r => selectedIds.includes(r.id)) && !paginatedData.every(r => selectedIds.includes(r.id))}
                        onCheckedChange={checked => handleSelectAll(Boolean(checked))}
                      />
                    </th>
                    {audience === 'student' ? (
                      <>
                        <th className="p-4 font-bold">Student</th>
                        <th className="p-4 font-bold">Parent Name</th>
                        <th className="p-4 font-bold">Parent Email</th>
                        <th className="p-4 font-bold">Class</th>
                      </>
                    ) : (
                      <>
                        <th className="p-4 font-bold">Name</th>
                        <th className="p-4 font-bold">Email</th>
                        <th className="p-4 font-bold">Type</th>
                      </>
                    )}
                    <th className="p-4 font-bold">Status</th>
                    <th className="p-4 font-bold">Secure</th>
                    <th className="p-4" />
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={colSpan} className="p-12 text-center text-slate-500">Loading assignments...</td>
                    </tr>
                  ) : paginatedData.length === 0 ? (
                    <tr>
                      <td colSpan={colSpan} className="p-12 text-center text-slate-400">
                        {search || statusFilter ? 'No matching assignments.' : 'No assignments yet.'}
                      </td>
                    </tr>
                  ) : paginatedData.map(item => {
                    const isNavigable = audience === 'student' ? !!item.parentId : !!item.employeeId;
                    return (
                      <tr
                        key={item.id}
                        className={`border-t border-slate-50 transition-colors duration-150 ${isNavigable ? 'cursor-pointer hover:bg-[#F8FAFC]' : ''}`}
                        onClick={() => handleRowClick(item)}
                      >
                        <td className="p-4 w-10" onClick={e => e.stopPropagation()}>
                          <Checkbox
                            checked={selectedIds.includes(item.id)}
                            onCheckedChange={checked => handleToggleRow(item.id, Boolean(checked))}
                          />
                        </td>
                        <td className="p-4">
                          <div className="flex items-center gap-3">
                            <div className="h-8 w-8 rounded-full bg-[#044ba0] text-white text-xs font-bold flex items-center justify-center shrink-0 select-none">
                              {initials(item.name)}
                            </div>
                            <span className="font-bold text-slate-900">{item.name}</span>
                          </div>
                        </td>
                        {audience === 'student' ? (
                          <>
                            <td className="p-4 text-slate-700">{item.parentName ?? '—'}</td>
                            <td className="p-4 text-slate-500 text-xs">{item.parentEmail ?? '—'}</td>
                            <td className="p-4 text-slate-600">{item.classroom ?? '—'}</td>
                          </>
                        ) : (
                          <>
                            <td className="p-4 text-slate-500 text-xs">{item.email ?? '—'}</td>
                            <td className="p-4">
                              <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${{ admin: 'bg-purple-50 text-purple-700', super_admin: 'bg-indigo-50 text-indigo-700', owner: 'bg-blue-50 text-blue-700', vendor: 'bg-orange-50 text-orange-700', employee: 'bg-teal-50 text-teal-700' }[item.assigneeType ?? 'employee'] ?? 'bg-teal-50 text-teal-700'}`}>
                                {{ admin: 'Admin', super_admin: 'SuperAdmin', owner: 'Owner', vendor: 'Vendor', employee: 'Teacher' }[item.assigneeType ?? 'employee'] ?? 'Teacher'}
                              </span>
                            </td>
                          </>
                        )}
                        <td className="p-4">
                          <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${STATUS_COLORS[item.status ?? ''] ?? 'bg-slate-100 text-slate-600'}`}>
                            {item.status ? (STATUS_LABELS[item.status] ?? item.status.replace('_', ' ')) : '—'}
                          </span>
                        </td>
                        <td className="p-4" onClick={e => e.stopPropagation()}>
                          {isSuperAdminOrOwner ? (
                            <button
                              type="button"
                              onClick={e => { e.stopPropagation(); setPendingRowSecure({ rowId: item.id, name: item.subjectName, newVal: !item.isSecure }); }}
                              title={item.isSecure ? 'Remove Secure flag' : 'Mark as Secure'}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded cursor-pointer transition-colors ${item.isSecure ? 'bg-amber-100 text-amber-800 hover:bg-amber-200' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}
                            >
                              <ShieldCheck className="h-3 w-3" />{item.isSecure ? 'Secure' : 'Not Secure'}
                            </button>
                          ) : item.isSecure ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded bg-amber-100 text-amber-800">
                              <ShieldCheck className="h-3 w-3" />Secure
                            </span>
                          ) : <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded bg-slate-100 text-slate-500"><ShieldCheck className="h-3 w-3" />Not Secure</span>}
                        </td>
                        <td className="p-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {canRevoke && (
                              <button
                                type="button"
                                className={`p-1.5 rounded-lg transition-colors ${(item.isSecure && !isSuperAdminOrOwner) ? 'text-slate-300 opacity-40 cursor-not-allowed' : 'text-slate-400 hover:text-rose-600 hover:bg-rose-50'}`}
                                onClick={e => { e.stopPropagation(); if (!(item.isSecure && !isSuperAdminOrOwner)) { setAssignmentToRevoke(item); setRevokeReason(''); } }}
                                title={(item.isSecure && !isSuperAdminOrOwner) ? 'Restricted — confidential form' : 'Remove assignment'}
                                disabled={item.isSecure && !isSuperAdminOrOwner}
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                            <ChevronRight className={`h-4 w-4 ${isNavigable ? 'text-slate-300' : 'invisible'}`} />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            // Card View
            <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {loading ? (
                <div className="col-span-full p-12 text-center text-slate-500">Loading assignments...</div>
              ) : paginatedData.length === 0 ? (
                <div className="col-span-full p-12 text-center text-slate-400">
                  {search || statusFilter ? 'No matching assignments.' : 'No assignments yet.'}
                </div>
              ) : paginatedData.map(item => {
                const isNavigable = audience === 'student' ? !!item.parentId : !!item.employeeId;
                return (
                  <div
                    key={item.id}
                    className={`p-4 rounded-xl border border-slate-100 bg-white hover:shadow-md transition-all duration-200 ${
                      isNavigable ? 'cursor-pointer' : ''
                    }`}
                    onClick={() => handleRowClick(item)}
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <div className="h-10 w-10 rounded-full bg-[#044ba0] text-white text-xs font-bold flex items-center justify-center shrink-0 select-none">
                          {initials(item.name)}
                        </div>
                        <div>
                          <p className="text-sm font-bold text-slate-900">{item.name}</p>
                          <p className="text-xs text-slate-500">{item.email ?? item.parentEmail ?? '—'}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <div onClick={e => e.stopPropagation()}>
                          <Checkbox
                            checked={selectedIds.includes(item.id)}
                            onCheckedChange={checked => handleToggleRow(item.id, Boolean(checked))}
                          />
                        </div>
                        {canRevoke && (
                          <button
                            type="button"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                            onClick={e => { e.stopPropagation(); setAssignmentToRevoke(item); setRevokeReason(''); }}
                            title="Remove assignment"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                        <ChevronRight className={`h-4 w-4 mt-1 ${isNavigable ? 'text-slate-300' : 'invisible'}`} />
                      </div>
                    </div>
                    {audience === 'student' && item.parentName && (
                      <div className="mb-3 text-xs">
                        <p className="text-slate-500">Parent: <span className="text-slate-700 font-semibold">{item.parentName}</span></p>
                        {item.classroom && <p className="text-slate-500">Class: <span className="text-slate-700 font-semibold">{item.classroom}</span></p>}
                      </div>
                    )}
                    <div className="flex items-center justify-between flex-wrap gap-1">
                      <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${STATUS_COLORS[item.status ?? ''] ?? 'bg-slate-100 text-slate-600'}`}>
                        {item.status ? (STATUS_LABELS[item.status] ?? item.status.replace('_', ' ')) : '—'}
                      </span>
                      <div className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
                        {isSuperAdminOrOwner ? (
                          <button
                            type="button"
                            onClick={() => setPendingRowSecure({ rowId: item.id, name: item.subjectName, newVal: !item.isSecure })}
                            title={item.isSecure ? 'Remove Secure flag' : 'Mark as Secure'}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded cursor-pointer transition-colors ${item.isSecure ? 'bg-amber-100 text-amber-800 hover:bg-amber-200' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}
                          >
                            <ShieldCheck className="h-3 w-3" />{item.isSecure ? 'Secure' : 'Not Secure'}
                          </button>
                        ) : item.isSecure ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded bg-amber-100 text-amber-800">
                            <ShieldCheck className="h-3 w-3" />Secure
                          </span>
                        ) : null}
                        {audience === 'employee' && (
                          <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${{ admin: 'bg-purple-50 text-purple-700', super_admin: 'bg-indigo-50 text-indigo-700', owner: 'bg-blue-50 text-blue-700', vendor: 'bg-orange-50 text-orange-700', employee: 'bg-teal-50 text-teal-700' }[item.assigneeType ?? 'employee'] ?? 'bg-teal-50 text-teal-700'}`}>
                            {{ admin: 'Admin', super_admin: 'SuperAdmin', owner: 'Owner', vendor: 'Vendor', employee: 'Teacher' }[item.assigneeType ?? 'employee'] ?? 'Teacher'}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Pagination */}
          {!loading && filtered.length > 0 && (
            <div className="border-t border-slate-100 p-4">
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalItems={filtered.length}
                itemsPerPage={itemsPerPage}
                onPageSizeChange={setItemsPerPage}
                onPageChange={setCurrentPage}
              />
            </div>
          )}
        </div>
      </div>

      <BulkActionBar
        count={selectedIds.length}
        reviewableCount={reviewableIds.length}
        onApprove={() => setBulkApproveOpen(true)}
        onReject={() => setBulkRejectOpen(true)}
        onDelete={() => setBulkDeleteOpen(true)}
        onClear={() => setSelectedIds([])}
        loading={isBulkLoading}
        showApprove={approveableIds.length > 0}
        showReject
        showDelete
        hasSecureInSelection={hasSecureInSelection}
        extraActions={isSuperAdminOrOwner ? (
          <>
            <Button size="sm" variant="outline" className="rounded-xl border-amber-300 text-amber-700 hover:bg-amber-50" onClick={() => setBulkSecureTarget(true)} disabled={isBulkLoading}>
              <ShieldCheck className="h-4 w-4 mr-1.5" /> Mark Secure
            </Button>
            <Button size="sm" variant="outline" className="rounded-xl border-slate-200 text-slate-600 hover:bg-slate-50" onClick={() => setBulkSecureTarget(false)} disabled={isBulkLoading}>
              <ShieldCheck className="h-4 w-4 mr-1.5" /> Remove Secure
            </Button>
          </>
        ) : undefined}
      />

      {/* Bulk Secure Dialog */}
      {bulkSecureTarget !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
            <h2 className="text-base font-extrabold text-slate-900">
              {bulkSecureTarget ? `Mark ${selectedIds.length} Assignment(s) as Secure` : `Remove Secure from ${selectedIds.length} Assignment(s)`}
            </h2>
            <p className="text-sm text-slate-600">
              {bulkSecureTarget
                ? 'These assignments will be hidden from regular Admins and marked as confidential.'
                : 'These assignments will become visible to regular Admins.'}
            </p>
            <div className="flex gap-3 justify-end">
              <Button variant="outline" size="sm" className="rounded-xl" onClick={() => setBulkSecureTarget(null)} disabled={isBulkLoading}>Cancel</Button>
              <Button size="sm" className={`rounded-xl text-white ${bulkSecureTarget ? 'bg-amber-600 hover:bg-amber-700' : 'bg-slate-600 hover:bg-slate-700'}`} onClick={() => void handleBulkSecure(bulkSecureTarget)} disabled={isBulkLoading}>
                {isBulkLoading ? 'Saving...' : bulkSecureTarget ? 'Mark Secure' : 'Remove Secure'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Per-Row Secure Dialog */}
      {pendingRowSecure !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
            <h2 className="text-base font-extrabold text-slate-900">
              {pendingRowSecure.newVal ? 'Mark as Secure' : 'Remove Secure Flag'}
            </h2>
            <p className="text-sm text-slate-600">
              {pendingRowSecure.newVal
                ? <>This will mark <span className="font-semibold">{pendingRowSecure.name}</span>'s assignment as confidential, hiding it from regular Admins.</>
                : <>This will remove the confidential flag from <span className="font-semibold">{pendingRowSecure.name}</span>'s assignment.</>}
            </p>
            <div className="flex gap-3 justify-end">
              <Button variant="outline" size="sm" className="rounded-xl" onClick={() => setPendingRowSecure(null)} disabled={isRowSecureLoading}>Cancel</Button>
              <Button size="sm" className={`rounded-xl text-white ${pendingRowSecure.newVal ? 'bg-amber-600 hover:bg-amber-700' : 'bg-slate-600 hover:bg-slate-700'}`} onClick={() => void handleConfirmRowSecure()} disabled={isRowSecureLoading}>
                {isRowSecureLoading ? 'Saving...' : pendingRowSecure.newVal ? 'Mark Secure' : 'Remove Secure'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
