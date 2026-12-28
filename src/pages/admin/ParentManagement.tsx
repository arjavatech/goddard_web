import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { AsyncButton } from '../../components/ui/async-button';
import { Plus, Search, Mail, UserCircle, Eye, MoreHorizontal, CheckCircle, XCircle, Users, Clock, RefreshCw, UserCheck, Download, GraduationCap, LayoutGrid, List, ArrowUp, ArrowDown, Pencil, ChevronLeft, UserPlus, X } from 'lucide-react';
import { Input } from '../../components/ui/input';
import { Badge } from '../../components/ui/badge';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../../components/ui/dropdown-menu';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../../components/ui/dialog';
import { Link } from 'react-router-dom';
import { useToast } from '../../contexts/ToastContext';
import { useUserContext } from '../../contexts/UserContext';
import { useImpersonation } from '../../contexts/ImpersonationContext';
import { usePagination } from '../../hooks/usePagination';
import { usePageSize } from '../../hooks/usePageSize';
import { DataGrid, ColumnDef } from '../../components/ui/data-grid';

import { StatCard } from '../../components/ui/stat-card';
import { SortDropdown, sortItems } from '../../components/ui/sort-dropdown';
import { UserAvatar } from '../../components/ui/UserAvatar';
import { uploadProfilePictureForUser, saveProfilePicUrlForUser } from '../../services/api/upload';
import { PageLoader } from '../../components/ui/page-loader';

import { fetchParentDetails, fetchClassrooms, inviteParent, addChild, resendParentConfirmation, deactivateParent, activateParent, updateParent } from '../../services/api/admin';
import { validateEmail } from '../../lib/emailValidation';
import { Tabs, TabsList, TabsTrigger } from '../../components/ui/tabs';
import { InviteParentModal } from '../../components/admin/InviteParentModal';
type ParentStatus = 'Active' | 'Archive';
type SignupStatus = 'Signed' | 'Not Signed';
interface Child {
  id: string;
  firstName: string;
  lastName: string;
  dob: string;
  childStatus?: string;
  classroom: {
    id: string;
    name: string;
  };
  secondaryParent?: { id: string; name: string; email: string } | null;
}
interface Parent {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  children: Child[];
  status: ParentStatus;
  signupStatus: SignupStatus;
  phoneNumber?: string | null;
  address?: string | null;
  relationType?: string | null;
  profilePicUrl?: string | null;
}
const friendlyNameFromEmail = (email: string): {
  first: string;
  last: string;
} => {
  const local = email.split('@')[0] ?? 'guardian';
  const parts = local.replace(/[._]/g, ' ').split(' ').filter(Boolean);
  const first = parts[0] ? parts[0][0].toUpperCase() + parts[0].slice(1) : 'Guardian';
  const last = parts.slice(1).map(part => part[0].toUpperCase() + part.slice(1)).join(' ') || 'Family';
  return {
    first,
    last
  };
};
export function ParentManagement() {
  const [parents, setParents] = useState<Parent[]>([]);
  const [classrooms, setClassrooms] = useState<{
    id: string;
    name: string;
  }[]>([]);
  const [classroomsLoaded, setClassroomsLoaded] = useState(false);

  const loadClassroomsIfNeeded = async () => {
    if (classroomsLoaded || !schoolId) return;
    try {
      const classroomData = await fetchClassrooms(schoolId);
      if (classroomData.length > 0) {
        setClassrooms(classroomData.map(c => ({ id: c.id, name: c.name })));
      }
      setClassroomsLoaded(true);
    } catch (err) {
      console.warn('Failed to prefetch classrooms:', err);
    }
  };
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [signupFilter, setSignupFilter] = useState<string>('all');
  const [isInviteDialogOpen, setIsInviteDialogOpen] = useState(false);
  const [isAddChildDialogOpen, setIsAddChildDialogOpen] = useState(false);
  const [selectedParent, setSelectedParent] = useState<Parent | null>(null);
  const [parentFirstName, setParentFirstName] = useState('');
  const [parentLastName, setParentLastName] = useState('');
  const [parentEmail, setParentEmail] = useState('');
  const [parentPhoneNumber, setParentPhoneNumber] = useState('');
  const [parentAddress, setParentAddress] = useState('');
  const [secondaryParentFirstName, setSecondaryParentFirstName] = useState('');
  const [secondaryParentLastName, setSecondaryParentLastName] = useState('');
  const [secondaryParentEmail, setSecondaryParentEmail] = useState('');
  const [secondaryParentPhoneNumber, setSecondaryParentPhoneNumber] = useState('');
  const [primaryRelationType, setPrimaryRelationType] = useState('');
  const [secondaryRelationType, setSecondaryRelationType] = useState('');
  const [childFirstName, setChildFirstName] = useState('');
  const [childLastName, setChildLastName] = useState('');
  const [childDob, setChildDob] = useState('');
  const [childGender, setChildGender] = useState('');
  const [childClassroom, setChildClassroom] = useState('');
  const [newChildFirstName, setNewChildFirstName] = useState('');
  const [newChildLastName, setNewChildLastName] = useState('');
  const [newChildDob, setNewChildDob] = useState('');
  const [newChildGender, setNewChildGender] = useState('');
  const [newChildClassroom, setNewChildClassroom] = useState('');
  const [addChildStep, setAddChildStep] = useState<1 | 2>(1);
  const [secMode, setSecMode] = useState<'select' | 'new' | 'skip'>('select');
  const [secSelectedParent, setSecSelectedParent] = useState<{ id: string; name: string; email: string } | null>(null);
  const [secEmail, setSecEmail] = useState('');
  const [secFirstName, setSecFirstName] = useState('');
  const [secLastName, setSecLastName] = useState('');
  const [secPhone, setSecPhone] = useState('');
  const [secRelationType, setSecRelationType] = useState('');
  const [secEmailError, setSecEmailError] = useState('');
  const [expandedParents, setExpandedParents] = useState<Record<string, boolean>>({});
  const toggleParentExpanded = (parentId: string) => {
    setExpandedParents(prev => ({ ...prev, [parentId]: !prev[parentId] }));
  };
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'card' | 'table'>(() => (localStorage.getItem('parentViewMode') as 'card' | 'table') || 'table');
  const handleViewModeChange = (mode: 'card' | 'table') => { setViewMode(mode); localStorage.setItem('parentViewMode', mode); };
  const [itemsPerPage, setItemsPerPage] = usePageSize('parent', 10);
  

  const [parentToDeactivate, setParentToDeactivate] = useState<Parent | null>(null);
  const [resendingParentId, setResendingParentId] = useState<string | null>(null);
  const [deactivatingParentId, setDeactivatingParentId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('active');
  const [deactivatedParents, setDeactivatedParents] = useState<Parent[]>([]);
  const [parentToActivate, setParentToActivate] = useState<Parent | null>(null);
  const [activatingParentId, setActivatingParentId] = useState<string | null>(null);
  const [editingParent, setEditingParent] = useState<Parent | null>(null);
  const [editFirstName, setEditFirstName] = useState('');
  const [editLastName, setEditLastName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editRelationType, setEditRelationType] = useState('');
  const [isSavingParent, setIsSavingParent] = useState(false);
  const [localPicUrl, setLocalPicUrl] = useState<string | null>(null);
  const [uploadingPic, setUploadingPic] = useState(false);
  const picFileInputRef = useRef<HTMLInputElement>(null);
  const { showToast } = useToast();
  const { userData, schoolSubdomain } = useUserContext();
  const { startImpersonation, isLoading } = useImpersonation();

  const schoolId = localStorage.getItem('schoolId') ?? '';

  const mapParentDetails = useCallback((detail: any): Parent => {
    // console.log('Mapping parent detail:', {
    //   parentId: detail.parentId,
    //   parent_id: detail.parent_id,
    //   email: detail.email,
    //   originalDetail: detail
    // });

    const parentId = detail.parentId || detail.parent_id || '';
    if (!parentId) {
      console.warn('No parent ID found in detail:', detail);
    }

    const firstName = detail.firstName || friendlyNameFromEmail(detail.email).first;
    const lastName = detail.lastName || friendlyNameFromEmail(detail.email).last;
    const children: Child[] = detail.children?.map((child: any) => {
      const parts = child.childFullName.split(' ');
      const childFirstName = parts[0] ?? 'Unknown';
      const childLastNameParts = parts.slice(1);
      const secId = child.secondaryParentId || child.secondary_parent_id || null;
      const secFirst = child.secondaryParentFirstName || child.secondary_parent_first_name || '';
      const secLast = child.secondaryParentLastName || child.secondary_parent_last_name || '';
      const secEmail = child.secondaryParentEmail || child.secondary_parent_email || '';
      return {
        id: child.childId,
        firstName: childFirstName,
        lastName: childLastNameParts.join(' ') || 'Child',
        dob: child.childDob || '—',
        childStatus: child.childStatus || 'active',
        classroom: {
          id: child.classroomId || 'unassigned',
          name: child.classroomName || 'Unassigned'
        },
        secondaryParent: secId
          ? { id: secId, name: `${secFirst} ${secLast}`.trim(), email: secEmail }
          : null,
      };
    }) || [];
    const hasCompletedForms = detail.children?.some((child: any) => Array.isArray(child.forms) && child.forms.some((form: any) => form.status === 'completed')) || false;

    const mappedParent = {
      id: parentId,
      firstName,
      lastName,
      email: detail.email,
      children,
      status: hasCompletedForms ? 'Active' : 'Archive',
      signupStatus: detail.signedStatus === 'signed' ? 'Signed' : 'Not Signed',
      phoneNumber: detail.phoneNumber || null,
      address: detail.address || null,
      relationType: detail.relationType || null,
      profilePicUrl: detail.profilePicUrl ?? null,
    } satisfies Parent;

    // console.log('Mapped parent:', { id: mappedParent.id, email: mappedParent.email });
    return mappedParent;
  }, []);

  useEffect(() => {
    let isMounted = true;
    (async () => {
      try {
        setLoading(true);
        // const user = await fetchUserContext();
        if (!schoolId) return;

        // Fetch parent details only — classrooms are loaded lazily when modals open
        const parentDetailsResponse = await fetchParentDetails(schoolId).catch(() => ({ activeParents: [], inactiveParents: [] }));

        if (!isMounted) return;

        // Map active parents
        if (parentDetailsResponse.activeParents.length > 0) {
          const mappedActiveParents = parentDetailsResponse.activeParents.map(mapParentDetails);
          // console.log('Mapped active parents:', mappedActiveParents.map(p => ({ id: p.id, email: p.email, originalParentId: parentDetailsResponse.activeParents.find((orig: any) => orig.email === p.email)?.parentId })));
          setParents(mappedActiveParents);
        }

        // Map inactive parents
        if (parentDetailsResponse.inactiveParents.length > 0) {
          const mappedInactiveParents = parentDetailsResponse.inactiveParents.map(mapParentDetails);
          setDeactivatedParents(mappedInactiveParents);
        }
      } catch (error) {
        console.error('Failed to load parents:', error);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    })();
    return () => {
      isMounted = false;
    };
  }, []);
  // Sort functionality
  const [sortBy, setSortBy] = useState('firstName');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  const sortOptions = [
    { label: 'First Name A→Z', sortBy: 'firstName', sortOrder: 'asc' as const },
    { label: 'First Name Z→A', sortBy: 'firstName', sortOrder: 'desc' as const },
    { label: 'Last Name A→Z', sortBy: 'lastName', sortOrder: 'asc' as const },
    { label: 'Last Name Z→A', sortBy: 'lastName', sortOrder: 'desc' as const },
    { label: 'Email A→Z', sortBy: 'email', sortOrder: 'asc' as const },
    { label: 'Email Z→A', sortBy: 'email', sortOrder: 'desc' as const },
    { label: 'Children (Most)', sortBy: 'children', sortOrder: 'desc' as const },
    { label: 'Children (Least)', sortBy: 'children', sortOrder: 'asc' as const },
  ];
  const sortLabels: Record<string, string> = { firstName: 'First Name', lastName: 'Last Name', email: 'Email', children: 'Children' };

  const filteredParents = useMemo(() => {
    const currentParents = activeTab === 'active' ? parents : deactivatedParents;
    return currentParents.filter(parent => {
      const fullName = `${parent.firstName} ${parent.lastName}`.toLowerCase();
      const matchesSearch = fullName.includes(searchQuery.toLowerCase()) || parent.email.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesStatus = statusFilter === 'all' || parent.status === statusFilter;
      const matchesSignup = signupFilter === 'all' || parent.signupStatus === signupFilter;
      return matchesSearch && matchesStatus && matchesSignup;
    });
  }, [activeTab, parents, deactivatedParents, searchQuery, statusFilter, signupFilter]);

  const sortedParents = useMemo(() =>
    sortItems(filteredParents, sortBy, sortOrder, (p, key) => {
      if (key === 'firstName') return p.firstName ?? '';
      if (key === 'lastName') return p.lastName ?? '';
      if (key === 'email') return p.email;
      if (key === 'status') return p.status;
      if (key === 'children') return p.children.length;
      return p.firstName ?? '';
    }),
  [filteredParents, sortBy, sortOrder]);

  const {
    currentPage,
    totalPages,
    paginatedData: paginatedParents,
    setCurrentPage
  } = usePagination({ data: sortedParents, itemsPerPage });

  const parentColumns = useMemo<ColumnDef<Parent>[]>(() => [
    {
      id: 'name',
      header: 'Parent Name',
      className: 'w-1/4 pl-6',
      hideInCardBody: true,
      cell: (parent) => (
        <div className="flex items-center gap-3">
          <UserAvatar name={`${parent.firstName} ${parent.lastName}`} profilePicUrl={parent.profilePicUrl ?? null} size="sm" className="flex-shrink-0" />
          <div className="min-w-0">
            {parent.signupStatus === 'Signed' ? (
              <Link to={`/admin/parents/${parent.id}`} state={{ parentData: parent }} className="font-bold text-[#0F2D52] hover:underline text-sm block truncate">
                {parent.firstName} {parent.lastName}
              </Link>
            ) : (
              <span className="font-bold text-slate-400 cursor-not-allowed text-sm block truncate">
                {parent.firstName} {parent.lastName}
              </span>
            )}
          </div>
        </div>
      )
    },
    {
      id: 'contact',
      header: 'Email & Contact',
      className: 'w-auto',
      hideInCardBody: true,
      cell: (parent) => (
        <div className="text-xs font-semibold text-slate-600 space-y-0.5">
          <div className="whitespace-nowrap font-medium text-slate-900">{parent.email}</div>
          <div className="text-slate-400">{parent.phoneNumber || 'No phone number'}</div>
          {parent.address && <div className="text-slate-400 truncate max-w-[180px]">{parent.address}</div>}
        </div>
      )
    },
    {
      id: 'relation',
      header: 'Relation',
      className: 'w-[100px] text-center',
      hideInCardBody: true,
      cell: (parent) => parent.relationType ? (
        <span className={`inline-block text-[10px] px-2.5 py-0.5 rounded-full font-bold ${parent.relationType.toUpperCase() === 'FATHER' ? 'bg-emerald-50 text-emerald-700' : 'bg-pink-50 text-pink-700'}`}>
          {parent.relationType.charAt(0) + parent.relationType.slice(1).toLowerCase()}
        </span>
      ) : (
        <span className="text-slate-300 text-xs">—</span>
      )
    },
    {
      id: 'children',
      header: 'Linked Children',
      className: 'w-1/3',
      hideInCardBody: true,
      cell: (parent) => {
        const activeChildren = parent.children.filter(c => c.childStatus !== 'archive');
        return (
          <>
            {activeChildren.length === 0 ? (
              <span className="text-slate-400 text-xs italic font-medium">No children linked yet</span>
            ) : (
              <div className="flex flex-wrap gap-2 py-1 max-w-sm">
                {(expandedParents[parent.id] ? activeChildren : activeChildren.slice(0, 2)).map(child => (
                  <div
                    key={child.id}
                    className="inline-flex items-center gap-1.5 bg-[#EFF5FB]/60 border border-slate-100 hover:bg-[#EFF5FB] hover:border-slate-200 rounded-full pl-2.5 pr-3 py-1 text-xs transition-all shadow-xs duration-200 group"
                  >
                    <GraduationCap className="h-3.5 w-3.5 text-[#0F2D52]/70 group-hover:text-[#0F2D52] flex-shrink-0" />
                    <Link
                      to={`/admin/parents/${parent.id}`}
                      state={{ parentData: parent, selectedChildId: child.id }}
                      className="font-bold text-[#0F2D52]/90 group-hover:text-[#0F2D52] hover:underline truncate max-w-[110px]"
                    >
                      {child.firstName} {child.lastName}
                    </Link>
                    <span className="h-1 w-1 rounded-full bg-slate-300 group-hover:bg-slate-400 flex-shrink-0" />
                    <span className="text-[9px] uppercase tracking-wider font-extrabold text-slate-500">
                      {child.classroom.name}
                    </span>
                  </div>
                ))}
                {activeChildren.length > 2 && (
                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      toggleParentExpanded(parent.id);
                    }}
                    className="inline-flex items-center justify-center bg-slate-50 border border-slate-200 hover:bg-slate-100 rounded-full px-2.5 py-1 text-[10px] font-bold text-slate-600 transition-all duration-200 shadow-xs"
                  >
                    {expandedParents[parent.id] ? 'Show Less' : `Show More (+${activeChildren.length - 2})`}
                  </button>
                )}
              </div>
            )}
          </>
        );
      }
    },
    {
      id: 'status',
      header: 'Status',
      className: 'w-1/8 text-center',
      hideInCardBody: true,
      cell: (parent) => (
        <Badge variant={getSignupStatusBadge(parent.signupStatus)} className="inline-flex items-center justify-center text-[11px] sm:text-xs font-bold rounded-full px-3 py-1 whitespace-nowrap min-w-[100px]">
          {parent.signupStatus === 'Signed' && <CheckCircle className="h-3 w-3 mr-1" />}
          {parent.signupStatus === 'Not Signed' && <XCircle className="h-3 w-3 mr-1" />}
          {parent.signupStatus}
        </Badge>
      )
    },
    {
      id: 'actions',
      header: 'Actions',
      className: 'w-[200px] text-center',
      hideInCardBody: true,
      cell: (parent) => (
        <div className="flex items-center gap-2 justify-end">
          {userData?.role?.toLowerCase() === 'superadmin' && parent.signupStatus === 'Signed' && (
            <Button
              variant="outline"
              size="sm"
              disabled={isLoading}
              onClick={() => void startImpersonation(parent.id, `${parent.firstName} ${parent.lastName}`, 'parent', schoolSubdomain ?? 'goddard')}
              className="h-7 px-2 text-xs font-semibold text-amber-700 border-amber-200 hover:bg-amber-50 hover:text-amber-800 gap-1"
            >
              {isLoading ? <RefreshCw className="h-3 w-3 animate-spin" /> : <Eye className="h-3 w-3" />}
              View as Parent
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg text-slate-400 hover:text-slate-600">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="bg-white rounded-xl border border-slate-100 shadow-xl">
              <DropdownMenuItem asChild disabled={parent.signupStatus === 'Not Signed' || activeTab === 'deactivated'}>
                <Link to={`/admin/parents/${parent.id}`} state={{ parentData: parent }} className="cursor-pointer">
                  <Eye className="h-4 w-4 mr-2 text-slate-400" />
                  View Details
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem
                className="cursor-pointer"
                onClick={() => openEditParent(parent)}
              >
                <Pencil className="h-4 w-4 mr-2 text-slate-400" />
                Edit Details
              </DropdownMenuItem>
              <DropdownMenuItem
                className="cursor-pointer"
                disabled={parent.signupStatus === 'Not Signed' || activeTab === 'deactivated'}
                onClick={() => { setSelectedParent(parent); loadClassroomsIfNeeded(); setIsAddChildDialogOpen(true); }}
              >
                <UserCircle className="h-4 w-4 mr-2 text-slate-400" />
                Add Child
              </DropdownMenuItem>
              <DropdownMenuItem
                className="cursor-pointer"
                disabled={parent.signupStatus === 'Signed' || resendingParentId === parent.id || activeTab === 'deactivated'}
                onClick={(e) => { e.preventDefault(); handleResendConfirmation(parent.id, parent.email); }}
              >
                {resendingParentId === parent.id ? (
                  <><RefreshCw className="h-4 w-4 mr-2 animate-spin text-slate-400" />Sending...</>
                ) : (
                  <><RefreshCw className="h-4 w-4 mr-2 text-slate-400" />Resend</>
                )}
              </DropdownMenuItem>
              {activeTab === 'active' ? (
                <DropdownMenuItem
                  className="text-red-600 focus:text-red-650 cursor-pointer font-semibold"
                  onClick={() => setParentToDeactivate(parent)}
                >
                  <XCircle className="h-4 w-4 mr-2 text-red-500" />Deactivate
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem
                  className="text-emerald-600 focus:text-emerald-600 cursor-pointer font-semibold"
                  disabled={parent.signupStatus === 'Not Signed'}
                  onClick={() => setParentToActivate(parent)}
                >
                  <UserCheck className="h-4 w-4 mr-2 text-emerald-500" />Activate
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )
    }
  ], [activeTab, expandedParents, resendingParentId]);



  const [inviteFormErrors, setInviteFormErrors] = useState<{[key: string]: string}>({});
  const [isDialogClosing, setIsDialogClosing] = useState(false);

  const openEditParent = (parent: Parent) => {
    setEditingParent(parent);
    setEditFirstName(parent.firstName);
    setEditLastName(parent.lastName);
    setEditPhone(parent.phoneNumber ?? '');
    setEditAddress(parent.address ?? '');
    setEditRelationType(parent.relationType ?? '');
    setLocalPicUrl(parent.profilePicUrl ?? null);
  };

  const handleParentPicChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!editingParent || !e.target.files?.[0]) return;
    const file = e.target.files[0];
    setUploadingPic(true);
    try {
      const url = await uploadProfilePictureForUser(file, editingParent.id);
      await saveProfilePicUrlForUser(editingParent.id, url);
      setLocalPicUrl(url);
      setParents(prev => prev.map(p => p.id === editingParent.id ? { ...p, profilePicUrl: url } : p));
      setDeactivatedParents(prev => prev.map(p => p.id === editingParent.id ? { ...p, profilePicUrl: url } : p));
    } catch {
      showToast('Failed to upload photo', 'error');
    } finally {
      setUploadingPic(false);
      if (picFileInputRef.current) picFileInputRef.current.value = '';
    }
  };

  const handleParentPicDelete = async () => {
    if (!editingParent) return;
    setUploadingPic(true);
    try {
      await saveProfilePicUrlForUser(editingParent.id, null);
      setLocalPicUrl(null);
      setParents(prev => prev.map(p => p.id === editingParent.id ? { ...p, profilePicUrl: null } : p));
      setDeactivatedParents(prev => prev.map(p => p.id === editingParent.id ? { ...p, profilePicUrl: null } : p));
    } catch {
      showToast('Failed to remove photo', 'error');
    } finally {
      setUploadingPic(false);
    }
  };

  const handleSaveParent = async () => {
    if (!editingParent || !editFirstName.trim() || !editLastName.trim()) return;
    setIsSavingParent(true);
    try {
      await updateParent(editingParent.id, {
        schoolId,
        firstName: editFirstName.trim(),
        lastName: editLastName.trim(),
        phoneNumber: editPhone.trim() || undefined,
        address: editAddress.trim() || undefined,
        relationType: editRelationType || undefined,
      });
      showToast('success', 'Parent details updated');
      setEditingParent(null);
      // Refresh parent list
      const data = await fetchParentDetails(schoolId);
      setParents(data.activeParents.map(mapParentDetails));
      setDeactivatedParents(data.inactiveParents.map(mapParentDetails));
    } catch (error: any) {
      showToast('error', error.message || 'Failed to update parent');
    } finally {
      setIsSavingParent(false);
    }
  };

  const validateInviteForm = () => {
    const errors: {[key: string]: string} = {};

    const parentEmailError = validateEmail(parentEmail);
    if (parentEmailError) errors.parentEmail = parentEmailError;
    
    if (!childFirstName.trim()) errors.childFirstName = 'Child first name is required';
    if (!childLastName.trim()) errors.childLastName = 'Child last name is required';
    if (!childGender) errors.childGender = 'Child gender is required';
    if (!childClassroom) errors.childClassroom = 'Child classroom is required';

    if (secondaryParentEmail.trim()) {
      const secondaryEmailError = validateEmail(secondaryParentEmail);
      if (secondaryEmailError) errors.secondaryParentEmail = secondaryEmailError;
      
      if (!secondaryParentFirstName.trim()) {
        errors.secondaryParentFirstName = 'First name is required when email is provided';
      }
      if (!secondaryParentLastName.trim()) {
        errors.secondaryParentLastName = 'Last name is required when email is provided';
      }
    }

    setInviteFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleInviteParent = async () => {
    if (!validateInviteForm()) return;
    
    if (!schoolId) throw new Error('School context not found');
    
    try {
      // Check if primary parent email already exists
      const existingParents = await fetchParentDetails(schoolId);
      const allParents = [...existingParents.activeParents, ...existingParents.inactiveParents];
      
      const primaryEmailExists = allParents.some(p => p.email.toLowerCase() === parentEmail.toLowerCase());
      if (primaryEmailExists) {
        setInviteFormErrors(prev => ({ ...prev, parentEmail: 'Email already exists' }));
        showToast('error', 'Primary parent email already exists');
        return;
      }
      
      // Check if secondary parent email already exists (if provided)
      if (secondaryParentEmail.trim()) {
        const secondaryEmailExists = allParents.some(p => p.email.toLowerCase() === secondaryParentEmail.toLowerCase());
        if (secondaryEmailExists) {
          setInviteFormErrors(prev => ({ ...prev, secondaryParentEmail: 'Email already exists' }));
          showToast('error', 'Secondary parent email already exists');
          return;
        }
      }
      
      await inviteParent(schoolId, {
        parentFirstName,
        parentLastName,
        parentEmail,
        parentPhoneNumber: parentPhoneNumber.trim() || undefined,
        parentAddress: parentAddress.trim() || undefined,
        parentRelationType: primaryRelationType || undefined,
        childFullName: `${childFirstName} ${childLastName}`,
        childDob: childDob || undefined,
        classroomId: childClassroom,
        gender: childGender,
        secondaryParentEmail: secondaryParentEmail.trim() || undefined,
        secondaryParentFirstName: secondaryParentFirstName.trim() || undefined,
        secondaryParentLastName: secondaryParentLastName.trim() || undefined,
        secondaryParentPhoneNumber: secondaryParentPhoneNumber.trim() || undefined,
        secondaryParentRelationType: secondaryRelationType || undefined
      });
      
      // Re-fetch to get the real parent_id assigned by the DB
      const refreshed = await fetchParentDetails(schoolId).catch(() => null);
      if (refreshed) {
        setParents(refreshed.activeParents.map(mapParentDetails));
        setDeactivatedParents(refreshed.inactiveParents.map(mapParentDetails));
      }
      resetInviteForm();
      setIsInviteDialogOpen(false);
      
      showToast('success', `Invitation sent to ${parentEmail}`);
      
    } catch (error: any) {
      // Check for email bounce error - don't retry
      if (error?.code === 'EMAIL_BOUNCE' || error?.status === 502 || error?.noRetry) {
        const errorMessage = error.message || 'External service error: Email was suppressed by the mail provider. The address may have previously bounced — please ask the recipient to check with their IT or try a different address.';
        showToast('error', errorMessage);
        // Don't throw - just show error and keep dialog open for user to fix
        return;
      }
      
      // Handle specific error cases and show notification
      let errorMessage = error?.message || 'Failed to send invitation. Please try again.';

      // Check for conflict error (email already exists)
      if (error?.response?.status === 409 || error?.code === 'CONFLICT' ||
          (error?.message && error.message.includes('User with this email already exists'))) {
        errorMessage = 'Email already exists';
      }

      showToast('error', errorMessage);
      throw new Error(errorMessage);
    }
  };
  const [addChildFormErrors, setAddChildFormErrors] = useState<{[key: string]: string}>({});

  const validateAddChildForm = () => {
    const errors: {[key: string]: string} = {};
    
    if (!newChildFirstName.trim()) errors.newChildFirstName = 'Child first name is required';
    if (!newChildLastName.trim()) errors.newChildLastName = 'Child last name is required';
    if (!newChildGender) errors.newChildGender = 'Child gender is required';
    if (!newChildClassroom) errors.newChildClassroom = 'Child classroom is required';
    
    setAddChildFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleNextStep = () => {
    if (!validateAddChildForm()) return;
    setAddChildStep(2);
    // Default mode: if parent has co-parents, start in select mode; otherwise new
    const hasCoParents = getCoParents().length > 0;
    setSecMode(hasCoParents ? 'select' : 'new');
  };

  const getCoParents = (): { id: string; name: string; email: string }[] => {
    if (!selectedParent) return [];
    const allParents = [...parents, ...deactivatedParents];
    const result = [
      // Direction 1: secondary parents of this parent's own children
      ...selectedParent.children
        .filter(c => c.secondaryParent)
        .map(c => c.secondaryParent!),
      // Direction 2: primary parents of children where this parent is the secondary
      ...allParents
        .filter(p => p.id !== selectedParent.id &&
          p.children.some(c => c.secondaryParent?.id === selectedParent.id))
        .map(p => ({ id: p.id, name: `${p.firstName} ${p.lastName}`, email: p.email })),
    ];
    return result.filter((p, i, self) =>
      p.id !== selectedParent.id &&
      self.findIndex(x => x.id === p.id) === i
    );
  };

  const handleAddChild = async () => {
    if (!selectedParent) return;
    if (!schoolId) { showToast('error', 'School context not found'); return; }

    try {
      let secData: {
        secondaryParentId?: string;
        secondaryParentEmail?: string;
        secondaryParentFirstName?: string;
        secondaryParentLastName?: string;
        secondaryParentPhoneNumber?: string;
        secondaryParentRelationType?: string;
      } = {};

      if (secSelectedParent) {
        secData = { secondaryParentId: secSelectedParent.id };
      } else if (secEmail.trim()) {
        if (!secFirstName.trim() || !secLastName.trim()) {
          showToast('error', 'First and last name are required for the secondary parent');
          return;
        }
        secData = {
          secondaryParentEmail: secEmail.trim(),
          secondaryParentFirstName: secFirstName.trim(),
          secondaryParentLastName: secLastName.trim(),
          secondaryParentPhoneNumber: secPhone.trim() || undefined,
          secondaryParentRelationType: secRelationType || undefined,
        };
      }

      const result = await addChild(schoolId, '', {
        childFirstName: newChildFirstName,
        childLastName: newChildLastName,
        childDob: newChildDob,
        gender: newChildGender,
        classroomId: newChildClassroom,
        parentId: selectedParent.id,
        ...secData,
      });

      if (result.secondaryParentAlreadyExisted === true && secEmail.trim()) {
        showToast('success', `${newChildFirstName} ${newChildLastName} added — secondary parent linked (email already registered in the system)`);
      } else {
        showToast('success', `${newChildFirstName} ${newChildLastName} added successfully`);
      }

      const classroom = classrooms.find(c => c.id === newChildClassroom);
      const newChild: Child = {
        id: result.enrollmentId || Math.random().toString(36).substring(2, 9),
        firstName: newChildFirstName,
        lastName: newChildLastName,
        dob: newChildDob,
        classroom: { id: newChildClassroom, name: classroom?.name || 'Unassigned' },
        secondaryParent: result.secondaryParentId
          ? (secMode === 'select' && secSelectedParent ? secSelectedParent : null)
          : null,
      };
      setParents(prev => prev.map(p => {
        if (p.id === selectedParent.id) return { ...p, children: [...p.children, newChild] };
        if (result.secondaryParentId && p.id === result.secondaryParentId) return { ...p, children: [...p.children, newChild] };
        return p;
      }));
      setDeactivatedParents(prev => prev.map(p =>
        result.secondaryParentId && p.id === result.secondaryParentId
          ? { ...p, children: [...p.children, newChild] }
          : p
      ));
      resetAddChildForm();
      setIsAddChildDialogOpen(false);
    } catch (error: any) {
      const msg = error?.message || '';
      if (msg.toLowerCase().includes('same as the primary parent')) {
        setSecEmailError('Secondary parent email cannot be the same as the primary parent email');
      } else {
        showToast('error', msg || 'Failed to add child. Please try again.');
      }
    }
  };


  const resetInviteForm = () => {
    setParentFirstName('');
    setParentLastName('');
    setParentEmail('');
    setParentPhoneNumber('');
    setParentAddress('');
    setSecondaryParentFirstName('');
    setSecondaryParentLastName('');
    setSecondaryParentEmail('');
    setSecondaryParentPhoneNumber('');
    setPrimaryRelationType('');
    setSecondaryRelationType('');
    setChildFirstName('');
    setChildLastName('');
    setChildDob('');
    setChildGender('');
    setChildClassroom('');
    setInviteFormErrors({});
  };
  const resetAddChildForm = () => {
    setNewChildFirstName('');
    setNewChildLastName('');
    setNewChildDob('');
    setNewChildGender('');
    setNewChildClassroom('');
    setAddChildFormErrors({});
    setAddChildStep(1);
    setSecMode('select');
    setSecSelectedParent(null);
    setSecEmail('');
    setSecFirstName('');
    setSecLastName('');
    setSecPhone('');
    setSecRelationType('');
    setSecEmailError('');
  };
  const handleResendConfirmation = async (parentId: string, parentEmail: string) => {
    // console.log('Resending confirmation for parentId:', parentId);
    // console.log('Parent email:', parentEmail);
    
    // Validate parent ID format - should be a valid UUID
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    if (!parentId || !uuidRegex.test(parentId)) {
      console.error('Invalid parent ID detected:', parentId);
      showToast('error', 'Invalid parent ID. Please refresh the page and try again.');
      return;
    }
    
    // console.log('BACKEND CALL - Sending parentId to resendParentConfirmation API:', parentId);
    setResendingParentId(parentId);
    try {
      await resendParentConfirmation(parentId);
      showToast('success', `Confirmation email resent to ${parentEmail}`);
    } catch (error: any) {
      console.error('Resend confirmation error:', error);
      
      // Check for email bounce error - don't retry
      if (error?.code === 'EMAIL_BOUNCE' || error?.status === 502 || error?.noRetry) {
        const errorMessage = error.message || 'External service error: Email was suppressed by the mail provider. The address may have previously bounced — please ask the recipient to check with their IT or try a different address.';
        showToast('error', errorMessage);
        // Don't throw - just show error
        return;
      }
      
      // Check if it's a real HTTP error (status code >= 400)
      if (error?.status >= 400 || error?.response?.status >= 400) {
        let errorMessage = 'Failed to resend confirmation. Please try again.';
        
        const status = error.status || error.response?.status;
        if (status === 404) {
          errorMessage = 'Parent not found. Please refresh the page and try again.';
        } else if (status === 400 || status === 422) {
          errorMessage = 'Invalid parent ID. Please refresh the page and try again.';
        }
        
        showToast('error', errorMessage);
        throw error;
      }
      
      // If it's not a real HTTP error, assume success and show success toast
      showToast('success', `Confirmation email resent to ${parentEmail}`);
    } finally {
      setResendingParentId(null);
    }
  };
  const handleDeactivateParent = async () => {
    if (!parentToDeactivate) return;
    
    setDeactivatingParentId(parentToDeactivate.id);
    try {
      const parentName = `${parentToDeactivate.firstName} ${parentToDeactivate.lastName}`;
      await deactivateParent(parentToDeactivate.id);
      
      // Move parent from active to deactivated
      const deactivatedParent = { ...parentToDeactivate, status: 'Archive' as ParentStatus };
      setParents(parents.filter(p => p.id !== parentToDeactivate.id));
      setDeactivatedParents([...deactivatedParents, deactivatedParent]);
      setParentToDeactivate(null);
      showToast('success', `${parentName} deactivated`);
    } catch (error: any) {
      showToast('error', 'Failed to deactivate parent. Please try again.');
    } finally {
      setDeactivatingParentId(null);
    }
  };

  const handleActivateParent = async () => {
    if (!parentToActivate) return;

    setActivatingParentId(parentToActivate.id);
    try {
      const parentName = `${parentToActivate.firstName} ${parentToActivate.lastName}`;
      await activateParent(parentToActivate.id);

      // Move parent from deactivated to active
      const activatedParent = { ...parentToActivate, status: 'Active' as ParentStatus };
      setDeactivatedParents(deactivatedParents.filter(p => p.id !== parentToActivate.id));
      setParents([...parents, activatedParent]);
      setParentToActivate(null);
      showToast('success', `${parentName} activated`);
    } catch (error: any) {
      showToast('error', 'Failed to activate parent. Please try again.');
    } finally {
      setActivatingParentId(null);
    }
  };
  const getSignupStatusBadge = (status: SignupStatus): 'success' | 'secondary' | 'outline' | 'default' => {
    switch (status) {
      case 'Signed':
        return 'success';
      case 'Not Signed':
        return 'outline';
      default:
        return 'default';
    }
  };

  const exportToCSV = () => {
    const escapeCSV = (value: string) => {
      if (value.includes(',') || value.includes('"') || value.includes('\n')) {
        return `"${value.replace(/"/g, '""')}"`;
      }
      return value;
    };

    const headers = ['Parent Name', 'Email', 'Children', 'Classrooms', 'Signup Status'];

    const rows = sortedParents.map(parent => [
      `${parent.firstName} ${parent.lastName}`,
      parent.email,
      parent.children.map(c => `${c.firstName} ${c.lastName}`).join('; '),
      parent.children.map(c => c.classroom.name).join('; '),
      parent.signupStatus
    ]);

    const csvContent = [
      'The Goddard School',
      '',
      headers.map(escapeCSV).join(','),
      ...rows.map(row => row.map(escapeCSV).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `parents_export_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const exportToPDF = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const headers = ['Parent Name', 'Email', 'Children', 'Classrooms', 'Signup Status'];

    const rows = sortedParents.map(parent => [
      `${parent.firstName} ${parent.lastName}`,
      parent.email,
      parent.children.map(c => `${c.firstName} ${c.lastName}`).join(', '),
      parent.children.map(c => c.classroom.name).join(', '),
      parent.signupStatus
    ]);

    printWindow.document.write(`<!DOCTYPE html>
<html><head><title>Parent Directory Export</title>
<style>
  body { font-family: Arial, sans-serif; margin: 20px; }
  .header { text-align: center; margin-bottom: 16px; }
  .logo { height: 60px; width: auto; }
  h1 { font-size: 18px; margin-bottom: 4px; }
  p { font-size: 12px; color: #666; margin-bottom: 16px; }
  table { width: 100%; border-collapse: collapse; font-size: 11px; }
  th, td { border: 1px solid #ddd; padding: 6px 8px; text-align: left; }
  th { background-color: #f5f5f5; font-weight: 600; }
  tr:nth-child(even) { background-color: #fafafa; }
  @media print { body { margin: 0; } }
</style></head><body>
<div class="header">
  <img src="${window.location.origin}/images/gs_logo_lynnwood.png" alt="The Goddard School" class="logo" />
  <h1>Parent Directory Export</h1>
  <p>Exported on ${new Date().toLocaleDateString()} &bull; ${rows.length} parents</p>
</div>
<table><thead><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead>
<tbody>${rows.map(row => `<tr>${row.map(cell => `<td>${cell.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</td>`).join('')}</tr>`).join('')}</tbody></table>
</body></html>`);
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
  };

  if (loading) {
    return (
      
        <div className="flex items-center justify-center min-h-[400px] bg-white rounded-2xl border border-slate-100 shadow-xs mt-12 sm:mt-10 p-12  mx-auto">
          <div className="text-center animate-pulse">
            <div className="animate-spin rounded-full border-b-2 border-[#0F2D52] mx-auto mb-3 h-8 w-8"></div>
            <p className="text-slate-500 text-sm font-semibold">Loading parent management...</p>
          </div>
        </div>
      
    );
  }

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="container mx-auto px-2 sm:px-4  py-0 sm:pt-12  space-y-6 pb-12"
      >
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mt-16 sm:mt-4 bg-white p-6 rounded-2xl border border-slate-100 shadow-xs">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-955 tracking-tight">Parent Management</h1>
            <p className="text-xs sm:text-sm text-slate-400 font-semibold mt-0.5">Manage parent accounts and family information</p>
          </div>
          <Button 
            onClick={() => { resetInviteForm(); setInviteFormErrors({}); loadClassroomsIfNeeded(); setIsInviteDialogOpen(true); }}
            className="bg-gradient-to-br from-[#0F2D52] to-[#1E4B83] text-white hover:opacity-95 rounded-xl font-bold shadow-xs border-none h-10 px-4 w-full sm:w-auto text-xs" 
            size="sm"
          >
            <Plus className="h-4 w-4 mr-1.5" /> Invite Parent
          </Button>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
          <Card className="h-full rounded-2xl border border-slate-100 hover:shadow-md transition-all duration-300 shadow-xs bg-white">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1 truncate">
                    Total Parents
                  </p>
                  <p className="text-2xl font-extrabold text-slate-900 tracking-tight">{parents.length}</p>
                </div>
                <div className="p-2.5 bg-[#EFF5FB] rounded-xl flex-shrink-0 ml-2">
                  <Users className="h-4 w-4 text-[#0F2D52]" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="h-full rounded-2xl border border-slate-100 hover:shadow-md transition-all duration-300 shadow-xs bg-white">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1 truncate">
                    Signed Up
                  </p>
                  <p className="text-2xl font-extrabold text-slate-900 tracking-tight">
                    {parents.filter(p => p.signupStatus === 'Signed').length}
                  </p>
                </div>
                <div className="p-2.5 bg-emerald-50 rounded-xl flex-shrink-0 ml-2">
                  <CheckCircle className="h-4 w-4 text-emerald-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="h-full rounded-2xl border border-slate-100 hover:shadow-md transition-all duration-300 shadow-xs bg-white">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1 truncate">
                    Pending Signup
                  </p>
                  <p className="text-2xl font-extrabold text-slate-900 tracking-tight">
                    {parents.filter(p => p.signupStatus === 'Not Signed').length}
                  </p>
                </div>
                <div className="p-2.5 bg-amber-50 rounded-xl flex-shrink-0 ml-2">
                  <Clock className="h-4 w-4 text-amber-600" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Directory Container */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden hover:shadow-md transition-all duration-300 h-fit">
          <CardContent className="p-0 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/50">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Parent Directory</h2>
                  <p className="text-xs text-slate-400 font-semibold mt-0.5">
                    {sortedParents.length} of {activeTab === 'active' ? parents.length : deactivatedParents.length} parents
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {sortedParents.length > 0 ? (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button size="sm" className="bg-white text-slate-700 hover:text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-xl h-9 text-xs font-bold transition-all">
                          <Download className="h-3.5 w-3.5 mr-1.5 text-slate-400" />
                          Export
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="bg-white rounded-xl border border-slate-100 shadow-xl">
                        <DropdownMenuItem className="cursor-pointer text-xs" onClick={exportToCSV}>
                          Export as CSV
                        </DropdownMenuItem>
                        <DropdownMenuItem className="cursor-pointer text-xs" onClick={exportToPDF}>
                          Export as PDF
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  ) : (
                    <div title="No records to export">
                      <Button size="sm" className="bg-white text-slate-400 border border-slate-200 rounded-xl h-9 cursor-not-allowed" disabled>
                        <Download className="h-3.5 w-3.5 mr-1.5" />
                        Export
                      </Button>
                    </div>
                  )}

                  {/* Segmented View Switcher */}
                  <div className="flex items-center gap-1 bg-slate-100/80 p-1 rounded-xl border border-slate-200/50 shadow-xs">
                    <button
                      type="button"
                      onClick={() => handleViewModeChange('table')}
                      className={`flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-bold transition-all ${
                        viewMode === 'table'
                          ? 'bg-white text-[#0F2D52] shadow-xs'
                          : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50/50'
                      }`}
                    >
                      <List className="h-3.5 w-3.5" />
                      <span>Table View</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleViewModeChange('card')}
                      className={`flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-bold transition-all ${
                        viewMode === 'card'
                          ? 'bg-white text-[#0F2D52] shadow-xs'
                          : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50/50'
                      }`}
                    >
                      <LayoutGrid className="h-3.5 w-3.5" />
                      <span>Card View</span>
                    </button>
                  </div>
                </div>
              </div>
              
              {/* Tabs */}
              <Tabs value={activeTab} onValueChange={setActiveTab} className="mb-4">
                <TabsList className="w-full justify-start overflow-x-auto h-auto p-1 bg-slate-100/60 border border-slate-100 rounded-xl gap-1">
                  <TabsTrigger value="active" className="text-xs font-bold px-4 py-2 rounded-lg data-[state=active]:bg-white data-[state=active]:text-[#0F2D52] data-[state=active]:shadow-sm transition-all">
                    Active ({parents.length})
                  </TabsTrigger>
                  <TabsTrigger value="deactivated" className="text-xs font-bold px-4 py-2 rounded-lg data-[state=active]:bg-white data-[state=active]:text-[#0F2D52] data-[state=active]:shadow-sm transition-all">
                    Deactivated ({deactivatedParents.length})
                  </TabsTrigger>
                </TabsList>
              </Tabs>
              
              {/* Search + Status Filter + Sort */}
              <div className="flex items-center gap-2 mb-3">
                <div className="relative flex-1 min-w-0">
                  <Search className={`absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 transition-colors ${searchQuery ? 'text-[#0F2D52]' : 'text-slate-400'}`} />
                  <Input
                    placeholder="Search parents by name or email..."
                    className="pl-9 h-10 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] transition-all"
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                  />
                </div>
                <Select value={signupFilter} onValueChange={setSignupFilter}>
                  <SelectTrigger className="w-44 h-10 rounded-xl border-slate-200 text-xs font-semibold bg-white focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52]">
                    <SelectValue placeholder="All Signup Statuses" />
                  </SelectTrigger>
                  <SelectContent className="bg-white rounded-xl border border-slate-100 shadow-xl">
                    <SelectItem value="all" className="cursor-pointer text-xs">All Signup Statuses</SelectItem>
                    <SelectItem value="Signed" className="cursor-pointer text-xs">Signed</SelectItem>
                    <SelectItem value="Not Signed" className="cursor-pointer text-xs">Not Signed</SelectItem>
                  </SelectContent>
                </Select>
                <SortDropdown
                  currentSortBy={sortBy}
                  currentSortOrder={sortOrder}
                  options={sortOptions}
                  labels={sortLabels}
                  onSort={(by, order) => { setSortBy(by); setSortOrder(order); }}
                />
              </div>
            </div>

            {/* Data Grid */}
            <DataGrid
              data={paginatedParents}
              columns={parentColumns}
              viewMode={viewMode}
              loading={loading}
              loadingMessage="Loading parents..."
              emptyMessage="No parents found matching your search criteria."
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={sortedParents.length}
              itemsPerPage={itemsPerPage}
              onPageChange={setCurrentPage}
              onPageSizeChange={setItemsPerPage}
              tableLayout="auto"
              gridClassName="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6"
              renderCard={(parent, dynamicColumns) => (
                <Card key={parent.id} className="p-5 rounded-2xl border border-slate-100 shadow-xs bg-white hover:shadow-md transition-all duration-300 hover:-translate-y-1 flex flex-col justify-between space-y-4">
                  <div>
                    {/* Header row */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <UserAvatar name={`${parent.firstName} ${parent.lastName}`} profilePicUrl={parent.profilePicUrl ?? null} size="sm" className="flex-shrink-0" />
                        <div className="flex-1 overflow-hidden" style={{ minWidth: 'min-content' }}>
                          {parent.signupStatus === 'Signed' ? (
                            <Link to={`/admin/parents/${parent.id}`} state={{ parentData: parent }} className="font-bold text-sm text-slate-900 hover:text-[#0F2D52] hover:underline block truncate leading-tight">
                              {parent.firstName} {parent.lastName}
                            </Link>
                          ) : (
                            <span className="font-bold text-sm text-slate-400 block truncate leading-tight">
                              {parent.firstName} {parent.lastName}
                            </span>
                          )}
                          <div className="whitespace-nowrap text-[11px] text-slate-400 font-medium mt-0.5 inline-block">{parent.email}</div>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        {userData?.role?.toLowerCase() === 'superadmin' && parent.signupStatus === 'Signed' && (
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={isLoading}
                            onClick={() => void startImpersonation(parent.id, `${parent.firstName} ${parent.lastName}`, 'parent', schoolSubdomain ?? 'goddard')}
                            className="h-7 px-2 text-xs font-semibold text-amber-700 border-amber-200 hover:bg-amber-50 hover:text-amber-800 gap-1"
                          >
                            {isLoading ? <RefreshCw className="h-3 w-3 animate-spin" /> : <Eye className="h-3 w-3" />}
                            View as Parent
                          </Button>
                        )}
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm" className="h-8 px-2 rounded-xl text-slate-400 hover:text-[#0F2D52] hover:bg-slate-50">
                              <MoreHorizontal className="h-3.5 w-3.5" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="bg-white rounded-xl border border-slate-100 shadow-xl z-50">
                            <DropdownMenuItem asChild disabled={parent.signupStatus === 'Not Signed' || activeTab === 'deactivated'}>
                              <Link to={`/admin/parents/${parent.id}`} state={{ parentData: parent }} className="cursor-pointer">
                                <Eye className="h-4 w-4 mr-2 text-slate-400" />View Details
                              </Link>
                            </DropdownMenuItem>
                            <DropdownMenuItem className="cursor-pointer" onClick={() => openEditParent(parent)}>
                              <Pencil className="h-4 w-4 mr-2 text-slate-400" />Edit Details
                            </DropdownMenuItem>
                            <DropdownMenuItem className="cursor-pointer" disabled={parent.signupStatus === 'Not Signed' || activeTab === 'deactivated'} onClick={() => { setSelectedParent(parent); loadClassroomsIfNeeded(); setIsAddChildDialogOpen(true); }}>
                              <UserCircle className="h-4 w-4 mr-2 text-slate-400" />Add Child
                            </DropdownMenuItem>
                            <DropdownMenuItem className="cursor-pointer" disabled={parent.signupStatus === 'Signed' || resendingParentId === parent.id || activeTab === 'deactivated'} onClick={(e) => { e.preventDefault(); handleResendConfirmation(parent.id, parent.email); }}>
                              <RefreshCw className={`h-4 w-4 mr-2 text-slate-400 ${resendingParentId === parent.id ? 'animate-spin' : ''}`} />
                              {resendingParentId === parent.id ? 'Sending...' : 'Resend Invitation'}
                            </DropdownMenuItem>
                            {activeTab === 'active' ? (
                              <DropdownMenuItem className="text-red-600 cursor-pointer font-semibold" disabled={parent.signupStatus === 'Not Signed'} onClick={() => setParentToDeactivate(parent)}>
                                <XCircle className="h-4 w-4 mr-2 text-red-500" />Deactivate
                              </DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem className="text-emerald-600 cursor-pointer font-semibold" disabled={parent.signupStatus === 'Not Signed'} onClick={() => setParentToActivate(parent)}>
                                <UserCheck className="h-4 w-4 mr-2 text-emerald-500" />Activate
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div> {/* Close header row */}

                    <div className="my-3 border-t border-slate-50" />

                    {/* Status row */}
                    <div className="py-2 flex items-center justify-between">
                      <Badge variant={getSignupStatusBadge(parent.signupStatus)} className="text-[11px] sm:text-xs font-bold rounded-full px-3 py-1 flex items-center gap-1.5 whitespace-nowrap">
                        {parent.signupStatus === 'Signed' ? <CheckCircle className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                        {parent.signupStatus}
                      </Badge>
                      <div className="flex flex-col items-end gap-0.5">
                        {parent.phoneNumber && <span className="text-[11px] text-slate-400 font-semibold">{parent.phoneNumber}</span>}
                        {parent.relationType && (
                          <span className={`text-[9px] px-1.5 py-0 rounded-full font-bold ${parent.relationType.toUpperCase() === 'FATHER' ? 'bg-emerald-50 text-emerald-700' : 'bg-pink-50 text-pink-700'}`}>
                            {parent.relationType.charAt(0) + parent.relationType.slice(1).toLowerCase()}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="my-3 border-t border-slate-50" />

                    {/* Children */}
                    <div className="py-2">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">Children ({parent.children.length})</p>
                      {parent.children.length === 0 ? (
                        <p className="text-xs text-slate-400 italic">No children linked yet</p>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {(expandedParents[parent.id] ? parent.children : parent.children.slice(0, 2)).map(child => (
                            <div key={child.id} className="inline-flex items-center gap-1.5 bg-[#EFF5FB]/60 border border-slate-100 hover:bg-[#EFF5FB] rounded-full pl-2 pr-2.5 py-0.5 text-xs transition-all group">
                              <GraduationCap className="h-3 w-3 text-[#0F2D52]/70 flex-shrink-0" />
                              <Link to={`/admin/parents/${parent.id}`} state={{ parentData: parent, selectedChildId: child.id }} className="font-bold text-[#0F2D52]/90 hover:underline truncate max-w-[90px]">
                                {child.firstName} {child.lastName}
                              </Link>
                              <span className="text-[9px] uppercase tracking-wider font-extrabold text-slate-400">{child.classroom.name}</span>
                            </div>
                          ))}
                          {parent.children.length > 2 && (
                            <button onClick={(e) => { e.preventDefault(); toggleParentExpanded(parent.id); }} className="inline-flex items-center bg-slate-50 border border-slate-200 hover:bg-slate-100 rounded-full px-2 py-0.5 text-[10px] font-bold text-slate-600 transition-all">
                              {expandedParents[parent.id] ? 'Less' : `+${parent.children.length - 2}`}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                    
                    {/* Dynamic Columns */}
                    {dynamicColumns.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-slate-50 space-y-2">
                        {dynamicColumns.map(col => (
                          <div key={col.id} className="flex flex-col">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{col.header}</span>
                            <div className="text-sm">{col.cell(parent)}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </Card>
              )}
            />
          </CardContent>
        </div>
      </motion.div>
      {/* Invite Parent Dialog */}
      <InviteParentModal
        isOpen={isInviteDialogOpen}
        onClose={() => {
          setIsDialogClosing(true);
          setInviteFormErrors({});
          setTimeout(() => setIsDialogClosing(false), 100);
          setIsInviteDialogOpen(false);
        }}
        onInvite={handleInviteParent}
        parentFirstName={parentFirstName}
        setParentFirstName={setParentFirstName}
        parentLastName={parentLastName}
        setParentLastName={setParentLastName}
        parentEmail={parentEmail}
        setParentEmail={setParentEmail}
        parentPhoneNumber={parentPhoneNumber}
        setParentPhoneNumber={setParentPhoneNumber}
        parentAddress={parentAddress}
        setParentAddress={setParentAddress}
        secondaryParentFirstName={secondaryParentFirstName}
        setSecondaryParentFirstName={setSecondaryParentFirstName}
        secondaryParentLastName={secondaryParentLastName}
        setSecondaryParentLastName={setSecondaryParentLastName}
        secondaryParentEmail={secondaryParentEmail}
        setSecondaryParentEmail={setSecondaryParentEmail}
        secondaryParentPhoneNumber={secondaryParentPhoneNumber}
        setSecondaryParentPhoneNumber={setSecondaryParentPhoneNumber}
        primaryRelationType={primaryRelationType}
        setPrimaryRelationType={setPrimaryRelationType}
        secondaryRelationType={secondaryRelationType}
        setSecondaryRelationType={setSecondaryRelationType}
        childFirstName={childFirstName}
        setChildFirstName={setChildFirstName}
        childLastName={childLastName}
        setChildLastName={setChildLastName}
        childDob={childDob}
        setChildDob={setChildDob}
        childGender={childGender}
        setChildGender={setChildGender}
        childClassroom={childClassroom}
        setChildClassroom={setChildClassroom}
        classrooms={classrooms}
        inviteFormErrors={inviteFormErrors}
        setInviteFormErrors={setInviteFormErrors}
        isDialogClosing={isDialogClosing}
      />
      <Dialog open={isAddChildDialogOpen} onOpenChange={(open) => { if (!open) { resetAddChildForm(); setIsAddChildDialogOpen(false); } }}>
        <DialogContent className="w-[calc(100vw-1.5rem)] max-w-lg max-h-[92vh] overflow-y-auto no-scrollbar" preventClose>
          {/* Back button row — top-left, only on step 2 */}
          {addChildStep === 2 && (
            <div className="mb-2">
              <button onClick={() => setAddChildStep(1)} className="flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-[#0F2D52] transition-colors px-2 py-1.5 rounded-xl hover:bg-slate-100 -ml-2">
                <ChevronLeft className="h-4 w-4" /> Back
              </button>
            </div>
          )}

          <DialogHeader className="mb-3">
            {/* Icon */}
            <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center mb-3">
              <UserCircle className="h-6 w-6 text-slate-600" />
            </div>
            {/* Title + subtitle */}
            <DialogTitle className="text-lg font-bold text-slate-900">
              Add Child to {selectedParent?.firstName} {selectedParent?.lastName}
            </DialogTitle>
            <p className="text-sm text-slate-500 mt-0.5">
              {addChildStep === 1 ? "Enter the child's details to create their enrollment." : 'Optionally connect a secondary parent to this child.'}
            </p>
            {/* Progress bar */}
            <div className="mt-3 space-y-1.5">
              <div className="flex gap-1.5">
                <div className="h-1.5 flex-1 rounded-full bg-[#0F2D52]" />
                <div className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${addChildStep === 2 ? 'bg-[#0F2D52]' : 'bg-slate-200'}`} />
              </div>
              <p className="text-xs text-slate-400 font-medium">
                Step {addChildStep} of 2 — {addChildStep === 1 ? 'Child Information' : 'Secondary Parent'}
              </p>
            </div>
          </DialogHeader>

          {addChildStep === 1 && (
            <div className="py-2 sm:py-3 space-y-3 sm:space-y-4">
              <div>
                <label className="block text-[10px] sm:text-xs font-bold uppercase tracking-wider text-black mb-1.5">First Name <span className="text-red-500">*</span></label>
                <Input value={newChildFirstName} onChange={e => { const v = e.target.value.replace(/[^a-zA-Z\s]/g, ''); setNewChildFirstName(v); if (addChildFormErrors.newChildFirstName) setAddChildFormErrors(p => ({...p, newChildFirstName: ''})); }} placeholder="Enter first name" className={`w-full h-10 rounded-xl border-slate-200 text-sm focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] bg-white ${addChildFormErrors.newChildFirstName ? 'border-red-500' : ''}`} autoFocus />
                {addChildFormErrors.newChildFirstName && <p className="text-xs text-red-600 mt-1 font-bold">{addChildFormErrors.newChildFirstName}</p>}
              </div>
              <div>
                <label className="block text-[10px] sm:text-xs font-bold uppercase tracking-wider text-black mb-1.5">Last Name <span className="text-red-500">*</span></label>
                <Input value={newChildLastName} onChange={e => { const v = e.target.value.replace(/[^a-zA-Z\s]/g, ''); setNewChildLastName(v); if (addChildFormErrors.newChildLastName) setAddChildFormErrors(p => ({...p, newChildLastName: ''})); }} placeholder="Enter last name" className={`w-full h-10 rounded-xl border-slate-200 text-sm focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] bg-white ${addChildFormErrors.newChildLastName ? 'border-red-500' : ''}`} />
                {addChildFormErrors.newChildLastName && <p className="text-xs text-red-600 mt-1 font-bold">{addChildFormErrors.newChildLastName}</p>}
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-900 mb-2">Date of Birth</label>
                <Input type="date" value={newChildDob} onChange={e => { setNewChildDob(e.target.value); if (addChildFormErrors.newChildDob) setAddChildFormErrors(p => ({...p, newChildDob: ''})); }} className={`w-full h-10 rounded-xl border-slate-200 text-sm focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] bg-white ${addChildFormErrors.newChildDob ? 'border-red-500' : ''}`} min="2000-01-01" max="2020-12-31" />
                {addChildFormErrors.newChildDob && <p className="text-xs text-red-600 mt-1 font-bold">{addChildFormErrors.newChildDob}</p>}
              </div>
              <div>
                <label className="block text-[10px] sm:text-xs font-bold uppercase tracking-wider text-black mb-1.5">Gender <span className="text-red-500">*</span></label>
                <Select value={newChildGender} onValueChange={(v) => { setNewChildGender(v); if (addChildFormErrors.newChildGender) setAddChildFormErrors(p => ({...p, newChildGender: ''})); }}>
                  <SelectTrigger className={`w-full h-10 rounded-xl border-slate-200 text-sm font-semibold focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] bg-white ${addChildFormErrors.newChildGender ? 'border-red-500' : ''}`}><SelectValue placeholder="Select gender" /></SelectTrigger>
                  <SelectContent className="bg-white rounded-xl border border-slate-100 shadow-xl">
                    <SelectItem value="male" className="cursor-pointer text-xs">Male</SelectItem>
                    <SelectItem value="female" className="cursor-pointer text-xs">Female</SelectItem>
                    <SelectItem value="others" className="cursor-pointer text-xs">Others</SelectItem>
                  </SelectContent>
                </Select>
                {addChildFormErrors.newChildGender && <p className="text-xs text-red-600 mt-1 font-bold">{addChildFormErrors.newChildGender}</p>}
              </div>
              <div>
                <label className="block text-[10px] sm:text-xs font-bold uppercase tracking-wider text-black mb-1.5">Classroom <span className="text-red-500">*</span></label>
                <Select value={newChildClassroom} onValueChange={(v) => { setNewChildClassroom(v); if (addChildFormErrors.newChildClassroom) setAddChildFormErrors(p => ({...p, newChildClassroom: ''})); }}>
                  <SelectTrigger className={`w-full h-10 rounded-xl border-slate-200 text-sm font-semibold focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] bg-white ${addChildFormErrors.newChildClassroom ? 'border-red-500' : ''}`}><SelectValue placeholder="Select a classroom" /></SelectTrigger>
                  <SelectContent className="bg-white rounded-xl border border-slate-100 shadow-xl">
                    {classrooms.map(c => <SelectItem key={c.id} value={c.id} className="cursor-pointer text-xs">{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
                {addChildFormErrors.newChildClassroom && <p className="text-xs text-red-600 mt-1 font-bold">{addChildFormErrors.newChildClassroom}</p>}
              </div>
              <DialogFooter className="flex-col-reverse sm:flex-row gap-2 pt-1">
                <Button variant="outline" onClick={() => { resetAddChildForm(); setIsAddChildDialogOpen(false); }} className="w-full sm:w-auto h-10 text-sm rounded-xl bg-white text-[#0F2D52] border border-[#0F2D52] transition-all duration-200">Cancel</Button>
                <Button onClick={handleNextStep} className="w-full sm:w-auto h-10 text-sm rounded-xl bg-[#0F2D52] hover:bg-[#163e6b] text-white transition-all duration-200">Next: Secondary Parent →</Button>
              </DialogFooter>
            </div>
          )}

          {addChildStep === 2 && (() => {
            const coParents = getCoParents();
            return (
              <div className="py-2 sm:py-3 space-y-4">
                {/* Clickable cards for existing co-parents */}
                {coParents.length > 0 && (
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">Already Connected Parents</p>
                    <div className="space-y-2">
                      {coParents.map(cp => (
                        <button key={cp.id} onClick={() => { setSecSelectedParent(cp); setSecMode('select'); setSecEmailError(''); }} className={`w-full flex items-center gap-3 p-3 rounded-xl border text-left transition-all ${secMode === 'select' && secSelectedParent?.id === cp.id ? 'border-[#0F2D52] bg-[#0F2D52]/5 ring-1 ring-[#0F2D52]/20' : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'}`}>
                          <div className="w-8 h-8 rounded-full bg-[#0F2D52] text-white text-xs font-bold flex items-center justify-center flex-shrink-0">
                            {cp.name.split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase()}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-slate-800 truncate">{cp.name}</p>
                            <p className="text-[11px] text-slate-400 truncate">{cp.email}</p>
                          </div>
                          {secMode === 'select' && secSelectedParent?.id === cp.id ? (
                            <button onClick={(e) => { e.stopPropagation(); setSecSelectedParent(null); }} className="ml-auto p-1 text-slate-400 hover:text-red-500 transition-colors flex-shrink-0">
                              <X className="h-3.5 w-3.5" />
                            </button>
                          ) : null}
                        </button>
                      ))}
                    </div>
                    {secMode !== 'new' && (
                      <button onClick={() => { setSecMode('new'); setSecSelectedParent(null); }} className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-[#1a6fc4] hover:text-[#0F2D52] transition-colors">
                        <UserPlus className="h-3.5 w-3.5" /> Add a different secondary parent
                      </button>
                    )}
                  </div>
                )}

                {/* New secondary parent form */}
                {(secMode === 'new' || coParents.length === 0) && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{coParents.length > 0 ? 'New Secondary Parent' : 'Secondary Parent'}</p>
                      {(secEmail || secFirstName || secLastName || secPhone || secRelationType) && (
                        <button onClick={() => { setSecEmail(''); setSecFirstName(''); setSecLastName(''); setSecPhone(''); setSecRelationType(''); setSecEmailError(''); }} className="text-[11px] font-semibold text-red-500 hover:text-red-700 border border-red-300 hover:border-red-500 bg-red-50 hover:bg-red-100 px-2.5 py-1 rounded-lg transition-all">
                          Clear
                        </button>
                      )}
                    </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-black mb-1.5">Email</label>
                    <Input value={secEmail} onChange={e => { setSecEmail(e.target.value); setSecEmailError(''); if (secMode !== 'new') setSecMode('new'); }} placeholder="parent@example.com" type="email" className={`w-full h-10 rounded-xl border-slate-200 text-sm focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] bg-white ${secEmailError ? 'border-red-500' : ''}`} />
                    {secEmailError && <p className="text-xs text-red-600 mt-1 font-bold">{secEmailError}</p>}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-black mb-1.5">First Name</label>
                      <Input value={secFirstName} onChange={e => { setSecFirstName(e.target.value.replace(/[^a-zA-Z\s]/g, '')); if (secMode !== 'new') setSecMode('new'); }} placeholder="First name" className="w-full h-10 rounded-xl border-slate-200 text-sm focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] bg-white" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-black mb-1.5">Last Name</label>
                      <Input value={secLastName} onChange={e => { setSecLastName(e.target.value.replace(/[^a-zA-Z\s]/g, '')); if (secMode !== 'new') setSecMode('new'); }} placeholder="Last name" className="w-full h-10 rounded-xl border-slate-200 text-sm focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] bg-white" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-black mb-1.5">Phone</label>
                      <Input value={secPhone} onChange={e => setSecPhone(e.target.value)} placeholder="Phone number" className="w-full h-10 rounded-xl border-slate-200 text-sm focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] bg-white" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-black mb-1.5">Relation</label>
                      <Select value={secRelationType} onValueChange={setSecRelationType}>
                        <SelectTrigger className="w-full h-10 rounded-xl border-slate-200 text-sm font-semibold focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] bg-white"><SelectValue placeholder="Select" /></SelectTrigger>
                        <SelectContent className="bg-white rounded-xl border border-slate-100 shadow-xl">
                          <SelectItem value="FATHER" className="cursor-pointer text-xs">Father</SelectItem>
                          <SelectItem value="MOTHER" className="cursor-pointer text-xs">Mother</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-400">If this email is already in the system, the parent will be linked without creating a new account.</p>
                  </div>
                )}

                <p className="text-[11px] text-slate-400 text-center -mt-1">Leave blank to add the child without a secondary parent.</p>
                <DialogFooter className="flex-col-reverse sm:flex-row gap-2 pt-1">
                  <Button variant="outline" onClick={() => { resetAddChildForm(); setIsAddChildDialogOpen(false); }} className="w-full sm:w-auto h-10 text-sm rounded-xl bg-white text-slate-600 border border-slate-200 transition-all duration-200">Cancel</Button>
                  <AsyncButton onClick={() => handleAddChild()} className="w-full sm:w-auto h-10 text-sm rounded-xl bg-[#0F2D52] hover:bg-[#163e6b] text-white transition-all duration-200">Add Child</AsyncButton>
                </DialogFooter>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* Deactivate Confirmation Dialog */}
      <Dialog open={parentToDeactivate !== null} onOpenChange={() => setParentToDeactivate(null)}>
        <DialogContent className="w-[95vw] max-w-sm rounded-2xl border border-slate-100 bg-white overflow-hidden shadow-2xl p-0 gap-0" preventClose>
          <div className="flex-shrink-0 px-6 py-4 border-b bg-slate-50/50">
            <DialogTitle className="text-lg font-bold text-slate-900">Deactivate Parent</DialogTitle>
          </div>
          <div className="p-6">
            <p className="text-xs text-slate-600 font-semibold leading-relaxed">
              Are you sure you want to deactivate{' '}
              <span className="font-extrabold text-[#0F2D52]">
                {parentToDeactivate?.firstName} {parentToDeactivate?.lastName}
              </span>
              ? This action will temporarily restrict their account access.
            </p>
          </div>
          <div className="flex-shrink-0 px-6 py-4 border-t bg-slate-50/20 flex gap-3 justify-end">
            <Button variant="outline" onClick={() => setParentToDeactivate(null)} className="h-10 border-slate-200 hover:bg-slate-50 rounded-xl text-xs font-bold text-slate-600 px-4">
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeactivateParent}
              className="bg-red-600 hover:bg-red-700 h-10 rounded-xl text-xs font-bold px-4 text-white flex items-center gap-1.5"
              disabled={deactivatingParentId === parentToDeactivate?.id}
            >
              {deactivatingParentId === parentToDeactivate?.id ? (
                <>
                  <XCircle className="h-4 w-4 animate-spin" />
                  Deactivating...
                </>
              ) : (
                <>
                  <XCircle className="h-4 w-4" />
                  Deactivate
                </>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Parent Dialog */}
      <Dialog open={editingParent !== null} onOpenChange={(open) => { if (!open) setEditingParent(null); }}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-slate-900">Edit Parent Details</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="flex flex-col items-center gap-2">
              <UserAvatar
                name={`${editFirstName} ${editLastName}`}
                profilePicUrl={localPicUrl}
                size="lg"
                onUploadClick={() => picFileInputRef.current?.click()}
              />
              {uploadingPic && <span className="text-xs text-slate-400">Uploading…</span>}
              {localPicUrl && !uploadingPic && (
                <button type="button" onClick={handleParentPicDelete} className="text-xs text-red-500 hover:underline">
                  Remove photo
                </button>
              )}
              <input ref={picFileInputRef} type="file" accept="image/*" className="hidden" onChange={handleParentPicChange} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">First Name *</label>
                <input
                  value={editFirstName}
                  onChange={(e) => setEditFirstName(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/30"
                  placeholder="First name"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Last Name *</label>
                <input
                  value={editLastName}
                  onChange={(e) => setEditLastName(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/30"
                  placeholder="Last name"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Email</label>
              <input
                value={editingParent?.email ?? ''}
                disabled
                className="w-full h-10 px-3 rounded-xl border border-slate-100 text-sm bg-slate-50 text-slate-400 cursor-not-allowed"
              />
              <p className="text-[11px] text-slate-400">Email cannot be changed after account creation</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Phone</label>
                <input
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/30"
                  placeholder="Phone number"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Relation Type</label>
                <Select value={editRelationType} onValueChange={setEditRelationType}>
                  <SelectTrigger className="h-10 rounded-xl border-slate-200 text-sm">
                    <SelectValue placeholder="Select..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="FATHER">Father</SelectItem>
                    <SelectItem value="MOTHER">Mother</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Address</label>
              <input
                value={editAddress}
                onChange={(e) => setEditAddress(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/30"
                placeholder="Address"
              />
            </div>
          </div>
          <DialogFooter className="flex-col sm:flex-row gap-2 mt-2">
            <Button variant="outline" onClick={() => setEditingParent(null)} disabled={isSavingParent} className="w-full sm:w-auto h-10 rounded-xl border-slate-200">
              Cancel
            </Button>
            <Button
              onClick={handleSaveParent}
              disabled={!editFirstName.trim() || !editLastName.trim() || isSavingParent}
              className="w-full sm:w-auto h-10 rounded-xl bg-[#0F2D52] hover:bg-[#163e6b] text-white font-semibold"
            >
              {isSavingParent ? (
                <>
                  <svg className="animate-spin h-4 w-4 mr-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Saving...
                </>
              ) : 'Save Changes'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Activate Confirmation Dialog */}
      <Dialog open={parentToActivate !== null} onOpenChange={() => setParentToActivate(null)}>
        <DialogContent className="w-[95vw] max-w-sm rounded-2xl border border-slate-100 bg-white overflow-hidden shadow-2xl p-0 gap-0" preventClose>
          <div className="flex-shrink-0 px-6 py-4 border-b bg-slate-50/50">
            <DialogTitle className="text-lg font-bold text-slate-900">Activate Parent</DialogTitle>
          </div>
          <div className="p-6">
            <p className="text-xs text-slate-600 font-semibold leading-relaxed">
              Are you sure you want to activate{' '}
              <span className="font-extrabold text-[#0F2D52]">
                {parentToActivate?.firstName} {parentToActivate?.lastName}
              </span>
              ? This will restore their active portal permissions and access.
            </p>
          </div>
          <div className="flex-shrink-0 px-6 py-4 border-t bg-slate-50/20 flex gap-3 justify-end">
            <Button variant="outline" onClick={() => setParentToActivate(null)} className="h-10 border-slate-200 hover:bg-slate-50 rounded-xl text-xs font-bold text-slate-600 px-4">
              Cancel
            </Button>
            <Button
              onClick={handleActivateParent}
              className="bg-emerald-600 hover:bg-emerald-700 h-10 rounded-xl text-xs font-bold px-4 text-white flex items-center gap-1.5"
              disabled={activatingParentId === parentToActivate?.id}
            >
              {activatingParentId === parentToActivate?.id ? (
                <>
                  <UserCheck className="h-4 w-4 animate-spin" />
                  Activating...
                </>
              ) : (
                <>
                  <UserCheck className="h-4 w-4" />
                  Activate
                </>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}