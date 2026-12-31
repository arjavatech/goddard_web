import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarClock, CheckCircle, ChevronRight, Clock, FileText, Pencil, Search, ShieldCheck, Trash2, Users, X, XCircle, Filter, ArrowUp, ArrowDown, List, LayoutGrid } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Checkbox } from '../../components/ui/checkbox';
import { BulkActionBar } from '../../components/ui/BulkActionBar';
import { UserAvatar } from '../../components/ui/UserAvatar';
import { Input } from '../../components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../components/ui/select';
import { StatCard } from '../../components/ui/stat-card';
import { SortDropdown, SortOption, sortItems } from '../../components/ui/sort-dropdown';
import { Pagination } from '../../components/ui/pagination';
import { PageSizeSelector } from '../../components/ui/page-size-selector';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../../components/ui/dropdown-menu';
import { usePagination } from '../../hooks/usePagination';
import { usePageSize } from '../../hooks/usePageSize';
import { useUserContext } from '../../contexts/UserContext';
import { useToast } from '../../contexts/ToastContext';
import {
  fetchDocumentAssignments,
  fetchDocumentRequests,
  revokeDocumentAssignment,
  setDocumentExpiry,
  bulkReviewDocumentAssignments,
  bulkDeleteDocumentAssignments,
  bulkSecureDocumentAssignments,
  updateDocumentAssignmentSecureSelf,
  type DocumentAssignment,
  type DocumentRequest,
} from '../../services/api/documentRequests';

type Props = { audience: 'student' | 'employee' };

const STATUS_COLORS: Record<string, string> = {
  approved: 'bg-emerald-50 text-emerald-700',
  submitted: 'bg-blue-50 text-blue-700',
  rejected: 'bg-rose-50 text-rose-700',
  pending: 'bg-amber-50 text-amber-700',
  overdue: 'bg-rose-50 text-rose-700',
};

const SORT_OPTIONS: SortOption[] = [
  { label: 'Name A–Z', sortBy: 'subject_name', sortOrder: 'asc' },
  { label: 'Name Z–A', sortBy: 'subject_name', sortOrder: 'desc' },
  { label: 'Status A–Z', sortBy: 'derived_status', sortOrder: 'asc' },
  { label: 'Status Z–A', sortBy: 'derived_status', sortOrder: 'desc' },
  { label: 'Submitted (newest)', sortBy: 'submitted_at', sortOrder: 'desc' },
  { label: 'Submitted (oldest)', sortBy: 'submitted_at', sortOrder: 'asc' },
];
const SORT_LABELS: Record<string, string> = {
  subject_name: 'Name',
  derived_status: 'Status',
  submitted_at: 'Submitted',
};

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

function ExpiryChip({ status, expiresOn }: { status?: string | null; expiresOn: string }) {
  const d = new Date(`${expiresOn}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
  if (status === 'expired') return <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold bg-red-50 text-red-700"><CalendarClock className="h-3 w-3" />Expired {d}</span>;
  if (status === 'expiring_today') return <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold bg-orange-50 text-orange-700"><CalendarClock className="h-3 w-3" />Expires today</span>;
  if (status === 'expiring_tomorrow') return <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold bg-orange-50 text-orange-700"><CalendarClock className="h-3 w-3" />Expires tomorrow</span>;
  if (status === 'expiring_in_2_days') return <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold bg-amber-50 text-amber-700"><CalendarClock className="h-3 w-3" />Expires in 2 days</span>;
  if (status === 'expiring_soon') return <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold bg-yellow-50 text-yellow-700"><CalendarClock className="h-3 w-3" />Expires {d}</span>;
  return <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold bg-slate-100 text-slate-500"><CalendarClock className="h-3 w-3" />Valid until {d}</span>;
}

export function DocumentRequestAssignments({ audience }: Props) {
  const { schoolSlug, requestId } = useParams<{ schoolSlug: string; requestId: string }>();
  const navigate = useNavigate();
  const { userData, adminPermissions } = useUserContext();
  const { showToast } = useToast();
  const schoolId = userData?.schoolId;

  const role = userData?.role?.toLowerCase();
  const isSuperAdminOrOwner = role === 'superadmin';
  const canRevoke = isSuperAdminOrOwner || (
    audience === 'student'
      ? (adminPermissions.includes('student_documents') || adminPermissions.includes('manage_parents'))
      : (adminPermissions.includes('employee_documents') || adminPermissions.includes('manage_employees'))
  );

  const [requestInfo, setRequestInfo] = useState<DocumentRequest | null>(null);
  const [assignments, setAssignments] = useState<DocumentAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [classroomFilter, setClassroomFilter] = useState('');
  const [secureFilter, setSecureFilter] = useState('');
  const [sortBy, setSortBy] = useState('subject_name');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [itemsPerPage, setItemsPerPage] = usePageSize(`doc-assignments-${audience}`, 10);
  const [showFilters, setShowFilters] = useState(false);
  const [viewMode, setViewMode] = useState<'card' | 'table'>(() => (localStorage.getItem(`docAssignmentsViewMode-${audience}`) as 'card' | 'table') || 'table');
  const [assignmentToRevoke, setAssignmentToRevoke] = useState<DocumentAssignment | null>(null);
  const [revokeReason, setRevokeReason] = useState('');
  const [isRevoking, setIsRevoking] = useState(false);
  const [expiryTarget, setExpiryTarget] = useState<DocumentAssignment | null>(null);
  const [expiryForm, setExpiryForm] = useState({ issuedOn: '', expiresOn: '' });
  const [isSavingExpiry, setIsSavingExpiry] = useState(false);
  const [bulkSelectedIds, setBulkSelectedIds] = useState<string[]>([]);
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
    localStorage.setItem(`docAssignmentsViewMode-${audience}`, mode);
  };

  useEffect(() => {
    if (!schoolId || !requestId) return;
    setLoading(true);
    Promise.all([
      fetchDocumentRequests(schoolId, audience),
      fetchDocumentAssignments({ school_id: schoolId, request_id: requestId, audience, limit: 500 }),
    ]).then(([reqs, page]) => {
      setRequestInfo(reqs.find(r => r.id === requestId) ?? null);
      setAssignments(page.items);
    }).finally(() => setLoading(false));
  }, [schoolId, requestId, audience]);

  const filtered = useMemo(() => {
    let result = assignments;
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(a =>
        a.subject_name.toLowerCase().includes(q) ||
        (a.parent_name ?? '').toLowerCase().includes(q) ||
        (a.parent_email ?? '').toLowerCase().includes(q) ||
        (a.employee_email ?? '').toLowerCase().includes(q)
      );
    }
    if (statusFilter) result = result.filter(a => a.derived_status === statusFilter);
    if (typeFilter && audience === 'employee') result = result.filter(a => a.assignee_type === typeFilter);
    if (classroomFilter && audience === 'student') result = result.filter(a => a.classroom_name === classroomFilter);
    if (secureFilter && audience === 'employee') result = result.filter(a => secureFilter === 'secure' ? a.is_secure : !a.is_secure);
    return sortItems(result, sortBy, sortOrder, (item, key) => (item as Record<string, unknown>)[key] ?? '');
  }, [assignments, search, statusFilter, typeFilter, classroomFilter, secureFilter, sortBy, sortOrder, audience]);

  const { currentPage, totalPages, paginatedData, setCurrentPage } = usePagination({ data: filtered, itemsPerPage });

  const counts = useMemo(() => ({
    total: assignments.length,
    pending: assignments.filter(a => a.derived_status === 'pending' || a.derived_status === 'overdue').length,
    submitted: assignments.filter(a => a.derived_status === 'submitted').length,
    approved: assignments.filter(a => a.derived_status === 'approved').length,
    rejected: assignments.filter(a => a.derived_status === 'rejected').length,
  }), [assignments]);

  const reviewableIds = useMemo(() =>
    bulkSelectedIds.filter(id => {
      const item = assignments.find(a => a.id === id);
      return item && ['submitted', 'approved', 'rejected'].includes(item.derived_status ?? '');
    }),
    [bulkSelectedIds, assignments]
  );

  const approveableIds = useMemo(() =>
    reviewableIds.filter(id => {
      const item = assignments.find(a => a.id === id);
      return item && item.derived_status !== 'approved';
    }),
    [reviewableIds, assignments]
  );

  const hasSecureInSelection = useMemo(() =>
    audience === 'employee' && !isSuperAdminOrOwner && bulkSelectedIds.some(id => assignments.find(a => a.id === id)?.is_secure ?? false),
    [audience, bulkSelectedIds, assignments, isSuperAdminOrOwner]
  );

  const handleRowClick = (item: DocumentAssignment) => {
    if (audience === 'student' && item.parent_id) {
      navigate(`/${schoolSlug}/admin/parents/${item.parent_id}?childId=${item.child_id}`);
    } else if (audience === 'employee' && item.employee_id) {
      navigate(`/${schoolSlug}/admin/teachers/${item.employee_id}`);
    }
  };

  const handleRevokeConfirm = async () => {
    if (!assignmentToRevoke || !revokeReason.trim()) return;
    setIsRevoking(true);
    try {
      await revokeDocumentAssignment(assignmentToRevoke.id, revokeReason.trim());
      setAssignments(prev => prev.filter(a => a.id !== assignmentToRevoke.id));
      setAssignmentToRevoke(null);
      setRevokeReason('');
      showToast('success', 'Assignment removed successfully');
    } catch {
      showToast('error', 'Failed to remove assignment');
    } finally {
      setIsRevoking(false);
    }
  };

  const handleSaveExpiry = async () => {
    if (!expiryTarget || !schoolId || !expiryForm.issuedOn) return;
    setIsSavingExpiry(true);
    try {
      const updated = await setDocumentExpiry(expiryTarget.id, { schoolId, issuedOn: expiryForm.issuedOn, expiresOn: expiryForm.expiresOn || null });
      setAssignments(prev => prev.map(a => a.id === updated.id ? updated : a));
      setExpiryTarget(null);
      setExpiryForm({ issuedOn: '', expiresOn: '' });
      showToast('success', 'Expiry date updated');
    } catch {
      showToast('error', 'Failed to update expiry date');
    } finally {
      setIsSavingExpiry(false);
    }
  };

  const handleBulkSelectAll = (checked: boolean) => setBulkSelectedIds(checked ? paginatedData.map(r => r.id) : []);
  const handleBulkToggleRow = (id: string, checked: boolean) => setBulkSelectedIds(prev => checked ? [...new Set([...prev, id])] : prev.filter(x => x !== id));
  const handleBulkApprove = async () => {
    if (!schoolId || !approveableIds.length) return;
    setIsBulkLoading(true);
    try {
      await bulkReviewDocumentAssignments(schoolId, approveableIds, 'approved', undefined, audience === 'student' ? (effectiveBulkYear || undefined) : undefined, undefined);
      setAssignments(prev => prev.map(a => approveableIds.includes(a.id) ? { ...a, derived_status: 'approved', status: 'approved' } : a));
      setBulkSelectedIds([]); setBulkApproveOpen(false); setBulkApproveYear(getPresetAcademicYears()[3]); setBulkIsCustomYear(false); setBulkCustomYearInput('');
      showToast('success', `${approveableIds.length} document(s) approved`);
    } catch { showToast('error', 'Failed to approve documents'); }
    finally { setIsBulkLoading(false); }
  };
  const handleBulkReject = async () => {
    if (!schoolId || !reviewableIds.length || !bulkRejectReason.trim()) return;
    setIsBulkLoading(true);
    try {
      await bulkReviewDocumentAssignments(schoolId, reviewableIds, 'rejected', bulkRejectReason.trim());
      setAssignments(prev => prev.map(a => reviewableIds.includes(a.id) ? { ...a, derived_status: 'rejected', status: 'rejected' } : a));
      setBulkSelectedIds([]); setBulkRejectOpen(false); setBulkRejectReason('');
      showToast('success', `${reviewableIds.length} document(s) rejected`);
    } catch { showToast('error', 'Failed to reject documents'); }
    finally { setIsBulkLoading(false); }
  };
  const handleBulkDelete = async () => {
    if (!schoolId || !bulkSelectedIds.length) return;
    setIsBulkLoading(true);
    try {
      await bulkDeleteDocumentAssignments(schoolId, bulkSelectedIds);
      setAssignments(prev => prev.filter(a => !bulkSelectedIds.includes(a.id)));
      setBulkSelectedIds([]); setBulkDeleteOpen(false);
      showToast('success', `${bulkSelectedIds.length} assignment(s) deleted`);
    } catch { showToast('error', 'Failed to delete assignments'); }
    finally { setIsBulkLoading(false); }
  };
  const handleBulkSecure = async (isSecure: boolean) => {
    if (!schoolId || !bulkSelectedIds.length || !isSuperAdminOrOwner) return;
    setIsBulkLoading(true);
    const prev = assignments.map(a => ({ ...a }));
    setAssignments(a => a.map(x => bulkSelectedIds.includes(x.id) ? { ...x, is_secure: isSecure } : x));
    try {
      await bulkSecureDocumentAssignments(bulkSelectedIds, schoolId, isSecure);
      setBulkSecureTarget(null);
      showToast('success', isSecure ? 'Marked as Secure' : 'Secure flag removed');
    } catch {
      setAssignments(prev);
      showToast('error', 'Failed to update secure flag');
    } finally { setIsBulkLoading(false); }
  };
  const handleConfirmRowSecure = async () => {
    if (!pendingRowSecure || !schoolId) return;
    const { rowId, newVal } = pendingRowSecure;
    setIsRowSecureLoading(true);
    setAssignments(prev => prev.map(a => a.id === rowId ? { ...a, is_secure: newVal } : a));
    try {
      await updateDocumentAssignmentSecureSelf(rowId, schoolId, newVal);
      setPendingRowSecure(null);
      showToast('success', newVal ? 'Marked as Secure' : 'Secure flag removed');
    } catch {
      setAssignments(prev => prev.map(a => a.id === rowId ? { ...a, is_secure: !newVal } : a));
      showToast('error', 'Failed to update secure flag');
    } finally { setIsRowSecureLoading(false); }
  };

  const allClassrooms = useMemo(() => {
    const set = new Set<string>();
    assignments.forEach(a => { if (a.classroom_name) set.add(a.classroom_name); });
    return Array.from(set).sort();
  }, [assignments]);

  const backPath = `/${schoolSlug}/admin/${audience === 'student' ? 'documents' : 'staff-documents'}`;
  const colSpan = 8;
  const activeFilterCount = [statusFilter, typeFilter, classroomFilter, ...(audience === 'employee' ? [secureFilter] : [])].filter(Boolean).length;

  return (
    <>
      {bulkApproveOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
            <h2 className="text-base font-extrabold text-slate-900">Approve {approveableIds.length} Document{approveableIds.length !== 1 ? 's' : ''}</h2>
            {approveableIds.length < bulkSelectedIds.length && (
              <p className="text-xs text-amber-600">{bulkSelectedIds.length - approveableIds.length} selected item(s) will be skipped (already approved or no submission).</p>
            )}
            <p className="text-sm text-slate-600">The approved name will be generated per person.</p>
            {audience === 'student' ? (
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Academic Year <span className="text-red-500">*</span></label>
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
                <p className="text-xs text-slate-400">Format: {requestInfo?.document_name} - [Student Name] - {effectiveBulkYear || 'Academic Year'}</p>
              </div>
            ) : (
              <p className="text-xs text-slate-400">Format: {requestInfo?.document_name} - [Employee Name]</p>
            )}
            <div className="flex gap-3 justify-end">
              <Button variant="outline" size="sm" className="rounded-xl" onClick={() => { setBulkApproveOpen(false); setBulkApproveYear(getPresetAcademicYears()[3]); setBulkIsCustomYear(false); setBulkCustomYearInput(''); }} disabled={isBulkLoading}>Cancel</Button>
              <Button size="sm" className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white" onClick={() => void handleBulkApprove()} disabled={isBulkLoading || (audience === 'student' && !effectiveBulkYear.trim())}>{isBulkLoading ? 'Approving...' : 'Approve'}</Button>
            </div>
          </div>
        </div>
      )}
      {bulkRejectOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
            <h2 className="text-base font-extrabold text-slate-900">Reject {reviewableIds.length} Document{reviewableIds.length !== 1 ? 's' : ''}</h2>
            {reviewableIds.length < bulkSelectedIds.length && (
              <p className="text-xs text-amber-600">{bulkSelectedIds.length - reviewableIds.length} selected item(s) with no submission will be skipped.</p>
            )}
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Reason <span className="text-red-500">*</span></label>
              <textarea className="w-full border border-slate-200 rounded-xl p-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500" rows={3} placeholder="Explain why these documents are being rejected..." value={bulkRejectReason} onChange={e => setBulkRejectReason(e.target.value)} />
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
            <h2 className="text-base font-extrabold text-slate-900">Delete {bulkSelectedIds.length} Assignment{bulkSelectedIds.length !== 1 ? 's' : ''}?</h2>
            <p className="text-sm text-slate-600">This permanently removes these assignments and cannot be undone.</p>
            <div className="flex gap-3 justify-end">
              <Button variant="outline" size="sm" className="rounded-xl" onClick={() => setBulkDeleteOpen(false)} disabled={isBulkLoading}>Cancel</Button>
              <Button size="sm" className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white" onClick={() => void handleBulkDelete()} disabled={isBulkLoading}>{isBulkLoading ? 'Deleting...' : 'Delete'}</Button>
            </div>
          </div>
        </div>
      )}
      {expiryTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-5 w-5 text-slate-600" />
              <h2 className="text-base font-extrabold text-slate-900">Set Expiry Date</h2>
            </div>
            <p className="text-sm text-slate-600">
              For <span className="font-semibold">{expiryTarget.subject_name}</span>'s {expiryTarget.document_name}
            </p>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Issue date <span className="text-red-500">*</span></label>
                <input
                  type="date"
                  className="w-full border border-slate-200 rounded-xl px-3 h-10 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/20 focus:border-[#0F2D52]"
                  value={expiryForm.issuedOn}
                  onChange={e => setExpiryForm(prev => ({ ...prev, issuedOn: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Expiry date override (optional)</label>
                <input
                  type="date"
                  className="w-full border border-slate-200 rounded-xl px-3 h-10 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/20 focus:border-[#0F2D52]"
                  value={expiryForm.expiresOn}
                  onChange={e => setExpiryForm(prev => ({ ...prev, expiresOn: e.target.value }))}
                />
                <p className="text-xs text-slate-500">Leave blank to calculate from issue date.</p>
              </div>
            </div>
            <div className="flex gap-3 justify-end">
              <button type="button" className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-bold text-slate-700 hover:bg-slate-50" onClick={() => { setExpiryTarget(null); setExpiryForm({ issuedOn: '', expiresOn: '' }); }} disabled={isSavingExpiry}>Cancel</button>
              <button type="button" className="px-4 py-2 rounded-xl bg-[#0F2D52] text-white text-sm font-bold hover:bg-[#1E4B83] disabled:opacity-50" onClick={() => void handleSaveExpiry()} disabled={!expiryForm.issuedOn || isSavingExpiry}>{isSavingExpiry ? 'Saving...' : 'Save'}</button>
            </div>
          </div>
        </div>
      )}
      {assignmentToRevoke && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
            <h2 className="text-base font-extrabold text-slate-900">Remove Assignment</h2>
            <p className="text-sm text-slate-600">
              This permanently removes <span className="font-semibold">{assignmentToRevoke.subject_name}</span>'s assignment and cannot be undone.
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
            <div className="min-w-0">
              <h1 className="text-lg font-extrabold text-[#0F2D52] truncate">
                {loading && !requestInfo ? 'Loading...' : (requestInfo?.document_name ?? 'Document Assignments')}
              </h1>
              {requestInfo?.due_date && (
                <p className="text-xs text-slate-500">Due {requestInfo.due_date}</p>
              )}
            </div>
            <span className={`hidden sm:inline-flex px-2.5 py-1 rounded-full text-xs font-bold shrink-0 ${audience === 'student' ? 'bg-[#EFF5FB] text-[#0F2D52]' : 'bg-purple-50 text-purple-700'}`}>
              {audience === 'student' ? 'Students' : 'Teachers'}
            </span>
          </div>
        </div>

        {/* Stat cards */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 sm:gap-4">
          <StatCard label="Total" value={counts.total} icon={Users} iconBgClass="bg-[#EFF5FB]" iconColorClass="text-[#0F2D52]" />
          <StatCard label="Pending" value={counts.pending} icon={Clock} iconBgClass="bg-amber-50" iconColorClass="text-amber-600" />
          <StatCard label="Submitted" value={counts.submitted} icon={FileText} iconBgClass="bg-blue-50" iconColorClass="text-blue-600" />
          <StatCard label="Approved" value={counts.approved} icon={CheckCircle} iconBgClass="bg-emerald-50" iconColorClass="text-emerald-600" />
          <StatCard label="Rejected" value={counts.rejected} icon={XCircle} iconBgClass="bg-rose-50" iconColorClass="text-rose-600" />
        </div>

        {/* Table card */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden hover:shadow-md transition-all duration-300">

          {/* Controls - Matching Student Form Details structure */}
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
                        {sortBy === 'subject_name' ? (sortOrder === 'asc' ? 'Name A-Z' : 'Name Z-A') : (sortOrder === 'asc' ? 'Status A-Z' : 'Status Z-A')}
                      </span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="bg-white rounded-xl border border-slate-100 shadow-xl">
                    <DropdownMenuItem className="cursor-pointer text-xs" onClick={() => { setSortBy('subject_name'); setSortOrder('asc'); }}>Name A-Z</DropdownMenuItem>
                    <DropdownMenuItem className="cursor-pointer text-xs" onClick={() => { setSortBy('subject_name'); setSortOrder('desc'); }}>Name Z-A</DropdownMenuItem>
                    <DropdownMenuItem className="cursor-pointer text-xs" onClick={() => { setSortBy('derived_status'); setSortOrder('asc'); }}>Status A-Z</DropdownMenuItem>
                    <DropdownMenuItem className="cursor-pointer text-xs" onClick={() => { setSortBy('derived_status'); setSortOrder('desc'); }}>Status Z-A</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>

            {/* Filter panel - matching Student Form Details */}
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
                <div className={`grid gap-3 ${audience === 'employee' ? 'grid-cols-3' : 'grid-cols-2'}`}>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Status</label>
                    <Select value={statusFilter || 'all'} onValueChange={(v) => setStatusFilter(v === 'all' ? '' : v)}>
                      <SelectTrigger className="w-full h-10 rounded-xl border-slate-200 text-xs font-semibold bg-white focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52]">
                        <SelectValue placeholder="All statuses" />
                      </SelectTrigger>
                      <SelectContent className="bg-white rounded-xl border border-slate-100 shadow-xl">
                        <SelectItem value="all" className="cursor-pointer text-xs">All statuses</SelectItem>
                        <SelectItem value="pending" className="cursor-pointer text-xs">Pending</SelectItem>
                        <SelectItem value="submitted" className="cursor-pointer text-xs">Submitted</SelectItem>
                        <SelectItem value="approved" className="cursor-pointer text-xs">Approved</SelectItem>
                        <SelectItem value="rejected" className="cursor-pointer text-xs">Rejected</SelectItem>
                        <SelectItem value="overdue" className="cursor-pointer text-xs">Overdue</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {audience === 'employee' && (
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Role</label>
                      <Select value={typeFilter || 'all'} onValueChange={(v) => setTypeFilter(v === 'all' ? '' : v)}>
                        <SelectTrigger className="w-full h-10 rounded-xl border-slate-200 text-xs font-semibold bg-white focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52]">
                          <SelectValue placeholder="All" />
                        </SelectTrigger>
                        <SelectContent className="bg-white rounded-xl border border-slate-100 shadow-xl">
                          <SelectItem value="all" className="cursor-pointer text-xs">All</SelectItem>
                          <SelectItem value="employee" className="cursor-pointer text-xs">Teacher</SelectItem>
                          <SelectItem value="vendor" className="cursor-pointer text-xs">Vendor</SelectItem>
                          <SelectItem value="admin" className="cursor-pointer text-xs">Admin</SelectItem>
                          <SelectItem value="super_admin" className="cursor-pointer text-xs">SuperAdmin</SelectItem>
                          <SelectItem value="owner" className="cursor-pointer text-xs">Owner</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  {audience === 'student' && (
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Classroom</label>
                      <Select value={classroomFilter || 'all'} onValueChange={(v) => { setClassroomFilter(v === 'all' ? '' : v); setCurrentPage(1); }}>
                        <SelectTrigger className="w-full h-10 rounded-xl border-slate-200 text-xs font-semibold bg-white focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52]">
                          <SelectValue placeholder="All classrooms" />
                        </SelectTrigger>
                        <SelectContent className="bg-white rounded-xl border border-slate-100 shadow-xl">
                          <SelectItem value="all" className="cursor-pointer text-xs">All classrooms</SelectItem>
                          {allClassrooms.map(c => <SelectItem key={c} value={c} className="cursor-pointer text-xs">{c}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  {audience === 'employee' && (
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Secure</label>
                      <Select value={secureFilter || 'all'} onValueChange={(v) => { setSecureFilter(v === 'all' ? '' : v); setCurrentPage(1); }}>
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
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Table header with view toggle - matching Student Form Details */}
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
                      checked={paginatedData.length > 0 && paginatedData.every(r => bulkSelectedIds.includes(r.id))}
                      indeterminate={bulkSelectedIds.length > 0 && paginatedData.some(r => bulkSelectedIds.includes(r.id)) && !paginatedData.every(r => bulkSelectedIds.includes(r.id))}
                      onCheckedChange={checked => handleBulkSelectAll(Boolean(checked))}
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
                      <th className="p-4 font-bold">Role</th>
                    </>
                  )}
                  <th className="p-4 font-bold">Status</th>
                  <th className="p-4 font-bold">Expiry</th>
                  {audience === 'employee' && <th className="p-4 font-bold hidden sm:table-cell">Secure</th>}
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
                  const isNavigable = audience === 'student' ? !!item.parent_id : !!item.employee_id;
                  return (
                    <tr
                      key={item.id}
                      className={`border-t border-slate-50 transition-colors duration-150 ${isNavigable ? 'cursor-pointer hover:bg-[#F8FAFC]' : ''}`}
                      onClick={() => handleRowClick(item)}
                    >
                      <td className="p-4 w-10" onClick={e => e.stopPropagation()}>
                        <Checkbox
                          checked={bulkSelectedIds.includes(item.id)}
                          onCheckedChange={checked => handleBulkToggleRow(item.id, Boolean(checked))}
                        />
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <UserAvatar name={item.subject_name} profilePicUrl={item.profile_pic_url ?? null} size="sm" />
                          <span className="font-bold text-slate-900">{item.subject_name}</span>
                        </div>
                      </td>
                      {audience === 'student' ? (
                        <>
                          <td className="p-4 text-slate-700">{item.parent_name ?? '—'}</td>
                          <td className="p-4 text-slate-500 text-xs">{item.parent_email ?? '—'}</td>
                          <td className="p-4 text-slate-600">{item.classroom_name ?? '—'}</td>
                        </>
                      ) : (
                        <>
                          <td className="p-4 text-slate-500 text-xs">{item.employee_email ?? '—'}</td>
                          <td className="p-4">
                            <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${{ admin: 'bg-purple-50 text-purple-700', super_admin: 'bg-indigo-50 text-indigo-700', owner: 'bg-blue-50 text-blue-700', vendor: 'bg-orange-50 text-orange-700', employee: 'bg-teal-50 text-teal-700' }[item.assignee_type ?? 'employee'] ?? 'bg-teal-50 text-teal-700'}`}>
                              {{ admin: 'Admin', super_admin: 'SuperAdmin', owner: 'Owner', vendor: 'Vendor', employee: 'Teacher' }[item.assignee_type ?? 'employee'] ?? 'Teacher'}
                            </span>
                          </td>
                        </>
                      )}
                      <td className="p-4">
                        <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${STATUS_COLORS[item.derived_status] ?? 'bg-slate-100 text-slate-600'}`}>
                          {item.derived_status}
                        </span>
                      </td>
                      <td className="p-4">
                        {item.document_expires_on
                          ? <ExpiryChip status={item.expiry_status} expiresOn={item.document_expires_on} />
                          : <span className="text-slate-400 text-sm">—</span>}
                      </td>
                      {audience === 'employee' && (
                        <td className="p-4 hidden sm:table-cell">
                          {isSuperAdminOrOwner ? (
                            <button
                              type="button"
                              onClick={e => { e.stopPropagation(); setPendingRowSecure({ rowId: item.id, name: item.subject_name, newVal: !item.is_secure }); }}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded cursor-pointer transition-colors ${item.is_secure ? 'bg-amber-100 text-amber-800 hover:bg-amber-200' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}
                            >
                              <ShieldCheck className="h-3 w-3" />{item.is_secure ? 'Secure' : 'Not Secure'}
                            </button>
                          ) : item.is_secure ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded bg-amber-100 text-amber-800">
                              <ShieldCheck className="h-3 w-3" />Secure
                            </span>
                          ) : <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded bg-slate-100 text-slate-500"><ShieldCheck className="h-3 w-3" />Not Secure</span>}
                        </td>
                      )}
                      <td className="p-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {item.derived_status === 'approved' && (
                            <button
                              type="button"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                              onClick={e => { e.stopPropagation(); setExpiryTarget(item); setExpiryForm({ issuedOn: item.document_issued_on ?? '', expiresOn: item.document_expires_on ?? '' }); }}
                              title="Set expiry date"
                            >
                              <CalendarClock className="h-4 w-4" />
                            </button>
                          )}
                          {canRevoke && (
                            <button
                              type="button"
                              className={`p-1.5 rounded-lg transition-colors ${(audience === 'employee' && item.is_secure && !isSuperAdminOrOwner) ? 'text-slate-300 opacity-40 cursor-not-allowed' : 'text-slate-400 hover:text-rose-600 hover:bg-rose-50'}`}
                              onClick={e => { e.stopPropagation(); if (!(audience === 'employee' && item.is_secure && !isSuperAdminOrOwner)) { setAssignmentToRevoke(item); setRevokeReason(''); } }}
                              title={(audience === 'employee' && item.is_secure && !isSuperAdminOrOwner) ? 'Restricted — confidential document' : 'Remove assignment'}
                              disabled={audience === 'employee' && item.is_secure && !isSuperAdminOrOwner}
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
                const isNavigable = audience === 'student' ? !!item.parent_id : !!item.employee_id;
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
                        <UserAvatar name={item.subject_name} profilePicUrl={item.profile_pic_url ?? null} size="md" />
                        <div>
                          <p className="text-sm font-bold text-slate-900">{item.subject_name}</p>
                          <p className="text-xs text-slate-500">{item.employee_email ?? item.parent_email ?? '—'}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <div onClick={e => e.stopPropagation()}>
                          <Checkbox
                            checked={bulkSelectedIds.includes(item.id)}
                            onCheckedChange={checked => handleBulkToggleRow(item.id, Boolean(checked))}
                          />
                        </div>
                        {canRevoke && (
                          <button
                            type="button"
                            className={`p-1.5 rounded-lg transition-colors ${(item.is_secure && !isSuperAdminOrOwner) ? 'text-slate-300 opacity-40 cursor-not-allowed' : 'text-slate-400 hover:text-rose-600 hover:bg-rose-50'}`}
                            onClick={e => { e.stopPropagation(); if (!(item.is_secure && !isSuperAdminOrOwner)) { setAssignmentToRevoke(item); setRevokeReason(''); } }}
                            title={(item.is_secure && !isSuperAdminOrOwner) ? 'Restricted — confidential document' : 'Remove assignment'}
                            disabled={item.is_secure && !isSuperAdminOrOwner}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                        <ChevronRight className={`h-4 w-4 mt-1 ${isNavigable ? 'text-slate-300' : 'invisible'}`} />
                      </div>
                    </div>
                    {audience === 'student' && item.parent_name && (
                      <div className="mb-3 text-xs">
                        <p className="text-slate-500">Parent: <span className="text-slate-700 font-semibold">{item.parent_name}</span></p>
                        {item.classroom_name && <p className="text-slate-500">Class: <span className="text-slate-700 font-semibold">{item.classroom_name}</span></p>}
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${STATUS_COLORS[item.derived_status] ?? 'bg-slate-100 text-slate-600'}`}>
                        {item.derived_status}
                      </span>
                      {item.document_expires_on && <ExpiryChip status={item.expiry_status} expiresOn={item.document_expires_on} />}
                      {audience === 'employee' && (
                        <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${{ admin: 'bg-purple-50 text-purple-700', super_admin: 'bg-indigo-50 text-indigo-700', owner: 'bg-blue-50 text-blue-700', vendor: 'bg-orange-50 text-orange-700', employee: 'bg-teal-50 text-teal-700' }[item.assignee_type ?? 'employee'] ?? 'bg-teal-50 text-teal-700'}`}>
                          {{ admin: 'Admin', super_admin: 'SuperAdmin', owner: 'Owner', vendor: 'Vendor', employee: 'Teacher' }[item.assignee_type ?? 'employee'] ?? 'Teacher'}
                        </span>
                      )}
                      {item.derived_status === 'approved' && (
                        <button type="button" className="p-1 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors" onClick={e => { e.stopPropagation(); setExpiryTarget(item); setExpiryForm({ issuedOn: item.document_issued_on ?? '', expiresOn: item.document_expires_on ?? '' }); }} title="Set expiry date"><Pencil className="h-3 w-3" /></button>
                      )}
                      {audience === 'employee' && (
                        <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${item.is_secure ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-500'}`}>
                          <ShieldCheck className="h-3 w-3" />{item.is_secure ? 'Secure' : 'Not Secure'}
                        </span>
                      )}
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
        count={bulkSelectedIds.length}
        reviewableCount={reviewableIds.length}
        onApprove={() => setBulkApproveOpen(true)}
        onReject={() => setBulkRejectOpen(true)}
        onDelete={() => setBulkDeleteOpen(true)}
        onClear={() => setBulkSelectedIds([])}
        loading={isBulkLoading}
        showApprove={approveableIds.length > 0}
        hasSecureInSelection={hasSecureInSelection}
        extraActions={audience === 'employee' && isSuperAdminOrOwner ? (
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
      {audience === 'employee' && bulkSecureTarget !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
            <h2 className="text-base font-extrabold text-slate-900">
              {bulkSecureTarget ? `Mark ${bulkSelectedIds.length} Assignment(s) as Secure` : `Remove Secure from ${bulkSelectedIds.length} Assignment(s)`}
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
      {audience === 'employee' && pendingRowSecure !== null && (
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
              <Button size="sm" className={`rounded-xl text-white ${pendingRowSecure.newVal ? 'bg-amber-600 hover:bg-amber-700' : 'bg-slate-600 hover:bg-slate-700'}`}
                onClick={() => void handleConfirmRowSecure()} disabled={isRowSecureLoading}>
                {isRowSecureLoading ? 'Saving...' : pendingRowSecure.newVal ? 'Mark Secure' : 'Remove Secure'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
