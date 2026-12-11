import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Button } from '../../components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../../components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../../components/ui/dropdown-menu';
import { DataTable } from '../../components/ui/data-table';
import { SortDropdown, sortItems, type SortOption } from '../../components/ui/sort-dropdown';
import { AvatarInitials } from '../../components/ui/avatar-initials';
import { StatCard } from '../../components/ui/stat-card';
import { useToast } from '../../contexts/ToastContext';
import { useUserContext } from '../../contexts/UserContext';
import { OfferLetterService, type OfferLetter, type OfferLetterField } from '../../services/api/offerLetter';
import { EmployeeService, type Employee } from '../../services/api/employee';
import { fetchAdminUsers, type AdminUser } from '../../services/api/admin';
import { VendorService, VendorOfferLetterService, type Vendor, type VendorOfferLetter } from '../../services/api/vendor';
import { MultiSelectDropdown } from '../../components/ui/multi-select-dropdown';
import { CreateOfferLetterDialog } from '../../components/admin/CreateOfferLetterDialog';
import { InviteOfferLetterDialog } from '../../components/admin/InviteOfferLetterDialog';
import { usePageSize } from '../../hooks/usePageSize';
import {
  FileText, Mail, CheckCircle, MoreHorizontal, Send, Edit,
  RefreshCw, X, Search, Filter, Eye, History, ClipboardList, Upload,
} from 'lucide-react';

type UntrackedRow = {
  employeeId: string;
  firstName: string;
  lastName: string;
  email: string;
  role: 'employee' | 'admin' | 'vendor';
};


type TableItem =
  | { type: 'offer'; data: OfferLetter }
  | { type: 'untracked'; data: UntrackedRow };

function statusLabel(s: string) {
  switch (s) {
    case 'pending_offer': return 'Offer Sent';
    case 'draft': return 'Draft';
    case 'offer_sent': return 'Offer Sent';
    case 'viewed': return 'Viewed';
    case 'employee_signed': return 'Awaiting Admin Approval';
    case 'offer_accepted': return 'Awaiting Admin Approval';
    case 'offer_rejected': return 'Rejected';
    case 'approved': return 'Active';
    case 'active': return 'Active';
    case 'rejected': return 'Rejected';
    case 'manually_uploaded': return 'Uploaded';
    case 'no_offer_letter': return 'No Offer Letter';
    default: return s;
  }
}

function StatusBadge({ status }: { status: string }) {
  const cls =
    status === 'no_offer_letter' ? 'bg-gray-50 text-gray-500 border-gray-200' :
    status === 'draft' ? 'bg-slate-100 text-slate-600 border-slate-200' :
    status === 'manually_uploaded' ? 'bg-slate-100 text-slate-600 border-slate-200' :
    (status === 'pending_offer' || status === 'offer_sent' || status === 'viewed') ? 'bg-amber-50 text-amber-700 border-amber-200' :
    (status === 'offer_accepted' || status === 'employee_signed') ? 'bg-blue-50 text-blue-700 border-blue-200' :
    (status === 'approved' || status === 'active') ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
    'bg-red-50 text-red-700 border-red-200';
  return (
    <span className={`inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-full border ${cls}`}>
      {statusLabel(status)}
    </span>
  );
}

export function OfferLetterReview() {
  const { showToast } = useToast();
  const { userData } = useUserContext();
  const { schoolSlug } = useParams<{ schoolSlug: string }>();
  const schoolId = userData?.schoolId ?? '';
  const offerLetterEnabled = userData?.schoolData?.features?.offerLetterEnabled ?? false;
  const vendorManagementEnabled = userData?.schoolData?.features?.vendorManagementEnabled ?? false;
  const offerLetterFields: OfferLetterField[] = ((userData?.schoolData?.settings as any)?.offer_letter_fields) ?? [];

  const [offers, setOffers] = useState<OfferLetter[]>([]);
  const [allEmployees, setAllEmployees] = useState<Employee[]>([]);
  const [allAdmins, setAllAdmins] = useState<AdminUser[]>([]);
  const [allVendors, setAllVendors] = useState<Vendor[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string[]>([]);
  const [roleFilter, setRoleFilter] = useState<string[]>([]);
  const [showFilters, setShowFilters] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = usePageSize('offerLetterReview', 10);
  const [sortBy, setSortBy] = useState<string>('firstName');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  // ── Upload PDF ────────────────────────────────────────────────────────────
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const [uploadTargetEmployeeId, setUploadTargetEmployeeId] = useState<string | null>(null);
  const [uploadTargetIsVendor, setUploadTargetIsVendor] = useState(false);
  const [isUploadingPdf, setIsUploadingPdf] = useState(false);

  // ── Invite ────────────────────────────────────────────────────────────────
  const [inviteOpen, setInviteOpen] = useState(false);

  // ── History dialog ────────────────────────────────────────────────────────
  const [historyEmployee, setHistoryEmployee] = useState<OfferLetter | null>(null);
  const [offerHistory, setOfferHistory] = useState<OfferLetter[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);

  // ── Send / Approve / Reject / Edit dialogs ────────────────────────────────
  const [sendingOffer, setSendingOffer] = useState<OfferLetter | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [reviewOffer, setReviewOffer] = useState<{ offer: OfferLetter; action: 'approve' | 'reject' } | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [isReviewing, setIsReviewing] = useState(false);
  const [editOffer, setEditOffer] = useState<OfferLetter | null>(null);

  const loadOffers = useCallback(async () => {
    if (!schoolId) return;
    setIsLoading(true);
    try {
      const [offerData, empData, adminData, vendorData] = await Promise.all([
        OfferLetterService.listOfferLetters(schoolId),
        EmployeeService.fetchEmployees(schoolId),
        fetchAdminUsers(schoolId),
        vendorManagementEnabled ? VendorService.fetchVendors(schoolId) : Promise.resolve<Vendor[]>([]),
      ]);
      setOffers(offerData);
      setAllEmployees(empData);
      setAllAdmins(adminData);
      setAllVendors(vendorData);
    } catch {
      showToast('error', 'Failed to load offer letters');
    } finally {
      setIsLoading(false);
    }
  }, [schoolId, vendorManagementEnabled, showToast]);

  useEffect(() => { loadOffers(); }, [loadOffers]);

  const handleUploadPdfClick = (employeeId: string, isVendor = false) => {
    setUploadTargetEmployeeId(employeeId);
    setUploadTargetIsVendor(isVendor);
    uploadInputRef.current?.click();
  };

  const handleUploadFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !uploadTargetEmployeeId || !schoolId) return;
    setIsUploadingPdf(true);
    try {
      if (uploadTargetIsVendor) {
        const { storageKey, uploadUrl } = await VendorOfferLetterService.uploadOfferLetterIntent(
          uploadTargetEmployeeId, schoolId, file.type, file.size,
        );
        await fetch(uploadUrl, { method: 'PUT', body: file, headers: { 'Content-Type': file.type } });
        await VendorOfferLetterService.uploadOfferLetterComplete(uploadTargetEmployeeId, schoolId, storageKey, file.size);
      } else {
        const { storageKey, uploadUrl } = await OfferLetterService.uploadOfferLetterIntent(
          uploadTargetEmployeeId, schoolId, file.type, file.size,
        );
        await fetch(uploadUrl, { method: 'PUT', body: file, headers: { 'Content-Type': file.type } });
        await OfferLetterService.uploadOfferLetterComplete(uploadTargetEmployeeId, schoolId, storageKey, file.size);
      }
      await loadOffers();
      showToast('success', 'PDF uploaded successfully');
    } catch {
      showToast('error', 'Upload failed');
    } finally {
      setIsUploadingPdf(false);
      setUploadTargetEmployeeId(null);
      setUploadTargetIsVendor(false);
      if (uploadInputRef.current) uploadInputRef.current.value = '';
    }
  };

  // Employees/admins with no offer letter record
  const untrackedRows = useMemo<UntrackedRow[]>(() => {
    const trackedIds = new Set(offers.map(o => o.employeeId));
    return [
      ...allEmployees
        .filter(e => e.status === 'active' && !trackedIds.has(e.id))
        .map(e => ({ employeeId: e.id, firstName: e.firstName, lastName: e.lastName, email: e.email, role: 'employee' as const })),
      ...allAdmins
        .filter(a => a.employee_id && !trackedIds.has(a.employee_id!))
        .map(a => ({ employeeId: a.employee_id!, firstName: a.first_name, lastName: a.last_name, email: a.email, role: 'admin' as const })),
      ...allVendors
        .filter(v => v.status === 'active' && !trackedIds.has(v.id))
        .map(v => ({ employeeId: v.id, firstName: v.firstName, lastName: v.lastName, email: v.email, role: 'vendor' as const })),
    ];
  }, [offers, allEmployees, allAdmins, allVendors]);

  const handleViewHistory = async (offer: OfferLetter) => {
    setHistoryEmployee(offer);
    setOfferHistory([]);
    setIsLoadingHistory(true);
    try {
      if (offer.role === 'vendor') {
        const history = await VendorOfferLetterService.getOfferLetterHistory(offer.employeeId, schoolId);
        setOfferHistory(history.map((vol: VendorOfferLetter): OfferLetter => ({
          id: vol.id, schoolId: vol.schoolId, employeeId: vol.vendorId,
          firstName: vol.firstName, lastName: vol.lastName, email: vol.email, phone: vol.phone,
          customFields: vol.customFields, filloutFormId: vol.filloutFormId, prefillUrl: vol.prefillUrl,
          filloutSubmissionId: vol.filloutSubmissionId, filloutEditLink: vol.filloutEditLink, filloutPdfLink: vol.filloutPdfLink,
          status: vol.status as any, sentAt: vol.sentAt, adminReviewedAt: vol.adminReviewedAt,
          adminRejectionReason: vol.adminRejectionReason, createdAt: vol.createdAt, updatedAt: vol.updatedAt,
          isCurrent: vol.isCurrent, isManuallyUploaded: vol.isManuallyUploaded,
          manuallyUploadedPdfUrl: vol.manuallyUploadedPdfUrl, role: 'vendor',
        })));
      } else {
        const history = await OfferLetterService.getOfferLetterHistory(offer.employeeId, schoolId);
        setOfferHistory(history);
      }
    } catch {
      showToast('error', 'Failed to load offer history');
    } finally {
      setIsLoadingHistory(false);
    }
  };

  const handleSend = async () => {
    if (!sendingOffer) return;
    setIsSending(true);
    try {
      if (sendingOffer.role === 'vendor') {
        await VendorOfferLetterService.sendOfferLetter(sendingOffer.employeeId, schoolId);
      } else {
        await OfferLetterService.sendOfferLetter(sendingOffer.employeeId, schoolId);
      }
      showToast('success', 'Offer letter sent');
      setSendingOffer(null);
      loadOffers();
    } catch (err: any) {
      showToast('error', err.message || 'Failed to send offer letter');
    } finally {
      setIsSending(false);
    }
  };

  const handleResend = async (offer: OfferLetter) => {
    try {
      if (offer.role === 'vendor') {
        await VendorOfferLetterService.resendOfferLetter(offer.employeeId, schoolId);
      } else {
        await OfferLetterService.resendOfferLetter(offer.employeeId, schoolId);
      }
      showToast('success', 'Offer letter resent');
    } catch (err: any) {
      showToast('error', err.message || 'Failed to resend');
    }
  };

  const handleReview = async () => {
    if (!reviewOffer) return;
    setIsReviewing(true);
    try {
      if (reviewOffer.offer.role === 'vendor') {
        await VendorOfferLetterService.adminReviewOffer(reviewOffer.offer.employeeId, schoolId, {
          approved: reviewOffer.action === 'approve',
          rejectionReason: rejectionReason.trim() || undefined,
        });
      } else {
        await OfferLetterService.adminReviewOffer(reviewOffer.offer.employeeId, schoolId, {
          approved: reviewOffer.action === 'approve',
          rejectionReason: rejectionReason.trim() || undefined,
        });
      }
      showToast('success', reviewOffer.action === 'approve' ? 'Offer approved' : 'Offer rejected');
      setReviewOffer(null);
      setRejectionReason('');
      loadOffers();
    } catch (err: any) {
      showToast('error', err.message || 'Failed to process review');
    } finally {
      setIsReviewing(false);
    }
  };

  const activeFilterCount = useMemo(
    () => [roleFilter, statusFilter].filter(arr => arr.length > 0).length,
    [roleFilter, statusFilter]
  );

  const clearAllFilters = () => { setRoleFilter([]); setStatusFilter([]); };

  const filteredItems = useMemo<TableItem[]>(() => {
    const matchName = (fn: string, ln: string, email: string) => {
      if (!searchTerm) return true;
      const q = searchTerm.toLowerCase();
      return `${fn} ${ln}`.toLowerCase().includes(q) || email.toLowerCase().includes(q);
    };
    const matchesRole = (role: string | undefined) =>
      roleFilter.length === 0 || (role !== undefined && roleFilter.includes(role));
    const matchesStatus = (status: string) =>
      statusFilter.length === 0 || statusFilter.includes(statusLabel(status));

    const offerItems: TableItem[] = offers
      .filter(o => matchesStatus(o.status) && matchName(o.firstName, o.lastName, o.email) && matchesRole(o.role))
      .map(o => ({ type: 'offer', data: o }));

    const untrackedItems: TableItem[] = (statusFilter.length === 0 || statusFilter.includes('No Offer Letter'))
      ? untrackedRows
          .filter(r => matchName(r.firstName, r.lastName, r.email) && matchesRole(r.role))
          .map(r => ({ type: 'untracked', data: r }))
      : [];

    return [...offerItems, ...untrackedItems];
  }, [offers, untrackedRows, searchTerm, statusFilter, roleFilter]);

  const statusFilterOptions = useMemo(() => {
    const seenLabels = new Set<string>();
    if (untrackedRows.length > 0) seenLabels.add(statusLabel('no_offer_letter'));
    offers.forEach(o => seenLabels.add(statusLabel(o.status)));
    const order = ['No Offer Letter', 'Draft', 'Offer Sent', 'Viewed', 'Awaiting Admin Approval', 'Rejected', 'Active', 'Uploaded'];
    return order.filter(l => seenLabels.has(l));
  }, [offers, untrackedRows]);

  const roleOptions = useMemo(() => {
    const roles = ['employee', 'admin'];
    if (vendorManagementEnabled) roles.push('vendor');
    return roles;
  }, [vendorManagementEnabled]);

  const OFFER_SORT_OPTIONS: SortOption[] = [
    { label: 'First Name A→Z', sortBy: 'firstName', sortOrder: 'asc' },
    { label: 'First Name Z→A', sortBy: 'firstName', sortOrder: 'desc' },
    { label: 'Last Name A→Z', sortBy: 'lastName', sortOrder: 'asc' },
    { label: 'Last Name Z→A', sortBy: 'lastName', sortOrder: 'desc' },
    { label: 'Email A→Z', sortBy: 'email', sortOrder: 'asc' },
    { label: 'Email Z→A', sortBy: 'email', sortOrder: 'desc' },
    { label: 'Date Newest', sortBy: 'createdAt', sortOrder: 'desc' },
    { label: 'Date Oldest', sortBy: 'createdAt', sortOrder: 'asc' },
  ];
  const OFFER_SORT_LABELS: Record<string, string> = {
    firstName: 'First Name', lastName: 'Last Name', email: 'Email', createdAt: 'Date',
  };

  const sortedItems = useMemo(
    () => sortItems(filteredItems, sortBy, sortOrder, (item, key) => {
      const d = item.data;
      if (key === 'createdAt') return item.type === 'offer' ? (item.data as any).createdAt ?? '' : '';
      return (d as any)[key] ?? '';
    }),
    [filteredItems, sortBy, sortOrder]
  );
  const totalPages = Math.ceil(sortedItems.length / itemsPerPage);
  const paginated = sortedItems.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const totalOffers = offers.length;
  const sentPending = offers.filter(o => o.status === 'offer_sent' || o.status === 'pending_offer').length;
  const awaitingReview = offers.filter(o => o.status === 'offer_accepted' || o.status === 'employee_signed').length;

  if (!offerLetterEnabled) {
    return (
      <div className="flex items-center justify-center min-h-[400px] mt-16 sm:mt-10">
        <p className="text-slate-500 text-sm">Offer Letter feature is not enabled for this school.</p>
      </div>
    );
  }

  return (
    <>
      <input ref={uploadInputRef} type="file" accept=".pdf" className="hidden" onChange={handleUploadFileSelected} />

      <div className="container mx-auto px-2 sm:px-4 py-0 sm:pt-12 space-y-6 pb-12">

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between my-5 gap-4 mt-16 sm:mt-4 bg-white p-6 rounded-2xl border border-slate-100 shadow-xs">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-950 tracking-tight">Offer Letter Flow</h1>
            <p className="text-xs sm:text-sm text-slate-400 font-semibold mt-0.5">Manage and review employee offer letters</p>
          </div>
          {offerLetterEnabled && (
            <Button
              onClick={() => setInviteOpen(true)}
              className="bg-[#0F2D52] hover:bg-[#1c477c] text-white rounded-xl shadow-sm transition-all duration-200 font-semibold px-4 h-10"
            >
              Invite Offer Letter
            </Button>
          )}
        </div>

        {/* Stat cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
          <StatCard label="Total Offer Letters" value={totalOffers} icon={FileText} iconBgClass="bg-[#EFF5FB]" iconColorClass="text-[#0F2D52]" className="h-full border border-slate-100 hover:shadow-md transition-all duration-300 rounded-2xl shadow-xs" />
          <StatCard label="Sent / Pending Response" value={sentPending} icon={Mail} iconBgClass="bg-amber-50" iconColorClass="text-amber-600" className="h-full border border-slate-100 hover:shadow-md transition-all duration-300 rounded-2xl shadow-xs" />
          <StatCard label="Awaiting Approval" value={awaitingReview} icon={ClipboardList} iconBgClass="bg-blue-50" iconColorClass="text-blue-600" className="h-full border border-slate-100 hover:shadow-md transition-all duration-300 rounded-2xl shadow-xs" />
        </div>

        {/* Offer letters table */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden hover:shadow-md transition-all duration-300">
          <div className="px-5 py-4 border-b border-slate-50 bg-slate-50/50">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900">All Offer Letters</h2>
                <p className="text-xs text-slate-400 mt-0.5 font-semibold">Showing {sortedItems.length} of {totalOffers + untrackedRows.length}</p>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 mb-4">
              <div className="relative flex-1">
                <Search className={`absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 transition-colors ${searchTerm ? 'text-[#0F2D52]' : 'text-slate-400'}`} />
                <input placeholder="Search by name or email…"
                  className="w-full pl-9 pr-8 h-10 rounded-xl border border-slate-200 bg-white text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] transition-all"
                  value={searchTerm} onChange={e => { setSearchTerm(e.target.value); setCurrentPage(1); }} />
                {searchTerm && (
                  <button onClick={() => setSearchTerm('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() => setShowFilters(prev => !prev)}
                  size="sm"
                  className="h-10 rounded-xl bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 text-xs font-bold transition-all relative"
                >
                  {showFilters ? (
                    <><X className="h-4 w-4 sm:mr-1.5" /><span className="hidden sm:inline">Hide Filters</span></>
                  ) : (
                    <><Filter className="h-4 w-4 sm:mr-1.5 text-slate-400" /><span className="hidden sm:inline">Filters</span></>
                  )}
                  {!showFilters && activeFilterCount > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-[10px] font-extrabold text-white animate-pulse">
                      {activeFilterCount}
                    </span>
                  )}
                </Button>
                <SortDropdown
                  currentSortBy={sortBy}
                  currentSortOrder={sortOrder}
                  options={OFFER_SORT_OPTIONS}
                  labels={OFFER_SORT_LABELS}
                  onSort={(by, order) => { setSortBy(by); setSortOrder(order); setCurrentPage(1); }}
                />
              </div>
            </div>

            {showFilters && (
              <div className="p-4 bg-slate-50/50 border border-slate-100 rounded-xl space-y-3">
                {activeFilterCount > 0 && (
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-2">
                    <span className="text-xs text-slate-500 font-bold">
                      {activeFilterCount} {activeFilterCount === 1 ? 'filter' : 'filters'} applied
                    </span>
                    <Button variant="outline" size="sm" onClick={clearAllFilters} className="h-8 rounded-lg bg-white border-slate-200 text-slate-600 hover:bg-slate-50 text-[10px] font-extrabold transition-all">
                      <X className="h-3.5 w-3.5 mr-1" />
                      Clear All
                    </Button>
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Role</label>
                    <MultiSelectDropdown
                      value={roleFilter}
                      onValueChange={v => { setRoleFilter(v); setCurrentPage(1); }}
                      options={roleOptions}
                      placeholder="Select roles"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Status</label>
                    <MultiSelectDropdown
                      value={statusFilter}
                      onValueChange={v => { setStatusFilter(v); setCurrentPage(1); }}
                      options={statusFilterOptions}
                      placeholder="Select statuses"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          <DataTable
            className="relative z-0"
            loading={isLoading}
            loadingMessage="Loading offer letters…"
            emptyMessage="No offer letters found."
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={sortedItems.length}
            itemsPerPage={itemsPerPage}
            onPageSizeChange={setItemsPerPage}
            onPageChange={setCurrentPage}
            columns={[
              { header: 'Employee', className: 'w-1/4' },
              { header: 'Email', className: 'w-1/4' },
              { header: 'Role', className: 'w-24' },
              { header: 'Status', className: 'w-auto' },
              { header: 'Date', className: 'w-32' },
              { header: 'Actions', className: 'w-auto' },
            ]}
            rows={paginated.map(item => {
              if (item.type === 'untracked') {
                const row = item.data;
                const initials = `${row.firstName?.[0] || ''}${row.lastName?.[0] || ''}`.toUpperCase();
                return (
                  <tr key={`untracked-${row.employeeId}`} className="border-b border-slate-50 hover:bg-[#F8FAFC] transition-colors">
                    <td className="py-4 px-4">
                      <div className="flex items-center gap-3">
                        <AvatarInitials initials={initials} className="bg-slate-400 text-white font-semibold" />
                        <span className="text-sm font-bold text-slate-900">{row.firstName} {row.lastName}</span>
                      </div>
                    </td>
                    <td className="py-4 px-4">
                      <p className="text-xs text-slate-600 font-semibold break-all">{row.email}</p>
                    </td>
                    <td className="py-4 px-4">
                      <span className={`inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                        row.role === 'admin'
                          ? 'bg-blue-50 text-blue-700 border-blue-200'
                          : row.role === 'vendor'
                          ? 'bg-teal-50 text-teal-700 border-teal-200'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}>
                        {row.role === 'admin' ? 'Admin' : row.role === 'vendor' ? 'Vendor' : 'Employee'}
                      </span>
                    </td>
                    <td className="py-4 px-4">
                      <StatusBadge status="no_offer_letter" />
                    </td>
                    <td className="py-4 px-4">
                      <p className="text-xs text-slate-500">—</p>
                    </td>
                    <td className="py-4 px-4">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg text-slate-400 hover:text-slate-600">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="bg-white rounded-xl border border-slate-100 shadow-xl z-50">
                          <DropdownMenuItem
                            className="cursor-pointer font-medium text-xs text-slate-700"
                            disabled={isUploadingPdf}
                            onClick={() => handleUploadPdfClick(row.employeeId, row.role === 'vendor')}
                          >
                            <Upload className="w-4 h-4 mr-2 text-slate-400" />
                            {isUploadingPdf && uploadTargetEmployeeId === row.employeeId ? 'Uploading…' : 'Upload PDF'}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                );
              }

              // Existing offer letter row
              const offer = item.data;
              const initials = `${offer.firstName?.[0] || ''}${offer.lastName?.[0] || ''}`.toUpperCase();
              const displayDate = offer.sentAt || offer.createdAt;
              return (
                <tr key={offer.id} className="border-b border-slate-50 hover:bg-[#F8FAFC] transition-colors">
                  <td className="py-4 px-4">
                    <div className="flex items-center gap-3">
                      <AvatarInitials initials={initials} className="bg-[#0151a0] text-white font-semibold" />
                      <span className="text-sm font-bold text-slate-900">{offer.firstName} {offer.lastName}</span>
                    </div>
                  </td>
                  <td className="py-4 px-4">
                    <p className="text-xs text-slate-600 font-semibold break-all">{offer.email}</p>
                  </td>
                  <td className="py-4 px-4">
                    <span className={`inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                      offer.role === 'admin'
                        ? 'bg-blue-50 text-blue-700 border-blue-200'
                        : offer.role === 'vendor'
                        ? 'bg-teal-50 text-teal-700 border-teal-200'
                        : 'bg-slate-100 text-slate-600 border-slate-200'
                    }`}>
                      {offer.role === 'admin' ? 'Admin' : offer.role === 'vendor' ? 'Vendor' : 'Employee'}
                    </span>
                  </td>
                  <td className="py-4 px-4">
                    <StatusBadge status={offer.status} />
                  </td>
                  <td className="py-4 px-4">
                    <p className="text-xs text-slate-500">
                      {displayDate ? new Date(displayDate).toLocaleDateString() : '—'}
                    </p>
                  </td>
                  <td className="py-4 px-4">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg text-slate-400 hover:text-slate-600">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="bg-white rounded-xl border border-slate-100 shadow-xl z-50">
                        <DropdownMenuItem
                          className="cursor-pointer font-medium text-xs text-slate-700"
                          disabled={isUploadingPdf}
                          onClick={() => handleUploadPdfClick(offer.employeeId, offer.role === 'vendor')}
                        >
                          <Upload className="w-4 h-4 mr-2 text-slate-400" />
                          {isUploadingPdf && uploadTargetEmployeeId === offer.employeeId ? 'Uploading…' : 'Upload PDF'}
                        </DropdownMenuItem>
                        <DropdownMenuItem className="cursor-pointer font-medium text-xs text-slate-700"
                          onClick={() => setEditOffer(offer)}>
                          <Edit className="w-4 h-4 mr-2 text-slate-400" /> Edit
                        </DropdownMenuItem>
                        {offer.status === 'draft' && (
                          <DropdownMenuItem className="cursor-pointer font-medium text-xs text-slate-700"
                            onClick={() => setSendingOffer(offer)}>
                            <Send className="w-4 h-4 mr-2 text-slate-400" /> Send Offer Letter
                          </DropdownMenuItem>
                        )}
                        {(offer.status === 'offer_sent' || offer.status === 'viewed' || offer.status === 'offer_rejected') && (
                          <DropdownMenuItem className="cursor-pointer font-medium text-xs text-slate-700"
                            onClick={() => handleResend(offer)}>
                            <RefreshCw className="w-4 h-4 mr-2 text-slate-400" /> Resend
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem className="cursor-pointer font-medium text-xs text-slate-700"
                          onClick={() => handleViewHistory(offer)}>
                          <History className="w-4 h-4 mr-2 text-slate-400" /> View History
                        </DropdownMenuItem>
                        {(offer.status === 'offer_accepted' || offer.status === 'employee_signed') && (
                          <>
                            <DropdownMenuItem asChild className="cursor-pointer font-medium text-xs text-slate-700">
                              <Link
                                to={`/${schoolSlug}/admin/offer-letters/review/${offer.id}`}
                                state={{ offer, returnPath: `/${schoolSlug}/admin/offer-letters/review` }}
                              >
                                <Eye className="w-4 h-4 mr-2 text-slate-400" /> Review
                              </Link>
                            </DropdownMenuItem>
                            <DropdownMenuItem className="cursor-pointer font-medium text-xs text-emerald-700 focus:text-emerald-700 focus:bg-emerald-50"
                              onClick={() => { setReviewOffer({ offer, action: 'approve' }); setRejectionReason(''); }}>
                              <CheckCircle className="w-4 h-4 mr-2" /> Approve
                            </DropdownMenuItem>
                            <DropdownMenuItem className="cursor-pointer font-medium text-xs text-red-600 focus:text-red-600 focus:bg-red-50"
                              onClick={() => { setReviewOffer({ offer, action: 'reject' }); setRejectionReason(''); }}>
                              <X className="w-4 h-4 mr-2" /> Reject
                            </DropdownMenuItem>
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </td>
                </tr>
              );
            })}
          />
        </div>
      </div>

      {/* Send confirmation dialog */}
      <Dialog open={!!sendingOffer} onOpenChange={v => { if (!v) setSendingOffer(null); }}>
        <DialogContent className="w-[95vw] max-w-md rounded-2xl bg-white p-6">
          <DialogHeader className="mb-4">
            <DialogTitle className="text-lg font-bold text-slate-900">Send Offer Letter</DialogTitle>
            <p className="text-xs text-slate-500 mt-1">
              Send the offer letter to <strong>{sendingOffer?.firstName} {sendingOffer?.lastName}</strong> ({sendingOffer?.email})?
            </p>
          </DialogHeader>
          <DialogFooter className="flex flex-col sm:flex-row gap-2">
            <Button variant="outline" onClick={() => setSendingOffer(null)} disabled={isSending} className="rounded-xl">Cancel</Button>
            <Button onClick={handleSend} disabled={isSending}
              className="rounded-xl bg-[#0F2D52] hover:bg-[#1c477c] text-white">
              {isSending ? 'Sending…' : 'Send'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Approve / Reject dialog */}
      <Dialog open={!!reviewOffer} onOpenChange={v => { if (!v) { setReviewOffer(null); setRejectionReason(''); } }}>
        <DialogContent className="w-[95vw] max-w-md rounded-2xl bg-white p-6">
          <DialogHeader className="mb-4">
            <DialogTitle className="text-lg font-bold text-slate-900">
              {reviewOffer?.action === 'approve' ? 'Approve Offer Letter' : 'Reject Offer Letter'}
            </DialogTitle>
            <p className="text-xs text-slate-500 mt-1">
              {reviewOffer?.action === 'approve'
                ? `Approving will activate ${reviewOffer.offer.firstName} ${reviewOffer.offer.lastName}'s account.`
                : `Rejecting will notify ${reviewOffer?.offer.firstName} ${reviewOffer?.offer.lastName}.`}
            </p>
          </DialogHeader>
          {reviewOffer?.action === 'reject' && (
            <div className="mb-4">
              <label className="block text-xs font-bold uppercase text-slate-700 mb-1.5">Rejection Reason</label>
              <textarea value={rejectionReason} onChange={e => setRejectionReason(e.target.value)}
                placeholder="Optional reason…" rows={3}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/20 resize-none" />
            </div>
          )}
          <DialogFooter className="flex flex-col sm:flex-row gap-2">
            <Button variant="outline" onClick={() => { setReviewOffer(null); setRejectionReason(''); }} disabled={isReviewing} className="rounded-xl">Cancel</Button>
            <Button onClick={handleReview} disabled={isReviewing}
              className={`rounded-xl text-white ${reviewOffer?.action === 'approve' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-red-600 hover:bg-red-700'}`}>
              {isReviewing ? 'Processing…' : reviewOffer?.action === 'approve' ? 'Approve' : 'Reject'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Offer Letter History Dialog */}
      <Dialog open={!!historyEmployee} onOpenChange={v => { if (!v) { setHistoryEmployee(null); setOfferHistory([]); } }}>
        <DialogContent className="w-[95vw] max-w-2xl max-h-[90vh] overflow-y-auto no-scrollbar rounded-2xl bg-white p-6">
          <DialogHeader className="mb-4">
            <DialogTitle className="text-base font-bold text-slate-900">
              Offer Letter History — {historyEmployee?.firstName} {historyEmployee?.lastName}
            </DialogTitle>
          </DialogHeader>
          {isLoadingHistory ? (
            <div className="text-center py-8 text-sm text-slate-400">Loading history…</div>
          ) : offerHistory.length === 0 ? (
            <div className="text-center py-8 text-sm text-slate-400">No history found.</div>
          ) : (
            <div className="rounded-xl border border-slate-100 overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-3 py-2 text-left font-semibold text-slate-500">Status</th>
                    <th className="px-3 py-2 text-left font-semibold text-slate-500">Sent</th>
                    <th className="px-3 py-2 text-left font-semibold text-slate-500">Created</th>
                    <th className="px-3 py-2 text-left font-semibold text-slate-500">Type</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {offerHistory.map(h => (
                    <tr key={h.id} className={h.isCurrent ? 'bg-emerald-50/40' : 'hover:bg-slate-50'}>
                      <td className="px-3 py-2.5"><StatusBadge status={h.status} /></td>
                      <td className="px-3 py-2.5 text-slate-500">{h.sentAt ? new Date(h.sentAt).toLocaleDateString() : '—'}</td>
                      <td className="px-3 py-2.5 text-slate-500">{h.createdAt ? new Date(h.createdAt).toLocaleDateString() : '—'}</td>
                      <td className="px-3 py-2.5">
                        {h.isCurrent
                          ? <span className="text-emerald-700 font-semibold">Current</span>
                          : <span className="text-slate-400">Historical</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => { setHistoryEmployee(null); setOfferHistory([]); }} className="rounded-xl">Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit offer letter dialog */}
      {editOffer && (
        <CreateOfferLetterDialog
          open={!!editOffer}
          onOpenChange={v => { if (!v) setEditOffer(null); }}
          employeeId={editOffer.employeeId}
          schoolId={schoolId}
          schoolFormId={userData?.schoolData?.offerLetterFilloutFormId}
          offerLetterFields={offerLetterFields}
          existingOffer={editOffer}
          onSaved={() => { setEditOffer(null); loadOffers(); }}
        />
      )}

      {/* Invite Offer Letter dialog */}
      <InviteOfferLetterDialog
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        schoolId={schoolId}
        offerLetterFields={offerLetterFields}
        onSuccess={loadOffers}
      />
    </>
  );
}
