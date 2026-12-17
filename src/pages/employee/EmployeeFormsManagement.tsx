import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CardContent } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Plus, Search, Edit, Link as LinkIcon, MoreHorizontal, FileText, UserPlus, School, LayoutGrid, List, Eye, CheckCircle, AlertCircle, Download, Printer, ShieldCheck, ChevronsUpDown, Check } from 'lucide-react';
import { Input } from '../../components/ui/input';
import { SortDropdown, SortOption } from '../../components/ui/sort-dropdown';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../../components/ui/dropdown-menu';
import { Dialog, DialogContent, DialogTitle, DialogHeader, DialogFooter } from '../../components/ui/dialog';
import { Tabs, TabsList, TabsTrigger } from '../../components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../components/ui/select';
import { Badge } from '../../components/ui/badge';
import { useToast } from '../../contexts/ToastContext';
import { EmployeeService, fetchSchoolMembers, assignFormToAdmin, assignFormToVendor } from '../../services/api/employee';
import { usePagination } from '../../hooks/usePagination';
import { usePageSize } from '../../hooks/usePageSize';
import { AddFormModal } from '../../components/admin/AddFormModal';
import { useUserContext } from '../../contexts/UserContext';
import { StatCard } from '../../components/ui/stat-card';
import { DataGrid, ColumnDef } from '../../components/ui/data-grid';

type FormStatus = 'school_default' | 'active' | 'inactive' | 'archived' | 'draft' | 'available';
interface Form {
  id: string;
  name: string;
  link: string;
  status: FormStatus;
  dueDate?: string;
  pdfFileName?: string;
  isSecure?: boolean;
}

const mapStatus = (status: string | null | undefined): FormStatus => {
  const value = (status ?? '').toLowerCase();
  if (value.includes('default') || value.includes('school_default')) return 'school_default';
  if (value.includes('inactive')) return 'inactive';
  if (value.includes('archive') || value.includes('archived')) return 'archived';
  if (value.includes('draft')) return 'draft';
  if (value.includes('available')) return 'available';
  return 'active';
};

const getStatusBadgeVariant = (status: FormStatus): any => {
  switch (status) {
    case 'active': return 'success';
    case 'school_default': return 'default';
    case 'inactive': return 'secondary';
    default: return 'outline';
  }
};

const getStatusBadgeClass = (status: FormStatus): string => {
  if (status === 'school_default') return 'bg-[#085cb0] text-white border-transparent';
  return '';
};

const getStatusDisplay = (status: FormStatus) => {
  switch (status) {
    case 'school_default': return 'Default';
    default: return status.charAt(0).toUpperCase() + status.slice(1);
  }
};

export function EmployeeFormsManagement() {
  const navigate = useNavigate();
  const { schoolSlug } = useParams<{ schoolSlug: string }>();
  const [forms, setForms] = useState<Form[]>([]);
  const [members, setMembers] = useState<{ id: string; firstName: string; lastName: string; email: string; memberType: 'employee' | 'admin' | 'vendor' }[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'active' | 'inactive'>('active');
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);

  const [formName, setFormName] = useState('');
  const [formLink, setFormLink] = useState('');
  const [formStatus, setFormStatus] = useState<FormStatus>('school_default');
  const [formDueDate, setFormDueDate] = useState('');
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [selectedForm, setSelectedForm] = useState<Form | null>(null);

  const [formErrors, setFormErrors] = useState<{ [key: string]: string }>({});
  const [isAddingForm, setIsAddingForm] = useState(false);
  const [isSecureForm, setIsSecureForm] = useState(false);

  const [isAssignDialogOpen, setIsAssignDialogOpen] = useState(false);
  const [isAssignToAllDialogOpen, setIsAssignToAllDialogOpen] = useState(false);
  const [isAssigningToAll, setIsAssigningToAll] = useState(false);
  const [isAssigningToEmployee, setIsAssigningToEmployee] = useState(false);
  const [selectedFormForAssign, setSelectedFormForAssign] = useState<Form | null>(null);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>('');
  const [selectedRecipientIsAdmin, setSelectedRecipientIsAdmin] = useState(false);
  const [selectedRecipientIsVendor, setSelectedRecipientIsVendor] = useState(false);
  const [employeeSearchOpen, setEmployeeSearchOpen] = useState(false);
  const [employeeSearchQuery, setEmployeeSearchQuery] = useState('');
  const [adminUsers, setAdminUsers] = useState<{ id: string; firstName: string; lastName: string; email: string }[]>([]);
  const [assignedUserIds, setAssignedUserIds] = useState<Set<string>>(new Set());
  const [isLoadingAssignments, setIsLoadingAssignments] = useState(false);

  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'card' | 'table'>(() => (localStorage.getItem('empFormsViewMode') as 'card' | 'table') || 'table');
  const [itemsPerPage, setItemsPerPage] = usePageSize('empForm', 10);
  const [sortBy, setSortBy] = useState('name');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const sortOptions: SortOption[] = [
    { label: 'Name A→Z', sortBy: 'name', sortOrder: 'asc' },
    { label: 'Name Z→A', sortBy: 'name', sortOrder: 'desc' },
    { label: 'Due Date Soonest', sortBy: 'dueDate', sortOrder: 'asc' },
    { label: 'Due Date Latest', sortBy: 'dueDate', sortOrder: 'desc' },
  ];
  const sortLabels: Record<string, string> = { name: 'Name', dueDate: 'Due Date' };

  const { showToast } = useToast();
  const { userData } = useUserContext();
  const schoolId = userData?.schoolId;
  const hasElevatedAccess = userData?.role === 'SuperAdmin' || userData?.role === 'Owner';
  const handleViewModeChange = (mode: 'card' | 'table') => {
    setViewMode(mode);
    localStorage.setItem('empFormsViewMode', mode);
  };

  const fetchForms = async (showLoader = true) => {
    if (!schoolId) return;
    try {
      if (showLoader) setLoading(true);
      const [templates, allMembers] = await Promise.all([
        EmployeeService.fetchEmployeeFormTemplates(schoolId).catch(() => []),
        fetchSchoolMembers(schoolId).catch(() => []),
      ]);
      setMembers(allMembers);
      setAdminUsers(allMembers.filter(m => m.memberType === 'admin'));
      setForms(templates.map((t) => ({
        id: t.id,
        name: t.formName,
        link: t.filloutFormId ?? '#',
        status: mapStatus(t.status),
        dueDate: t.dueDate || '',
        pdfFileName: t.pdfFileName,
        isSecure: t.isSecure ?? false,
      })));
    } catch {
      showToast('error', 'Failed to load forms');
    } finally {
      if (showLoader) setLoading(false);
    }
  };

  useEffect(() => { fetchForms(); }, [schoolId]);

  const filteredForms = useMemo(() => forms.filter((form) => {
    const matchesSearch = form.name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesTab = activeTab === 'active'
      ? (form.status === 'active' || form.status === 'school_default')
      : (form.status === 'inactive');
    const matchesStatus = statusFilter === 'all' || form.status === statusFilter;
    return matchesSearch && matchesTab && matchesStatus;
  }), [forms, searchQuery, activeTab, statusFilter]);

  const sortedForms = useMemo(() => {
    return [...filteredForms].sort((a, b) => {
      let aVal: any, bVal: any;
      switch (sortBy) {
        case 'name': aVal = a.name; bVal = b.name; break;
        case 'dueDate': aVal = a.dueDate || ''; bVal = b.dueDate || ''; break;
        default: aVal = a.name; bVal = b.name;
      }
      if (typeof aVal === 'string') aVal = aVal.toLowerCase();
      if (typeof bVal === 'string') bVal = bVal.toLowerCase();
      return sortOrder === 'asc' ? (aVal > bVal ? 1 : -1) : (aVal < bVal ? 1 : -1);
    });
  }, [filteredForms, sortBy, sortOrder]);

  const { currentPage, totalPages, paginatedData: paginatedForms, setCurrentPage } = usePagination({ data: sortedForms, itemsPerPage });

  const handleAddForm = async () => {
    if (!formName || !formLink) {
      setFormErrors({ formName: !formName ? 'Form name is required' : '', formLink: !formLink ? 'Form link is required' : '' });
      return;
    }
    try {
      if (!schoolId) return;
      setIsAddingForm(true);
      const created = await EmployeeService.createEmployeeFormTemplate({ schoolId, formName, filloutFormId: formLink || undefined, dueDate: formDueDate || undefined, status: formStatus, isSecure: isSecureForm });
      if (pdfFile) await EmployeeService.uploadEmployeeFormTemplatePdf(created.id, schoolId, pdfFile);
      showToast('success', 'Form created successfully');
      setIsAddDialogOpen(false);
      resetForm();
      await fetchForms(true);
    } catch {
      showToast('error', 'Failed to create form');
    } finally {
      setIsAddingForm(false);
    }
  };

  const handleEditForm = async () => {
    if (!selectedForm || !formName.trim() || !schoolId) return;
    try {
      await EmployeeService.updateEmployeeFormTemplate({ id: selectedForm.id, schoolId, formName: formName.trim(), filloutFormId: formLink.trim() || undefined, status: formStatus, dueDate: formDueDate || undefined, isSecure: isSecureForm });
      if (pdfFile) await EmployeeService.uploadEmployeeFormTemplatePdf(selectedForm.id, schoolId, pdfFile);
      showToast('success', 'Form updated successfully');
      setIsEditDialogOpen(false);
      await fetchForms(true);
    } catch {
      showToast('error', 'Failed to update form');
    }
  };

  const openEditDialog = (form: Form) => {
    setSelectedForm(form);
    setFormName(form.name);
    setFormLink(form.link);
    setFormStatus(form.status);
    setFormDueDate(form.dueDate || '');
    setPdfFile(null);
    setIsSecureForm(form.isSecure ?? false);
    setIsEditDialogOpen(true);
  };

  const openAssignDialog = async (form: Form) => {
    setSelectedFormForAssign(form);
    setSelectedEmployeeId('');
    setAssignedUserIds(new Set());
    setIsLoadingAssignments(true);
    setIsAssignDialogOpen(true);
    if (schoolId) {
      try {
        const allAssignments = await EmployeeService.fetchSchoolFormAssignments(schoolId);
        const ids = new Set<string>();
        allAssignments
          .filter(a => a.formId === form.id)
          .forEach(a => {
            if (a.employeeId) ids.add(a.employeeId);
            if (a.userId)     ids.add(a.userId);
            if (a.vendorId)   ids.add(a.vendorId);
          });
        setAssignedUserIds(ids);
      } catch {
        // non-fatal — dialog still works without already-assigned state
      } finally {
        setIsLoadingAssignments(false);
      }
    } else {
      setIsLoadingAssignments(false);
    }
  };

  const handleAssignToEmployee = async () => {
    if (!selectedFormForAssign || !selectedEmployeeId || !schoolId) return;
    setIsAssigningToEmployee(true);
    try {
      if (selectedRecipientIsVendor) {
        await assignFormToVendor(selectedEmployeeId, selectedFormForAssign.id, schoolId);
      } else if (selectedRecipientIsAdmin) {
        await assignFormToAdmin(selectedEmployeeId, selectedFormForAssign.id, schoolId);
      } else {
        await EmployeeService.assignFormToEmployee(selectedEmployeeId, selectedFormForAssign.id, schoolId, `${userData?.firstName} ${userData?.lastName}`.trim() || 'Admin');
      }
      showToast('success', 'Form assigned successfully');
      setIsAssignDialogOpen(false);
    } catch (error: any) {
      showToast('error', error.message || 'Failed to assign form');
    } finally {
      setIsAssigningToEmployee(false);
    }
  };

  const handleAssignToAllEmployees = async () => {
    if (!selectedFormForAssign || !schoolId) return;
    setIsAssigningToAll(true);
    try {
      const response = await EmployeeService.assignFormToAllStaff(schoolId, selectedFormForAssign.id, true);
      if (response.newlyAssigned === 0) {
        showToast('success', 'All staff already have this form assigned');
      } else {
        showToast('success', `Form assigned to ${response.newlyAssigned} staff member${response.newlyAssigned === 1 ? '' : 's'} successfully!`);
      }
      setIsAssignToAllDialogOpen(false);
    } catch (error: any) {
      showToast('error', error.message || 'Failed to assign form to all staff');
    } finally {
      setIsAssigningToAll(false);
    }
  };

  const resetForm = () => {
    setFormName('');
    setFormLink('');
    setFormDueDate('');
    setFormStatus('school_default');
    setPdfFile(null);
    setFormErrors({});
    setIsSecureForm(false);
  };

  const formColumns = useMemo<ColumnDef<Form>[]>(() => [
    {
      id: 'name',
      header: 'Form Name',
      className: 'w-[20%]',
      hideInCardBody: true,
      cell: (form) => (
        <div className="flex items-center gap-2 flex-wrap">
          <FileText className="h-4 w-4 text-[#0F2D52] flex-shrink-0" />
          <span className="font-bold text-slate-900 text-sm truncate">{form.name}</span>
          {hasElevatedAccess ? (
            <button type="button" onClick={async (e) => {
              e.stopPropagation();
              if (!schoolId) return;
              const newVal = !form.isSecure;
              setForms(prev => prev.map(f => f.id === form.id ? { ...f, isSecure: newVal } : f));
              try {
                await EmployeeService.updateEmployeeFormTemplate({ id: form.id, schoolId, formName: form.name, filloutFormId: form.link !== '#' ? form.link : undefined, status: form.status, dueDate: form.dueDate || undefined, isSecure: newVal });
                showToast('success', newVal ? 'Marked as Secure' : 'Secure flag removed');
              } catch {
                setForms(prev => prev.map(f => f.id === form.id ? { ...f, isSecure: !newVal } : f));
                showToast('error', 'Failed to update');
              }
            }} title={form.isSecure ? 'Click to remove Secure flag' : 'Click to mark as Secure'} className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded flex-shrink-0 cursor-pointer transition-colors ${form.isSecure ? 'bg-amber-100 text-amber-800 hover:bg-amber-200' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}>
              <ShieldCheck className="h-3 w-3"/>{form.isSecure ? 'Secure' : 'Not Secure'}
            </button>
          ) : form.isSecure ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold bg-amber-100 text-amber-800 rounded flex-shrink-0"><ShieldCheck className="h-3 w-3"/>Secure</span>
          ) : null}
        </div>
      )
    },
    {
      id: 'due_date',
      header: 'Due Date',
      className: 'w-[12%]',
      hideInCardBody: true,
      cell: (form) => (
        <span className="text-xs font-semibold text-slate-600">
          {form.dueDate ? new Date(form.dueDate).toLocaleDateString('en-US') : 'No due date'}
        </span>
      )
    },
    {
      id: 'link',
      header: 'Form Link',
      className: 'w-[28%]',
      hideInCardBody: true,
      cell: (form) => (
        <div className="flex items-center text-xs font-semibold text-[#0F2D52] max-w-xs">
          <LinkIcon className="h-3.5 w-3.5 mr-1.5 text-slate-400 flex-shrink-0" />
          {form.link && form.link !== '#' ? (
            <a href={form.link} target="_blank" rel="noreferrer" className="hover:underline truncate flex-1 font-medium text-[#1a6fc4]">
              {form.link}
            </a>
          ) : (
            <span className="text-slate-400 font-medium">Not provided</span>
          )}
        </div>
      )
    },
    {
      id: 'status',
      header: 'Status',
      className: 'w-[12%]',
      hideInCardBody: true,
      cell: (form) => (
        <Badge variant={getStatusBadgeVariant(form.status)} className={`text-[10px] font-bold rounded-full px-2.5 py-0.5 ${getStatusBadgeClass(form.status)}`}>
          {getStatusDisplay(form.status)}
        </Badge>
      )
    },
    {
      id: 'pdf_template',
      header: 'Template',
      className: 'w-[18%]',
      hideInCardBody: true,
      cell: (form) => form.pdfFileName && schoolId ? (
        <div className="flex items-center gap-1" aria-label={`Template actions for ${form.name}`} onClick={e => e.stopPropagation()}>
          <Button variant="ghost" size="icon" title="View template" aria-label="View template" className="h-7 w-7 rounded-lg text-slate-500 hover:text-[#0F2D52]" onClick={async () => { try { window.open(await EmployeeService.getEmployeeFormTemplatePdfUrl(form.id, schoolId), '_blank', 'noopener,noreferrer'); } catch { showToast('error', 'Unable to open PDF template'); } }}><Eye className="h-3.5 w-3.5" /></Button>
          <Button variant="ghost" size="icon" title="Print template" aria-label="Print template" className="h-7 w-7 rounded-lg text-slate-500 hover:text-[#0F2D52]" onClick={async () => { try { window.open(await EmployeeService.getEmployeeFormTemplatePdfUrl(form.id, schoolId), '_blank', 'noopener,noreferrer'); } catch { showToast('error', 'Open the PDF and use your browser print action.'); } }}><Printer className="h-3.5 w-3.5" /></Button>
          <Button variant="ghost" size="icon" title="Download template" aria-label="Download template" className="h-7 w-7 rounded-lg text-slate-500 hover:text-[#0F2D52]" onClick={async () => { try { window.open(await EmployeeService.getEmployeeFormTemplatePdfUrl(form.id, schoolId, true), '_blank', 'noopener,noreferrer'); } catch { showToast('error', 'Unable to download PDF template'); } }}><Download className="h-3.5 w-3.5" /></Button>
        </div>
      ) : <span className="text-xs text-slate-400">—</span>
    },
    {
      id: 'actions',
      header: 'Actions',
      className: 'w-[10%] text-center whitespace-nowrap',
      hideInCardBody: true,
      cell: (form) => (
        <div onClick={e => e.stopPropagation()}>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg text-slate-400 hover:text-slate-600">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="bg-white rounded-xl border border-slate-100 shadow-xl">
            {form.link && form.link !== '#' && (
              <DropdownMenuItem className="cursor-pointer text-xs" onClick={() => window.open(form.link, '_blank')}>
                <Eye className="h-4 w-4 mr-2 text-slate-400" /> View Form
              </DropdownMenuItem>
            )}
            {form.pdfFileName && schoolId && <>
              <DropdownMenuItem className="cursor-pointer text-xs" onClick={async () => { try { window.open(await EmployeeService.getEmployeeFormTemplatePdfUrl(form.id, schoolId), '_blank', 'noopener,noreferrer'); } catch { showToast('error', 'Unable to open PDF template'); } }}>
                <Eye className="h-4 w-4 mr-2 text-slate-400" /> View template
              </DropdownMenuItem>
            </>}
            <DropdownMenuItem className="cursor-pointer text-xs" onClick={() => openEditDialog(form)}>
              <Edit className="h-4 w-4 mr-2 text-slate-400" /> Edit Form
            </DropdownMenuItem>
            {form.status !== 'inactive' && (
              <DropdownMenuItem className="cursor-pointer text-xs" onClick={() => { setSelectedFormForAssign(form); setIsAssignToAllDialogOpen(true); }}>
                <School className="h-4 w-4 mr-2 text-slate-400" /> Assign to All Staff
              </DropdownMenuItem>
            )}
            {form.status !== 'inactive' && (
              <DropdownMenuItem className="cursor-pointer text-xs" onClick={() => openAssignDialog(form)}>
                <UserPlus className="h-4 w-4 mr-2 text-slate-400" /> Assign to Teacher
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
        </div>
      )
    }
  ], [schoolId, showToast, hasElevatedAccess]);

  if (loading && forms.length === 0) {
    return (
      
        <div className="flex items-center justify-center min-h-[400px] bg-white rounded-2xl border border-slate-100 shadow-xs mt-12 sm:mt-10 p-12  mx-auto">
          <div className="text-center animate-pulse">
            <div className="animate-spin rounded-full border-b-2 border-[#0F2D52] mx-auto mb-3 h-8 w-8"></div>
            <p className="text-slate-500 text-sm font-semibold">Loading employee forms...</p>
          </div>
        </div>
      
    );
  }

  const activeForms = forms.filter(f => f.status === 'active' || f.status === 'school_default');
  const inactiveForms = forms.filter(f => f.status === 'inactive');

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="container mx-auto px-2 sm:px-4 py-0 sm:pt-12  space-y-6 pb-12"
      >
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mt-16 sm:mt-4 bg-white p-5 sm:p-6 rounded-2xl border border-slate-100 shadow-xs">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-950 tracking-tight">Teacher Forms Management</h1>
            <p className="text-xs sm:text-sm text-slate-400 font-semibold mt-0.5">Manage and assign form templates to teachers</p>
          </div>
          <Button
            onClick={() => { resetForm(); setIsAddDialogOpen(true); }}
            className="bg-gradient-to-br from-[#0F2D52] to-[#1E4B83] text-white hover:opacity-95 rounded-xl font-bold shadow-xs border-none h-10 px-4 w-full sm:w-auto text-xs"
            size="sm"
          >
            <Plus className="h-4 w-4 mr-1.5" /> Add New Form
          </Button>
        </div>

        {/* Stat Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
          <StatCard
            label="Total Forms"
            value={forms.length}
            icon={FileText}
            iconBgClass="bg-[#EFF5FB]"
            iconColorClass="text-[#0F2D52]"
            className="h-full border border-slate-100 hover:shadow-md transition-all duration-300 rounded-2xl shadow-xs"
          />
          <StatCard
            label="Active Forms"
            value={activeForms.length}
            icon={CheckCircle}
            iconBgClass="bg-emerald-50"
            iconColorClass="text-emerald-600"
            className="h-full border border-slate-100 hover:shadow-md transition-all duration-300 rounded-2xl shadow-xs"
          />
          <StatCard
            label="Inactive Forms"
            value={inactiveForms.length}
            icon={AlertCircle}
            iconBgClass="bg-amber-50"
            iconColorClass="text-amber-600"
            className="h-full border border-slate-100 hover:shadow-md transition-all duration-300 rounded-2xl shadow-xs"
          />
        </div>

        {/* Form Directory */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden hover:shadow-md transition-all duration-300">
          <CardContent className="p-0">
            <div className="p-4 sm:p-6 border-b border-slate-50 bg-slate-50/50">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Form Directory</h2>
                  <p className="text-xs text-slate-400 font-semibold mt-0.5">{filteredForms.length} of {forms.length} forms</p>
                </div>

                {/* View Toggle */}
                <div className="flex items-center gap-1 bg-slate-100/80 p-1 rounded-xl border border-slate-200/50 self-start sm:self-auto shadow-xs">
                  <button
                    type="button"
                    onClick={() => handleViewModeChange('table')}
                    className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg text-xs font-bold transition-all ${viewMode === 'table' ? 'bg-white text-[#0F2D52] shadow-xs' : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50/50'}`}
                  >
                    <List className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Table View</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleViewModeChange('card')}
                    className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg text-xs font-bold transition-all ${viewMode === 'card' ? 'bg-white text-[#0F2D52] shadow-xs' : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50/50'}`}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Card View</span>
                  </button>
                </div>
              </div>

              {/* Tabs */}
              <Tabs value={activeTab} onValueChange={(v) => { setActiveTab(v as any); setCurrentPage(1); }} className="mb-4">
                <TabsList className="w-full justify-start overflow-x-auto h-auto p-1 bg-slate-100/60 border border-slate-100 rounded-xl gap-1">
                  <TabsTrigger value="active" className="text-xs font-bold px-4 py-2 rounded-lg data-[state=active]:bg-white data-[state=active]:text-[#0F2D52] data-[state=active]:shadow-sm transition-all">
                    Active ({activeForms.length})
                  </TabsTrigger>
                  <TabsTrigger value="inactive" className="text-xs font-bold px-4 py-2 rounded-lg data-[state=active]:bg-white data-[state=active]:text-[#0F2D52] data-[state=active]:shadow-sm transition-all">
                    Inactive ({inactiveForms.length})
                  </TabsTrigger>
                </TabsList>
              </Tabs>

              {/* Search + Sort */}
              <div className="flex items-center gap-2 mb-3">
                <div className="relative flex-1 min-w-0">
                  <Search className={`absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 transition-colors ${searchQuery ? 'text-[#0F2D52]' : 'text-slate-400'}`} />
                  <Input
                    placeholder="Search forms..."
                    className="pl-9 h-10 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] transition-all"
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                  />
                </div>
                <SortDropdown
                  currentSortBy={sortBy}
                  currentSortOrder={sortOrder}
                  options={sortOptions}
                  labels={sortLabels}
                  onSort={(by, order) => { setSortBy(by); setSortOrder(order); }}
                />
              </div>

              {/* Status Filter */}
              <Select value={statusFilter} onValueChange={(val) => { setStatusFilter(val); setCurrentPage(1); }}>
                <SelectTrigger className="w-full h-10 rounded-xl border-slate-200 text-xs font-semibold bg-white focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52]">
                  <SelectValue placeholder="Filter by status" />
                </SelectTrigger>
                <SelectContent className="bg-white rounded-xl border border-slate-100 shadow-xl">
                  <SelectItem value="all" className="cursor-pointer text-xs">All Statuses</SelectItem>
                  <SelectItem value="active" className="cursor-pointer text-xs">Active</SelectItem>
                  <SelectItem value="inactive" className="cursor-pointer text-xs">Inactive</SelectItem>
                  <SelectItem value="school_default" className="cursor-pointer text-xs">Default</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Data Grid */}
            <DataGrid
              data={paginatedForms}
              columns={formColumns}
              viewMode={viewMode}
              loading={loading}
              loadingMessage="Loading forms..."
              emptyMessage="No forms match the current filters."
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={filteredForms.length}
              itemsPerPage={itemsPerPage}
              onPageChange={setCurrentPage}
              onPageSizeChange={setItemsPerPage}
              onRowClick={(form) => navigate(`/${schoolSlug}/admin/staff-forms/${form.id}`)}
              gridClassName="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
              renderCard={(form) => (
                <div key={form.id} className="relative rounded-2xl border border-slate-100 bg-white shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all duration-200">
                  <div className="p-4 flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#0F2D52] to-[#1E4B83] text-white flex items-center justify-center flex-shrink-0">
                      <FileText className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-bold text-sm text-slate-900 truncate leading-tight">{form.name}</h3>
                        {hasElevatedAccess ? (
                          <button type="button" onClick={async (e) => {
                            e.stopPropagation();
                            if (!schoolId) return;
                            const newVal = !form.isSecure;
                            setForms(prev => prev.map(f => f.id === form.id ? { ...f, isSecure: newVal } : f));
                            try {
                              await EmployeeService.updateEmployeeFormTemplate({ id: form.id, schoolId, formName: form.name, filloutFormId: form.link !== '#' ? form.link : undefined, status: form.status, dueDate: form.dueDate || undefined, isSecure: newVal });
                              showToast('success', newVal ? 'Marked as Secure' : 'Secure flag removed');
                            } catch {
                              setForms(prev => prev.map(f => f.id === form.id ? { ...f, isSecure: !newVal } : f));
                              showToast('error', 'Failed to update');
                            }
                          }} title={form.isSecure ? 'Click to remove Secure flag' : 'Click to mark as Secure'} className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded flex-shrink-0 cursor-pointer transition-colors ${form.isSecure ? 'bg-amber-100 text-amber-800 hover:bg-amber-200' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}>
                            <ShieldCheck className="h-3 w-3"/>{form.isSecure ? 'Secure' : 'Not Secure'}
                          </button>
                        ) : form.isSecure ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold bg-amber-100 text-amber-800 rounded flex-shrink-0"><ShieldCheck className="h-3 w-3"/>Secure</span>
                        ) : null}
                      </div>
                      <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                        Due: {form.dueDate ? new Date(form.dueDate).toLocaleDateString('en-US') : 'No due date'}
                      </p>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="sm" className="h-8 px-2 rounded-xl text-slate-400 hover:text-[#0F2D52] hover:bg-slate-50 flex-shrink-0">
                          <MoreHorizontal className="h-3.5 w-3.5" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="bg-white rounded-xl border border-slate-100 shadow-xl z-50">
                        {form.link && form.link !== '#' && (
                          <DropdownMenuItem className="cursor-pointer text-xs" onClick={() => window.open(form.link, '_blank')}>
                            <Eye className="h-4 w-4 mr-2 text-slate-400" /> View Form
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem className="cursor-pointer text-xs" onClick={() => openEditDialog(form)}>
                          <Edit className="h-4 w-4 mr-2 text-slate-400" /> Edit Form
                        </DropdownMenuItem>
                        {form.status !== 'inactive' && (
                          <DropdownMenuItem className="cursor-pointer text-xs" onClick={() => { setSelectedFormForAssign(form); setIsAssignToAllDialogOpen(true); }}>
                            <School className="h-4 w-4 mr-2 text-slate-400" /> Assign to All Staff
                          </DropdownMenuItem>
                        )}
                        {form.status !== 'inactive' && (
                          <DropdownMenuItem className="cursor-pointer text-xs" onClick={() => openAssignDialog(form)}>
                            <UserPlus className="h-4 w-4 mr-2 text-slate-400" /> Assign to Teacher
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>

                  <div className="mx-4 border-t border-slate-50" />

                  <div className="px-4 py-3 flex items-center justify-between gap-2">
                    <Badge variant={getStatusBadgeVariant(form.status)} className={`text-[10px] font-bold rounded-full px-2.5 py-0.5 flex-shrink-0 ${getStatusBadgeClass(form.status)}`}>
                      {getStatusDisplay(form.status)}
                    </Badge>
                    {form.link && form.link !== '#' ? (
                      <a href={form.link} target="_blank" rel="noreferrer" className="text-[11px] font-medium text-[#1a6fc4] hover:underline truncate max-w-[140px]">
                        {form.link}
                      </a>
                    ) : (
                      <span className="text-[11px] text-slate-400 italic">No link</span>
                    )}
                  </div>
                </div>
              )}
            />
          </CardContent>
        </div>
      </motion.div>

      {/* Add Form Modal */}
      <AddFormModal
        isOpen={isAddDialogOpen}
        onClose={() => { resetForm(); setIsAddDialogOpen(false); }}
        onSubmit={handleAddForm}
        formName={formName}
        setFormName={setFormName}
        formLink={formLink}
        setFormLink={setFormLink}
        formDueDate={formDueDate}
        setFormDueDate={setFormDueDate}
        formStatus={formStatus}
        setFormStatus={(v) => setFormStatus(v as FormStatus)}
        formErrors={formErrors}
        setFormErrors={setFormErrors}
        isSubmitting={isAddingForm}
        pdfFile={pdfFile}
        setPdfFile={setPdfFile}
        isSecure={isSecureForm}
        setIsSecure={hasElevatedAccess ? setIsSecureForm : undefined}
      />

      {/* Edit Form Modal */}
      <AddFormModal
        isOpen={isEditDialogOpen}
        onClose={() => { setIsEditDialogOpen(false); }}
        onSubmit={handleEditForm}
        formName={formName}
        setFormName={setFormName}
        formLink={formLink}
        setFormLink={setFormLink}
        formDueDate={formDueDate}
        setFormDueDate={setFormDueDate}
        formStatus={formStatus}
        setFormStatus={(v) => setFormStatus(v as FormStatus)}
        formErrors={formErrors}
        setFormErrors={setFormErrors}
        isSubmitting={false}
        title="Edit Form"
        submitButtonText="Save Changes"
        pdfFile={pdfFile}
        setPdfFile={setPdfFile}
        existingPdfFileName={selectedForm?.pdfFileName}
        onRemoveExistingPdf={async () => { if (!selectedForm || !schoolId) return; await EmployeeService.removeEmployeeFormTemplatePdf(selectedForm.id, schoolId); setSelectedForm({ ...selectedForm, pdfFileName: undefined }); showToast('success', 'PDF template removed'); }}
        isSecure={isSecureForm}
        setIsSecure={hasElevatedAccess ? setIsSecureForm : undefined}
      />

      {/* Assign Form Dialog */}
      <Dialog open={isAssignDialogOpen} onOpenChange={(open) => { if (!open) { setSelectedEmployeeId(''); setSelectedRecipientIsAdmin(false); setSelectedRecipientIsVendor(false); } setIsAssignDialogOpen(open); }}>
        <DialogContent className="w-[95vw] max-w-md rounded-2xl shadow-lg border border-slate-100 bg-white p-6 overflow-visible" onInteractOutside={() => { setEmployeeSearchOpen(false); setEmployeeSearchQuery(''); }}>
          <DialogHeader className="mb-4">
            <DialogTitle className="text-lg font-bold text-slate-900">Assign Form</DialogTitle>
          </DialogHeader>
          <div className="py-2 space-y-4 overflow-visible">
            <p className="text-sm text-slate-600">
              Assigning form: <strong className="text-[#0F2D52]">{selectedFormForAssign?.name}</strong>
            </p>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-400 mb-1.5">Select Employee, Vendor or Admin</label>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => { setEmployeeSearchOpen(!employeeSearchOpen); setEmployeeSearchQuery(''); }}
                  className="w-full h-10 flex items-center justify-between px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] transition-all"
                >
                  <span className={selectedEmployeeId ? 'text-slate-900' : 'text-slate-400'}>
                    {selectedEmployeeId
                      ? (() => {
                          const memberType = selectedRecipientIsVendor ? 'vendor' : selectedRecipientIsAdmin ? 'admin' : 'employee';
                          const m = members.find(m => m.id === selectedEmployeeId && m.memberType === memberType);
                          if (!m) return 'Choose...';
                          const suffix = m.memberType === 'admin' ? ' (Admin)' : m.memberType === 'vendor' ? ' (Vendor)' : '';
                          return `${m.firstName} ${m.lastName}${suffix}`;
                        })()
                      : 'Choose an employee, vendor, or admin...'}
                  </span>
                  <ChevronsUpDown className="h-4 w-4 text-slate-400 flex-shrink-0" />
                </button>

                {employeeSearchOpen && (
                  <div className="absolute z-50 top-full left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden">
                    <div className="p-2">
                      <input
                        type="text"
                        autoFocus
                        placeholder="Search employee or admin..."
                        value={employeeSearchQuery}
                        onChange={(e) => setEmployeeSearchQuery(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] bg-white"
                      />
                    </div>
                    <div className="max-h-64 overflow-y-auto pb-1">
                      {isLoadingAssignments ? (
                        <div className="flex items-center justify-center py-6">
                          <div className="animate-spin h-5 w-5 rounded-full border-b-2 border-[#0F2D52]" />
                        </div>
                      ) : (() => {
                        const q = employeeSearchQuery.toLowerCase();
                        const filteredEmps = members.filter(m => m.memberType === 'employee' && `${m.firstName} ${m.lastName}`.toLowerCase().includes(q));
                        const filteredVendors = members.filter(m => m.memberType === 'vendor' && `${m.firstName} ${m.lastName}`.toLowerCase().includes(q));
                        const filteredAdmins = members.filter(m => m.memberType === 'admin' && `${m.firstName} ${m.lastName}`.toLowerCase().includes(q));
                        const hasResults = filteredEmps.length > 0 || filteredVendors.length > 0 || filteredAdmins.length > 0;
                        if (!hasResults) return <div className="text-sm text-slate-400 py-4 text-center">No results found</div>;
                        return <>
                          {filteredEmps.length > 0 && <>
                            <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400 bg-slate-50">Employees</div>
                            {filteredEmps.map(m => {
                              const isAssigned = assignedUserIds.has(m.id);
                              return (
                                <button key={m.id} type="button"
                                  disabled={isAssigned}
                                  onClick={() => { if (!isAssigned) { setSelectedEmployeeId(m.id); setSelectedRecipientIsAdmin(false); setSelectedRecipientIsVendor(false); setEmployeeSearchOpen(false); setEmployeeSearchQuery(''); } }}
                                  className={`w-full flex items-center gap-2 px-3 py-2.5 text-sm text-left transition-colors ${isAssigned ? 'opacity-50 cursor-not-allowed bg-slate-50' : 'hover:bg-slate-100'}`}
                                >
                                  <Check className={`h-4 w-4 flex-shrink-0 text-[#0F2D52] ${selectedEmployeeId === m.id && !selectedRecipientIsAdmin && !selectedRecipientIsVendor ? 'opacity-100' : 'opacity-0'}`} />
                                  <div className="flex-1 min-w-0">
                                    <div className="font-medium text-slate-900 truncate">{m.firstName} {m.lastName}</div>
                                  </div>
                                  {isAssigned && <span className="shrink-0 rounded-full bg-green-50 px-2 py-0.5 text-[10px] font-bold text-green-700">Assigned</span>}
                                </button>
                              );
                            })}
                          </>}
                          {filteredVendors.length > 0 && <>
                            <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400 bg-slate-50">Vendors</div>
                            {filteredVendors.map(vendor => {
                              const isAssigned = assignedUserIds.has(vendor.id);
                              return (
                                <button key={vendor.id} type="button"
                                  disabled={isAssigned}
                                  onClick={() => { if (!isAssigned) { setSelectedEmployeeId(vendor.id); setSelectedRecipientIsAdmin(false); setSelectedRecipientIsVendor(true); setEmployeeSearchOpen(false); setEmployeeSearchQuery(''); } }}
                                  className={`w-full flex items-center gap-2 px-3 py-2.5 text-sm text-left transition-colors ${isAssigned ? 'opacity-50 cursor-not-allowed bg-slate-50' : 'hover:bg-slate-100'}`}
                                >
                                  <Check className={`h-4 w-4 flex-shrink-0 text-[#0F2D52] ${selectedEmployeeId === vendor.id && selectedRecipientIsVendor ? 'opacity-100' : 'opacity-0'}`} />
                                  <div className="flex-1 min-w-0">
                                    <div className="font-medium text-slate-900 truncate">{vendor.firstName} {vendor.lastName}</div>
                                    <div className="text-xs text-teal-600 truncate">{vendor.email}</div>
                                  </div>
                                  {isAssigned
                                    ? <span className="shrink-0 rounded-full bg-green-50 px-2 py-0.5 text-[10px] font-bold text-green-700">Assigned</span>
                                    : <span className="shrink-0 rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-teal-700">Vendor</span>}
                                </button>
                              );
                            })}
                          </>}
                          {filteredAdmins.length > 0 && <>
                            <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400 bg-slate-50">Admin & Leadership</div>
                            {filteredAdmins.map(admin => {
                              const isAssigned = assignedUserIds.has(admin.id);
                              return (
                                <button key={admin.id} type="button"
                                  disabled={isAssigned}
                                  onClick={() => { if (!isAssigned) { setSelectedEmployeeId(admin.id); setSelectedRecipientIsAdmin(true); setSelectedRecipientIsVendor(false); setEmployeeSearchOpen(false); setEmployeeSearchQuery(''); } }}
                                  className={`w-full flex items-center gap-2 px-3 py-2.5 text-sm text-left transition-colors ${isAssigned ? 'opacity-50 cursor-not-allowed bg-slate-50' : 'hover:bg-slate-100'}`}
                                >
                                  <Check className={`h-4 w-4 flex-shrink-0 text-[#0F2D52] ${selectedEmployeeId === admin.id && selectedRecipientIsAdmin ? 'opacity-100' : 'opacity-0'}`} />
                                  <div className="flex-1 min-w-0">
                                    <div className="font-medium text-slate-900 truncate">{admin.firstName} {admin.lastName}</div>
                                    <div className="text-xs text-blue-600 truncate">{admin.email}</div>
                                  </div>
                                  {isAssigned
                                    ? <span className="shrink-0 rounded-full bg-green-50 px-2 py-0.5 text-[10px] font-bold text-green-700">Assigned</span>
                                    : <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${admin.role === 'Owner' ? 'bg-amber-50 text-amber-700' : admin.role === 'SuperAdmin' ? 'bg-indigo-50 text-indigo-700' : 'bg-blue-50 text-blue-700'}`}>{admin.role || 'Admin'}</span>}
                                </button>
                              );
                            })}
                          </>}
                        </>;
                      })()}
                    </div>

                  </div>
                )}
              </div>
            </div>
          </div>
          <DialogFooter className="mt-6 flex-col sm:flex-row gap-2">
            <Button variant="outline" onClick={() => { setIsAssignDialogOpen(false); setSelectedEmployeeId(''); setSelectedRecipientIsAdmin(false); setSelectedRecipientIsVendor(false); }} disabled={isAssigningToEmployee} className="w-full sm:w-auto h-10 rounded-xl bg-white text-[#0F2D52] border border-[#0F2D52] hover:bg-[#0F2D52] hover:text-white transition-all">
              Cancel
            </Button>
            <Button onClick={handleAssignToEmployee} disabled={!selectedEmployeeId || isAssigningToEmployee} className="w-full sm:w-auto h-10 rounded-xl bg-[#0F2D52] hover:bg-[#163e6b] text-white font-semibold transition-all">
              {isAssigningToEmployee ? (
                <>
                  <svg className="animate-spin h-4 w-4 mr-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Assigning...
                </>
              ) : 'Assign Form'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isAssignToAllDialogOpen} onOpenChange={setIsAssignToAllDialogOpen}>
        <DialogContent className="w-[95vw] max-w-md rounded-2xl shadow-lg border border-slate-100 bg-white p-6">
          <DialogHeader className="mb-4">
            <DialogTitle className="text-lg font-bold text-slate-900">Assign Form to All</DialogTitle>
          </DialogHeader>
          <div className="py-2">
            <p className="text-sm text-slate-600 leading-relaxed">
              Assign <strong className="text-[#0F2D52]">{selectedFormForAssign?.name}</strong> to all active staff{adminUsers.length > 0 ? ` and ${adminUsers.length} admin${adminUsers.length === 1 ? '' : 's'}` : ''} in this school? Anyone who already has this form will be skipped.
            </p>
          </div>
          <DialogFooter className="mt-6 flex-col sm:flex-row gap-2">
            <Button variant="outline" onClick={() => setIsAssignToAllDialogOpen(false)} disabled={isAssigningToAll} className="w-full sm:w-auto h-10 rounded-xl bg-white text-[#0F2D52] border border-[#0F2D52] hover:bg-[#0F2D52] hover:text-white transition-all">
              Cancel
            </Button>
            <Button onClick={handleAssignToAllEmployees} disabled={isAssigningToAll} className="w-full sm:w-auto h-10 rounded-xl bg-[#0F2D52] hover:bg-[#163e6b] text-white font-semibold transition-all">
              {isAssigningToAll
                ? <><span className="animate-spin h-4 w-4 mr-2 border-2 border-white border-t-transparent rounded-full inline-block" />Assigning...</>
                : 'Assign to All'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
