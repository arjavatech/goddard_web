import React, { useEffect, useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Badge } from '../../components/ui/badge';
import { Checkbox } from '../../components/ui/checkbox';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../../components/ui/dropdown-menu';
import { Search, Mail, Calendar, AlertTriangle, CheckCircle, Clock, Filter, ShieldCheck, Trash2, X, ChevronDown, Download, LayoutGrid, List, Upload } from 'lucide-react';
import { SortDropdown, SortOption } from '../../components/ui/sort-dropdown';
import { DueForm, bulkReviewStudentFormAssignments, bulkDeleteStudentFormAssignments, updateStudentFormAssignmentSecure, bulkSecureStudentFormAssignments } from '../../services/api/admin';
import { useToast } from '../../contexts/ToastContext';
import { apiBaseUrl } from '../../config/env';
import { getAuthToken } from '../../services/auth/session';
import { Pagination, MobilePagination } from '../../components/ui/pagination';
import { PageSizeSelector } from '../../components/ui/page-size-selector';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../components/ui/select';
import { usePagination } from '../../hooks/usePagination';
import { usePageSize } from '../../hooks/usePageSize';
import { PageLoader } from '../../components/ui/page-loader';
import { StatCard } from '../../components/ui/stat-card';
import { downloadCSV, printAsPDF } from '../../lib/export';
import { ManualUploadModal } from '../../components/admin/ManualUploadModal';
import { useUserContext } from '../../contexts/UserContext';
import { useNavCounts } from '../../contexts/NavCountsContext';


type DueFormStatus = 'pending' | 'completed' | 'overdue' | 'submitted' | 'in_progress';
type LocalDueForm = Omit<DueForm, 'status'> & { status: DueFormStatus };

export function DueForms() {
  const [dueForms, setDueForms] = useState<LocalDueForm[]>([]);
  const [filteredForms, setFilteredForms] = useState<LocalDueForm[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [classroomFilter, setClassroomFilter] = useState<string[]>([]);
  const [formFilter, setFormFilter] = useState<string[]>([]);
  const [statusFilter, setStatusFilter] = useState<string[]>([]);
  const [secureFilter, setSecureFilter] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [selectedForms, setSelectedForms] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [windowWidth, setWindowWidth] = useState(() => typeof window !== 'undefined' ? window.innerWidth : 1200);
  const [viewMode, setViewMode] = useState<'card' | 'table'>(() => (localStorage.getItem('dueFormsViewMode') as 'card' | 'table') || 'table');
  const handleViewModeChange = (mode: 'card' | 'table') => { setViewMode(mode); localStorage.setItem('dueFormsViewMode', mode); };
  const [itemsPerPage, setItemsPerPage] = usePageSize('studentDueForms', 10);
  const [refreshKey, setRefreshKey] = useState(0);
  useEffect(() => {
    const handleResize = () => { 
      setWindowWidth(window.innerWidth);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);
  const [remindingFormIds, setRemindingFormIds] = useState<Set<string>>(new Set());
  const [bulkRemindLoading, setBulkRemindLoading] = useState(false);
  const [bulkApproveLoading, setBulkApproveLoading] = useState(false);
  const [bulkRejectLoading, setBulkRejectLoading] = useState(false);
  const [bulkRejectOpen, setBulkRejectOpen] = useState(false);
  const [bulkRejectReason, setBulkRejectReason] = useState('');
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [isBulkDeleteLoading, setIsBulkDeleteLoading] = useState(false);
  const [bulkSecureTarget, setBulkSecureTarget] = useState<boolean | null>(null);
  const [isBulkSecureLoading, setIsBulkSecureLoading] = useState(false);
  const [pendingRowSecure, setPendingRowSecure] = useState<{ rowId: string; assignmentId: string; name: string; newVal: boolean } | null>(null);
  const [isRowSecureLoading, setIsRowSecureLoading] = useState(false);
  const { showToast } = useToast();
  const { userData } = useUserContext();
  const { refreshCounts } = useNavCounts();
  const [isManualUploadOpen, setIsManualUploadOpen] = useState(false);
  const [selectedFormForUpload, setSelectedFormForUpload] = useState<LocalDueForm | null>(null);

  const schoolId = localStorage.getItem('schoolId');
  const isSuperAdminOrOwner = userData?.role?.toLowerCase() === 'superadmin';

  const handleMultiSelectChange = (value: string, currentValues: string[], setter: (values: string[]) => void) => {
    if (currentValues.includes(value)) {
      setter(currentValues.filter(v => v !== value));
    } else {
      setter([...currentValues, value]);
    }
  };

  const MultiSelectDropdown = ({
    value,
    onValueChange,
    options,
    placeholder,
    
  }: {
    value: string[],
    onValueChange: (values: string[]) => void,
    options: string[],
    placeholder: string,
    label: string
  }) => {
    const [isOpen, setIsOpen] = useState(false);

    return (
      <div className="relative">
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="flex min-h-10 w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] transition-all gap-2"
        >
          <div className="flex flex-wrap gap-1 flex-1">
            {value.length === 0 ? (
              <span className="text-slate-400 font-semibold">{placeholder}</span>
            ) : (
              value.map(v => (
                <span
                  key={v}
                  className="inline-flex items-center gap-1 bg-[#EFF5FB] text-[#0F2D52] text-[10px] font-bold px-2 py-0.5 rounded-full border border-[#0F2D52]/10"
                >
                  {v}
                  <span
                    role="button"
                    onClick={e => { e.stopPropagation(); handleMultiSelectChange(v, value, onValueChange); }}
                    className="hover:text-red-500 transition-colors cursor-pointer leading-none"
                  >×</span>
                </span>
              ))
            )}
          </div>
          <ChevronDown className={`h-4 w-4 flex-shrink-0 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        </button>
        {isOpen && (
          <div className="absolute z-50 mt-1 w-full rounded-xl border border-slate-100 bg-white shadow-xl overflow-hidden">
            <div className="p-1.5 max-h-52 overflow-y-auto space-y-0.5">
              {options.length > 0 && (
                <div
                  className={`flex cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-xs font-semibold transition-colors border-b border-slate-100 mb-0.5 ${
                    value.length === options.length ? 'bg-[#EFF5FB] text-[#0F2D52]' : 'text-slate-700 hover:bg-slate-50'
                  }`}
                  onClick={() => onValueChange(value.length === options.length ? [] : [...options])}
                >
                  <span>Select All</span>
                  {value.length === options.length && (
                    <span className="h-4 w-4 rounded-full bg-[#0F2D52] text-white flex items-center justify-center text-[10px] font-bold flex-shrink-0">✓</span>
                  )}
                </div>
              )}
              {options.map((option) => {
                const selected = value.includes(option);
                return (
                  <div
                    key={option}
                    className={`flex cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                      selected ? 'bg-[#EFF5FB] text-[#0F2D52]' : 'text-slate-700 hover:bg-slate-50'
                    }`}
                    onClick={() => handleMultiSelectChange(option, value, onValueChange)}
                  >
                    <span>{option}</span>
                    {selected && (
                      <span className="h-4 w-4 rounded-full bg-[#0F2D52] text-white flex items-center justify-center text-[10px] font-bold flex-shrink-0">✓</span>
                    )}
                  </div>
                );
              })}
              {options.length === 0 && (
                <div className="px-3 py-2 text-xs text-slate-400 font-semibold">No options available</div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  useEffect(() => {
    let isMounted = true;
    (async () => {
      try {
        if (refreshKey === 0) setLoading(true);
        // const user = await fetchUserContext();
        if (!schoolId) return;

        const response = await fetch(`${apiBaseUrl}/enrollments?school_id=${schoolId}`, {
          method: 'GET',
          headers: {
            'X-API-Key': 'test-owner-key-2024',
            'Content-Type': 'application/json'
          }
        });

        if (response.ok) {
          const data = await response.json();
          const enrollments = data.enrollments || [];

          // Map enrollments to due forms
          const mappedForms: LocalDueForm[] = [];
          
          enrollments.forEach((enrollment: any) => {
            Object.entries(enrollment.forms || {}).forEach(([formName, formData]: [string, any]) => {
              const today = new Date();
              
              // Parse DD-MM-YYYY format
              let dueDate = null;
              if (formData.due_date) {
                const parts = formData.due_date.split('-');
                if (parts.length === 3) {
                  const [day, month, year] = parts;
                  dueDate = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
                }
              }
              
              const submittedStatuses = new Set(['submitted', 'received']);
              const inProgressStatuses = new Set(['in progress', 'in_progress']);
              let status: 'pending' | 'completed' | 'overdue' | 'submitted' | 'in_progress' = 'pending';
              if (formData.status === 'approved') {
                status = 'completed';
              } else if (formData.status && inProgressStatuses.has(formData.status.toLowerCase().replace(/_/g, ' '))) {
                status = 'in_progress';
              } else if (formData.status && submittedStatuses.has(formData.status.toLowerCase().replace(/_/g, ' '))) {
                status = 'submitted';
              } else if (dueDate && dueDate < today) {
                status = 'overdue';
              }

              // Skip completed, submitted, and in_progress (awaiting admin approval) forms
              if (status === 'completed' || status === 'submitted' || status === 'in_progress') {
                return;
              }
              
              // Combine parent names and emails
              let parentName = `${enrollment.parent_first_name} ${enrollment.parent_last_name}`;
              let parentEmail = enrollment.primary_email;
              
              if (enrollment.secondary_parent_first_name) {
                parentName += ` & ${enrollment.secondary_parent_first_name} ${enrollment.secondary_parent_last_name}`;
                if (enrollment.secondary_parent_email) {
                  parentEmail += `, ${enrollment.secondary_parent_email}`;
                }
              }
              
              mappedForms.push({
                id: `${enrollment.enrollment_id}-${formName}`,
                studentFormAssignmentId: formData.assignment_id || '',
                formName,
                studentName: `${enrollment.child_first_name} ${enrollment.child_last_name}`,
                classroomName: enrollment.class_name || 'Unassigned',
                parentName,
                parentEmail,
                dueDate: formData.due_date || null,
                status,
                assignedDate: formData.assigned_at || '',
                isSecure: formData.is_secure ?? false,
              });
            });
          });
          
          if (!isMounted) return;
          setDueForms(mappedForms);
          setFilteredForms(mappedForms);
        } else {
          console.error('Failed to fetch enrollments');
        }
      } catch (error) {
        console.error('Error fetching due forms:', error);
      } finally {
        if (isMounted) {
          setLoading(false);
          refreshCounts();
        }
      }
    })();
    
    return () => {
      isMounted = false;
    };
  }, [refreshKey]);

  const allClassrooms = useMemo(() => {
    const set = new Set<string>();
    dueForms.forEach(f => { if (f.classroomName && f.classroomName !== 'Unassigned') set.add(f.classroomName); });
    return Array.from(set).sort();
  }, [dueForms]);

  const allFormNames = useMemo(() => {
    const set = new Set<string>();
    dueForms.forEach(f => set.add(f.formName));
    return Array.from(set).sort();
  }, [dueForms]);

  const activeFilterCount = useMemo(() => {
    return [classroomFilter, formFilter, statusFilter].filter(arr => arr.length > 0).length + (secureFilter ? 1 : 0);
  }, [classroomFilter, formFilter, statusFilter, secureFilter]);

  const clearAllFilters = () => {
    setClassroomFilter([]);
    setFormFilter([]);
    setStatusFilter([]);
    setSecureFilter('');
  };

  const filteredFormsData = useMemo(() => {
    return dueForms.filter(form => {
      const matchesSearch =
        form.formName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        form.studentName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        form.parentName.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesClassroom = classroomFilter.length === 0 || classroomFilter.includes(form.classroomName);
      const matchesForm = formFilter.length === 0 || formFilter.includes(form.formName);
      const matchesStatus = statusFilter.length === 0 || statusFilter.includes(form.status);
      const matchesSecure = !secureFilter || (secureFilter === 'secure' ? form.isSecure : !form.isSecure);

      return matchesSearch && matchesClassroom && matchesForm && matchesStatus && matchesSecure;
    });
  }, [dueForms, isSuperAdminOrOwner, searchQuery, classroomFilter, formFilter, statusFilter, secureFilter]);

  const [sortBy, setSortBy] = useState('formName');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  const sortOptions: SortOption[] = [
    { label: 'Form A→Z', sortBy: 'formName', sortOrder: 'asc' },
    { label: 'Form Z→A', sortBy: 'formName', sortOrder: 'desc' },
    { label: 'Student A→Z', sortBy: 'studentName', sortOrder: 'asc' },
    { label: 'Student Z→A', sortBy: 'studentName', sortOrder: 'desc' },
    { label: 'Classroom A→Z', sortBy: 'classroomName', sortOrder: 'asc' },
    { label: 'Classroom Z→A', sortBy: 'classroomName', sortOrder: 'desc' },
    { label: 'Parent A→Z', sortBy: 'parentName', sortOrder: 'asc' },
    { label: 'Parent Z→A', sortBy: 'parentName', sortOrder: 'desc' },
  ];
  const sortLabels: Record<string, string> = { formName: 'Form', studentName: 'Student', classroomName: 'Classroom', parentName: 'Parent' };

  useEffect(() => {
    const sorted = [...filteredFormsData].sort((a, b) => {
      let aVal: any, bVal: any;
      switch (sortBy) {
        case 'formName': aVal = a.formName; bVal = b.formName; break;
        case 'studentName': aVal = a.studentName; bVal = b.studentName; break;
        case 'classroomName': aVal = a.classroomName; bVal = b.classroomName; break;
        case 'parentName': aVal = a.parentName; bVal = b.parentName; break;
        default: aVal = a.formName; bVal = b.formName;
      }
      if (typeof aVal === 'string') aVal = aVal.toLowerCase();
      if (typeof bVal === 'string') bVal = bVal.toLowerCase();
      const result = sortOrder === 'asc' ? (aVal > bVal ? 1 : -1) : (aVal < bVal ? 1 : -1);
      return result;
    });
    setFilteredForms(sorted);
  }, [filteredFormsData, sortBy, sortOrder]);



  const {
    currentPage,
    totalPages,
    paginatedData: paginatedForms,
    setCurrentPage
  } = usePagination({ data: filteredForms, itemsPerPage });

  const dueFormsExportHeaders = ['Form', 'Student', 'Classroom', 'Parent', 'Parent Email', 'Due Date', 'Status'];
  
  const getDueFormsExportRows = () => filteredForms.map(form => [
    form.formName,
    form.studentName,
    form.classroomName,
    form.parentName,
    form.parentEmail,
    formatDate(form.dueDate),
    form.status
  ]);

  const exportToCSV = () => downloadCSV(
    `due_forms_export_${new Date().toISOString().split('T')[0]}.csv`,
    dueFormsExportHeaders,
    getDueFormsExportRows()
  );

  const exportToPDF = () => printAsPDF('Due Forms Export', dueFormsExportHeaders, getDueFormsExportRows());

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedForms(filteredForms.map(form => form.id));
    } else {
      setSelectedForms([]);
    }
  };

  const handleSelectForm = (formId: string, checked: boolean) => {
    if (checked) {
      setSelectedForms(prev => [...prev, formId]);
    } else {
      setSelectedForms(prev => prev.filter(id => id !== formId));
    }
  };

  const handleSendReminder = async (formIds: string[], isBulk = false) => {
    try {
      if (isBulk) {
        setBulkRemindLoading(true);
      } else {
        setRemindingFormIds(prev => new Set([...prev, ...formIds]));
      }
      if (!schoolId) return;

      const formsToRemind = dueForms.filter(f => formIds.includes(f.id) && f.status !== 'completed');

      if (formsToRemind.length === 0) {
        showToast('error', 'No reminders to send — all selected forms are already completed');
        return;
      }
      
      const reminders = formsToRemind.map(form => ({
        parent_email: form.parentEmail,
        parent_name: form.parentName,
        student_name: form.studentName,
        class_name: form.classroomName,
        form_name: form.formName,
        due_date: form.dueDate || ''
      }));

      const token = await getAuthToken();
      const response = await fetch(`${apiBaseUrl}/emails/bulk-form-reminders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          school_id: schoolId,
          reminders
        })
      });

      if (response.status === 502) {
        showToast('error', 'Email delivery failed. Please try again later or use a different email address.');
        return;
      }

      if (response.ok) {
        const data = await response.json();
        const { total_sent, total_failed, failed_emails, message } = data;
        
        if (total_failed > 0) {
          const failedEmailsList = failed_emails.filter((email: string) => email).join(', ');
          showToast('error', `${message}. Failed emails: ${failedEmailsList}`);
        } else {
          showToast('success', message);
        }
        setSelectedForms([]);
      } else {
        showToast('error', 'Failed to send reminder emails');
      }
    } catch (error) {
      console.error('Error sending reminders:', error);
      showToast('error', 'Failed to send reminder emails');
    } finally {
      if (isBulk) {
        setBulkRemindLoading(false);
      } else {
        setRemindingFormIds(prev => {
          const updated = new Set(prev);
          formIds.forEach(id => updated.delete(id));
          return updated;
        });
      }
    }
  };

  const getSelectedAssignmentIds = () =>
    dueForms.filter(f => selectedForms.includes(f.id)).map(f => f.studentFormAssignmentId).filter(Boolean);

  const reviewableSelectedCount = useMemo(() =>
    dueForms.filter(f =>
      selectedForms.includes(f.id) &&
      !(['pending', 'overdue'] as string[]).includes(f.status as string)
    ).length,
    [dueForms, selectedForms]
  );

  const handleBulkApprove = async () => {
    const reviewableForms = dueForms.filter(f =>
      selectedForms.includes(f.id) &&
      !(['pending', 'overdue'] as string[]).includes(f.status as string) &&
      !(f.isSecure && !isSuperAdminOrOwner)
    );
    const assignmentIds = reviewableForms.map(f => f.studentFormAssignmentId).filter((id): id is string => Boolean(id));
    if (!schoolId || !assignmentIds.length) { showToast('error', 'No submitted forms selected'); return; }
    setBulkApproveLoading(true);
    try {
      await bulkReviewStudentFormAssignments(schoolId, assignmentIds, 'approved');
      const reviewableFormIds = reviewableForms.map(f => f.id);
      setDueForms(prev => prev.filter(f => !reviewableFormIds.includes(f.id)));
      setSelectedForms([]);
      showToast('success', `${assignmentIds.length} form(s) approved`);
    } catch { showToast('error', 'Failed to approve forms'); }
    finally { setBulkApproveLoading(false); }
  };

  const handleBulkReject = async () => {
    const reviewableForms = dueForms.filter(f =>
      selectedForms.includes(f.id) &&
      !(['pending', 'overdue'] as string[]).includes(f.status as string)
    );
    const assignmentIds = reviewableForms.map(f => f.studentFormAssignmentId).filter((id): id is string => Boolean(id));
    if (!schoolId || !assignmentIds.length || !bulkRejectReason.trim()) return;
    setBulkRejectLoading(true);
    try {
      await bulkReviewStudentFormAssignments(schoolId, assignmentIds, 'rejected', bulkRejectReason.trim());
      const reviewableFormIds = reviewableForms.map(f => f.id);
      setDueForms(prev => prev.filter(f => !reviewableFormIds.includes(f.id)));
      setSelectedForms([]); setBulkRejectOpen(false); setBulkRejectReason('');
      showToast('success', `${assignmentIds.length} form(s) rejected`);
    } catch { showToast('error', 'Failed to reject forms'); }
    finally { setBulkRejectLoading(false); }
  };

  const handleBulkDelete = async () => {
    if (!schoolId || !selectedForms.length) return;
    setIsBulkDeleteLoading(true);
    const assignmentIds = dueForms.filter(f => selectedForms.includes(f.id)).map(f => f.studentFormAssignmentId).filter((id): id is string => Boolean(id));
    if (!assignmentIds.length) { showToast('error', 'No valid assignments selected'); setIsBulkDeleteLoading(false); return; }
    try {
      await bulkDeleteStudentFormAssignments(schoolId, assignmentIds);
      setDueForms(prev => prev.filter(f => !selectedForms.includes(f.id)));
      setSelectedForms([]);
      setBulkDeleteOpen(false);
      showToast('success', `${assignmentIds.length} assignment(s) deleted`);
    } catch { showToast('error', 'Failed to delete assignments'); }
    finally { setIsBulkDeleteLoading(false); }
  };

  const handleBulkSecure = async (isSecure: boolean) => {
    if (!schoolId || !selectedForms.length) return;
    setIsBulkSecureLoading(true);
    const assignmentIds = dueForms.filter(f => selectedForms.includes(f.id)).map(f => f.studentFormAssignmentId).filter((id): id is string => Boolean(id));
    if (!assignmentIds.length) { setIsBulkSecureLoading(false); return; }
    const snapshot = [...dueForms];
    setDueForms(prev => prev.map(f => selectedForms.includes(f.id) ? { ...f, isSecure } : f));
    try {
      await bulkSecureStudentFormAssignments(assignmentIds, schoolId, isSecure);
      setBulkSecureTarget(null);
      showToast('success', isSecure ? 'Marked as Secure' : 'Secure flag removed');
    } catch {
      setDueForms(snapshot);
      showToast('error', 'Failed to update secure flag');
    } finally { setIsBulkSecureLoading(false); }
  };

  const handleConfirmRowSecure = async () => {
    if (!pendingRowSecure || !schoolId) return;
    const { rowId, assignmentId, newVal } = pendingRowSecure;
    if (!assignmentId) return;
    setIsRowSecureLoading(true);
    setDueForms(prev => prev.map(f => f.id === rowId ? { ...f, isSecure: newVal } : f));
    try {
      await updateStudentFormAssignmentSecure(assignmentId, schoolId, newVal);
      setPendingRowSecure(null);
      showToast('success', newVal ? 'Marked as Secure' : 'Secure flag removed');
    } catch {
      setDueForms(prev => prev.map(f => f.id === rowId ? { ...f, isSecure: !newVal } : f));
      showToast('error', 'Failed to update secure flag');
    } finally { setIsRowSecureLoading(false); }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'overdue':
        return <Badge variant="destructive" className="text-xs"><AlertTriangle className="h-3 w-3 mr-1" />Overdue</Badge>;
      case 'in_progress':
        return <Badge variant="warning" className="text-xs"><Clock className="h-3 w-3 mr-1" />In Progress</Badge>;
      case 'pending':
        return <Badge variant="warning" className="text-xs"><Clock className="h-3 w-3 mr-1" />Pending</Badge>;
      case 'submitted':
        return <Badge variant="info" className="text-xs"><Clock className="h-3 w-3 mr-1" />Submitted</Badge>;
      default:
        return <Badge variant="outline" className="text-xs">{status}</Badge>;
    }
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'No due date';
    
    // Handle DD-MM-YYYY format
    const parts = dateString.split('-');
    if (parts.length === 3) {
      const [day, month, year] = parts;
      const date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
      if (!isNaN(date.getTime())) {
        return date.toLocaleDateString('en-US');
      }
    }
    
    return dateString;
  };

  const isOverdue = (dueDate: string | null) => {
    if (!dueDate) return false;
    
    // Parse DD-MM-YYYY format
    const parts = dueDate.split('-');
    if (parts.length === 3) {
      const [day, month, year] = parts;
      const date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
      if (!isNaN(date.getTime())) {
        const today = new Date();
        return date < today && date.toDateString() !== today.toDateString();
      }
    }
    
    return false;
  };

  const stats = {
    total: dueForms.length,
    pending: dueForms.filter(f => f.status === 'pending').length,
    overdue: dueForms.filter(f => f.status === 'overdue').length
  };

  if (loading) {
    return (
      
        <div className="flex items-center justify-center min-h-[400px] bg-white rounded-2xl border border-slate-100 shadow-xs mt-12 sm:mt-10 p-12  mx-auto">
          <div className="text-center animate-pulse">
            <div className="animate-spin rounded-full border-b-2 border-[#0F2D52] mx-auto mb-3 h-8 w-8"></div>
            <p className="text-slate-500 text-sm font-semibold">Loading due forms tracking...</p>
          </div>
        </div>
      
    );
  }

  return (
    
      <motion.div 
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="container mx-auto px-2 sm:px-4  py-0 sm:pt-12  space-y-6 pb-12"
      >
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mt-16 sm:mt-4 bg-white p-6 rounded-2xl border border-slate-100 shadow-xs">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-950 tracking-tight">             Student Due Forms Tracking
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 font-semibold mt-0.5">
              Monitor form completion status and send reminders to parents
            </p>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
          <Card className="h-full rounded-2xl border border-slate-100 hover:shadow-md transition-all duration-300 shadow-xs bg-white">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1 truncate">
                    Total Forms
                  </p>
                  <p className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">{stats.total}</p>
                </div>
                <div className="p-2.5 bg-[#EFF5FB] rounded-xl flex-shrink-0 ml-2">
                  <Calendar className="h-4 w-4 text-[#0F2D52]" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="h-full rounded-2xl border border-slate-100 hover:shadow-md transition-all duration-300 shadow-xs bg-white">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1 truncate">
                    Pending
                  </p>
                  <p className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">{stats.pending}</p>
                </div>
                <div className="p-2.5 bg-amber-50 rounded-xl flex-shrink-0 ml-2">
                  <Clock className="h-4 w-4 text-amber-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="h-full rounded-2xl border border-slate-100 hover:shadow-md transition-all duration-300 shadow-xs bg-white">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1 truncate">
                    Overdue
                  </p>
                  <p className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">{stats.overdue}</p>
                </div>
                <div className="p-2.5 bg-red-50 rounded-xl flex-shrink-0 ml-2">
                  <AlertTriangle className="h-4 w-4 text-red-600" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-xs hover:shadow-md transition-all duration-300">
          <CardContent className="p-5">
            <div className="flex flex-col sm:flex-row gap-3 mb-4">
              <div className="relative flex-1">
                <Search className={`absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 transition-colors ${searchQuery ? 'text-[#0F2D52]' : 'text-slate-400'}`} />
                <Input
                  placeholder="Search forms, students, or parents..."
                  className="pl-9 h-10 rounded-xl border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] transition-all"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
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
                <SortDropdown
                  currentSortBy={sortBy}
                  currentSortOrder={sortOrder}
                  options={sortOptions}
                  labels={sortLabels}
                  onSort={(by, order) => { setSortBy(by); setSortOrder(order); }}
                />
              </div>
            </div>

            {showFilters && (
              <div className="p-4 bg-slate-50/50 border border-slate-100 rounded-xl space-y-3 mt-3">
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
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Classroom</label>
                    <MultiSelectDropdown
                      value={classroomFilter}
                      onValueChange={setClassroomFilter}
                      options={allClassrooms}
                      placeholder="Select classrooms"
                      label="Classroom"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Form</label>
                    <MultiSelectDropdown
                      value={formFilter}
                      onValueChange={setFormFilter}
                      options={allFormNames}
                      placeholder="Select forms"
                      label="Form"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Status</label>
                    <MultiSelectDropdown
                      value={statusFilter}
                      onValueChange={setStatusFilter}
                      options={['pending', 'overdue']}
                      placeholder="Select statuses"
                      label="Status"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Secure</label>
                    <Select value={secureFilter || 'all'} onValueChange={v => setSecureFilter(v === 'all' ? '' : v)}>
                      <SelectTrigger className="w-full h-9 rounded-xl border-slate-200 text-xs font-semibold bg-white">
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
          </CardContent>
        </div>

        {/* Forms Table */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden hover:shadow-md transition-all duration-300">
          <CardHeader className="flex flex-col gap-3 pb-3 border-b border-slate-50 bg-slate-50/50 px-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-sm font-bold text-slate-900">Due Forms ({filteredForms.length})</CardTitle>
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
            <div className="flex flex-wrap items-center gap-2">
              {selectedForms.length > 0 && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button size="sm" className="bg-white text-slate-700 border border-slate-200 hover:bg-[#0F2D52] hover:text-white rounded-xl h-10 sm:h-11 text-xs font-bold transition-all group">
                      <Download className="h-3.5 w-3.5 mr-1.5 text-slate-400 group-hover:text-white" />
                      Export Selected ({selectedForms.length})
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="bg-white rounded-xl border border-slate-100 shadow-xl">
                    <DropdownMenuItem className="cursor-pointer text-xs" onClick={() => {
                      const selectedFormObjects = dueForms.filter(f => selectedForms.includes(f.id));
                      const headers = dueFormsExportHeaders;
                      const rows = selectedFormObjects.map(form => [
                        form.formName,
                        form.studentName,
                        form.classroomName,
                        form.parentName,
                        form.parentEmail,
                        formatDate(form.dueDate),
                        form.status
                      ]);
                      downloadCSV(
                        `selected_forms_export_${new Date().toISOString().split('T')[0]}.csv`,
                        headers,
                        rows
                      );
                    }}>Export as CSV</DropdownMenuItem>
                    <DropdownMenuItem className="cursor-pointer text-xs" onClick={() => {
                      const selectedFormObjects = dueForms.filter(f => selectedForms.includes(f.id));
                      const headers = dueFormsExportHeaders;
                      const rows = selectedFormObjects.map(form => [
                        form.formName,
                        form.studentName,
                        form.classroomName,
                        form.parentName,
                        form.parentEmail,
                        formatDate(form.dueDate),
                        form.status
                      ]);
                      printAsPDF('Selected Forms Export', headers, rows);
                    }}>Export as PDF</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
              {filteredForms.length > 0 ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button size="sm" className="bg-white text-slate-700 border border-slate-200 hover:bg-[#0F2D52] hover:text-white rounded-xl h-10 sm:h-11 text-xs font-bold transition-all group">
                      <Download className="h-3.5 w-3.5 mr-1.5 text-slate-400 group-hover:text-white" />
                      Export All
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={exportToCSV}>Export as CSV</DropdownMenuItem>
                    <DropdownMenuItem onClick={exportToPDF}>Export as PDF</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : (
                <Button size="sm" className="bg-white text-[#0F2D52]/40 border-2 border-[#0F2D52]/20 rounded-xl h-10 sm:h-11 flex-shrink-0 cursor-not-allowed" disabled>
                  <Download className="h-4 w-4 mr-1.5" />
                  Export All
                </Button>
              )}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button className="bg-gradient-to-br from-[#0F2D52] to-[#1E4B83] text-white hover:opacity-95 border-2 border-[#0F2D52] rounded-xl h-10 sm:h-11 transition-all duration-200" size="sm" disabled={bulkRemindLoading}>
                    {bulkRemindLoading ? (
                      <>
                        <div className="h-4 w-4 mr-1.5 border-2 border-[#0F2D52] border-t-transparent rounded-full animate-spin" />
                        Sending...
                      </>
                    ) : (
                      <>
                        <Mail className="h-4 w-4 mr-1.5" />
                        Remind
                      </>
                    )}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {selectedForms.length > 0 && (
                    <DropdownMenuItem onClick={() => handleSendReminder(selectedForms, true)} disabled={bulkRemindLoading}>
                      Remind Selected ({selectedForms.length})
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem
                    onClick={() => handleSendReminder(filteredForms.filter(f => f.status === 'pending').map(f => f.id), true)}
                    disabled={filteredForms.filter(f => f.status === 'pending').length === 0 || bulkRemindLoading}
                  >
                    Remind Pending ({filteredForms.filter(f => f.status === 'pending').length})
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => handleSendReminder(filteredForms.filter(f => f.status === 'overdue').map(f => f.id), true)}
                    disabled={filteredForms.filter(f => f.status === 'overdue').length === 0 || bulkRemindLoading}
                  >
                    Remind Overdue ({filteredForms.filter(f => f.status === 'overdue').length})
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              {isSuperAdminOrOwner && selectedForms.length > 0 && (
                <>
                  <Button size="sm" variant="outline" className="rounded-xl border-amber-300 text-amber-700 hover:bg-amber-50 h-10 sm:h-11 text-xs font-bold"
                    onClick={() => setBulkSecureTarget(true)} disabled={isBulkSecureLoading}>
                    <ShieldCheck className="h-3.5 w-3.5 mr-1.5" />Mark Secure
                  </Button>
                  <Button size="sm" variant="outline" className="rounded-xl border-slate-200 text-slate-600 hover:bg-slate-50 h-10 sm:h-11 text-xs font-bold"
                    onClick={() => setBulkSecureTarget(false)} disabled={isBulkSecureLoading}>
                    <ShieldCheck className="h-3.5 w-3.5 mr-1.5" />Remove Secure
                  </Button>
                  <Button size="sm" variant="outline" className="rounded-xl border-rose-200 text-rose-600 hover:bg-rose-50 h-10 sm:h-11 text-xs font-bold"
                    onClick={() => setBulkDeleteOpen(true)} disabled={isBulkDeleteLoading}>
                    <Trash2 className="h-3.5 w-3.5 mr-1.5" />Delete
                  </Button>
                </>
              )}
              </div>
            </CardHeader>
            <div className="flex justify-end items-center px-4 py-3 border-b border-slate-50 bg-slate-50/20">
              <div className="flex items-center gap-2">
                <PageSizeSelector
                  pageSize={itemsPerPage}
                  onPageSizeChange={setItemsPerPage}
                  options={[10, 25, 50, 100]}
                />
              </div>
            </div>
            <CardContent className="p-0">
            {filteredForms.length > 0 ? (
              <>
                {/* Conditional Rendering of Views */}
                {viewMode === 'card' ? (
                  <div className="p-4 space-y-4">
                    <div className="flex items-center gap-2 pb-2.5 border-b border-slate-100">
                      <Checkbox
                        checked={selectedForms.length === filteredForms.length && filteredForms.length > 0}
                        onCheckedChange={handleSelectAll}
                      />
                      <span className="text-xs font-bold text-slate-700">Select All</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                      {paginatedForms.map(form => (
                        <Card key={form.id} className="p-5 rounded-2xl border border-slate-100 shadow-xs bg-white flex flex-col justify-between hover:shadow-md transition-all duration-300 hover:-translate-y-1 space-y-4">
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                <Checkbox
                                  checked={selectedForms.includes(form.id)}
                                  onCheckedChange={(checked) => handleSelectForm(form.id, checked as boolean)}
                                  className="flex-shrink-0"
                                />
                                <div className="w-9 h-9 rounded-xl bg-[#044ba0] text-white flex items-center justify-center font-extrabold text-xs flex-shrink-0 border border-slate-100">
                                  {form.studentName.split(' ').map((n: string) => n[0]).join('').slice(0, 2)}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="font-bold text-slate-900 text-sm truncate">{form.formName}</p>
                                  <p className="text-[10px] font-extrabold text-slate-400 truncate mt-0.5 uppercase tracking-wider">{form.studentName} &bull; {form.classroomName}</p>
                                </div>
                              </div>
                            </div>

                            <div className="space-y-1.5 text-xs pt-3 border-t border-slate-100">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-400 font-semibold">Parent:</span>
                                <span className="font-bold text-slate-700 truncate max-w-[60%] text-right">{form.parentName.split(' & ')[0]}</span>
                              </div>
                              {form.parentName.includes(' & ') && (
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-slate-400 font-semibold">Secondary:</span>
                                  <span className="font-bold text-slate-700 truncate max-w-[60%] text-right">{form.parentName.split(' & ')[1]}</span>
                                </div>
                              )}
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-400 font-semibold">Due:</span>
                                <span className={`font-bold ${
                                  isOverdue(form.dueDate) && form.status !== 'completed' ? 'text-red-600' : form.dueDate ? 'text-slate-700' : 'text-slate-400'
                                }`}>{formatDate(form.dueDate)}</span>
                              </div>

                              <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-400 font-semibold">Secure:</span>
                                {isSuperAdminOrOwner ? (
                                  <button type="button"
                                    onClick={e => { e.stopPropagation(); setPendingRowSecure({ rowId: form.id, assignmentId: form.studentFormAssignmentId || '', name: form.studentName, newVal: !form.isSecure }); }}
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded cursor-pointer transition-colors ${form.isSecure ? 'bg-amber-100 text-amber-800 hover:bg-amber-200' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}>
                                    <ShieldCheck className="h-3 w-3" />{form.isSecure ? 'Secure' : 'Not Secure'}
                                  </button>
                                ) : form.isSecure ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded bg-amber-100 text-amber-800">
                                    <ShieldCheck className="h-3 w-3" />Secure
                                  </span>
                                ) : <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded bg-slate-100 text-slate-500"><ShieldCheck className="h-3 w-3" />Not Secure</span>}
                              </div>
                              <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-50 mt-1">
                                <span className="text-slate-400 font-semibold">Status:</span>
                                <span className="font-semibold truncate max-w-[60%] text-right">{getStatusBadge(form.status)}</span>
                              </div>
                            </div>
                          </div>

                          <div className="pt-3 border-t border-slate-100">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleSendReminder([form.id])}
                              disabled={form.status === 'completed' || remindingFormIds.has(form.id)}
                              className="w-full h-9 text-xs font-bold rounded-xl bg-gradient-to-br from-[#0F2D52] to-[#1E4B83] text-white hover:opacity-90 hover:text-white border border-[#0F2D52] transition-all duration-200"
                            >
                              {remindingFormIds.has(form.id) ? (
                                <>
                                  <div className="h-3 w-3 mr-1.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                                  Sending...
                                </>
                              ) : (
                                <>
                                  <Mail className="h-4 w-4 mr-1.5" />
                                  Send Reminder
                                </>
                              )}
                            </Button>
                          </div>
                        </Card>
                      ))}
                    </div>
                    <MobilePagination
                      currentPage={currentPage}
                      totalPages={totalPages}
                      totalItems={filteredForms.length}
                      itemsPerPage={itemsPerPage}
                      onPageSizeChange={setItemsPerPage}
                      onPageChange={setCurrentPage}
                    />
                  </div>
                ) : (
                  <>
                    <div className="overflow-x-auto relative z-0">
                      <table className="w-full border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50/50">
                            <th className="text-center py-3.5 px-3 w-12 border-y border-slate-200/85 bg-slate-50/80">
                              <Checkbox
                                checked={selectedForms.length === filteredForms.length && filteredForms.length > 0}
                                indeterminate={selectedForms.length > 0 && selectedForms.length < filteredForms.length}
                                onCheckedChange={handleSelectAll}
                              />
                            </th>
                            <th className="text-left py-3.5 px-3 text-xs font-bold uppercase tracking-wider text-slate-500 border-y border-slate-200/85 bg-slate-50/80">Form</th>
                            <th className="text-left py-3.5 px-3 text-xs font-bold uppercase tracking-wider text-slate-500 border-y border-slate-200/85 bg-slate-50/80 hidden sm:table-cell">Student</th>
                            <th className="text-left py-3.5 px-3 text-xs font-bold uppercase tracking-wider text-slate-500 border-y border-slate-200/85 bg-slate-50/80 hidden md:table-cell">Classroom</th>
                            <th className="text-left py-3.5 px-3 text-xs font-bold uppercase tracking-wider text-slate-500 border-y border-slate-200/85 bg-slate-50/80 hidden md:table-cell">Parent</th>
                            <th className="text-left py-3.5 px-3 text-xs font-bold uppercase tracking-wider text-slate-500 border-y border-slate-200/85 bg-slate-50/80 hidden lg:table-cell">Due Date</th>
                            <th className="text-center py-3.5 px-3 text-xs font-bold uppercase tracking-wider text-slate-500 border-y border-slate-200/85 bg-slate-50/80">Status</th>
                            <th className="text-left py-3.5 px-3 text-xs font-bold uppercase tracking-wider text-slate-500 border-y border-slate-200/85 bg-slate-50/80 hidden sm:table-cell">Secure</th>
                            <th className="text-right py-3.5 px-6 text-xs font-bold uppercase tracking-wider text-slate-500 border-y border-slate-200/85 bg-slate-50/80">Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {paginatedForms.map(form => (
                            <tr key={form.id} className={`border-b border-slate-50 transition-all duration-150 ease-in-out ${selectedForms.includes(form.id) ? 'bg-[#EFF5FB] hover:bg-[#e6f0f9]' : 'hover:bg-[#F8FAFC]'}`}>
                              <td className="py-4 px-3 text-center">
                                <Checkbox
                                  checked={selectedForms.includes(form.id)}
                                  onCheckedChange={(checked) => handleSelectForm(form.id, checked as boolean)}
                                />
                              </td>
                              <td className="py-4 px-3 max-w-xs">
                                <div className="font-bold text-slate-900 text-sm truncate">{form.formName}</div>
                                <div className="text-xs font-semibold text-slate-400 truncate sm:hidden mt-0.5">{form.studentName}</div>
                                <div className="text-xs font-semibold text-slate-400 truncate md:hidden">
                                  {form.parentName.split(' & ')[0]}
                                </div>
                                <div className="text-xs font-semibold text-slate-400 truncate lg:hidden sm:hidden">
                                  {formatDate(form.dueDate)}
                                </div>
                              </td>
                              <td className="py-4 px-3 text-sm font-semibold text-slate-700 hidden sm:table-cell max-w-0">
                                <div className="truncate">{form.studentName}</div>
                              </td>
                              <td className="py-4 px-3 text-sm font-semibold text-slate-700 hidden md:table-cell max-w-0">
                                <div className="truncate">{form.classroomName}</div>
                              </td>
                              <td className="py-4 px-3 hidden md:table-cell">
                                <div className="min-w-0 space-y-1.5">
                                  <div>
                                    <div className="font-bold text-slate-800 block truncate text-sm">{form.parentName.split(' & ')[0]}</div>
                                    <div className="whitespace-nowrap text-xs text-slate-400 font-medium mt-0.5">{form.parentEmail.split(', ')[0]}</div>
                                  </div>
                                  {form.parentName.includes(' & ') && (
                                    <div className="border-t border-slate-100 pt-1.5">
                                      <div className="font-bold text-slate-800 block truncate text-xs">{form.parentName.split(' & ')[1]}</div>
                                      <div className="whitespace-nowrap text-[10px] text-slate-400 font-medium mt-0.5">{form.parentEmail.split(', ')[1] || ''}</div>
                                    </div>
                                  )}
                                </div>
                              </td>
                              <td className="py-4 px-3 text-xs font-semibold text-slate-700 hidden lg:table-cell">
                                <span className={isOverdue(form.dueDate) && form.status !== 'completed' ? 'text-red-600 font-bold' : form.dueDate ? '' : 'text-slate-400'}>
                                  {formatDate(form.dueDate)}
                                </span>
                              </td>
                              <td className="py-4 px-3 text-center">
                                {getStatusBadge(form.status)}
                              </td>
                              <td className="py-4 px-3 hidden sm:table-cell">
                                {isSuperAdminOrOwner ? (
                                  <button type="button"
                                    onClick={e => { e.stopPropagation(); setPendingRowSecure({ rowId: form.id, assignmentId: form.studentFormAssignmentId || '', name: form.studentName, newVal: !form.isSecure }); }}
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded cursor-pointer transition-colors ${form.isSecure ? 'bg-amber-100 text-amber-800 hover:bg-amber-200' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}>
                                    <ShieldCheck className="h-3 w-3" />{form.isSecure ? 'Secure' : 'Not Secure'}
                                  </button>
                                ) : form.isSecure ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded bg-amber-100 text-amber-800">
                                    <ShieldCheck className="h-3 w-3" />Secure
                                  </span>
                                ) : <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded bg-slate-100 text-slate-500"><ShieldCheck className="h-3 w-3" />Not Secure</span>}
                              </td>
                              <td className="py-4 px-6 text-right space-x-2 flex justify-end">
                                {form.status !== 'completed' && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    disabled={form.isSecure && !isSuperAdminOrOwner}
                                    title={form.isSecure && !isSuperAdminOrOwner ? 'Restricted — confidential form' : undefined}
                                    onClick={() => {
                                      setSelectedFormForUpload(form);
                                      setIsManualUploadOpen(true);
                                    }}
                                    className={`h-8 px-3 text-xs rounded-xl bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 transition-all duration-200 font-bold${form.isSecure && !isSuperAdminOrOwner ? ' opacity-40 cursor-not-allowed' : ''}`}
                                  >
                                    <Upload className="h-3.5 w-3.5 mr-1" />
                                    <span>Upload PDF</span>
                                  </Button>
                                )}
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleSendReminder([form.id])}
                                  disabled={form.status === 'completed' || remindingFormIds.has(form.id)}
                                  className="h-8 px-3 text-xs rounded-xl bg-gradient-to-br from-[#0F2D52] to-[#1E4B83] text-white hover:opacity-90 border border-[#0F2D52] hover:text-white transition-all duration-200 font-bold"
                                >
                                  {remindingFormIds.has(form.id) ? (
                                    <div className="h-3 w-3 border-2 border-current border-t-transparent rounded-full animate-spin" />
                                  ) : (
                                    <Mail className="h-3.5 w-3.5 mr-1" />
                                  )}
                                  <span>{remindingFormIds.has(form.id) ? 'Sending...' : 'Remind'}</span>
                                </Button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="px-5 py-4 border-t border-slate-50">
                      <Pagination
                        currentPage={currentPage}
                        totalPages={totalPages}
                        totalItems={filteredForms.length}
                        itemsPerPage={itemsPerPage}
                        onPageSizeChange={setItemsPerPage}
                        onPageChange={setCurrentPage}
                        className="flex"
                      />
                    </div>
                  </>
                )}
              </>
            ) : (
              <div className="p-8 text-center bg-white rounded-2xl">
                <Calendar className="h-10 w-10 text-slate-300 mx-auto mb-3" />
                <p className="text-slate-400 text-xs font-bold">No forms match your current filters</p>
              </div>
            )}
          </CardContent>
        </div>

        {selectedFormForUpload && (
          <ManualUploadModal
            isOpen={isManualUploadOpen}
            onClose={() => {
              setIsManualUploadOpen(false);
              setSelectedFormForUpload(null);
            }}
            onSuccess={() => {
              // Refresh the list after successful upload
              setIsManualUploadOpen(false);
              setSelectedFormForUpload(null);
              showToast('success', 'PDF uploaded successfully');
              setRefreshKey(k => k + 1);
            }}
            assignmentId={selectedFormForUpload.studentFormAssignmentId}
            schoolId={schoolId || ''}
            studentName={selectedFormForUpload.studentName}
            uploadedBy={`${userData?.firstName} ${userData?.lastName}`.trim() || 'Admin'}
            formType="student"
            formTemplateName={selectedFormForUpload.formName}
            isEditable={userData?.role === 'Admin' || userData?.role === 'SuperAdmin'}
          />
        )}
        {bulkDeleteOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
            <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
              <h2 className="text-base font-extrabold text-slate-900">Delete {selectedForms.length} Assignment{selectedForms.length !== 1 ? 's' : ''}</h2>
              <p className="text-sm text-slate-600">This will permanently delete the selected form assignments. This action cannot be undone.</p>
              <div className="flex gap-3 justify-end">
                <Button variant="outline" size="sm" className="rounded-xl" onClick={() => setBulkDeleteOpen(false)} disabled={isBulkDeleteLoading}>Cancel</Button>
                <Button size="sm" className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white" onClick={() => void handleBulkDelete()} disabled={isBulkDeleteLoading}>
                  {isBulkDeleteLoading ? 'Deleting...' : 'Delete'}
                </Button>
              </div>
            </div>
          </div>
        )}
        {bulkSecureTarget !== null && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
            <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
              <h2 className="text-base font-extrabold text-slate-900">
                {bulkSecureTarget ? 'Mark as Secure' : 'Remove Secure Flag'}
              </h2>
              <p className="text-sm text-slate-600">
                {bulkSecureTarget
                  ? `This will mark ${selectedForms.length} selected assignment(s) as confidential, hiding them from regular Admins.`
                  : `This will remove the confidential flag from ${selectedForms.length} selected assignment(s).`}
              </p>
              <div className="flex gap-3 justify-end">
                <Button variant="outline" size="sm" className="rounded-xl" onClick={() => setBulkSecureTarget(null)} disabled={isBulkSecureLoading}>Cancel</Button>
                <Button size="sm" className={`rounded-xl text-white ${bulkSecureTarget ? 'bg-amber-600 hover:bg-amber-700' : 'bg-slate-600 hover:bg-slate-700'}`}
                  onClick={() => void handleBulkSecure(bulkSecureTarget)} disabled={isBulkSecureLoading}>
                  {isBulkSecureLoading ? 'Saving...' : bulkSecureTarget ? 'Mark Secure' : 'Remove Secure'}
                </Button>
              </div>
            </div>
          </div>
        )}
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
                <Button size="sm" className={`rounded-xl text-white ${pendingRowSecure.newVal ? 'bg-amber-600 hover:bg-amber-700' : 'bg-slate-600 hover:bg-slate-700'}`}
                  onClick={() => void handleConfirmRowSecure()} disabled={isRowSecureLoading}>
                  {isRowSecureLoading ? 'Saving...' : pendingRowSecure.newVal ? 'Mark Secure' : 'Remove Secure'}
                </Button>
              </div>
            </div>
          </div>
        )}
      </motion.div>

  );
}
