import { useState, useEffect, useMemo, useRef, type ChangeEvent } from 'react';
import { UserAvatar } from '../../components/ui/UserAvatar';
import { ProfileAvatarEditor } from '../../components/ui/ProfileAvatarEditor';
import { uploadProfilePictureForUser, saveProfilePicUrlForUser } from '../../services/api/upload';
import { Card } from '../../components/ui/card';
import { Badge } from '../../components/ui/badge';
import { usePageSize } from '../../hooks/usePageSize';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../../components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../../components/ui/dropdown-menu';
import { useToast } from '../../contexts/ToastContext';
import { VendorService, type Vendor } from '../../services/api/vendor';
import { useUserContext } from '../../contexts/UserContext';
import { StatCard } from '../../components/ui/stat-card';
import { DataTable } from '../../components/ui/data-table';
import { SortDropdown, sortItems, type SortOption } from '../../components/ui/sort-dropdown';
import { PhoneInput, validatePhoneNumber } from '../../components/ui/phone-input';
import { MobileCardList } from '../../components/ui/mobile-card-list';
import { Search, Plus, Edit, Trash2, Eye, MoreHorizontal, Users, UserCheck, Filter, X, LayoutGrid, List, RefreshCw } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useImpersonation } from '../../contexts/ImpersonationContext';

function getVendorStatusLabel(v: { status: string; isVerified?: boolean }): string {
  if (v.status === 'active' && !v.isVerified) return 'Pending';
  return v.status === 'active' ? 'Active' : 'Inactive';
}

const VENDOR_SORT_OPTIONS: SortOption[] = [
  { label: 'First Name A→Z', sortBy: 'firstName', sortOrder: 'asc' },
  { label: 'First Name Z→A', sortBy: 'firstName', sortOrder: 'desc' },
  { label: 'Last Name A→Z', sortBy: 'lastName', sortOrder: 'asc' },
  { label: 'Last Name Z→A', sortBy: 'lastName', sortOrder: 'desc' },
  { label: 'Email A→Z', sortBy: 'email', sortOrder: 'asc' },
  { label: 'Email Z→A', sortBy: 'email', sortOrder: 'desc' },
];
const VENDOR_SORT_LABELS: Record<string, string> = { firstName: 'First Name', lastName: 'Last Name', email: 'Email' };

export function VendorManagement() {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = usePageSize('vendor', 10);

  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);

  const [vendorToDelete, setVendorToDelete] = useState<Vendor | null>(null);
  const [selectedVendor, setSelectedVendor] = useState<Vendor | null>(null);
  const [resendingVendorId, setResendingVendorId] = useState<string | null>(null);

  const [vFirstName, setVFirstName] = useState('');
  const [vLastName, setVLastName] = useState('');
  const [vEmail, setVEmail] = useState('');
  const [vPhone, setVPhone] = useState('');
  const [vPhoneCountry, setVPhoneCountry] = useState('US');
  const [vAddress, setVAddress] = useState('');
  const [vType, setVType] = useState('');
  const [vJoinedOn, setVJoinedOn] = useState('');

  const [emailError, setEmailError] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [localPicUrl, setLocalPicUrl] = useState<string | null>(null);
  const [isInviting, setIsInviting] = useState(false);
  const [inviteProfileFile, setInviteProfileFile] = useState<File | null>(null);
  const [inviteProfilePreviewUrl, setInviteProfilePreviewUrl] = useState<string | null>(null);
  const invitePhotoInputRef = useRef<HTMLInputElement>(null);
  useEffect(() => () => { if (inviteProfilePreviewUrl) URL.revokeObjectURL(inviteProfilePreviewUrl); }, [inviteProfilePreviewUrl]);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<'card' | 'table'>(() => (localStorage.getItem('vendorMgmtViewMode') as 'card' | 'table') || 'table');
  const [sortBy, setSortBy] = useState('firstName');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  const { showToast } = useToast();
  const { userData, schoolSubdomain } = useUserContext();
  const { startImpersonation, isLoading: isImpersonationLoading } = useImpersonation();
  const [vendors, setVendors] = useState<Vendor[]>([]);

  const filteredVendors = vendors.filter(v => {
    const matchesSearch = `${v.firstName} ${v.lastName}`.toLowerCase().includes(searchTerm.toLowerCase()) || v.email.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || getVendorStatusLabel(v) === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const statusFilterOptions = useMemo(() => {
    const seenLabels = new Set(vendors.map(getVendorStatusLabel));
    const order = ['Active', 'Pending', 'Inactive'];
    return order.filter(l => seenLabels.has(l)).map(l => ({ value: l, label: l }));
  }, [vendors]);

  const sortedVendors = useMemo(() => sortItems(filteredVendors, sortBy, sortOrder, (v, key) => (v as any)[key] ?? ''), [filteredVendors, sortBy, sortOrder]);
  const totalPages = Math.ceil(sortedVendors.length / itemsPerPage);
  const paginatedVendors = sortedVendors.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  useEffect(() => {
    if (!userData?.schoolId) return;
    setIsLoading(true);
    setLoadError(null);
    VendorService.fetchVendors(userData.schoolId)
      .then(data => setVendors(data))
      .catch(() => setLoadError('Failed to load vendors.'))
      .finally(() => setIsLoading(false));
  }, [userData?.schoolId]);

  const validateEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  const isFormValid = !!(vFirstName.trim() && vLastName.trim() && vEmail.trim() && !emailError && vPhone.trim() && validatePhoneNumber(vPhone) && vJoinedOn);

  const resetForm = () => {
    setVFirstName(''); setVLastName(''); setVEmail(''); setVPhone(''); setVPhoneCountry('US');
    setVAddress(''); setVType(''); setVJoinedOn(''); setEmailError(''); setPhoneError('');
    setInviteProfileFile(null);
    if (inviteProfilePreviewUrl) URL.revokeObjectURL(inviteProfilePreviewUrl);
    setInviteProfilePreviewUrl(null);
  };

  const handleInviteVendor = async () => {
    if (!isFormValid || !userData?.schoolId) return;
    setIsInviting(true);
    try {
      await VendorService.inviteVendor({ firstName: vFirstName.trim(), lastName: vLastName.trim(), email: vEmail.trim(), phone: vPhone.trim(), address: vAddress.trim(), vendorType: vType, joinedOn: vJoinedOn, schoolId: userData.schoolId }, inviteProfileFile ?? undefined);
      setIsAddDialogOpen(false);
      const refreshed = await VendorService.fetchVendors(userData.schoolId);
      setVendors(refreshed);
      showToast('success', 'Vendor invited successfully');
      resetForm();
    } catch (err: any) {
      if (err.message?.includes('already exists')) setEmailError('Email already exists');
      else showToast('error', err.message || 'Failed to invite vendor');
    } finally {
      setIsInviting(false);
    }
  };

  const handleEditVendor = (v: Vendor) => {
    setSelectedVendor(v);
    setLocalPicUrl(v.profilePicUrl ?? null);
    setVFirstName(v.firstName); setVLastName(v.lastName); setVEmail(v.email);
    setVPhone(v.phone || ''); setVAddress(v.address); setVType(v.vendorType); setVJoinedOn(v.joinedOn);
    setEmailError(''); setPhoneError('');
    setIsEditDialogOpen(true);
  };

  const handleVendorPicUpload = async (file: File) => {
    if (!selectedVendor) return;
    const url = await uploadProfilePictureForUser(file, selectedVendor.userId);
    await saveProfilePicUrlForUser(selectedVendor.userId, url);
    setLocalPicUrl(url);
    setVendors(vendors.map(v => v.id === selectedVendor.id ? { ...v, profilePicUrl: url } : v));
  };

  const handleVendorPicRemove = async () => {
    if (!selectedVendor) return;
    await saveProfilePicUrlForUser(selectedVendor.userId, null);
    setLocalPicUrl(null);
    setVendors(vendors.map(v => v.id === selectedVendor.id ? { ...v, profilePicUrl: null } : v));
  };

  const handleUpdateVendor = async () => {
    if (!selectedVendor || !isFormValid || isUpdating) return;
    setIsUpdating(true);
    try {
      await VendorService.updateVendor(selectedVendor.id, userData?.schoolId ?? '', { phone: vPhone.trim(), address: vAddress.trim(), vendorType: vType, joinedOn: vJoinedOn, firstName: vFirstName.trim(), lastName: vLastName.trim() });
      setVendors(vendors.map(v => v.id === selectedVendor.id ? { ...v, firstName: vFirstName.trim(), lastName: vLastName.trim(), phone: vPhone.trim(), address: vAddress.trim(), vendorType: vType, joinedOn: vJoinedOn } : v));
      showToast('success', 'Vendor updated successfully');
      setIsEditDialogOpen(false);
      setSelectedVendor(null);
      resetForm();
    } catch {
      showToast('error', 'Failed to update vendor');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleResendInvite = async (v: Vendor) => {
    if (!userData?.schoolId) return;
    setResendingVendorId(v.id);
    try {
      const result = await VendorService.resendVendorInvite(v.id, userData.schoolId);
      showToast(result.emailSent ? 'success' : 'error', result.emailSent ? `Invitation resent to ${v.email}` : result.message);
    } catch (err: any) { showToast('error', err.message || 'Failed to resend invitation'); }
    finally { setResendingVendorId(null); }
  };

  const confirmDeactivate = async () => {
    if (!vendorToDelete) return;
    try {
      await VendorService.deactivateVendor(vendorToDelete.id, userData?.schoolId ?? '');
      setVendors(vendors.map(v => v.id === vendorToDelete.id ? { ...v, status: 'inactive' as const } : v));
      showToast('success', 'Vendor marked as inactive');
      setIsDeleteDialogOpen(false);
      setVendorToDelete(null);
    } catch {
      showToast('error', 'Failed to deactivate vendor');
    }
  };

  function renderStatusBadge(v: Vendor) {
    return <Badge variant={v.status === 'active' && v.isVerified ? 'success' : 'secondary'} className={v.status === 'active' && !v.isVerified ? 'text-[10px] font-bold rounded-full px-2.5 py-0.5 bg-amber-100 text-amber-700 border border-amber-200' : 'text-[10px] font-bold rounded-full px-2.5 py-0.5'}>{v.status === 'active' && v.isVerified ? 'Active' : v.status === 'active' ? 'Pending' : 'Inactive'}</Badge>;
  }

  if (isLoading && vendors.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-[400px] bg-white rounded-2xl border border-slate-100 shadow-xs mt-12 sm:mt-10 p-12 mx-auto">
        <div className="text-center animate-pulse">
          <div className="animate-spin rounded-full border-b-2 border-[#0F2D52] mx-auto mb-3 h-8 w-8"></div>
          <p className="text-slate-500 text-sm font-semibold">Loading vendors...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-2 sm:px-4 py-0 sm:pt-6 space-y-6 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between my-5 gap-4 mt-16 sm:mt-14 bg-white p-6 rounded-2xl border border-slate-100 shadow-xs">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-950 tracking-tight">Vendor Management</h1>
          <p className="text-xs sm:text-sm text-slate-400 font-semibold mt-0.5">Manage and assign forms to vendors.</p>
        </div>
        <Button className="bg-[#0F2D52] hover:bg-[#1c477c] text-white rounded-xl shadow-sm transition-all duration-200 font-semibold px-4 h-10 flex items-center gap-2" size="sm" onClick={() => { resetForm(); setIsAddDialogOpen(true); }}>
          <Plus className="w-4 h-4 mr-1" /> Invite Vendor
        </Button>
      </div>

      {loadError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 flex items-center justify-between">
          <span>{loadError}</span>
          <Button onClick={() => window.location.reload()} variant="outline" className="h-8 px-3 text-xs">Refresh</Button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
        <StatCard label="Total Vendors" value={vendors.length} icon={Users} iconBgClass="bg-[#EFF5FB]" iconColorClass="text-[#0F2D52]" className="h-full border border-slate-100 hover:shadow-md transition-all duration-300 rounded-2xl shadow-xs" />
        <StatCard label="Active Vendors" value={vendors.filter(v => v.status === 'active' && v.isVerified === true).length} icon={UserCheck} iconBgClass="bg-emerald-50" iconColorClass="text-emerald-600" className="h-full border border-slate-100 hover:shadow-md transition-all duration-300 rounded-2xl shadow-xs" />
      </div>

      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden hover:shadow-md transition-all duration-300">
        <div className="px-5 py-4 border-b border-slate-50 bg-slate-50/50">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Vendor Directory</h2>
              <p className="text-xs text-slate-400 mt-0.5 font-semibold">Showing {filteredVendors.length} of {vendors.length} vendor{vendors.length === 1 ? '' : 's'}</p>
            </div>
            <div className="flex items-center gap-1 bg-slate-100/80 p-1 rounded-xl border border-slate-200/50 shadow-xs">
              <button type="button" onClick={() => { setViewMode('table'); localStorage.setItem('vendorMgmtViewMode', 'table'); }} className={`flex items-center gap-1 px-2.5 sm:px-3 py-2 rounded-lg text-[10px] font-bold transition-all ${viewMode === 'table' ? 'bg-white text-[#0F2D52] shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}>
                <List className="h-3.5 w-3.5" /><span className="hidden sm:inline">Table View</span>
              </button>
              <button type="button" onClick={() => { setViewMode('card'); localStorage.setItem('vendorMgmtViewMode', 'card'); }} className={`flex items-center gap-1 px-2.5 sm:px-3 py-2 rounded-lg text-[10px] font-bold transition-all ${viewMode === 'card' ? 'bg-white text-[#0F2D52] shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}>
                <LayoutGrid className="h-3.5 w-3.5" /><span className="hidden sm:inline">Card View</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className={`absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 transition-colors ${searchTerm ? 'text-[#0F2D52]' : 'text-slate-400'}`} />
              <input placeholder="Search vendors by name or email…" className="w-full pl-9 pr-8 h-10 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] transition-all" value={searchTerm} onChange={e => { setSearchTerm(e.target.value); setCurrentPage(1); }} />
              {searchTerm && <button onClick={() => { setSearchTerm(''); setCurrentPage(1); }} className="absolute right-3 top-1/2 transform -translate-y-1/2 text-slate-400 hover:text-slate-600"><X className="h-4 w-4" /></button>}
            </div>
            <div className="flex items-center gap-2">
              <div className="relative w-full sm:w-44">
                <select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setCurrentPage(1); }} className="w-full pl-3 pr-8 h-10 rounded-xl border border-slate-200 bg-white text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] transition-all appearance-none cursor-pointer font-medium">
                  <option value="all">All Statuses</option>
                  {statusFilterOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
                <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none text-slate-400"><Filter className="h-3.5 w-3.5" /></div>
              </div>
              <SortDropdown currentSortBy={sortBy} currentSortOrder={sortOrder} options={VENDOR_SORT_OPTIONS} labels={VENDOR_SORT_LABELS} onSort={(by, order) => { setSortBy(by); setSortOrder(order); setCurrentPage(1); }} />
            </div>
          </div>
        </div>

        {viewMode === 'card' ? (
          <MobileCardList
            className="p-4"
            loading={isLoading}
            loadingMessage="Loading vendors..."
            emptyMessage="No vendors found."
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
            itemsPerPage={itemsPerPage}
            onPageSizeChange={setItemsPerPage}
            totalItems={sortedVendors.length}
            gridClassName="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6"
            cards={paginatedVendors.map(v => {
              return (
                <Card key={v.id} className="p-5 border border-slate-100 rounded-2xl bg-white shadow-xs hover:shadow-md transition-all duration-300 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between mb-3 gap-2">
                      <div className="flex items-center space-x-3 min-w-0 flex-1">
                        <UserAvatar name={`${v.firstName} ${v.lastName}`} profilePicUrl={v.profilePicUrl} size="sm" className="flex-shrink-0" />
                        <div className="min-w-0 flex-1">
                          <span className="text-sm font-bold text-slate-800 block truncate cursor-pointer hover:text-[#0F2D52] hover:underline" onClick={() => navigate(`/${schoolSubdomain}/admin/vendors/${v.id}`)}>
                            {v.firstName} {v.lastName}
                          </span>
                          <div className="text-xs text-slate-400 font-semibold block mt-0.5 truncate">{v.email}</div>
                        </div>
                      </div>
                      {userData?.role?.toLowerCase() === 'superadmin' && v.isVerified && (
                          <Button variant="outline" size="sm" disabled={isImpersonationLoading} onClick={() => void startImpersonation(v.userId, `${v.firstName} ${v.lastName}`, 'vendor', schoolSubdomain ?? 'goddard')} className="h-7 px-2 text-xs font-semibold text-amber-700 border-amber-200 hover:bg-amber-50 hover:text-amber-800 gap-1">
                            {isImpersonationLoading ? <RefreshCw className="h-3 w-3 animate-spin" /> : <Eye className="h-3 w-3" />}
                            View as Vendor
                          </Button>
                        )}
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg text-slate-400"><MoreHorizontal className="h-4 w-4" /></Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="bg-white rounded-xl border border-slate-100 shadow-xl z-50">
                          <DropdownMenuItem className="cursor-pointer text-xs" onClick={() => navigate(`/${schoolSubdomain}/admin/vendors/${v.id}`)}><Eye className="w-4 h-4 mr-2" /> View Details</DropdownMenuItem>
                          <DropdownMenuItem className="cursor-pointer text-xs" onClick={() => handleEditVendor(v)}><Edit className="w-4 h-4 mr-2" /> Edit Vendor</DropdownMenuItem>
                          <DropdownMenuItem className="cursor-pointer text-xs" disabled={v.isVerified || resendingVendorId === v.id || v.status !== 'active'} onClick={() => handleResendInvite(v)}>
                            <RefreshCw className={`w-4 h-4 mr-2 ${resendingVendorId === v.id ? 'animate-spin' : ''}`} /> {resendingVendorId === v.id ? 'Sending...' : 'Resend Invitation'}
                          </DropdownMenuItem>
                          <DropdownMenuItem className="cursor-pointer text-xs text-red-600 focus:text-red-650" onClick={() => { setVendorToDelete(v); setIsDeleteDialogOpen(true); }}><Trash2 className="w-4 h-4 mr-2" /> Deactivate</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                    <div className="flex items-center justify-end border-t border-slate-100 pt-3 mt-1">{renderStatusBadge(v)}</div>
                  </div>
                </Card>
              );
            })}
          />
        ) : (
          <DataTable
            className="relative z-0"
            loading={isLoading}
            loadingMessage="Loading vendors..."
            emptyMessage="No vendors found."
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={sortedVendors.length}
            itemsPerPage={itemsPerPage}
            onPageSizeChange={setItemsPerPage}
            onPageChange={setCurrentPage}
            tableLayout="auto"
            columns={[
              { header: 'Vendor', className: 'w-auto min-w-[200px]' },
              { header: 'Status', className: 'w-1/5' },
              { header: 'Actions', className: 'w-[200px] text-center' },
            ]}
            rows={paginatedVendors.map(v => {
              return (
                <tr key={v.id} className="border-b border-slate-50 hover:bg-[#F8FAFC]">
                  <td className="py-4 px-4 cursor-pointer" onClick={() => navigate(`/${schoolSubdomain}/admin/vendors/${v.id}`)}>
                    <div className="flex items-center gap-3">
                      <UserAvatar name={`${v.firstName} ${v.lastName}`} profilePicUrl={v.profilePicUrl} size="sm" />
                      <div className="min-w-0">
                        <span className="text-sm font-bold text-slate-900 block truncate">{v.firstName} {v.lastName}</span>
                        <div className="text-xs text-slate-400 font-semibold block mt-0.5 truncate">{v.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="py-4 px-4">{renderStatusBadge(v)}</td>
                  <td className="py-4 px-4">
                    <div className="flex items-center gap-2 justify-end">
                      {userData?.role?.toLowerCase() === 'superadmin' && v.isVerified && (
                        <Button variant="outline" size="sm" disabled={isImpersonationLoading} onClick={e => { e.stopPropagation(); void startImpersonation(v.userId, `${v.firstName} ${v.lastName}`, 'vendor', schoolSubdomain ?? 'goddard'); }} className="h-7 px-2 text-xs font-semibold text-amber-700 border-amber-200 hover:bg-amber-50 hover:text-amber-800 gap-1">
                          {isImpersonationLoading ? <RefreshCw className="h-3 w-3 animate-spin" /> : <Eye className="h-3 w-3" />}
                          View as Vendor
                        </Button>
                      )}
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg text-slate-400"><MoreHorizontal className="h-4 w-4" /></Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="bg-white rounded-xl border border-slate-100 shadow-xl">
                          <DropdownMenuItem className="cursor-pointer text-xs" onClick={e => { e.stopPropagation(); navigate(`/${schoolSubdomain}/admin/vendors/${v.id}`); }}><Eye className="w-4 h-4 mr-2" /> View Details</DropdownMenuItem>
                          <DropdownMenuItem className="cursor-pointer text-xs" onClick={e => { e.stopPropagation(); handleEditVendor(v); }}><Edit className="w-4 h-4 mr-2" /> Edit Vendor</DropdownMenuItem>
                          <DropdownMenuItem className="cursor-pointer text-xs" disabled={v.isVerified || resendingVendorId === v.id || v.status !== 'active'} onClick={e => { e.stopPropagation(); handleResendInvite(v); }}>
                            <RefreshCw className={`w-4 h-4 mr-2 ${resendingVendorId === v.id ? 'animate-spin' : ''}`} /> {resendingVendorId === v.id ? 'Sending...' : 'Resend Invitation'}
                          </DropdownMenuItem>
                          <DropdownMenuItem className="cursor-pointer text-xs text-red-600" onClick={e => { e.stopPropagation(); setVendorToDelete(v); setIsDeleteDialogOpen(true); }}><Trash2 className="w-4 h-4 mr-2" /> Deactivate</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </td>
                </tr>
              );
            })}
          />
        )}
      </div>

      <Dialog open={isAddDialogOpen} onOpenChange={open => { if (!open) { setIsAddDialogOpen(false); resetForm(); } }}>
        <DialogContent className="w-[95vw] max-w-md rounded-2xl shadow-lg border border-slate-100 bg-white p-6">
          <DialogHeader className="mb-3">
            <DialogTitle className="text-lg font-bold text-slate-900">Invite New Vendor</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2 max-h-[60vh] overflow-y-auto no-scrollbar">
            <div className="flex flex-col items-center gap-1 mb-2">
              <div className="w-16 h-16 rounded-full overflow-hidden cursor-pointer" onClick={() => invitePhotoInputRef.current?.click()}>
                {inviteProfilePreviewUrl
                  ? <img src={inviteProfilePreviewUrl} className="w-full h-full object-cover" />
                  : <UserAvatar name={`${vFirstName} ${vLastName}`} profilePicUrl={null} size="xl" />}
              </div>
              <button type="button" className="text-sm font-medium text-emerald-600 hover:text-emerald-700" onClick={() => invitePhotoInputRef.current?.click()}>
                {inviteProfileFile ? 'Change photo' : 'Add photo (optional)'}
              </button>
              <input ref={invitePhotoInputRef} type="file" accept="image/*" className="hidden" onChange={(e: ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; if (!f) return; setInviteProfileFile(f); if (inviteProfilePreviewUrl) URL.revokeObjectURL(inviteProfilePreviewUrl); setInviteProfilePreviewUrl(URL.createObjectURL(f)); }} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="block text-xs font-bold uppercase text-black mb-1.5">First Name *</label><Input value={vFirstName} onChange={e => setVFirstName(e.target.value)} placeholder="First" className="w-full h-10 rounded-xl" /></div>
              <div><label className="block text-xs font-bold uppercase text-black mb-1.5">Last Name *</label><Input value={vLastName} onChange={e => setVLastName(e.target.value)} placeholder="Last" className="w-full h-10 rounded-xl" /></div>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-black mb-1.5">Email *</label>
              <Input type="email" value={vEmail} onChange={e => { setVEmail(e.target.value); if (e.target.value && !validateEmail(e.target.value)) setEmailError('Please enter a valid email address'); else setEmailError(''); }} placeholder="Email" className={`w-full h-10 rounded-xl ${emailError ? 'border-red-400' : ''}`} />
              {emailError && <p className="text-red-500 text-xs mt-1">{emailError}</p>}
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-black mb-1.5">Phone *</label>
              <PhoneInput value={vPhone} country={vPhoneCountry} onCountryChange={setVPhoneCountry} onChange={val => { setVPhone(val); if (phoneError) setPhoneError(''); }} onBlur={() => { if (!vPhone.trim()) setPhoneError('Phone number is required'); else if (!validatePhoneNumber(vPhone)) setPhoneError('Please enter a valid phone number'); }} error={!!phoneError} />
              {phoneError && <p className="text-xs text-red-600 mt-1">{phoneError}</p>}
            </div>
            <div><label className="block text-xs font-bold uppercase text-black mb-1.5">Address</label><Input value={vAddress} onChange={e => setVAddress(e.target.value)} placeholder="Address" className="w-full h-10 rounded-xl" /></div>
            <div><label className="block text-xs font-bold uppercase text-black mb-1.5">Vendor Type</label><Input value={vType} onChange={e => setVType(e.target.value)} placeholder="e.g. Supplier" className="w-full h-10 rounded-xl" /></div>
            <div><label className="block text-xs font-bold uppercase text-black mb-1.5">Joined On *</label><Input type="date" value={vJoinedOn} onChange={e => setVJoinedOn(e.target.value)} className="w-full h-10 rounded-xl" /></div>
          </div>
          <DialogFooter className="mt-6">
            <Button variant="outline" onClick={() => { setIsAddDialogOpen(false); resetForm(); }}>Cancel</Button>
            <Button onClick={handleInviteVendor} disabled={isInviting || !isFormValid} className="bg-[#0F2D52] hover:bg-[#1c477c] text-white">{isInviting ? 'Adding…' : 'Send Invite'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isEditDialogOpen} onOpenChange={open => { if (!open) { setIsEditDialogOpen(false); setSelectedVendor(null); resetForm(); } }}>
        <DialogContent className="w-[95vw] max-w-md rounded-2xl shadow-lg border border-slate-100 bg-white p-6">
          <DialogHeader className="mb-3">
            <DialogTitle className="text-lg font-bold text-slate-900">Edit Vendor</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col items-center gap-2 py-2">
            <ProfileAvatarEditor
              name={`${vFirstName} ${vLastName}`}
              profilePicUrl={localPicUrl}
              onUpload={handleVendorPicUpload}
              onRemove={handleVendorPicRemove}
            />
          </div>

          <div className="space-y-4 py-2 max-h-[60vh] overflow-y-auto no-scrollbar">
            <div className="grid grid-cols-2 gap-3">
              <div><label className="block text-xs font-bold uppercase text-black mb-1.5">First Name *</label><Input value={vFirstName} onChange={e => setVFirstName(e.target.value)} className="w-full h-10 rounded-xl" /></div>
              <div><label className="block text-xs font-bold uppercase text-black mb-1.5">Last Name *</label><Input value={vLastName} onChange={e => setVLastName(e.target.value)} className="w-full h-10 rounded-xl" /></div>
            </div>
            <div><label className="block text-xs font-bold uppercase text-black mb-1.5">Email (Cannot edit)</label><Input value={vEmail} disabled className="w-full h-10 rounded-xl bg-slate-50" /></div>
            <div>
              <label className="block text-xs font-bold uppercase text-black mb-1.5">Phone *</label>
              <PhoneInput value={vPhone} country={vPhoneCountry} onCountryChange={setVPhoneCountry} onChange={val => { setVPhone(val); if (phoneError) setPhoneError(''); }} onBlur={() => { if (!vPhone.trim()) setPhoneError('Phone number is required'); else if (!validatePhoneNumber(vPhone)) setPhoneError('Please enter a valid phone number'); }} error={!!phoneError} />
              {phoneError && <p className="text-xs text-red-600 mt-1">{phoneError}</p>}
            </div>
            <div><label className="block text-xs font-bold uppercase text-black mb-1.5">Address</label><Input value={vAddress} onChange={e => setVAddress(e.target.value)} className="w-full h-10 rounded-xl" /></div>
            <div><label className="block text-xs font-bold uppercase text-black mb-1.5">Vendor Type</label><Input value={vType} onChange={e => setVType(e.target.value)} className="w-full h-10 rounded-xl" /></div>
            <div><label className="block text-xs font-bold uppercase text-black mb-1.5">Joined On *</label><Input type="date" value={vJoinedOn} onChange={e => setVJoinedOn(e.target.value)} className="w-full h-10 rounded-xl" /></div>
          </div>
          <DialogFooter className="mt-6">
            <Button variant="outline" onClick={() => { setIsEditDialogOpen(false); resetForm(); }}>Cancel</Button>
            <Button onClick={handleUpdateVendor} disabled={isUpdating || !isFormValid} className="bg-[#0F2D52] text-white">{isUpdating ? 'Updating...' : 'Save Changes'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isDeleteDialogOpen} onOpenChange={open => !open && setIsDeleteDialogOpen(false)}>
        <DialogContent className="w-[95vw] max-w-md p-6">
          <DialogHeader><DialogTitle>Deactivate Vendor</DialogTitle></DialogHeader>
          <p className="text-sm">Are you sure you want to mark {vendorToDelete?.firstName} as inactive?</p>
          <DialogFooter className="mt-6">
            <Button variant="outline" onClick={() => setIsDeleteDialogOpen(false)}>Cancel</Button>
            <Button variant="destructive" onClick={confirmDeactivate}>Deactivate</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
