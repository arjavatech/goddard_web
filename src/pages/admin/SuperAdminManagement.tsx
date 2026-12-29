import { useState, useEffect, useCallback, useMemo, useRef, type ChangeEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card } from '../../components/ui/card';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../../components/ui/dialog';
import { useToast } from '../../contexts/ToastContext';
import { useUserContext } from '../../contexts/UserContext';
import { fetchSuperAdmins, inviteSuperAdmin, updateSuperAdmin, deleteSuperAdmin, resendSuperAdminInvite, type SuperAdminUser } from '../../services/api/superadmin';
import { Shield, Search, Plus, Edit, Trash2, RefreshCw, Users, UserCheck, Clock, MoreHorizontal, Filter, X, LayoutGrid, List } from 'lucide-react';
import { useImpersonation } from '../../contexts/ImpersonationContext';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../../components/ui/dropdown-menu';
import { UserAvatar } from '../../components/ui/UserAvatar';
import { ProfileAvatarEditor } from '../../components/ui/ProfileAvatarEditor';
import { uploadProfilePictureForUser, saveProfilePicUrlForUser } from '../../services/api/upload';
import { StatCard } from '../../components/ui/stat-card';
import { DataTable } from '../../components/ui/data-table';
import { MobileCardList } from '../../components/ui/mobile-card-list';
import { SortDropdown, sortItems, type SortOption } from '../../components/ui/sort-dropdown';
import { usePageSize } from '../../hooks/usePageSize';

const SORT_OPTIONS: SortOption[] = [
  { label: 'First Name A→Z', sortBy: 'first_name', sortOrder: 'asc' },
  { label: 'First Name Z→A', sortBy: 'first_name', sortOrder: 'desc' },
  { label: 'Last Name A→Z', sortBy: 'last_name', sortOrder: 'asc' },
  { label: 'Last Name Z→A', sortBy: 'last_name', sortOrder: 'desc' },
  { label: 'Email A→Z', sortBy: 'email', sortOrder: 'asc' },
  { label: 'Email Z→A', sortBy: 'email', sortOrder: 'desc' },
];
const SORT_LABELS: Record<string, string> = {
  first_name: 'First Name', last_name: 'Last Name', email: 'Email',
};

export function SchoolSuperAdminManagement() {
  const [superAdmins, setSuperAdmins] = useState<SuperAdminUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = usePageSize('superadmin', 10);
  const [sortBy, setSortBy] = useState<string>('first_name');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [viewMode, setViewMode] = useState<'card' | 'table'>(
    () => (localStorage.getItem('superAdminMgmtViewMode') as 'card' | 'table') || 'table'
  );

  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [selected, setSelected] = useState<SuperAdminUser | null>(null);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [emailError, setEmailError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [resendingId, setResendingId] = useState<string | null>(null);
  const [localPicUrl, setLocalPicUrl] = useState<string | null>(null);
  const [inviteProfileFile, setInviteProfileFile] = useState<File | null>(null);
  const [inviteProfilePreviewUrl, setInviteProfilePreviewUrl] = useState<string | null>(null);
  const invitePhotoInputRef = useRef<HTMLInputElement>(null);
  useEffect(() => () => { if (inviteProfilePreviewUrl) URL.revokeObjectURL(inviteProfilePreviewUrl); }, [inviteProfilePreviewUrl]);

  const { showToast } = useToast();
  const { userData, schoolSubdomain } = useUserContext();
  const { startImpersonation, isLoading: isImpersonationLoading } = useImpersonation();
  const navigate = useNavigate();
  const schoolId = userData?.schoolData?.id || '';
  const isSuperAdmin = userData?.role?.toLowerCase() === 'superadmin';

  const handleViewModeChange = (mode: 'card' | 'table') => {
    setViewMode(mode);
    localStorage.setItem('superAdminMgmtViewMode', mode);
  };

  const handleSearchChange = (value: string) => { setSearchTerm(value); setCurrentPage(1); };
  const handleStatusFilterChange = (value: string) => { setStatusFilter(value); setCurrentPage(1); };

  const load = useCallback(async () => {
    if (!schoolId) return;
    setIsLoading(true);
    setLoadError(null);
    try {
      const result = await fetchSuperAdmins(schoolId);
      setSuperAdmins(result.owners);
    } catch {
      setLoadError('Failed to load super admins. Please try refreshing the page.');
    } finally {
      setIsLoading(false);
    }
  }, [schoolId]);

  useEffect(() => { load(); }, [load]);

  const resetForm = () => {
    setFirstName(''); setLastName(''); setEmail(''); setPhone(''); setEmailError('');
    setInviteProfileFile(null);
    if (inviteProfilePreviewUrl) URL.revokeObjectURL(inviteProfilePreviewUrl);
    setInviteProfilePreviewUrl(null);
  };

  const openInvite = () => { resetForm(); setIsInviteOpen(true); };
  const openEdit = (item: SuperAdminUser) => {
    setSelected(item);
    setFirstName(item.first_name);
    setLastName(item.last_name);
    setPhone(item.phone_number || '');
    setLocalPicUrl(item.profile_pic_url ?? null);
    setIsEditOpen(true);
  };

  const handleSAPicUpload = async (file: File) => {
    if (!selected) return;
    const url = await uploadProfilePictureForUser(file, selected.id);
    await saveProfilePicUrlForUser(selected.id, url);
    setLocalPicUrl(url);
    setSuperAdmins(prev => prev.map(a => a.id === selected.id ? { ...a, profile_pic_url: url } : a));
  };

  const handleSAPicRemove = async () => {
    if (!selected) return;
    await saveProfilePicUrlForUser(selected.id, null);
    setLocalPicUrl(null);
    setSuperAdmins(prev => prev.map(a => a.id === selected.id ? { ...a, profile_pic_url: null } : a));
  };
  const openDelete = (item: SuperAdminUser) => { setSelected(item); setIsDeleteOpen(true); };

  const handleInvite = async () => {
    if (!firstName.trim() || !lastName.trim() || !email.trim() || !phone.trim()) return;
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) { setEmailError('Please enter a valid email address.'); return; }
    setEmailError('');
    setIsSaving(true);
    try {
      await inviteSuperAdmin(email.trim(), firstName.trim(), lastName.trim(), schoolId, phone.trim(), inviteProfileFile ?? undefined);
      showToast('success', 'Super Admin invited successfully. An invitation email has been sent.');
      setIsInviteOpen(false);
      load();
    } catch (err: any) {
      if (err?.status === 409 || err?.message?.toLowerCase().includes('already exists') || err?.message?.toLowerCase().includes('conflict')) {
        setEmailError('A user with this email already exists.');
      } else {
        showToast('error', err?.message || 'Failed to invite super admin. Please try again.');
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpdate = async () => {
    if (!selected || !firstName.trim() || !lastName.trim()) return;
    setIsSaving(true);
    try {
      await updateSuperAdmin(selected.id, firstName.trim(), lastName.trim(), phone.trim() || undefined);
      showToast('success', 'Super Admin updated successfully.');
      setIsEditOpen(false);
      load();
    } catch (err: any) {
      showToast('error', err?.message || 'Failed to update super admin.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!selected) return;
    if (superAdmins.length <= 1) {
      showToast('error', 'Cannot remove the last Super Admin from a school.');
      setIsDeleteOpen(false);
      return;
    }
    setIsSaving(true);
    try {
      await deleteSuperAdmin(selected.id);
      showToast('success', 'Super Admin removed successfully.');
      setIsDeleteOpen(false);
      setSelected(null);
      load();
    } catch (err: any) {
      showToast('error', err?.message || 'Failed to remove super admin.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleResend = async (item: SuperAdminUser) => {
    setResendingId(item.id);
    try {
      await resendSuperAdminInvite(item.id);
      showToast('success', 'Invitation email resent.');
    } catch (err: any) {
      showToast('error', err?.message || 'Failed to resend invitation.');
    } finally {
      setResendingId(null);
    }
  };

  const filtered = superAdmins.filter(o => {
    const matchesSearch = !searchTerm ||
      `${o.first_name} ${o.last_name}`.toLowerCase().includes(searchTerm.toLowerCase()) ||
      o.email.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' ||
      (statusFilter === 'active' && o.is_verified) ||
      (statusFilter === 'pending' && !o.is_verified);
    return matchesSearch && matchesStatus;
  });

  const sorted = useMemo(
    () => sortItems(filtered, sortBy, sortOrder, (item, key) => (item as any)[key] ?? ''),
    [filtered, sortBy, sortOrder]
  );
  const totalPages = Math.ceil(sorted.length / itemsPerPage);
  const paginated = sorted.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const totalCount = superAdmins.length;
  const activeCount = superAdmins.filter(o => o.is_verified).length;
  const pendingCount = superAdmins.filter(o => !o.is_verified).length;

  if (isLoading && superAdmins.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-[400px] bg-white rounded-2xl border border-slate-100 shadow-xs mt-12 sm:mt-10 p-12 mx-auto">
        <div className="text-center animate-pulse">
          <div className="animate-spin rounded-full border-b-2 border-[#0F2D52] mx-auto mb-3 h-8 w-8" />
          <p className="text-slate-500 text-sm font-semibold">Loading super admin accounts…</p>
        </div>
      </div>
    );
  }

  const renderActionMenu = (item: SuperAdminUser) => (
    <div className="flex items-center gap-2 justify-end">
      {item.is_verified && item.email !== userData?.email && (
        <Button
          variant="outline"
          size="sm"
          disabled={isImpersonationLoading}
          onClick={() => void startImpersonation(item.id, `${item.first_name} ${item.last_name}`, 'superadmin', schoolSubdomain ?? 'goddard')}
          className="h-auto flex-col py-1.5 px-3 text-[11px] font-semibold text-amber-700 border-amber-200 hover:bg-amber-50 hover:text-amber-800 leading-snug gap-0"
        >
          <span>View as</span>
          <span>Super Admin</span>
        </Button>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg text-slate-400 hover:text-slate-600">
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="bg-white rounded-xl border border-slate-100 shadow-xl z-50">
          <DropdownMenuItem className="cursor-pointer font-medium text-xs text-slate-700" onClick={() => openEdit(item)}>
            <Edit className="w-4 h-4 mr-2 text-slate-400" /> Edit Super Admin
          </DropdownMenuItem>
          {!item.is_verified && (
            <DropdownMenuItem
              className="cursor-pointer font-medium text-xs text-slate-700"
              disabled={resendingId === item.id}
              onClick={() => handleResend(item)}
            >
              {resendingId === item.id
                ? <><RefreshCw className="w-4 h-4 mr-2 text-slate-400 animate-spin" /> Resending…</>
                : <><RefreshCw className="w-4 h-4 mr-2 text-slate-400" /> Resend Invite</>}
            </DropdownMenuItem>
          )}
          <DropdownMenuItem className="cursor-pointer font-medium text-xs text-red-600 focus:text-red-600 focus:bg-red-50" onClick={() => openDelete(item)}>
            <Trash2 className="w-4 h-4 mr-2" /> Remove Super Admin
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );

  return (
    <>
      <div className="container mx-auto px-2 sm:px-4 py-0 sm:pt-12 space-y-6 pb-12">

        <div className="flex flex-col sm:flex-row sm:items-center justify-between my-5 gap-4 mt-16 sm:mt-4 bg-white p-6 rounded-2xl border border-slate-100 shadow-xs">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-950 tracking-tight">Super Admin Management</h1>
            <p className="text-xs sm:text-sm text-slate-400 font-semibold mt-0.5">
              {isSuperAdmin ? 'Manage school super admins with full administrative access' : 'View school super admins'}
            </p>
          </div>
          {isSuperAdmin && (
            <Button
              className="bg-[#0F2D52] hover:bg-[#1c477c] text-white rounded-xl shadow-sm transition-all duration-200 font-semibold px-4 h-10 flex items-center gap-2"
              size="sm"
              onClick={openInvite}
            >
              <Plus className="w-4 h-4" /> Invite Super Admin
            </Button>
          )}
        </div>

        {loadError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 flex items-center justify-between">
            <span>{loadError}</span>
            <Button onClick={() => window.location.reload()} variant="outline" className="h-8 px-3 text-xs bg-white text-red-700 border-red-200 hover:bg-red-50 rounded-lg">
              Refresh Page
            </Button>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 animate-fade-in-up" style={{ animationDelay: '50ms' }}>
          <StatCard label="Total Super Admins" value={totalCount} icon={Users} iconBgClass="bg-[#EFF5FB]" iconColorClass="text-[#0F2D52]" className="h-full border border-slate-100 hover:shadow-md transition-all duration-300 rounded-2xl shadow-xs" />
          <StatCard label="Active Super Admins" value={activeCount} icon={UserCheck} iconBgClass="bg-emerald-50" iconColorClass="text-emerald-600" className="h-full border border-slate-100 hover:shadow-md transition-all duration-300 rounded-2xl shadow-xs" />
          <StatCard label="Pending Invitations" value={pendingCount} icon={Clock} iconBgClass="bg-amber-50" iconColorClass="text-amber-600" className="h-full border border-slate-100 hover:shadow-md transition-all duration-300 rounded-2xl shadow-xs" />
        </div>

        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden hover:shadow-md transition-all duration-300 animate-fade-in-up" style={{ animationDelay: '100ms' }}>
          <div className="px-5 py-4 border-b border-slate-50 bg-slate-50/50">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Super Admin Directory</h2>
                <p className="text-xs text-slate-400 mt-0.5 font-semibold">
                  Showing {filtered.length} of {totalCount} super admin{totalCount === 1 ? '' : 's'}
                </p>
              </div>

              <div className="flex items-center gap-1 bg-slate-100/80 p-1 rounded-xl border border-slate-200/50 shadow-xs">
                <button
                  type="button"
                  onClick={() => handleViewModeChange('table')}
                  className={`flex items-center gap-1 px-2.5 sm:px-3 py-2 rounded-lg text-[10px] font-bold transition-all ${viewMode === 'table' ? 'bg-white text-[#0F2D52] shadow-xs' : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50/50'}`}
                >
                  <List className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Table View</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleViewModeChange('card')}
                  className={`flex items-center gap-1 px-2.5 sm:px-3 py-2 rounded-lg text-[10px] font-bold transition-all ${viewMode === 'card' ? 'bg-white text-[#0F2D52] shadow-xs' : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50/50'}`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Card View</span>
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className={`absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 transition-colors ${searchTerm ? 'text-[#0F2D52]' : 'text-slate-400'}`} />
                <input
                  placeholder="Search super admins by name or email…"
                  className="w-full pl-9 pr-8 h-10 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] transition-all"
                  value={searchTerm}
                  onChange={e => handleSearchChange(e.target.value)}
                />
                {searchTerm && (
                  <button onClick={() => handleSearchChange('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <div className="relative w-full sm:w-44">
                  <select
                    value={statusFilter}
                    onChange={e => handleStatusFilterChange(e.target.value)}
                    className="w-full pl-3 pr-8 h-10 rounded-xl border border-slate-200 bg-white text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] transition-all appearance-none cursor-pointer font-medium"
                  >
                    <option value="all">All Statuses</option>
                    <option value="active">Active</option>
                    <option value="pending">Pending</option>
                  </select>
                  <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none text-slate-400">
                    <Filter className="h-3.5 w-3.5" />
                  </div>
                </div>
                <SortDropdown
                  currentSortBy={sortBy}
                  currentSortOrder={sortOrder}
                  options={SORT_OPTIONS}
                  labels={SORT_LABELS}
                  onSort={(by, order) => { setSortBy(by); setSortOrder(order); setCurrentPage(1); }}
                />
                {(searchTerm || statusFilter !== 'all') && (
                  <Button
                    variant="ghost"
                    onClick={() => { handleSearchChange(''); handleStatusFilterChange('all'); }}
                    className="h-10 px-3 text-xs font-semibold text-slate-500 hover:text-slate-800 hover:bg-slate-50 rounded-xl flex items-center gap-1.5 transition-all"
                  >
                    <X className="h-3.5 w-3.5" /> Clear
                  </Button>
                )}
              </div>
            </div>
          </div>

          {viewMode === 'card' ? (
            <MobileCardList
              className="p-4"
              loading={isLoading}
              loadingMessage="Loading super admins…"
              emptyMessage="No super admins found. Try adjusting your search or filters."
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={setCurrentPage}
              itemsPerPage={itemsPerPage}
              onPageSizeChange={setItemsPerPage}
              totalItems={sorted.length}
              gridClassName="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6"
              cards={paginated.map(item => {
                return (
                  <Card key={item.id} onClick={() => navigate(`/${schoolSubdomain}/admin/superadmin-management/${item.id}`, { state: { owner: item } })} className="p-5 border border-slate-100 rounded-2xl bg-white shadow-xs hover:shadow-md transition-all duration-300 hover:-translate-y-1 flex flex-col justify-between cursor-pointer">
                    <div>
                      <div className="flex items-start justify-between mb-3 gap-2">
                        <div className="flex items-center space-x-3 min-w-0 flex-1">
                          <UserAvatar name={`${item.first_name} ${item.last_name}`} profilePicUrl={item.profile_pic_url ?? null} size="sm" className="flex-shrink-0" />
                          <div className="min-w-0 flex-1">
                            <span className="text-sm font-bold text-slate-800 block truncate">{item.first_name} {item.last_name}</span>
                            <p className="text-xs text-slate-400 font-semibold mt-0.5 break-all">{item.email}</p>
                            {item.phone_number && <p className="text-xs text-slate-400 mt-0.5">{item.phone_number}</p>}
                          </div>
                        </div>
                        {isSuperAdmin && <div onClick={e => e.stopPropagation()}>{renderActionMenu(item)}</div>}
                      </div>
                      <div className="flex items-center justify-between border-t border-slate-100 pt-3 mt-1">
                        <span className="inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#EFF5FB] text-[#0F2D52] border border-blue-200/50">
                          <Shield className="w-3 h-3 mr-1" /> Super Admin
                        </span>
                        <Badge variant={item.is_verified ? 'success' : 'secondary'} className={item.is_verified ? 'text-[10px] font-bold rounded-full px-2 py-0.5' : 'text-[10px] font-bold rounded-full px-2 py-0.5 bg-amber-100 text-amber-700 border border-amber-200'}>
                          {item.is_verified ? 'Approved' : 'Pending'}
                        </Badge>
                      </div>
                    </div>
                  </Card>
                );
              })}
            />
          ) : (
            <DataTable
              className="relative z-0"
              loading={isLoading}
              loadingMessage="Loading super admins…"
              emptyMessage="No super admins found. Try adjusting your search or filters."
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={sorted.length}
              itemsPerPage={itemsPerPage}
              onPageSizeChange={setItemsPerPage}
              onPageChange={setCurrentPage}
              columns={[
                { header: 'Name', className: 'w-[26%]' },
                { header: 'Email', className: 'w-[24%]' },
                { header: 'Phone Number', className: 'w-[18%]' },
                { header: 'Status', className: 'w-[120px]' },
                ...(isSuperAdmin ? [{ header: 'Actions', className: 'w-[160px] text-right' }] : []),
              ]}
              rows={paginated.map(item => {
                return (
                  <tr key={item.id} onClick={() => navigate(`/${schoolSubdomain}/admin/superadmin-management/${item.id}`, { state: { owner: item } })} className="border-b border-slate-50 hover:bg-[#F8FAFC] transition-colors duration-150 cursor-pointer">
                    <td className="py-4 px-4">
                      <div className="flex items-center gap-3">
                        <UserAvatar name={`${item.first_name} ${item.last_name}`} profilePicUrl={item.profile_pic_url ?? null} size="sm" className="flex-shrink-0" />
                        <span className="text-sm font-bold text-slate-900 truncate">{item.first_name} {item.last_name}</span>
                      </div>
                    </td>
                    <td className="py-4 px-4">
                      <p className="text-xs text-slate-600 font-semibold break-all">{item.email}</p>
                    </td>
                    <td className="py-4 px-4">
                      <p className="text-xs text-slate-600 font-semibold">{item.phone_number || <span className="text-slate-400">—</span>}</p>
                    </td>
                    <td className="py-4 px-4">
                      <Badge variant={item.is_verified ? 'success' : 'secondary'} className={item.is_verified ? 'text-xs font-semibold rounded-full px-2.5 py-0.5' : 'text-xs font-semibold rounded-full px-2.5 py-0.5 bg-amber-100 text-amber-700 border border-amber-200'}>
                        {item.is_verified ? 'Approved' : 'Pending'}
                      </Badge>
                    </td>
                    {isSuperAdmin && (
                      <td className="py-4 px-4" onClick={e => e.stopPropagation()}>
                        {renderActionMenu(item)}
                      </td>
                    )}
                  </tr>
                );
              })}
            />
          )}
        </div>
      </div>

      <Dialog open={isInviteOpen} onOpenChange={v => { if (!isSaving) setIsInviteOpen(v); }}>
        <DialogContent className="w-[95vw] max-w-md rounded-2xl shadow-lg border border-slate-100 bg-white p-6">
          <DialogHeader className="mb-4">
            <DialogTitle className="text-lg font-bold text-slate-900">Invite New Super Admin</DialogTitle>
            <p className="text-xs text-slate-500 font-medium">Super Admins have full school-level administrative access.</p>
          </DialogHeader>
          <div className="flex flex-col items-center gap-1 mb-3">
            <div className="w-16 h-16 rounded-full overflow-hidden cursor-pointer" onClick={() => invitePhotoInputRef.current?.click()}>
              {inviteProfilePreviewUrl
                ? <img src={inviteProfilePreviewUrl} className="w-full h-full object-cover" />
                : <UserAvatar name={`${firstName} ${lastName}`} profilePicUrl={null} size="xl" />}
            </div>
            <button type="button" className="text-sm font-medium text-emerald-600 hover:text-emerald-700" onClick={() => invitePhotoInputRef.current?.click()}>
              {inviteProfileFile ? 'Change photo' : 'Add photo (optional)'}
            </button>
            <input ref={invitePhotoInputRef} type="file" accept="image/*" className="hidden" onChange={(e: ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; if (!f) return; setInviteProfileFile(f); if (inviteProfilePreviewUrl) URL.revokeObjectURL(inviteProfilePreviewUrl); setInviteProfilePreviewUrl(URL.createObjectURL(f)); }} />
          </div>
          <div className="grid grid-cols-2 gap-4 py-2">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-black mb-1.5">First Name *</label>
              <Input value={firstName} onChange={e => setFirstName(e.target.value)} placeholder="First name" className="w-full h-10 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] transition-all bg-white" />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-black mb-1.5">Last Name *</label>
              <Input value={lastName} onChange={e => setLastName(e.target.value)} placeholder="Last name" className="w-full h-10 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] transition-all bg-white" />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-black mb-1.5">Email Address *</label>
              <Input
                type="email"
                value={email}
                onChange={e => { setEmail(e.target.value); setEmailError(''); }}
                placeholder="superadmin@example.com"
                className={`w-full h-10 rounded-xl border text-sm focus:outline-none focus:ring-2 transition-all bg-white ${emailError ? 'border-red-400 focus:ring-red-100 focus:border-red-500' : 'border-slate-200 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52]'}`}
              />
              {emailError && <p className="text-red-500 text-xs mt-1 font-semibold">{emailError}</p>}
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-black mb-1.5">Phone Number *</label>
              <Input type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="Enter phone number" className="w-full h-10 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] transition-all bg-white" />
            </div>
          </div>
          <DialogFooter className="mt-6 flex flex-col sm:flex-row gap-2 sm:gap-3">
            <Button variant="outline" onClick={() => setIsInviteOpen(false)} disabled={isSaving} className="w-full sm:w-auto h-10 text-sm rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-all font-medium">
              Cancel
            </Button>
            <Button onClick={handleInvite} disabled={isSaving || !firstName.trim() || !lastName.trim() || !email.trim() || !phone.trim()} className="w-full sm:w-auto h-10 text-sm rounded-xl bg-[#0F2D52] hover:bg-[#1c447c] text-white transition-all font-semibold disabled:opacity-50">
              {isSaving ? 'Sending…' : 'Send Invitation'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isEditOpen} onOpenChange={v => { if (!isSaving) setIsEditOpen(v); }}>
        <DialogContent className="w-[95vw] max-w-md rounded-2xl shadow-lg border border-slate-100 bg-white p-6">
          <DialogHeader className="mb-4">
            <div className="w-10 h-10 rounded-xl bg-[#EFF5FB] text-[#0F2D52] flex items-center justify-center mb-3">
              <Edit className="w-5 h-5" />
            </div>
            <DialogTitle className="text-lg font-bold text-slate-900">Edit Super Admin Details</DialogTitle>
            <p className="text-xs text-slate-500 font-medium">Update the name or contact information for this super admin.</p>
          </DialogHeader>
          <div className="flex flex-col items-center gap-2 mb-4">
            <ProfileAvatarEditor
              name={`${firstName} ${lastName}`}
              profilePicUrl={localPicUrl}
              onUpload={handleSAPicUpload}
              onRemove={handleSAPicRemove}
            />
          </div>
          <div className="grid grid-cols-2 gap-4 py-2">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-black mb-1.5">First Name *</label>
              <Input value={firstName} onChange={e => setFirstName(e.target.value)} placeholder="First name" className="w-full h-10 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] transition-all bg-white" />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-black mb-1.5">Last Name *</label>
              <Input value={lastName} onChange={e => setLastName(e.target.value)} placeholder="Last name" className="w-full h-10 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] transition-all bg-white" />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-black mb-1.5">Phone Number</label>
              <Input type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="Enter phone number" className="w-full h-10 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] transition-all bg-white" />
            </div>
          </div>
          <DialogFooter className="mt-6 flex flex-col sm:flex-row gap-2 sm:gap-3">
            <Button variant="outline" onClick={() => setIsEditOpen(false)} disabled={isSaving} className="w-full sm:w-auto h-10 text-sm rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-all font-medium">
              Cancel
            </Button>
            <Button onClick={handleUpdate} disabled={isSaving || !firstName.trim() || !lastName.trim()} className="w-full sm:w-auto h-10 text-sm rounded-xl bg-[#0F2D52] hover:bg-[#1c477c] text-white transition-all font-semibold disabled:opacity-50">
              {isSaving ? 'Saving…' : 'Save Changes'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isDeleteOpen} onOpenChange={v => { if (!isSaving) setIsDeleteOpen(v); }}>
        <DialogContent className="w-[95vw] max-w-md rounded-2xl shadow-lg border border-slate-100 bg-white p-6">
          <DialogHeader className="mb-4">
            <div className="w-10 h-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center mb-3">
              <Trash2 className="w-5 h-5" />
            </div>
            <DialogTitle className="text-lg font-bold text-slate-900">Remove Super Admin</DialogTitle>
            <p className="text-xs text-slate-500 font-medium">Removing this super admin will revoke their access immediately.</p>
          </DialogHeader>
          <div className="py-2">
            <p className="text-sm text-slate-600 leading-relaxed font-medium">
              Are you sure you want to remove <strong className="text-slate-900 font-extrabold">{selected?.first_name} {selected?.last_name}</strong>? This action cannot be undone.
            </p>
            {superAdmins.length <= 1 && (
              <p className="mt-2 text-xs text-red-600 font-semibold">This is the last super admin — removal is not allowed.</p>
            )}
          </div>
          <DialogFooter className="mt-6 flex flex-col sm:flex-row gap-2 sm:gap-3">
            <Button variant="outline" onClick={() => setIsDeleteOpen(false)} disabled={isSaving} className="w-full sm:w-auto h-10 text-sm rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-all font-medium">
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={isSaving || superAdmins.length <= 1} className="w-full sm:w-auto h-10 text-sm rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold transition-all disabled:opacity-50">
              {isSaving ? 'Removing…' : 'Remove Super Admin'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
