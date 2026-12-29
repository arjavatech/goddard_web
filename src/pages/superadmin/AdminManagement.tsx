import React, { useState, useMemo, useRef, useEffect, type ChangeEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { UserAvatar } from '../../components/ui/UserAvatar';
import { ProfileAvatarEditor } from '../../components/ui/ProfileAvatarEditor';
import { uploadProfilePictureForUser, saveProfilePicUrlForUser } from '../../services/api/upload';
import { Card, CardContent } from '../../components/ui/card';
import { Badge } from '../../components/ui/badge';
import { usePageSize } from '../../hooks/usePageSize';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../../components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../../components/ui/dropdown-menu';
import { PageLoader } from '../../components/ui/page-loader';
import { useToast } from '../../contexts/ToastContext';
import { fetchAdminUsers, inviteAdmin, updateAdmin, deleteAdmin, resendAdminInvite, updateAdminTapTimePin, type AdminUser } from '../../services/api/admin';
import { type OfferLetterField, OfferLetterService, type OfferLetter } from '../../services/api/offerLetter';
import { OfferLetterDetailDialog } from '../../components/admin/OfferLetterDetailDialog';
import { useUserContext } from '../../contexts/UserContext';
import { useImpersonation } from '../../contexts/ImpersonationContext';
import { PERMISSION_GROUPS, expandLegacyPermissions, getPermissionLabel, isPermissionEnabled } from '../../constants/permissions';
import { StatCard } from '../../components/ui/stat-card';
import { DataTable } from '../../components/ui/data-table';
import { MobileCardList } from '../../components/ui/mobile-card-list';
import { SortDropdown, sortItems, type SortOption } from '../../components/ui/sort-dropdown';
import { Shield, Search, Plus, Edit, Trash2, Eye, MoreHorizontal, RefreshCw, Users, UserCheck, Clock, Filter, X, LayoutGrid, List, KeyRound, FileText } from 'lucide-react';

interface NetworkError {
  code?: string;
  status?: number;
  message?: string;
  response?: {
    message?: string;
    error?: string;
  };
}

const ADMIN_SORT_OPTIONS: SortOption[] = [
  { label: 'First Name A→Z', sortBy: 'first_name', sortOrder: 'asc' },
  { label: 'First Name Z→A', sortBy: 'first_name', sortOrder: 'desc' },
  { label: 'Last Name A→Z', sortBy: 'last_name', sortOrder: 'asc' },
  { label: 'Last Name Z→A', sortBy: 'last_name', sortOrder: 'desc' },
  { label: 'Email A→Z', sortBy: 'email', sortOrder: 'asc' },
  { label: 'Email Z→A', sortBy: 'email', sortOrder: 'desc' },
  { label: 'Join Date Newest', sortBy: 'joined_on', sortOrder: 'desc' },
  { label: 'Join Date Oldest', sortBy: 'joined_on', sortOrder: 'asc' },
];
const ADMIN_SORT_LABELS: Record<string, string> = {
  first_name: 'First Name', last_name: 'Last Name', email: 'Email', joined_on: 'Join Date',
};

export function AdminManagement() {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = usePageSize('admin', 10);
  const [sortBy, setSortBy] = useState<string>('first_name');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [adminToDelete, setAdminToDelete] = useState<AdminUser | null>(null);
  const [selectedAdmin, setSelectedAdmin] = useState<AdminUser | null>(null);
  const [adminFirstName, setAdminFirstName] = useState('');
  const [adminLastName, setAdminLastName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPhone, setAdminPhone] = useState('');
  const [adminJoinedOn, setAdminJoinedOn] = useState('');
  const [adminAddress, setAdminAddress] = useState('');
  const [adminEmpType, setAdminEmpType] = useState('Full Time');
  const [emailError, setEmailError] = useState('');
  const [isInviting, setIsInviting] = useState(false);
  const [inviteProfileFile, setInviteProfileFile] = useState<File | null>(null);
  const [inviteProfilePreviewUrl, setInviteProfilePreviewUrl] = useState<string | null>(null);
  const invitePhotoInputRef = useRef<HTMLInputElement>(null);
  useEffect(() => () => { if (inviteProfilePreviewUrl) URL.revokeObjectURL(inviteProfilePreviewUrl); }, [inviteProfilePreviewUrl]);
  const [isLoading, setIsLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'card' | 'table'>(() => (localStorage.getItem('adminMgmtViewMode') as 'card' | 'table') || 'table');
  const handleViewModeChange = (mode: 'card' | 'table') => { setViewMode(mode); localStorage.setItem('adminMgmtViewMode', mode); };

  const [loadError, setLoadError] = useState<string | null>(null);
  const { showToast } = useToast();
  const { userData, schoolFeatures } = useUserContext();
  const { startImpersonation, isLoading: isImpersonationLoading } = useImpersonation();
  const navigate = useNavigate();
  const { schoolSlug } = useParams<{ schoolSlug: string }>();
  const isTapTimeEnabled = userData?.schoolData?.features.taptimeEnabled === true;
  const hasElevatedAccess = userData?.role?.toLowerCase() === 'superadmin';
  const canManageAdministratorPins = isTapTimeEnabled && hasElevatedAccess;

  const [invitePermissions, setInvitePermissions] = useState<string[]>([]);
  const [editPermissions, setEditPermissions] = useState<string[]>([]);
  const [inviteStep, setInviteStep] = useState(1);
  const [editStep, setEditStep] = useState(1);
  const [isOfferDetailOpen, setIsOfferDetailOpen] = useState(false);
  const [offerDetail, setOfferDetail] = useState<OfferLetter | null>(null);
  const [isOfferDetailLoading, setIsOfferDetailLoading] = useState(false);

  const isOfferLetterEnabled = userData?.schoolData?.features.offerLetterEnabled === true;
  const offerLetterFields: OfferLetterField[] = (userData?.schoolData?.settings as any)?.offer_letter_fields ?? [];
  const totalInviteSteps = 2;

  function renderAdminSetupStatusBadge(admin: AdminUser) {
    return admin.is_verified
      ? <Badge variant="success" className="text-[10px] font-bold rounded-full px-2.5 py-0.5">Signed</Badge>
      : <Badge variant="secondary" className="text-[10px] font-bold rounded-full px-2.5 py-0.5">Not Signed</Badge>;
  }


  const [localPicUrl, setLocalPicUrl] = useState<string | null>(null);
  const [resendingAdminId, setResendingAdminId] = useState<string | null>(null);
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [pinAdmin, setPinAdmin] = useState<AdminUser | null>(null);
  const [tapTimePin, setTapTimePin] = useState('');
  const [isUpdatingTapTimePin, setIsUpdatingTapTimePin] = useState(false);
  const [isUpdatingAdmin, setIsUpdatingAdmin] = useState(false);
  const [isPermissionsModalOpen, setIsPermissionsModalOpen] = useState(false);
  const [permissionsModalAdmin, setPermissionsModalAdmin] = useState<AdminUser | null>(null);
  const [quickEditPermissions, setQuickEditPermissions] = useState<string[]>([]);
  const [isSavingPermissions, setIsSavingPermissions] = useState(false);

  const handleSearchChange = (value: string) => {
    setSearchTerm(value);
    setCurrentPage(1);
  };

  const handleStatusFilterChange = (value: string) => {
    setStatusFilter(value);
    setCurrentPage(1);
  };

  const filteredAdmins = admins.filter(admin => {
    const matchesSearch = `${admin.first_name} ${admin.last_name}`.toLowerCase().includes(searchTerm.toLowerCase()) ||
      admin.email.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' ||
      (statusFilter === 'active' && admin.is_verified) ||
      (statusFilter === 'pending' && !admin.is_verified);
    return matchesSearch && matchesStatus;
  });

  const sortedAdmins = useMemo(
    () => sortItems(filteredAdmins, sortBy, sortOrder, (admin, key) => (admin as any)[key] ?? ''),
    [filteredAdmins, sortBy, sortOrder]
  );
  const totalPages = Math.ceil(sortedAdmins.length / itemsPerPage);
  const paginatedAdmins = sortedAdmins.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  // Dynamic statistics
  const totalAdmins = admins.length;
  const activeAdmins = admins.filter(a => a.is_verified).length;
  const pendingAdmins = admins.filter(a => !a.is_verified).length;

  React.useEffect(() => {
    const loadAdmins = async () => {
      if (!userData?.schoolId) return;
      
      try {
        setIsLoading(true);
        setLoadError(null);
        const adminUsers = await fetchAdminUsers(userData.schoolId);
        setAdmins(adminUsers);
      } catch (error) {
        console.error('Error loading admins:', error);
        setLoadError('Failed to load admin users. Please try refreshing the page.');
      } finally {
        setIsLoading(false);
      }
    };

    loadAdmins();
  }, [userData?.schoolId]);

  const validateEmail = (email: string) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const email = e.target.value;
    setAdminEmail(email);
    
    if (email && !validateEmail(email)) {
      setEmailError('Please enter a valid email address');
    } else {
      setEmailError('');
    }
  };

  const isFormValid = adminFirstName.trim() && adminLastName.trim() && adminEmail.trim() && !emailError && adminPhone.trim() && adminJoinedOn.trim();

  const totalEditSteps = 2;

  const handleViewOfferLetter = async (admin: AdminUser) => {
    if (!admin.employee_id || !userData?.schoolId) return;
    setOfferDetail(null);
    setIsOfferDetailLoading(true);
    setIsOfferDetailOpen(true);
    try {
      const offer = await OfferLetterService.getOfferLetter(admin.employee_id, userData.schoolId);
      setOfferDetail(offer);
    } catch (err: any) {
      setIsOfferDetailOpen(false);
      showToast('error', err.message || 'Failed to load offer letter');
    } finally {
      setIsOfferDetailLoading(false);
    }
  };

  const handleInviteAdmin = async () => {
    if (!adminFirstName.trim() || !adminLastName.trim() || !adminEmail.trim() || emailError) {
      showToast('error', 'Please fill in all required fields with valid information');
      return;
    }

    if (admins.some(admin => admin.email.toLowerCase() === adminEmail.toLowerCase())) {
      setEmailError('Email already exists');
      return;
    }

    if (!userData?.schoolId) {
      showToast('error', 'School ID not found');
      return;
    }

    setIsInviting(true);

    try {
      await inviteAdmin(
        adminEmail.trim(),
        adminFirstName.trim(),
        adminLastName.trim(),
        userData.schoolId,
        adminPhone.trim() || undefined,
        invitePermissions,
        adminJoinedOn.trim() || undefined,
        adminAddress.trim() || undefined,
        inviteProfileFile ?? undefined
      );

      showToast('success', 'Invitation sent to ' + adminEmail.trim());
      setIsAddDialogOpen(false);
      resetForm();
      
      const adminUsers = await fetchAdminUsers(userData.schoolId);
      setAdmins(adminUsers);
    } catch (err) {
      const errorResponse = err as NetworkError;
      if (errorResponse?.code === 'EMAIL_BOUNCE' || errorResponse?.status === 502) {
        showToast('error', errorResponse.message ?? 'Failed to send invitation');
        return;
      }

      const errorText =
        errorResponse?.response?.message ||
        errorResponse?.response?.error ||
        errorResponse?.message ||
        '';

      if (
        errorText.includes('Already registered with different role') ||
        errorText.includes('Conflict: Already registered with different role') ||
        errorText.includes('different role')
      ) {
        showToast('error', 'Already registered with different role');
      } else if (errorResponse.message?.includes('already exists') || errorResponse.message?.includes('duplicate')) {
        setEmailError('Email already exists');
      } else {
        showToast('error', errorText || 'Failed to send invitation');
      }
    } finally {
      setIsInviting(false);
    }
  };

  const handleResendInvite = async (admin: AdminUser) => {
    setResendingAdminId(admin.id);
    try {
      await resendAdminInvite(admin.id);
      showToast('success', 'Invitation resent successfully to ' + admin.email);
    } catch (error) {
      const err = error as NetworkError;
      if (err?.code === 'EMAIL_BOUNCE' || err?.status === 502) {
        showToast('error', err.message ?? 'Failed to resend invitation');
      } else {
        console.error('Error resending invitation:', error);
        showToast('error', 'Failed to resend invitation');
      }
    } finally {
      setResendingAdminId(null);
    }
  };

  const openTapTimePinDialog = (admin: AdminUser) => {
    if (!canManageAdministratorPins || !admin.taptime_employee_id) return;
    setPinAdmin(admin);
    setTapTimePin(admin.taptime_pin || '');
  };

  const handleUpdateTapTimePin = async () => {
    if (!pinAdmin || !userData?.schoolId || isUpdatingTapTimePin) return;
    if (!/^\d{4}$/.test(tapTimePin)) {
      showToast('error', 'PIN must contain exactly 4 digits');
      return;
    }
    setIsUpdatingTapTimePin(true);
    try {
      await updateAdminTapTimePin(pinAdmin.id, userData.schoolId, tapTimePin);
      setAdmins((current) => current.map((admin) => admin.id === pinAdmin.id
        ? { ...admin, taptime_pin: tapTimePin }
        : admin));
      showToast('success', `TapTime PIN updated for ${pinAdmin.first_name} ${pinAdmin.last_name}`);
      setPinAdmin(null);
      setTapTimePin('');
    } catch (error: any) {
      showToast('error', error?.message || 'Failed to update the TapTime PIN');
    } finally {
      setIsUpdatingTapTimePin(false);
    }
  };

  const handleEditAdmin = (admin: AdminUser) => {
    setSelectedAdmin(admin);
    setAdminFirstName(admin.first_name);
    setAdminLastName(admin.last_name);
    setAdminEmail(admin.email);
    setAdminPhone(admin.phone_number || '');
    setAdminAddress(admin.address || '');
    setAdminEmpType(admin.employee_type || 'Full Time');
    setAdminJoinedOn(admin.joined_on || '');
    setEditPermissions(
      expandLegacyPermissions(admin.permissions ?? [])
        .filter(perm => isPermissionEnabled(perm, schoolFeatures))
    );
    setLocalPicUrl(admin.profile_pic_url ?? null);
    setEmailError('');
    setIsEditDialogOpen(true);
  };

  const handleAdminPicUpload = async (file: File) => {
    if (!selectedAdmin) return;
    const url = await uploadProfilePictureForUser(file, selectedAdmin.id);
    await saveProfilePicUrlForUser(selectedAdmin.id, url);
    setLocalPicUrl(url);
    setAdmins(prev => prev.map(a => a.id === selectedAdmin.id ? { ...a, profile_pic_url: url } : a));
  };

  const handleAdminPicRemove = async () => {
    if (!selectedAdmin) return;
    await saveProfilePicUrlForUser(selectedAdmin.id, null);
    setLocalPicUrl(null);
    setAdmins(prev => prev.map(a => a.id === selectedAdmin.id ? { ...a, profile_pic_url: null } : a));
  };

  const handleUpdateAdmin = async () => {
    if (!selectedAdmin || !adminFirstName.trim() || !adminLastName.trim()) return;
    setIsUpdatingAdmin(true);
    try {
      await updateAdmin(
        selectedAdmin.id,
        adminFirstName.trim(),
        adminLastName.trim(),
        adminPhone.trim() || undefined,
        editPermissions,
        adminAddress.trim() || undefined,
        adminEmpType || undefined,
        adminJoinedOn || undefined
      );

      setAdmins(admins.map(admin =>
        admin.id === selectedAdmin.id
          ? {
              ...admin,
              first_name: adminFirstName.trim(),
              last_name: adminLastName.trim(),
              phone_number: adminPhone.trim() || null,
              permissions: editPermissions,
              address: adminAddress.trim() || null,
              employee_type: adminEmpType || null,
              joined_on: adminJoinedOn || null,
            }
          : admin
      ));

      showToast('success', 'Admin updated successfully');
      setIsEditDialogOpen(false);
      setSelectedAdmin(null);
      resetForm();
    } catch (error) {
      showToast('error', 'Failed to update admin');
    } finally {
      setIsUpdatingAdmin(false);
    }
  };

  const handleOpenPermissionsModal = (admin: AdminUser, e: React.MouseEvent) => {
    e.stopPropagation();
    setPermissionsModalAdmin(admin);
    setQuickEditPermissions(
      expandLegacyPermissions(admin.permissions ?? [])
        .filter(perm => isPermissionEnabled(perm, schoolFeatures))
    );
    setIsPermissionsModalOpen(true);
  };

  const handleQuickSavePermissions = async () => {
    if (!permissionsModalAdmin) return;
    setIsSavingPermissions(true);
    try {
      await updateAdmin(
        permissionsModalAdmin.id,
        permissionsModalAdmin.first_name,
        permissionsModalAdmin.last_name,
        permissionsModalAdmin.phone_number ?? undefined,
        quickEditPermissions,
        permissionsModalAdmin.address ?? undefined,
        permissionsModalAdmin.employee_type ?? undefined,
        permissionsModalAdmin.joined_on ?? undefined
      );
      setAdmins(prev => prev.map(a =>
        a.id === permissionsModalAdmin.id ? { ...a, permissions: quickEditPermissions } : a
      ));
      showToast('success', 'Permissions updated successfully');
      setIsPermissionsModalOpen(false);
      setPermissionsModalAdmin(null);
    } catch {
      showToast('error', 'Failed to update permissions');
    } finally {
      setIsSavingPermissions(false);
    }
  };

  const handleViewAdmin = (admin: AdminUser) => {
    setSelectedAdmin(admin);
    setEmailError(''); // Clear any existing email errors
    setIsViewDialogOpen(true);
  };

  const handleDeleteAdmin = (admin: AdminUser) => {
    setAdminToDelete(admin);
    setIsDeleteDialogOpen(true);
  };

  const confirmDeleteAdmin = async () => {
    if (!adminToDelete) return;
    
    try {
      await deleteAdmin(adminToDelete.id);
      setAdmins(admins.filter(admin => admin.id !== adminToDelete.id));
      showToast('success', 'Admin deleted successfully');
      setIsDeleteDialogOpen(false);
      setAdminToDelete(null);
    } catch (error) {
      showToast('error', 'Failed to delete admin');
    }
  };

  const resetForm = () => {
    setAdminFirstName('');
    setAdminLastName('');
    setAdminEmail('');
    setAdminPhone('');
    setAdminJoinedOn('');
    setAdminAddress('');
    setAdminEmpType('Full Time');
    setEmailError('');
    setInvitePermissions([]);
    setEditPermissions([]);
    setInviteStep(1);
    setEditStep(1);
    setInviteProfileFile(null);
    if (inviteProfilePreviewUrl) URL.revokeObjectURL(inviteProfilePreviewUrl);
    setInviteProfilePreviewUrl(null);
  };

  if (isLoading && admins.length === 0) {
    return (
      
        <div className="flex items-center justify-center min-h-[400px] bg-white rounded-2xl border border-slate-100 shadow-xs mt-12 sm:mt-10 p-12  mx-auto">
          <div className="text-center animate-pulse">
            <div className="animate-spin rounded-full border-b-2 border-[#0F2D52] mx-auto mb-3 h-8 w-8"></div>
            <p className="text-slate-500 text-sm font-semibold">Loading administrator users...</p>
          </div>
        </div>
      
    );
  }

  return (
    
      <div className="container mx-auto px-2 sm:px-4  py-0 sm:pt-12  space-y-6 pb-12">
        
        {/* Page header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between my-5 gap-4 mt-16 sm:mt-4 bg-white p-6 rounded-2xl border border-slate-100 shadow-xs">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-950 tracking-tight">Admin Management</h1>
            <p className="text-xs sm:text-sm text-slate-400 font-semibold mt-0.5">
              {hasElevatedAccess ? 'Manage system administrator accounts and access' : 'View system administrator accounts'}
            </p>
          </div>
          {hasElevatedAccess && (
            <Button
              className="bg-[#0F2D52] hover:bg-[#1c477c] text-white rounded-xl shadow-sm transition-all duration-200 font-semibold px-4 h-10 flex items-center gap-2"
              size="sm"
              onClick={() => { setEmailError(''); setIsAddDialogOpen(true); }}
            >
              <Plus className="w-4 h-4 mr-1" />
              Invite Admin
            </Button>
          )}
        </div>

        {loadError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 flex items-center justify-between animate-fade-in">
            <span>{loadError}</span>
            <Button onClick={() => window.location.reload()} variant="outline" className="h-8 px-3 text-xs bg-white text-red-700 border-red-200 hover:bg-red-50 rounded-lg">
              Refresh Page
            </Button>
          </div>
        )}

        {/* Stat Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 animate-fade-in-up" style={{ animationDelay: '50ms' }}>
          <div className="h-full">
            <StatCard 
              label="Total Administrators" 
              value={totalAdmins} 
              icon={Users} 
              iconBgClass="bg-[#EFF5FB]" 
              iconColorClass="text-[#0F2D52]" 
              className="h-full border border-slate-100 hover:shadow-md transition-all duration-300 rounded-2xl shadow-xs" 
            />
          </div>
          <div className="h-full">
            <StatCard 
              label="Active Administrators" 
              value={activeAdmins} 
              icon={UserCheck} 
              iconBgClass="bg-emerald-50" 
              iconColorClass="text-emerald-600" 
              className="h-full border border-slate-100 hover:shadow-md transition-all duration-300 rounded-2xl shadow-xs" 
            />
          </div>
          <div className="h-full">
            <StatCard 
              label="Pending Invitations" 
              value={pendingAdmins} 
              icon={Clock} 
              iconBgClass="bg-amber-50" 
              iconColorClass="text-amber-600" 
              className="h-full border border-slate-100 hover:shadow-md transition-all duration-300 rounded-2xl shadow-xs" 
            />
          </div>
        </div>

        {/* Directory Card */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden hover:shadow-md transition-all duration-300 animate-fade-in-up" style={{ animationDelay: '100ms' }}>
          <div className="px-5 py-4 border-b border-slate-50 bg-slate-50/50">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Administrator Directory</h2>
                <p className="text-xs text-slate-400 mt-0.5 font-semibold">
                  Showing {filteredAdmins.length} of {totalAdmins} administrator{totalAdmins === 1 ? '' : 's'}
                </p>
              </div>
              
              {/* Segmented View Switcher */}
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
            
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className={`absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 transition-colors ${searchTerm ? 'text-[#0F2D52]' : 'text-slate-400'}`} />
                <input
                  placeholder="Search administrators by name or email…"
                  className="w-full pl-9 pr-8 h-10 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] transition-all"
                  value={searchTerm}
                  onChange={e => handleSearchChange(e.target.value)}
                />
                {searchTerm && (
                  <button
                    onClick={() => handleSearchChange('')}
                    className="absolute right-3 top-1/2 transform -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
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
                  options={ADMIN_SORT_OPTIONS}
                  labels={ADMIN_SORT_LABELS}
                  onSort={(by, order) => { setSortBy(by); setSortOrder(order); setCurrentPage(1); }}
                />
                {(searchTerm || statusFilter !== 'all') && (
                  <Button
                    variant="ghost"
                    onClick={() => {
                      handleSearchChange('');
                      handleStatusFilterChange('all');
                    }}
                    className="h-10 px-3 text-xs font-semibold text-slate-500 hover:text-slate-800 hover:bg-slate-50 rounded-xl flex items-center gap-1.5 transition-all"
                  >
                    <X className="h-3.5 w-3.5" /> Clear
                  </Button>
                )}
              </div>
            </div>
          </div>          {/* Conditional Rendering of Views */}
          {viewMode === 'card' ? (
            <MobileCardList
              className="p-4"
              loading={isLoading}
              loadingMessage="Loading administrators..."
              emptyMessage="No administrators found. Try adjusting your search or filters."
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={setCurrentPage}
              itemsPerPage={itemsPerPage}
              onPageSizeChange={setItemsPerPage}
              totalItems={sortedAdmins.length}
              gridClassName="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6"
              cards={paginatedAdmins.map((admin) => {
                return (
                  <Card key={admin.id} className="p-5 border border-slate-100 rounded-2xl bg-white shadow-xs hover:shadow-md transition-all duration-300 hover:-translate-y-1 flex flex-col justify-between cursor-pointer"
                    onClick={() => navigate(`/${schoolSlug}/admin/admin-management/${admin.id}`, { state: { admin } })}>
                    <div>
                      <div className="flex items-start justify-between mb-3 gap-2">
                        <div className="flex items-center space-x-3 min-w-0 flex-1">
                          <UserAvatar name={`${admin.first_name} ${admin.last_name}`} profilePicUrl={admin.profile_pic_url ?? null} size="sm" className="flex-shrink-0" />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="text-sm font-bold text-slate-800 block truncate">
                                {admin.first_name} {admin.last_name}
                              </span>
                              {admin.role.toLowerCase() === 'superadmin' && (
                                <Shield className="w-3.5 h-3.5 text-brand-blue flex-shrink-0" />
                              )}
                            </div>
                            <p className="text-xs text-slate-400 font-semibold mt-0.5 break-all">{admin.email}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {userData?.role?.toLowerCase() === 'superadmin' && admin.is_verified && (
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={isImpersonationLoading}
                              onClick={(e) => { e.stopPropagation(); void startImpersonation(admin.id, `${admin.first_name} ${admin.last_name}`, admin.role, schoolSlug ?? 'goddard'); }}
                              className="h-7 px-2 text-xs font-semibold text-amber-700 border-amber-200 hover:bg-amber-50 hover:text-amber-800 gap-1"
                            >
                              {isImpersonationLoading ? <RefreshCw className="h-3 w-3 animate-spin" /> : <Eye className="h-3 w-3" />}
                              View as {admin.role}
                            </Button>
                          )}
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg text-slate-400 hover:text-slate-650 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="bg-white rounded-xl border border-slate-100 shadow-xl z-50" onClick={(e) => e.stopPropagation()}>
                              <DropdownMenuItem className="cursor-pointer font-medium text-xs text-slate-700" onClick={(e) => { e.stopPropagation(); handleViewAdmin(admin); }}>
                                <Eye className="w-4 h-4 mr-2 text-slate-400" /> View Details
                              </DropdownMenuItem>
                              {hasElevatedAccess && (
                                <DropdownMenuItem className="cursor-pointer font-medium text-xs text-slate-700" onClick={(e) => { e.stopPropagation(); handleEditAdmin(admin); }}>
                                  <Edit className="w-4 h-4 mr-2 text-slate-400" /> Edit Admin
                                </DropdownMenuItem>
                              )}
                              {canManageAdministratorPins && admin.taptime_employee_id && (
                                <DropdownMenuItem className="cursor-pointer font-medium text-xs text-slate-700" onClick={(e) => { e.stopPropagation(); openTapTimePinDialog(admin); }}>
                                  <KeyRound className="w-4 h-4 mr-2 text-slate-400" /> Update TapTime PIN
                                </DropdownMenuItem>
                              )}
                              {hasElevatedAccess && !admin.is_verified && (
                                <DropdownMenuItem
                                  className="cursor-pointer font-medium text-xs text-slate-700"
                                  disabled={resendingAdminId === admin.id}
                                  onClick={(e) => { e.stopPropagation(); e.preventDefault(); handleResendInvite(admin); }}
                                >
                                  {resendingAdminId === admin.id ? (
                                    <><RefreshCw className="w-4 h-4 mr-2 text-slate-400 animate-spin" /> Resending Invite...</>
                                  ) : (
                                    <><RefreshCw className="w-4 h-4 mr-2 text-slate-400" /> Resend Invite</>
                                  )}
                                </DropdownMenuItem>
                              )}
                              {hasElevatedAccess && (
                                <DropdownMenuItem className="cursor-pointer font-medium text-xs text-red-650 focus:text-red-650 focus:bg-red-50" onClick={(e) => { e.stopPropagation(); handleDeleteAdmin(admin); }}>
                                  <Trash2 className="w-4 h-4 mr-2" /> Delete Admin
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </div>

                      <div className="flex items-center justify-between border-t border-slate-100 pt-3 mt-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs text-slate-400 font-semibold">Role:</span>
                          <span className={`inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            admin.role.toLowerCase() === 'superadmin'
                              ? 'bg-[#EFF5FB] text-[#0F2D52] border border-blue-200/50'
                              : 'bg-slate-50 text-slate-600 border border-slate-200/50'
                          }`}>
                            {admin.role.charAt(0).toUpperCase() + admin.role.slice(1)}
                          </span>
                        </div>
                      </div>
                      {isTapTimeEnabled && admin.taptime_employee_id && <div className="mt-3 flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-500">TapTime PIN</span>
                        <span className="font-mono font-bold text-[#0F2D52]">{admin.taptime_pin || '—'}</span>
                      </div>}
                      {(() => {
                        const visiblePerms = (admin.permissions ?? []).filter(perm => isPermissionEnabled(perm, schoolFeatures));
                        return visiblePerms.length > 0 ? (
                          <div className="mt-3 pt-3 border-t border-slate-100">
                            <div className="flex flex-wrap gap-1">
                              {visiblePerms.map(perm => (
                                <span key={perm} className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-blue-50 text-[#0F2D52] border border-blue-100 whitespace-nowrap">
                                  {getPermissionLabel(perm)}
                                </span>
                              ))}
                            </div>
                          </div>
                        ) : null;
                      })()}
                    </div>
                  </Card>
                );
              })}
            />
          ) : (
            <DataTable
              className="relative z-0"
              loading={isLoading}
              loadingMessage="Loading administrators..."
              emptyMessage="No administrators found. Try adjusting your search or filters."
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={sortedAdmins.length}
              itemsPerPage={itemsPerPage}
              onPageSizeChange={setItemsPerPage}
              onPageChange={setCurrentPage}
              columns={[
                { header: 'Administrator', className: 'w-1/3' },
                ...(isTapTimeEnabled ? [{ header: 'TapTime PIN', className: 'w-auto' }] : []),
                { header: 'Permissions', className: 'min-w-[180px]' },
                { header: 'Status', className: 'w-auto' },
                { header: 'Actions', className: 'w-[200px] text-center' },
              ]}
              rows={paginatedAdmins.map((admin) => {
                return (
                  <tr key={admin.id} className="border-b border-slate-50 hover:bg-[#F8FAFC] transition-colors duration-150 cursor-pointer" onClick={() => navigate(`/${schoolSlug}/admin/admin-management/${admin.id}`, { state: { admin } })}>
                    <td className="py-4 px-4">
                      <div className="flex items-center gap-3">
                        <UserAvatar name={`${admin.first_name} ${admin.last_name}`} profilePicUrl={admin.profile_pic_url ?? null} size="sm" className="flex-shrink-0" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm font-bold text-slate-900 block truncate">
                              {admin.first_name} {admin.last_name}
                            </span>
                            {admin.role.toLowerCase() === 'superadmin' && (
                              <Shield className="w-3.5 h-3.5 text-brand-blue flex-shrink-0" />
                            )}
                          </div>
                          <p className="text-xs text-slate-400 font-semibold mt-0.5 break-all">{admin.email}</p>
                        </div>
                      </div>
                    </td>
                    {isTapTimeEnabled && <td className="py-4 px-4">
                      {admin.taptime_employee_id && <span className="font-mono text-sm font-bold text-[#0F2D52]">{admin.taptime_pin || '—'}</span>}
                    </td>}
                    <td
                      className={`py-4 px-4 ${hasElevatedAccess ? 'cursor-pointer group' : ''}`}
                      onClick={hasElevatedAccess ? (e) => handleOpenPermissionsModal(admin, e) : undefined}
                      title={hasElevatedAccess ? 'Click to edit permissions' : undefined}
                    >
                      {(() => {
                        const visiblePerms = (admin.permissions ?? []).filter(perm => isPermissionEnabled(perm, schoolFeatures));
                        return visiblePerms.length > 0 ? (
                          <div className={`flex flex-wrap gap-1 ${hasElevatedAccess ? 'group-hover:opacity-80 transition-opacity' : ''}`}>
                            {visiblePerms.slice(0, 3).map(perm => (
                              <span key={perm} className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-blue-50 text-[#0F2D52] border border-blue-100 whitespace-nowrap">
                                {getPermissionLabel(perm)}
                              </span>
                            ))}
                            {visiblePerms.length > 3 && (
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-500">
                                +{visiblePerms.length - 3}
                              </span>
                            )}
                            {hasElevatedAccess && <Edit className="w-3 h-3 text-slate-300 group-hover:text-[#0F2D52] opacity-0 group-hover:opacity-100 transition-all ml-0.5 self-center" />}
                          </div>
                        ) : hasElevatedAccess ? (
                          <span className="text-xs text-slate-400 group-hover:text-[#0F2D52] transition-colors">+ Add permissions</span>
                        ) : null;
                      })()}
                    </td>
                    <td className="py-4 px-4">
                      <Badge variant={admin.is_verified ? 'success' : 'secondary'} className={admin.is_verified ? 'text-[10px] font-bold rounded-full px-2.5 py-0.5' : 'text-[10px] font-bold rounded-full px-2.5 py-0.5 bg-amber-100 text-amber-700 border border-amber-200'}>
                        {admin.is_verified ? 'Active' : 'Pending'}
                      </Badge>
                    </td>
                    <td className="py-4 px-4">
                      <div className="flex items-center gap-2 justify-end">
                        {userData?.role?.toLowerCase() === 'superadmin' && admin.is_verified && (
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={isImpersonationLoading}
                            onClick={(e) => { e.stopPropagation(); void startImpersonation(admin.id, `${admin.first_name} ${admin.last_name}`, admin.role, schoolSlug ?? 'goddard'); }}
                            className="h-7 px-2 text-xs font-semibold text-amber-700 border-amber-200 hover:bg-amber-50 hover:text-amber-800 gap-1"
                          >
                            {isImpersonationLoading ? <RefreshCw className="h-3 w-3 animate-spin" /> : <Eye className="h-3 w-3" />}
                            View as {admin.role}
                          </Button>
                        )}
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg text-slate-400 hover:text-slate-600" onClick={(e) => e.stopPropagation()}>
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="bg-white rounded-xl border border-slate-100 shadow-xl" onClick={(e) => e.stopPropagation()}>
                            <DropdownMenuItem className="cursor-pointer font-medium text-xs text-slate-700" onClick={(e) => { e.stopPropagation(); handleViewAdmin(admin); }}>
                              <Eye className="w-4 h-4 mr-2 text-slate-400" /> View Details
                            </DropdownMenuItem>
                            {hasElevatedAccess && (
                              <DropdownMenuItem className="cursor-pointer font-medium text-xs text-slate-700" onClick={(e) => { e.stopPropagation(); handleEditAdmin(admin); }}>
                                <Edit className="w-4 h-4 mr-2 text-slate-400" /> Edit Admin
                              </DropdownMenuItem>
                            )}
                            {canManageAdministratorPins && admin.taptime_employee_id && (
                              <DropdownMenuItem className="cursor-pointer font-medium text-xs text-slate-700" onClick={(e) => { e.stopPropagation(); openTapTimePinDialog(admin); }}>
                                <KeyRound className="w-4 h-4 mr-2 text-slate-400" /> Update TapTime PIN
                              </DropdownMenuItem>
                            )}
                            {hasElevatedAccess && !admin.is_verified && (
                              <DropdownMenuItem
                                className="cursor-pointer font-medium text-xs text-slate-700"
                                disabled={resendingAdminId === admin.id}
                                onClick={(e) => { e.stopPropagation(); e.preventDefault(); handleResendInvite(admin); }}
                              >
                                {resendingAdminId === admin.id ? (
                                  <><RefreshCw className="w-4 h-4 mr-2 text-slate-400 animate-spin" /> Resending...</>
                                ) : (
                                  <><RefreshCw className="w-4 h-4 mr-2 text-slate-400" /> Resend Invite</>
                                )}
                              </DropdownMenuItem>
                            )}
                            {hasElevatedAccess && isOfferLetterEnabled && !!admin.offer_status && (
                              <DropdownMenuItem className="cursor-pointer font-medium text-xs text-slate-700" onClick={(e) => { e.stopPropagation(); handleViewOfferLetter(admin); }}>
                                <FileText className="w-4 h-4 mr-2 text-slate-400" /> View Offer Letter
                              </DropdownMenuItem>
                            )}
                            {hasElevatedAccess && (
                              <DropdownMenuItem className="cursor-pointer font-medium text-xs text-red-600 focus:text-red-650 focus:bg-red-50" onClick={(e) => { e.stopPropagation(); handleDeleteAdmin(admin); }}>
                                <Trash2 className="w-4 h-4 mr-2" /> Delete Admin
                              </DropdownMenuItem>
                            )}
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

        {/* Invite Admin Dialog */}
        <Dialog open={isAddDialogOpen} onOpenChange={(open) => {
          if (!open) {
            setIsAddDialogOpen(false);
            resetForm();
          }
        }}>
          <DialogContent className="w-[95vw] max-w-2xl max-h-[90vh] rounded-2xl shadow-lg border border-slate-100 bg-white p-0 flex flex-col overflow-hidden">
            <div className="flex-1 overflow-y-auto p-6">
            <DialogHeader className="mb-4">
              <DialogTitle className="text-lg font-bold text-slate-900">Invite New Admin</DialogTitle>
              <p className="text-xs text-slate-500 font-medium">Send an email invitation to register a new administrator account.</p>
            </DialogHeader>

            {/* Step indicator */}
            <div className="mb-5">
              <div className="flex gap-1.5 mb-1.5">
                {Array.from({ length: totalInviteSteps }, (_, i) => (
                  <div key={i} className={`flex-1 h-1 rounded-full ${inviteStep > i ? 'bg-[#0F2D52]' : 'bg-slate-200'}`} />
                ))}
              </div>
              <p className="text-xs text-slate-500">
                Step {inviteStep} of {totalInviteSteps} — {inviteStep === 1 ? 'Basic Info' : 'Permissions'}
              </p>
            </div>

            {inviteStep === 1 && (
              <>
              <div className="flex flex-col items-center gap-1 mb-3">
                <div className="w-16 h-16 rounded-full overflow-hidden cursor-pointer" onClick={() => invitePhotoInputRef.current?.click()}>
                  {inviteProfilePreviewUrl
                    ? <img src={inviteProfilePreviewUrl} className="w-full h-full object-cover" />
                    : <UserAvatar name={`${adminFirstName} ${adminLastName}`} profilePicUrl={null} size="xl" />}
                </div>
                <button type="button" className="text-sm font-medium text-emerald-600 hover:text-emerald-700" onClick={() => invitePhotoInputRef.current?.click()}>
                  {inviteProfileFile ? 'Change photo' : 'Add photo (optional)'}
                </button>
                <input ref={invitePhotoInputRef} type="file" accept="image/*" className="hidden" onChange={(e: ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; if (!f) return; setInviteProfileFile(f); if (inviteProfilePreviewUrl) URL.revokeObjectURL(inviteProfilePreviewUrl); setInviteProfilePreviewUrl(URL.createObjectURL(f)); }} />
              </div>
              <div className="grid grid-cols-2 gap-4 py-2">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-black mb-1.5">First Name *</label>
                  <Input
                    value={adminFirstName}
                    onChange={(e) => setAdminFirstName(e.target.value)}
                    placeholder="Enter first name"
                    required
                    className="w-full h-10 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] transition-all bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-black mb-1.5">Last Name *</label>
                  <Input
                    value={adminLastName}
                    onChange={(e) => setAdminLastName(e.target.value)}
                    placeholder="Enter last name"
                    required
                    className="w-full h-10 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] transition-all bg-white"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-black mb-1.5">Email Address *</label>
                  <Input
                    type="email"
                    value={adminEmail}
                    onChange={handleEmailChange}
                    placeholder="Enter admin email"
                    required
                    className={`w-full h-10 rounded-xl border text-sm focus:outline-none focus:ring-2 transition-all bg-white ${
                      emailError
                        ? 'border-red-400 focus:ring-red-100 focus:border-red-500'
                        : 'border-slate-200 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52]'
                    }`}
                  />
                  {emailError && <p className="text-red-500 text-xs mt-1 font-semibold">{emailError}</p>}
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-black mb-1.5">Phone Number *</label>
                  <Input
                    type="tel"
                    value={adminPhone}
                    onChange={(e) => setAdminPhone(e.target.value.replace(/[^0-9\s()+\-]/g, ''))}
                    placeholder="Enter phone number"
                    className="w-full h-10 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] transition-all bg-white"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-black mb-1.5">Address</label>
                  <Input
                    value={adminAddress}
                    onChange={(e) => setAdminAddress(e.target.value)}
                    placeholder="Enter address"
                    className="w-full h-10 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] transition-all bg-white"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-black mb-1.5">Joined On *</label>
                  <Input
                    type="date"
                    value={adminJoinedOn}
                    onChange={(e) => setAdminJoinedOn(e.target.value)}
                    className="w-full h-10 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] transition-all bg-white"
                  />
                </div>
              </div>
              </>
            )}

            {inviteStep === 2 && (
              <div className="py-2 space-y-3">
                <p className="text-xs text-slate-500">Select the tabs this admin can access. Only features enabled for your school are shown.</p>
                {PERMISSION_GROUPS.map(group => {
                  const visiblePerms = group.permissions.filter(p =>
                    p.featureKey === null || !!schoolFeatures[p.featureKey as keyof typeof schoolFeatures]
                  );
                  const sectionEnabled = group.sectionFeatureKey === null
                    ? visiblePerms.length > 0
                    : !!schoolFeatures[group.sectionFeatureKey as keyof typeof schoolFeatures] && visiblePerms.length > 0;
                  if (!sectionEnabled) return null;
                  const allChecked = visiblePerms.length > 0 && visiblePerms.every(p => invitePermissions.includes(p.key));
                  const someChecked = visiblePerms.some(p => invitePermissions.includes(p.key));
                  return (
                    <div key={group.id} className="border border-slate-200 rounded-xl overflow-hidden">
                      <div className="flex items-center justify-between bg-slate-50 px-3 py-2.5 border-b border-slate-200">
                        <span className="text-xs font-bold text-slate-700">{group.label}</span>
                        <label className="flex items-center gap-1.5 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            ref={(el) => { if (el) el.indeterminate = someChecked && !allChecked; }}
                            checked={allChecked}
                            onChange={(e) => {
                              const keys = visiblePerms.map(p => p.key);
                              setInvitePermissions(prev =>
                                e.target.checked
                                  ? [...new Set([...prev, ...keys])]
                                  : prev.filter(p => !keys.includes(p))
                              );
                            }}
                            className="h-3.5 w-3.5 rounded border-slate-300 accent-[#0F2D52]"
                          />
                          <span className="text-xs text-slate-500">All</span>
                        </label>
                      </div>
                      <div className="p-3 grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {visiblePerms.map(perm => (
                          <label key={perm.key} className="flex items-center gap-2 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={invitePermissions.includes(perm.key)}
                              onChange={(e) => setInvitePermissions(prev =>
                                e.target.checked ? [...prev, perm.key] : prev.filter(p => p !== perm.key)
                              )}
                              className="h-3.5 w-3.5 rounded border-slate-300 accent-[#0F2D52]"
                            />
                            <span className="text-sm text-slate-700">{perm.label}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            </div>
            <DialogFooter className="px-6 pb-6 flex flex-col sm:flex-row gap-2 sm:gap-3 border-t border-slate-100 pt-4 flex-shrink-0">
              {inviteStep === 1 && (
                <>
                  <Button
                    variant="outline"
                    onClick={() => setIsAddDialogOpen(false)}
                    className="w-full sm:w-auto h-10 text-sm rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-800 transition-all duration-200 font-medium"
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={() => setInviteStep(2)}
                    disabled={!isFormValid}
                    className="w-full sm:w-auto h-10 text-sm rounded-xl bg-[#0F2D52] hover:bg-[#1c477c] text-white transition-all duration-200 font-semibold disabled:opacity-50"
                  >
                    Next: Permissions →
                  </Button>
                </>
              )}
              {inviteStep === 2 && (
                <>
                  <Button
                    variant="outline"
                    onClick={() => setInviteStep(1)}
                    className="w-full sm:w-auto h-10 text-sm rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-800 transition-all duration-200 font-medium"
                  >
                    ← Back
                  </Button>
                  <Button
                    onClick={handleInviteAdmin}
                    disabled={isInviting}
                    className="w-full sm:w-auto h-10 text-sm rounded-xl bg-[#0F2D52] hover:bg-[#1c477c] text-white transition-all duration-200 font-semibold disabled:opacity-50 flex items-center justify-center gap-1.5"
                  >
                    {isInviting ? 'Sending...' : 'Send Invite'}
                  </Button>
                </>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Edit Admin Dialog */}
        <Dialog open={isEditDialogOpen} onOpenChange={(open) => {
          if (!open) {
            setIsEditDialogOpen(false);
            setSelectedAdmin(null);
            resetForm();
          }
        }}>
          <DialogContent className="w-[95vw] max-w-2xl max-h-[90vh] rounded-2xl shadow-lg border border-slate-100 bg-white p-0 flex flex-col overflow-hidden">
            <div className="p-6 pb-2">
            <DialogHeader className="mb-4">
              <div className="w-10 h-10 rounded-xl bg-[#EFF5FB] text-[#0F2D52] flex items-center justify-center mb-3">
                <Edit className="w-5 h-5" />
              </div>
              <DialogTitle className="text-lg font-bold text-slate-900">Edit Admin Details</DialogTitle>
              <p className="text-xs text-slate-500 font-medium">Update the name or contact information for this administrator.</p>
            </DialogHeader>

            {/* Step indicator */}
            <div className="mb-4">
              <div className="flex gap-1.5 mb-1.5">
                {Array.from({ length: totalEditSteps }, (_, i) => (
                  <div key={i} className={`flex-1 h-1 rounded-full ${editStep > i ? 'bg-[#0F2D52]' : 'bg-slate-200'}`} />
                ))}
              </div>
              <p className="text-xs text-slate-500">
                Step {editStep} of {totalEditSteps} — {editStep === 1 ? 'Basic Info' : 'Permissions'}
              </p>
            </div>

            {editStep === 1 && (
              <div className="flex flex-col items-center gap-2 mb-2">
                <ProfileAvatarEditor
                  name={`${adminFirstName} ${adminLastName}`}
                  profilePicUrl={localPicUrl}
                  onUpload={handleAdminPicUpload}
                  onRemove={handleAdminPicRemove}
                />
              </div>
            )}
            </div>

            <div className="flex-1 overflow-y-auto px-6 pb-6">
            {editStep === 1 && (
              <div className="grid grid-cols-2 gap-4 py-2">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-black mb-1.5">First Name *</label>
                  <Input
                    value={adminFirstName}
                    onChange={(e) => setAdminFirstName(e.target.value)}
                    placeholder="Enter first name"
                    className="w-full h-10 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] transition-all bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-black mb-1.5">Last Name *</label>
                  <Input
                    value={adminLastName}
                    onChange={(e) => setAdminLastName(e.target.value)}
                    placeholder="Enter last name"
                    className="w-full h-10 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] transition-all bg-white"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">Email (Cannot edit)</label>
                  <Input
                    type="email"
                    value={adminEmail}
                    disabled
                    className="w-full h-10 rounded-xl border border-slate-100 text-sm bg-slate-50 text-slate-400 cursor-not-allowed"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-black mb-1.5">Phone Number *</label>
                  <Input
                    type="tel"
                    value={adminPhone}
                    onChange={(e) => setAdminPhone(e.target.value.replace(/[^0-9\s()+\-]/g, ''))}
                    placeholder="Enter phone number"
                    className="w-full h-10 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] transition-all bg-white"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-black mb-1.5">Address</label>
                  <Input
                    value={adminAddress}
                    onChange={(e) => setAdminAddress(e.target.value)}
                    placeholder="Enter address"
                    className="w-full h-10 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] transition-all bg-white"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-black mb-1.5">Joined On *</label>
                  <Input
                    type="date"
                    value={adminJoinedOn}
                    onChange={(e) => setAdminJoinedOn(e.target.value)}
                    className="w-full h-10 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] transition-all bg-white"
                  />
                </div>
              </div>
            )}

            {editStep === 2 && (
              <div className="py-2 space-y-3">
                <p className="text-xs text-slate-500">Select the tabs this admin can access. Only features enabled for your school are shown.</p>
                {PERMISSION_GROUPS.map(group => {
                  const visiblePerms = group.permissions.filter(p =>
                    p.featureKey === null || !!schoolFeatures[p.featureKey as keyof typeof schoolFeatures]
                  );
                  const sectionEnabled = group.sectionFeatureKey === null
                    ? visiblePerms.length > 0
                    : !!schoolFeatures[group.sectionFeatureKey as keyof typeof schoolFeatures] && visiblePerms.length > 0;
                  if (!sectionEnabled) return null;
                  const allChecked = visiblePerms.length > 0 && visiblePerms.every(p => editPermissions.includes(p.key));
                  const someChecked = visiblePerms.some(p => editPermissions.includes(p.key));
                  return (
                    <div key={group.id} className="border border-slate-200 rounded-xl overflow-hidden">
                      <div className="flex items-center justify-between bg-slate-50 px-3 py-2.5 border-b border-slate-200">
                        <span className="text-xs font-bold text-slate-700">{group.label}</span>
                        <label className="flex items-center gap-1.5 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            ref={(el) => { if (el) el.indeterminate = someChecked && !allChecked; }}
                            checked={allChecked}
                            onChange={(e) => {
                              const keys = visiblePerms.map(p => p.key);
                              setEditPermissions(prev =>
                                e.target.checked
                                  ? [...new Set([...prev, ...keys])]
                                  : prev.filter(p => !keys.includes(p))
                              );
                            }}
                            className="h-3.5 w-3.5 rounded border-slate-300 accent-[#0F2D52]"
                          />
                          <span className="text-xs text-slate-500">All</span>
                        </label>
                      </div>
                      <div className="p-3 grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {visiblePerms.map(perm => (
                          <label key={perm.key} className="flex items-center gap-2 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={editPermissions.includes(perm.key)}
                              onChange={(e) => setEditPermissions(prev =>
                                e.target.checked ? [...prev, perm.key] : prev.filter(p => p !== perm.key)
                              )}
                              className="h-3.5 w-3.5 rounded border-slate-300 accent-[#0F2D52]"
                            />
                            <span className="text-sm text-slate-700">{perm.label}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            </div>
            <DialogFooter className="px-6 pb-6 flex flex-col sm:flex-row gap-2 sm:gap-3 border-t border-slate-100 pt-4 flex-shrink-0">
              {editStep === 1 && (
                <>
                  <Button
                    variant="outline"
                    onClick={() => setIsEditDialogOpen(false)}
                    className="w-full sm:w-auto h-10 text-sm rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-800 transition-all duration-200 font-medium"
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={() => setEditStep(2)}
                    disabled={!adminFirstName.trim() || !adminLastName.trim()}
                    className="w-full sm:w-auto h-10 text-sm rounded-xl bg-[#0F2D52] hover:bg-[#1c477c] text-white transition-all duration-200 font-semibold disabled:opacity-50"
                  >
                    Next: Permissions →
                  </Button>
                </>
              )}
              {editStep === 2 && (
                <>
                  <Button
                    variant="outline"
                    onClick={() => setEditStep(1)}
                    className="w-full sm:w-auto h-10 text-sm rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-800 transition-all duration-200 font-medium"
                  >
                    ← Back
                  </Button>
                  <Button
                    onClick={handleUpdateAdmin}
                    disabled={isUpdatingAdmin}
                    className="w-full sm:w-auto h-10 text-sm rounded-xl bg-[#0F2D52] hover:bg-[#1c477c] text-white transition-all duration-200 font-semibold flex items-center justify-center disabled:opacity-50"
                  >
                    {isUpdatingAdmin ? 'Updating...' : 'Update Admin'}
                  </Button>
                </>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {isTapTimeEnabled && <Dialog open={!!pinAdmin} onOpenChange={(open) => {
          if (!open && !isUpdatingTapTimePin) {
            setPinAdmin(null);
            setTapTimePin('');
          }
        }}>
          <DialogContent className="w-[95vw] max-w-md rounded-2xl border border-slate-100 bg-white p-6 shadow-lg">
            <DialogHeader className="mb-2">
              <DialogTitle className="flex items-center gap-2 text-lg font-bold text-slate-900">
                <KeyRound className="h-5 w-5 text-[#0F2D52]" /> Update TapTime PIN
              </DialogTitle>
            </DialogHeader>
            <p className="text-sm text-slate-500">Update the TapTime PIN for <span className="font-semibold text-slate-700">{pinAdmin?.first_name} {pinAdmin?.last_name}</span>. TapTime validates and stores this PIN.</p>
            <div className="mt-5 space-y-2">
              <label className="block text-xs font-bold uppercase text-slate-500">PIN</label>
              <Input
                value={tapTimePin}
                inputMode="numeric"
                maxLength={4}
                autoFocus
                onChange={(event) => setTapTimePin(event.target.value.replace(/\D/g, ''))}
                placeholder="4 digits"
                className="h-11 rounded-xl font-mono text-base tracking-widest"
              />
              <p className="text-xs text-slate-400">The PIN must be unique within this TapTime company.</p>
            </div>
            <DialogFooter className="mt-6">
              <Button variant="outline" disabled={isUpdatingTapTimePin} onClick={() => { setPinAdmin(null); setTapTimePin(''); }}>Cancel</Button>
              <Button onClick={() => void handleUpdateTapTimePin()} disabled={isUpdatingTapTimePin || !/^\d{4}$/.test(tapTimePin)} className="bg-[#0F2D52] text-white hover:bg-[#1c477c]">
                {isUpdatingTapTimePin ? 'Updating...' : 'Update PIN'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>}

        {/* Quick Permissions Edit Modal */}
        <Dialog open={isPermissionsModalOpen} onOpenChange={(open) => {
          if (!open) { setIsPermissionsModalOpen(false); setPermissionsModalAdmin(null); }
        }}>
          <DialogContent className="w-[95vw] max-w-lg max-h-[85vh] rounded-2xl shadow-lg border border-slate-100 bg-white p-0 flex flex-col overflow-hidden">
            <div className="flex-1 overflow-y-auto p-6">
              <DialogHeader className="mb-4">
                <DialogTitle className="text-lg font-bold text-slate-900">Edit Permissions</DialogTitle>
                {permissionsModalAdmin && (
                  <p className="text-xs text-slate-500 font-medium">
                    {permissionsModalAdmin.first_name} {permissionsModalAdmin.last_name} · {permissionsModalAdmin.email}
                  </p>
                )}
              </DialogHeader>
              <p className="text-xs text-slate-500 mb-3">Select the tabs this admin can access. Only features enabled for your school are shown.</p>
              <div className="space-y-3">
                {PERMISSION_GROUPS.map(group => {
                  const visiblePerms = group.permissions.filter(p =>
                    p.featureKey === null || !!schoolFeatures[p.featureKey as keyof typeof schoolFeatures]
                  );
                  const sectionEnabled = group.sectionFeatureKey === null
                    ? visiblePerms.length > 0
                    : !!schoolFeatures[group.sectionFeatureKey as keyof typeof schoolFeatures] && visiblePerms.length > 0;
                  if (!sectionEnabled) return null;
                  const allChecked = visiblePerms.length > 0 && visiblePerms.every(p => quickEditPermissions.includes(p.key));
                  const someChecked = visiblePerms.some(p => quickEditPermissions.includes(p.key));
                  return (
                    <div key={group.id} className="border border-slate-200 rounded-xl overflow-hidden">
                      <div className="flex items-center justify-between bg-slate-50 px-3 py-2.5 border-b border-slate-200">
                        <span className="text-xs font-bold text-slate-700">{group.label}</span>
                        <label className="flex items-center gap-1.5 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            ref={(el) => { if (el) el.indeterminate = someChecked && !allChecked; }}
                            checked={allChecked}
                            onChange={(e) => {
                              const keys = visiblePerms.map(p => p.key);
                              setQuickEditPermissions(prev =>
                                e.target.checked ? [...new Set([...prev, ...keys])] : prev.filter(p => !keys.includes(p))
                              );
                            }}
                            className="h-3.5 w-3.5 rounded border-slate-300 accent-[#0F2D52]"
                          />
                          <span className="text-xs text-slate-500">All</span>
                        </label>
                      </div>
                      <div className="p-3 grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {visiblePerms.map(perm => (
                          <label key={perm.key} className="flex items-center gap-2 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={quickEditPermissions.includes(perm.key)}
                              onChange={(e) => setQuickEditPermissions(prev =>
                                e.target.checked ? [...prev, perm.key] : prev.filter(p => p !== perm.key)
                              )}
                              className="h-3.5 w-3.5 rounded border-slate-300 accent-[#0F2D52]"
                            />
                            <span className="text-sm text-slate-700">{perm.label}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            <DialogFooter className="px-6 pb-6 flex flex-col sm:flex-row gap-2 sm:gap-3 border-t border-slate-100 pt-4 flex-shrink-0">
              <Button
                variant="outline"
                onClick={() => { setIsPermissionsModalOpen(false); setPermissionsModalAdmin(null); }}
                className="w-full sm:w-auto h-10 text-sm rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 font-medium"
              >
                Cancel
              </Button>
              <Button
                onClick={handleQuickSavePermissions}
                disabled={isSavingPermissions}
                className="w-full sm:w-auto h-10 text-sm rounded-xl bg-[#0F2D52] hover:bg-[#1c477c] text-white font-semibold disabled:opacity-50"
              >
                {isSavingPermissions ? 'Saving...' : 'Save Permissions'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* View Admin Details Dialog */}
        <Dialog open={isViewDialogOpen} onOpenChange={(open) => {
          if (!open) {
            setIsViewDialogOpen(false);
            setSelectedAdmin(null);
          }
        }}>
          <DialogContent className="w-[95vw] max-w-md max-h-[90vh] overflow-y-auto no-scrollbar rounded-2xl shadow-lg border border-slate-100 bg-white p-6">
            <DialogHeader className="mb-4">
              <div className="w-10 h-10 rounded-xl bg-[#EFF5FB] text-[#0F2D52] flex items-center justify-center mb-3">
                <Eye className="w-5 h-5" />
              </div>
              <DialogTitle className="text-lg font-bold text-slate-900">Admin Details</DialogTitle>
              <p className="text-xs text-slate-500 font-medium">Comprehensive information about the administrator user.</p>
            </DialogHeader>
            {selectedAdmin && (
              <div className="space-y-5 py-2">
                <div className="flex items-center space-x-4 p-3 bg-slate-50/50 border border-slate-100 rounded-xl">
                  <UserAvatar name={`${selectedAdmin.first_name} ${selectedAdmin.last_name}`} profilePicUrl={selectedAdmin.profile_pic_url ?? null} size="lg" />
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-slate-900 truncate">{selectedAdmin.first_name} {selectedAdmin.last_name}</h3>
                    <p className="text-xs text-slate-400 font-semibold break-all">{selectedAdmin.email}</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4 border-t border-slate-50 pt-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">Status</label>
                    <Badge variant={selectedAdmin.is_verified ? 'success' : 'secondary'} className={selectedAdmin.is_verified ? 'text-[10px] font-bold rounded-full px-2 py-0.5' : 'text-[10px] font-bold rounded-full px-2 py-0.5 bg-amber-100 text-amber-700 border border-amber-200'}>
                      {selectedAdmin.is_verified ? 'Approved' : 'Pending'}
                    </Badge>
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">Role</label>
                    <p className="text-sm font-bold text-slate-800">{selectedAdmin.role.charAt(0).toUpperCase() + selectedAdmin.role.slice(1)}</p>
                  </div>
                </div>
              </div>
            )}
            <DialogFooter className="mt-6">
              <Button 
                variant="outline" 
                onClick={() => setIsViewDialogOpen(false)} 
                className="w-full sm:w-auto h-10 text-sm rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-800 transition-all duration-200 font-medium"
              >
                Close
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation Dialog */}
        <Dialog open={isDeleteDialogOpen} onOpenChange={(open) => {
          if (!open) {
            setIsDeleteDialogOpen(false);
            setAdminToDelete(null);
          }
        }}>
          <DialogContent className="w-[95vw] max-w-md max-h-[90vh] overflow-y-auto no-scrollbar rounded-2xl shadow-lg border border-slate-100 bg-white p-6">
            <DialogHeader className="mb-4">
              <div className="w-10 h-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center mb-3">
                <Trash2 className="w-5 h-5" />
              </div>
              <DialogTitle className="text-lg font-bold text-slate-900">Delete Administrator</DialogTitle>
              <p className="text-xs text-slate-500 font-medium">Removing this administrator will revoke their access to the system immediately.</p>
            </DialogHeader>
            <div className="py-2">
              <p className="text-sm text-slate-600 leading-relaxed font-medium">
                Are you absolutely sure you want to delete <strong className="text-slate-900 font-extrabold">{adminToDelete?.first_name} {adminToDelete?.last_name}</strong>? This action is permanent and cannot be undone.
              </p>
            </div>
            <DialogFooter className="mt-6 flex flex-col sm:flex-row gap-2 sm:gap-3">
              <Button 
                variant="outline" 
                onClick={() => setIsDeleteDialogOpen(false)} 
                className="w-full sm:w-auto h-10 text-sm rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-800 transition-all duration-200 font-medium"
              >
                Cancel
              </Button>
              <Button 
                variant="destructive" 
                onClick={confirmDeleteAdmin} 
                className="w-full sm:w-auto h-10 text-sm rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold transition-all duration-200"
              >
                Delete Admin
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <OfferLetterDetailDialog
          open={isOfferDetailOpen}
          onOpenChange={(open) => {
            setIsOfferDetailOpen(open);
            if (!open) setOfferDetail(null);
          }}
          offer={offerDetail}
          isLoading={isOfferDetailLoading}
          schoolId={userData?.schoolId ?? ''}
          offerLetterFields={offerLetterFields}
          onUpdated={async (updated) => {
            setOfferDetail(updated);
            if (userData?.schoolId) {
              const data = await fetchAdminUsers(userData.schoolId);
              setAdmins(data);
            }
          }}
        />
      </div>
    
  );
}
