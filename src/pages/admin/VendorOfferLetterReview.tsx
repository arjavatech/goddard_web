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
import {
  VendorOfferLetterService, VendorService,
  type VendorOfferLetter, type Vendor,
} from '../../services/api/vendor';
import { usePageSize } from '../../hooks/usePageSize';
import {
  FileText, Mail, CheckCircle, MoreHorizontal, Send,
  RefreshCw, X, Search, Filter, Eye, History, ClipboardList, Upload,
} from 'lucide-react';

type UntrackedRow = {
  vendorId: string;
  firstName: string;
  lastName: string;
  email: string;
};

type TableItem =
  | { type: 'offer'; data: VendorOfferLetter }
  | { type: 'untracked'; data: UntrackedRow };

function statusLabel(s: string) {
  switch (s) {
    case 'pending_offer': return 'Offer Sent';
    case 'draft': return 'Draft';
    case 'offer_sent': return 'Offer Sent';
    case 'viewed': return 'Viewed';
    case 'vendor_signed': return 'Awaiting Admin Approval';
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
    (status === 'offer_accepted' || status === 'vendor_signed') ? 'bg-blue-50 text-blue-700 border-blue-200' :
    (status === 'approved' || status === 'active') ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
    'bg-red-50 text-red-700 border-red-200';
  return (
    <span className={`inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-full border ${cls}`}>
      {statusLabel(status)}
    </span>
  );
}

export function VendorOfferLetterReview() {
  const { showToast } = useToast();
  const { userData } = useUserContext();
  const { schoolSlug } = useParams<{ schoolSlug: string }>();
  const schoolId = userData?.schoolId ?? '';
  const vendorManagementEnabled = userData?.schoolData?.features?.vendorManagementEnabled ?? false;

  const [offers, setOffers] = useState<VendorOfferLetter[]>([]);
  const [allVendors, setAllVendors] = useState<Vendor[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = usePageSize('vendorOfferLetterReview', 10);
  const [sortBy, setSortBy] = useState<string>('firstName');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  const uploadInputRef = useRef<HTMLInputElement>(null);
  const [uploadTargetVendorId, setUploadTargetVendorId] = useState<string | null>(null);
  const [isUploadingPdf, setIsUploadingPdf] = useState(false);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteFirstName, setInviteFirstName] = useState('');
  const [inviteLastName, setInviteLastName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [isInviting, setIsInviting] = useState(false);

  const [historyVendor, setHistoryVendor] = useState<VendorOfferLetter | null>(null);
  const [offerHistory, setOfferHistory] = useState<VendorOfferLetter[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);

  const [sendingOffer, setSendingOffer] = useState<VendorOfferLetter | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [reviewOffer, setReviewOffer] = useState<{ offer: VendorOfferLetter; action: 'approve' | 'reject' } | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [isReviewing, setIsReviewing] = useState(false);

  const loadOffers = useCallback(async () => {
    if (!schoolId) return;
    setIsLoading(true);
    try {
      const [offerData, vendorData] = await Promise.all([
        VendorOfferLetterService.listOfferLetters(schoolId),
        VendorService.fetchVendors(schoolId),
      ]);
      setOffers(offerData);
      setAllVendors(vendorData);
    } catch {
      showToast('error', 'Failed to load vendor offer letters');
    } finally {
      setIsLoading(false);
    }
  }, [schoolId, showToast]);

  useEffect(() => { loadOffers(); }, [loadOffers]);

  const handleUploadPdfClick = (vendorId: string) => {
    setUploadTargetVendorId(vendorId);
    uploadInputRef.current?.click();
  };

  const handleUploadFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !uploadTargetVendorId || !schoolId) return;
    setIsUploadingPdf(true);
    try {
      const { storageKey, uploadUrl } = await VendorOfferLetterService.uploadOfferLetterIntent(
        uploadTargetVendorId, schoolId, file.type, file.size,
      );
      await fetch(uploadUrl, { method: 'PUT', body: file, headers: { 'Content-Type': file.type } });
      await VendorOfferLetterService.uploadOfferLetterComplete(uploadTargetVendorId, schoolId, storageKey, file.size);
      await loadOffers();
      showToast('success', 'PDF uploaded successfully');
    } catch {
      showToast('error', 'Upload failed');
    } finally {
      setIsUploadingPdf(false);
      setUploadTargetVendorId(null);
      if (uploadInputRef.current) uploadInputRef.current.value = '';
    }
  };

  const untrackedRows = useMemo<UntrackedRow[]>(() => {
    const trackedIds = new Set(offers.map(o => o.vendorId));
    return allVendors
      .filter(v => v.status === 'active' && !trackedIds.has(v.id))
      .map(v => ({ vendorId: v.id, firstName: v.firstName, lastName: v.lastName, email: v.email }));
  }, [offers, allVendors]);

  const handleViewHistory = async (offer: VendorOfferLetter) => {
    setHistoryVendor(offer);
    setOfferHistory([]);
    setIsLoadingHistory(true);
    try {
      const history = await VendorOfferLetterService.getOfferLetterHistory(offer.vendorId, schoolId);
      setOfferHistory(history);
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
      await VendorOfferLetterService.sendOfferLetter(sendingOffer.vendorId, schoolId);
      showToast('success', 'Offer letter sent');
      setSendingOffer(null);
      loadOffers();
    } catch (err: any) {
      showToast('error', err.message || 'Failed to send offer letter');
    } finally {
      setIsSending(false);
    }
  };

  const handleResend = async (offer: VendorOfferLetter) => {
    try {
      await VendorOfferLetterService.resendOfferLetter(offer.vendorId, schoolId);
      showToast('success', 'Offer letter resent');
    } catch (err: any) {
      showToast('error', err.message || 'Failed to resend');
    }
  };

  const handleReview = async () => {
    if (!reviewOffer) return;
    setIsReviewing(true);
    try {
      await VendorOfferLetterService.adminReviewOffer(reviewOffer.offer.vendorId, schoolId, {
        approved: reviewOffer.action === 'approve',
        rejectionReason: rejectionReason.trim() || undefined,
      });
      showToast('success', reviewOffer.action === 'approve' ? 'Offer approved — vendor activated' : 'Offer rejected');
      setReviewOffer(null);
      setRejectionReason('');
      loadOffers();
    } catch (err: any) {
      showToast('error', err.message || 'Failed to process review');
    } finally {
      setIsReviewing(false);
    }
  };

  const handleInviteWithOffer = async () => {
    if (!inviteFirstName.trim() || !inviteLastName.trim() || !inviteEmail.trim()) return;
    setIsInviting(true);
    try {
      await VendorOfferLetterService.inviteWithOfferLetter({
        schoolId,
        firstName: inviteFirstName.trim(),
        lastName: inviteLastName.trim(),
        email: inviteEmail.trim(),
      });
      showToast('success', 'Vendor invited with offer letter');
      setInviteOpen(false);
      setInviteFirstName(''); setInviteLastName(''); setInviteEmail('');
      loadOffers();
    } catch (err: any) {
      showToast('error', err.message || 'Failed to invite');
    } finally {
      setIsInviting(false);
    }
  };

  const filteredItems = useMemo<TableItem[]>(() => {
    const matchName = (fn: string, ln: string, email: string) => {
      if (!searchTerm) return true;
      const q = searchTerm.toLowerCase();
      return `${fn} ${ln}`.toLowerCase().includes(q) || email.toLowerCase().includes(q);
    };

    const offerItems: TableItem[] = offers
      .filter(o => {
        const matchesStatus = statusFilter === 'all' || statusLabel(o.status) === statusFilter;
        return matchesStatus && matchName(o.firstName, o.lastName, o.email);
      })
      .map(o => ({ type: 'offer', data: o }));

    const untrackedItems: TableItem[] = (statusFilter === 'all' || statusFilter === 'No Offer Letter')
      ? untrackedRows
          .filter(r => matchName(r.firstName, r.lastName, r.email))
          .map(r => ({ type: 'untracked', data: r }))
      : [];

    return [...offerItems, ...untrackedItems];
  }, [offers, untrackedRows, searchTerm, statusFilter]);

  const statusFilterOptions = useMemo(() => {
    const seenLabels = new Set<string>();
    if (untrackedRows.length > 0) seenLabels.add(statusLabel('no_offer_letter'));
    offers.forEach(o => seenLabels.add(statusLabel(o.status)));
    const order = ['No Offer Letter', 'Draft', 'Offer Sent', 'Viewed', 'Awaiting Admin Approval', 'Rejected', 'Active', 'Uploaded'];
    return order.filter(l => seenLabels.has(l)).map(l => ({ value: l, label: l }));
  }, [offers, untrackedRows]);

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
  const sentPending = offers.filter(o => o.status === 'offer_sent').length;
  const awaitingReview = offers.filter(o => o.status === 'offer_accepted' || o.status === 'vendor_signed').length;

  if (!vendorManagementEnabled) {
    return (
      <div className="flex items-center justify-center min-h-[400px] mt-16 sm:mt-10">
        <p className="text-slate-500 text-sm">Vendor Management feature is not enabled for this school.</p>
      </div>
    );
  }

  return (
    <>
      <input ref={uploadInputRef} type="file" accept=".pdf" className="hidden" onChange={handleUploadFileSelected} />

      <div className="container mx-auto px-2 sm:px-4 py-0 sm:pt-12 space-y-6 pb-12">

        <div className="flex flex-col sm:flex-row sm:items-center justify-between my-5 gap-4 mt-16 sm:mt-4 bg-white p-6 rounded-2xl border border-slate-100 shadow-xs">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-950 tracking-tight">Vendor Offer Letter Flow</h1>
            <p className="text-xs sm:text-sm text-slate-400 font-semibold mt-0.5">Manage and review vendor offer letters</p>
          </div>
          <Button
            onClick={() => setInviteOpen(true)}
            className="bg-[#0F2D52] hover:bg-[#1c477c] text-white rounded-xl shadow-sm transition-all duration-200 font-semibold px-4 h-10"
          >
            Invite with Offer Letter
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
          <StatCard label="Total Offer Letters" value={totalOffers} icon={FileText} iconBgClass="bg-[#EFF5FB]" iconColorClass="text-[#0F2D52]" className="h-full border border-slate-100 hover:shadow-md transition-all duration-300 rounded-2xl shadow-xs" />
          <StatCard label="Sent / Pending Response" value={sentPending} icon={Mail} iconBgClass="bg-amber-50" iconColorClass="text-amber-600" className="h-full border border-slate-100 hover:shadow-md transition-all duration-300 rounded-2xl shadow-xs" />
          <StatCard label="Awaiting Approval" value={awaitingReview} icon={ClipboardList} iconBgClass="bg-blue-50" iconColorClass="text-blue-600" className="h-full border border-slate-100 hover:shadow-md transition-all duration-300 rounded-2xl shadow-xs" />
        </div>

        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden hover:shadow-md transition-all duration-300">
          <div className="px-5 py-4 border-b border-slate-50 bg-slate-50/50">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900">All Offer Letters</h2>
                <p className="text-xs text-slate-400 mt-0.5 font-semibold">Showing {sortedItems.length} of {totalOffers + untrackedRows.length}</p>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input placeholder="Search by name or email…"
                  className="w-full pl-9 pr-8 h-10 rounded-xl border border-slate-200 bg-white text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] transition-all"
                  value={searchTerm} onChange={e => { setSearchTerm(e.target.value); setCurrentPage(1); }} />
                {searchTerm && (
                  <button onClick={() => setSearchTerm('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
              <div className="relative w-full sm:w-48">
                <select value={statusFilter}
                  onChange={e => { setStatusFilter(e.target.value); setCurrentPage(1); }}
                  className="w-full pl-3 pr-8 h-10 rounded-xl border border-slate-200 bg-white text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 appearance-none cursor-pointer font-medium">
                  <option value="all">All Statuses</option>
                  {statusFilterOptions.map(o => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
                <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none text-slate-400">
                  <Filter className="h-3.5 w-3.5" />
                </div>
              </div>
              <SortDropdown
                currentSortBy={sortBy}
                currentSortOrder={sortOrder}
                options={OFFER_SORT_OPTIONS}
                labels={OFFER_SORT_LABELS}
                onSort={(by, order) => { setSortBy(by); setSortOrder(order); setCurrentPage(1); }}
              />
            </div>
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
              { header: 'Vendor', className: 'w-1/4' },
              { header: 'Email', className: 'w-1/4' },
              { header: 'Status', className: 'w-auto' },
              { header: 'Date', className: 'w-32' },
              { header: 'Actions', className: 'w-auto' },
            ]}
            rows={paginated.map(item => {
              if (item.type === 'untracked') {
                const row = item.data;
                const initials = `${row.firstName?.[0] || ''}${row.lastName?.[0] || ''}`.toUpperCase();
                return (
                  <tr key={`untracked-${row.vendorId}`} className="border-b border-slate-50 hover:bg-[#F8FAFC] transition-colors">
                    <td className="py-4 px-4">
                      <div className="flex items-center gap-3">
                        <AvatarInitials initials={initials} className="bg-slate-400 text-white font-semibold" />
                        <span className="text-sm font-bold text-slate-900">{row.firstName} {row.lastName}</span>
                      </div>
                    </td>
                    <td className="py-4 px-4"><p className="text-xs text-slate-600 font-semibold break-all">{row.email}</p></td>
                    <td className="py-4 px-4"><StatusBadge status="no_offer_letter" /></td>
                    <td className="py-4 px-4"><p className="text-xs text-slate-500">—</p></td>
                    <td className="py-4 px-4">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg text-slate-400 hover:text-slate-600">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="bg-white rounded-xl border border-slate-100 shadow-xl z-50">
                          <DropdownMenuItem className="cursor-pointer font-medium text-xs text-slate-700"
                            disabled={isUploadingPdf}
                            onClick={() => handleUploadPdfClick(row.vendorId)}>
                            <Upload className="w-4 h-4 mr-2 text-slate-400" />
                            {isUploadingPdf && uploadTargetVendorId === row.vendorId ? 'Uploading…' : 'Upload PDF'}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                );
              }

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
                  <td className="py-4 px-4"><p className="text-xs text-slate-600 font-semibold break-all">{offer.email}</p></td>
                  <td className="py-4 px-4"><StatusBadge status={offer.status} /></td>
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
                        <DropdownMenuItem className="cursor-pointer font-medium text-xs text-slate-700"
                          disabled={isUploadingPdf}
                          onClick={() => handleUploadPdfClick(offer.vendorId)}>
                          <Upload className="w-4 h-4 mr-2 text-slate-400" />
                          {isUploadingPdf && uploadTargetVendorId === offer.vendorId ? 'Uploading…' : 'Upload PDF'}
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
                        {(offer.status === 'offer_accepted' || offer.status === 'vendor_signed') && (
                          <>
                            <DropdownMenuItem asChild className="cursor-pointer font-medium text-xs text-slate-700">
                              <Link
                                to={`/${schoolSlug}/admin/vendor-offer-letters/review/${offer.id}`}
                                state={{ offer, returnPath: `/${schoolSlug}/admin/vendor-offer-letters/review` }}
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

      {/* Send confirmation */}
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
            <Button onClick={handleSend} disabled={isSending} className="rounded-xl bg-[#0F2D52] hover:bg-[#1c477c] text-white">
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
                ? `Approving will activate ${reviewOffer.offer.firstName} ${reviewOffer.offer.lastName}'s vendor account.`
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

      {/* History dialog */}
      <Dialog open={!!historyVendor} onOpenChange={v => { if (!v) { setHistoryVendor(null); setOfferHistory([]); } }}>
        <DialogContent className="w-[95vw] max-w-2xl max-h-[90vh] overflow-y-auto no-scrollbar rounded-2xl bg-white p-6">
          <DialogHeader className="mb-4">
            <DialogTitle className="text-base font-bold text-slate-900">
              Offer Letter History — {historyVendor?.firstName} {historyVendor?.lastName}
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
            <Button variant="outline" onClick={() => { setHistoryVendor(null); setOfferHistory([]); }} className="rounded-xl">Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Invite with offer letter */}
      <Dialog open={inviteOpen} onOpenChange={v => { if (!v) { setInviteOpen(false); setInviteFirstName(''); setInviteLastName(''); setInviteEmail(''); } }}>
        <DialogContent className="w-[95vw] max-w-md rounded-2xl bg-white p-6">
          <DialogHeader className="mb-4">
            <DialogTitle className="text-lg font-bold text-slate-900">Invite Vendor with Offer Letter</DialogTitle>
            <p className="text-xs text-slate-500 mt-1">Invite a new vendor and send them an offer letter.</p>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1.5">First Name *</label>
                <input value={inviteFirstName} onChange={e => setInviteFirstName(e.target.value)} placeholder="First"
                  className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15" />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1.5">Last Name *</label>
                <input value={inviteLastName} onChange={e => setInviteLastName(e.target.value)} placeholder="Last"
                  className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-700 mb-1.5">Email *</label>
              <input type="email" value={inviteEmail} onChange={e => setInviteEmail(e.target.value)} placeholder="vendor@example.com"
                className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15" />
            </div>
          </div>
          <DialogFooter className="mt-6 flex flex-col sm:flex-row gap-2">
            <Button variant="outline" onClick={() => setInviteOpen(false)} disabled={isInviting} className="rounded-xl">Cancel</Button>
            <Button onClick={handleInviteWithOffer}
              disabled={isInviting || !inviteFirstName.trim() || !inviteLastName.trim() || !inviteEmail.trim()}
              className="rounded-xl bg-[#0F2D52] hover:bg-[#1c477c] text-white">
              {isInviting ? 'Inviting…' : 'Send Invite & Offer Letter'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
