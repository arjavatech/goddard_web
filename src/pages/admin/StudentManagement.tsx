import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Search, GraduationCap, School, Users, FileText, CheckCircle, Clock, AlertCircle, Filter, X, UserPlus, Settings, MoreHorizontal, ChevronDown, Download, Edit, LayoutGrid, List } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../../components/ui/dropdown-menu';
import { Input } from '../../components/ui/input';
import { Badge } from '../../components/ui/badge';
import { Link } from 'react-router-dom';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../../components/ui/dialog';
import { usePagination } from '../../hooks/usePagination';
import { usePageSize } from '../../hooks/usePageSize';
import { StatCard } from '../../components/ui/stat-card';
import { SortDropdown, sortItems, type SortOption } from '../../components/ui/sort-dropdown';
import { AvatarInitials } from '../../components/ui/avatar-initials';
import { downloadCSV, printAsPDF } from '../../lib/export';
import { normalizeFormStatus } from '../../lib/formStatus';
import { DataGrid, ColumnDef } from '../../components/ui/data-grid';
import { Tabs, TabsList, TabsTrigger } from '../../components/ui/tabs';

import { Checkbox } from '../../components/ui/checkbox';
import { fetchStudentEnrollments, updateChildStatus, fetchClassrooms, assignFormsToStudent, promoteStudent, bulkPromoteStudents, addSecondaryParent, updateChildInfo } from '@/services/api/admin';
import { fetchFormTemplates } from '../../services/api/dashboard';
import { useToast } from '../../contexts/ToastContext';

type EnrollmentStatus = 'Completed-AdminApproved' | 'Completed-Pending Approval' | 'Draft';

interface EnrollmentData {
  parent_id: string;
  parent_first_name: string;
  parent_last_name: string;
  child_id: string;
  child_first_name: string;
  child_last_name: string;
  child_gender?: string | null;
  child_dob?: string | null;
  class_name: string;
  primary_email: string;
  form_status: string;
  forms: Record<string, string>;
  additional_parent_email?: string | null;
  child_status?: string;
  enrollment_id?: string;
  parent_phone_number?: string | null;
  parent_address?: string | null;
  parent_relation_type?: string | null;
  secondary_parent_id?: string | null;
  secondary_parent_first_name?: string | null;
  secondary_parent_last_name?: string | null;
  secondary_parent_email?: string | null;
  secondary_parent_phone_number?: string | null;
  secondary_parent_relation_type?: string | null;
}
interface Student {
  id: string;
  firstName: string;
  lastName: string;
  dateOfBirth?: string;
  enrollmentProgress: number;
  enrollmentStatus: EnrollmentStatus;
  formsCompleted: number;
  formsApproved: number;
  formsInProgress: number;
  totalForms: number;
  classroom: {
    id: string;
    name: string;
  };
  parent: {
    id: string;
    name: string;
    email: string;
    phone?: string | null;
    address?: string | null;
    relationType?: string | null;
  };
  secondaryParent?: {
    id: string;
    name: string;
    email: string;
    phone?: string | null;
    relationType?: string | null;
  } | null;
  assignedForms: {
    id: string;
    name: string;
    status: string;
    assignedAt?: string | null;
    dueDate?: string | null;
  }[];
  childStatus: 'active' | 'archive';
  enrollmentId?: string;
  formStatus?: string;
  childGender?: string | null;
  childDob?: string | null;
}
export function StudentManagement() {
  const { showToast } = useToast();
  const [students, setStudents] = useState<Student[]>([]);
  const statusFromProgress = (progress: number): EnrollmentStatus => {
    if (progress === 100) return 'Completed-AdminApproved';
    if (progress > 0) return 'Completed-Pending Approval';
    return 'Draft';
  };
  const [loading, setLoading] = useState(true);
  const [windowWidth, setWindowWidth] = useState(() => typeof window !== 'undefined' ? window.innerWidth : 1200);
  const [viewMode, setViewMode] = useState<'card' | 'table'>(() => (localStorage.getItem('studentViewMode') as 'card' | 'table') || 'table');
  const handleViewModeChange = (mode: 'card' | 'table') => { setViewMode(mode); localStorage.setItem('studentViewMode', mode); };
  const [itemsPerPage, setItemsPerPage] = usePageSize('student', 10);
  
  useEffect(() => {
    const handleResize = () => { 
      setWindowWidth(window.innerWidth);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);
  const [activeTab, setActiveTab] = useState<'active' | 'archive'>('active');
  const [searchQuery, setSearchQuery] = useState('');
  const [formFilter, setFormFilter] = useState<string[]>([]);
  const [statusFilter, setStatusFilter] = useState<string[]>([]);
  const [classroomFilter, setClassroomFilter] = useState<string[]>([]);

  const [showFilters, setShowFilters] = useState(false);
  const [isStatusDialogOpen, setIsStatusDialogOpen] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [newStatus, setNewStatus] = useState<'active' | 'archive'>('active');
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  
  // Form assignment states
  const [isAssignFormDialogOpen, setIsAssignFormDialogOpen] = useState(false);
  const [selectedStudentsForForm, setSelectedStudentsForForm] = useState<string[]>([]);
  const [selectedFormToAssign, setSelectedFormToAssign] = useState('');
  const [assignDialogClassroomFilter, setAssignDialogClassroomFilter] = useState('all');
  const [assignDialogSearchTerm, setAssignDialogSearchTerm] = useState('');
  const [availableForms, setAvailableForms] = useState<{id: string, name: string, status?: string}[]>([]);
  
  // Individual student form assignment states
  const [isStudentFormDialogOpen, setIsStudentFormDialogOpen] = useState(false);
  const [selectedStudentForForms, setSelectedStudentForForms] = useState<Student | null>(null);
  const [selectedFormsToAdd, setSelectedFormsToAdd] = useState<string[]>([]);
  
  // Class transfer states
  const [isTransferDialogOpen, setIsTransferDialogOpen] = useState(false);
  const [selectedStudentForTransfer, setSelectedStudentForTransfer] = useState<Student | null>(null);
  const [newClassroomId, setNewClassroomId] = useState('');
  const [isTransferring, setIsTransferring] = useState(false);
  const [downloadingEnrollmentId, setDownloadingEnrollmentId] = useState<string | null>(null);
  const [addSecondaryForStudent, setAddSecondaryForStudent] = useState<Student | null>(null);
  const [secEmail, setSecEmail] = useState('');
  const [secFirstName, setSecFirstName] = useState('');
  const [secLastName, setSecLastName] = useState('');
  const [secPhone, setSecPhone] = useState('');
  const [secRelationType, setSecRelationType] = useState('');
  const [isAddingSecondary, setIsAddingSecondary] = useState(false);
  const [editingChild, setEditingChild] = useState<Student | null>(null);
  const [editChildFirstName, setEditChildFirstName] = useState('');
  const [editChildLastName, setEditChildLastName] = useState('');
  const [editChildGender, setEditChildGender] = useState('');
  const [editChildDob, setEditChildDob] = useState('');
  const [editChildClassroomId, setEditChildClassroomId] = useState('');
  const [isSavingChild, setIsSavingChild] = useState(false);
  const [isLoadingClassrooms, setIsLoadingClassrooms] = useState(false);


  const schoolId = localStorage.getItem('schoolId');

  const handleDownloadAllForms = async (enrollmentId: string, event?: React.MouseEvent) => {
    if (!enrollmentId) return;
    
    // Prevent dropdown from closing
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }
    
    setDownloadingEnrollmentId(enrollmentId);
    try {
      const { downloadAllForms } = await import('../../services/api/admin');
      await downloadAllForms(enrollmentId);
      showToast('success', 'Forms downloaded successfully!');
    } catch (err) {
      console.error('Download failed:', err);
      showToast('error', 'Failed to download forms. Please try again.');
    } finally {
      setDownloadingEnrollmentId(null);
    }
  };

  const [availableClassrooms, setAvailableClassrooms] = useState<{id: string, name: string}[]>([]);
  const [formsLoaded, setFormsLoaded] = useState(false);

  const loadFormsIfNeeded = async () => {
    if (formsLoaded || !schoolId) return;
    try {
      const formsData = await fetchFormTemplates(schoolId);
      setAvailableForms(formsData.map(t => ({ id: t.id, name: t.formName, status: t.status || undefined })));
      setFormsLoaded(true);
    } catch (err) {
      console.error('Failed to load forms:', err);
    }
  };

  // Bulk transfer states
  const [isBulkTransferDialogOpen, setIsBulkTransferDialogOpen] = useState(false);
  const [selectedStudentsForTransfer, setSelectedStudentsForTransfer] = useState<string[]>([]);
  const [bulkTransferFromGrade, setBulkTransferFromGrade] = useState('');
  const [bulkTransferToGrade, setBulkTransferToGrade] = useState('');
  const [selectedStudentsForBulkAction, setSelectedStudentsForBulkAction] = useState<string[]>([]);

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
  const loadStudentData = async (showLoader = false) => {
    if (showLoader) {
      setLoading(true);
    }
    try {
      if (!schoolId) {
        setStudents([]);
        return;
      }
      const enrollmentData = await fetchStudentEnrollments(schoolId);
      
      const enrollments = enrollmentData.enrollments || [];
      if (!enrollments || enrollments.length === 0) {
        setStudents([]);
        return;
      }
      const mappedStudents: Student[] = enrollments.map((enrollment: EnrollmentData, index: number) => {
        const studentId = enrollment.child_id || `student-${index}`;
        const firstName = enrollment.child_first_name || 'Unknown';
        const lastName = enrollment.child_last_name || 'Student';

        // Map forms from new API response format
        const formsArray = enrollment.forms && typeof enrollment.forms === 'object'
          ? Object.entries(enrollment.forms).map(([formName, formData]: [string, any]) => {
              const assignedDate = formData.assigned_at;
              let dueDate = null;
              if (assignedDate) {
                // Add 30 days to assigned date for due date
                const assigned = new Date(assignedDate);
                if (!isNaN(assigned.getTime())) {
                  const due = new Date(assigned);
                  due.setDate(due.getDate() + 30);
                  dueDate = due.toISOString().split('T')[0];
                }
              }
              return {
                id: formName,
                name: formName,
                status: formData.status || 'Not Started',
                assignedAt: assignedDate || null,
                dueDate
              };
            })
          : [];

        // Count approved forms
        const approved = formsArray.filter(form => {
          const normalized = normalizeFormStatus(form.status);
          return normalized === 'Approved';
        }).length;

        // Count in-progress forms
        const inProgress = formsArray.filter(form => {
          const normalized = normalizeFormStatus(form.status);
          return normalized === 'In Progress';
        }).length;

        const completed = approved + inProgress;
        const total = formsArray.length;

        // Calculate progress based on completed forms
        const progress = total > 0 ? Math.round((completed / total) * 100) : 0;
        
        const computedFormStatus = (total > 0 && approved === total) ? 'completed' : 'incomplete';

        const classroomName = enrollment.class_name || 'Unassigned';
        const classroomId = classroomName;

        const parentEmail = enrollment.primary_email || 'parent@example.com';
        const parentName = `${enrollment.parent_first_name || 'Unknown'} ${enrollment.parent_last_name || 'Parent'}`;
        const parentId = enrollment.parent_id;

        // Extract secondary parent info when available
        let secondaryParent = null;
        if (enrollment.secondary_parent_id) {
          secondaryParent = {
            id: enrollment.secondary_parent_id,
            name: `${enrollment.secondary_parent_first_name || ''} ${enrollment.secondary_parent_last_name || ''}`.trim(),
            email: enrollment.secondary_parent_email || '',
            phone: enrollment.secondary_parent_phone_number || null,
            relationType: enrollment.secondary_parent_relation_type || null,
          };
        }

        const student = {
          id: studentId,
          firstName,
          lastName,
          dateOfBirth: undefined, // API doesn't provide DOB
          enrollmentProgress: progress,
          enrollmentStatus: statusFromProgress(progress),
          formsCompleted: completed,
          formsApproved: approved,
          formsInProgress: inProgress,
          totalForms: total,
          classroom: {
            id: classroomId,
            name: classroomName
          },
          parent: {
            id: parentId,
            name: parentName,
            email: parentEmail,
            phone: enrollment.parent_phone_number || null,
            address: enrollment.parent_address || null,
            relationType: enrollment.parent_relation_type || null,
          },
          secondaryParent,
          assignedForms: formsArray,
          childStatus: (enrollment.child_status || 'active') as 'active' | 'archive',
          enrollmentId: enrollment.enrollment_id,
          formStatus: computedFormStatus,
          childGender: enrollment.child_gender || null,
          childDob: enrollment.child_dob ? enrollment.child_dob.substring(0, 10) : null,
        };
        return student;
      });
      if (mappedStudents.length > 0) {
        setStudents(mappedStudents);
      }
      
      // Load ALL available classrooms from the API, not just from enrollment data
      try {
        const classrooms = await fetchClassrooms(schoolId);
        setAvailableClassrooms(classrooms);
      } catch (error) {
        console.error('Failed to load classrooms:', error);
        // Fallback: use classrooms from enrollment data if API fails
        const uniqueClassNames = new Set<string>();
        enrollments.forEach((enrollment: EnrollmentData) => {
          if (enrollment.class_name && enrollment.class_name.trim() !== '') {
            uniqueClassNames.add(enrollment.class_name);
          }
        });
        const classroomsList = Array.from(uniqueClassNames).map(name => ({
          id: name,
          name: name
        }));
        setAvailableClassrooms(classroomsList);
      }
    } catch (error) {
      console.error('Failed to load student data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStudentData(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);


  // Extract all unique classroom names from students
  const allClassrooms = useMemo(() => {
    const classroomSet = new Set<string>();
    students.forEach(student => {
      if (student.classroom.name && student.classroom.name !== 'Unassigned') {
        classroomSet.add(student.classroom.name);
      }
    });
    return Array.from(classroomSet).sort();
  }, [students]);

  const activeStudents = useMemo(() => students.filter(s => s.childStatus === 'active'), [students]);
  const archivedStudents = useMemo(() => students.filter(s => s.childStatus === 'archive'), [students]);

  const filteredStudents = useMemo(() => {
    const tabStudents = activeTab === 'active' ? activeStudents : archivedStudents;
    return tabStudents.filter(student => {
      const matchesSearch = `${student.firstName} ${student.lastName}`.toLowerCase().includes(searchQuery.toLowerCase()) || student.parent.email.toLowerCase().includes(searchQuery.toLowerCase()) || student.classroom.name.toLowerCase().includes(searchQuery.toLowerCase());

      // Filter by forms - show students who have any of the selected forms
      const matchesForm = formFilter.length === 0 || formFilter.some(form => student.assignedForms.some(assignedForm => assignedForm.name === form));

      // Filter by status
      const matchesStatus = statusFilter.length === 0 || statusFilter.some(status => {
        return student.formStatus === status;
      });

      // Filter by classroom
      const matchesClassroom = classroomFilter.length === 0 || classroomFilter.includes(student.classroom.name);

      return matchesSearch && matchesForm && matchesStatus && matchesClassroom;
    });
  }, [activeTab, activeStudents, archivedStudents, searchQuery, formFilter, statusFilter, classroomFilter]);

  const [sortBy, setSortBy] = useState('firstName');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  const sortLabels: Record<string, string> = { firstName: 'First Name', lastName: 'Last Name', email: 'Email', classroom: 'Classroom', parent: 'Parent', progress: 'Progress' };
  const sortOptions: SortOption[] = [
    { label: 'First Name A→Z', sortBy: 'firstName', sortOrder: 'asc' },
    { label: 'First Name Z→A', sortBy: 'firstName', sortOrder: 'desc' },
    { label: 'Last Name A→Z', sortBy: 'lastName', sortOrder: 'asc' },
    { label: 'Last Name Z→A', sortBy: 'lastName', sortOrder: 'desc' },
    { label: 'Parent Email A→Z', sortBy: 'email', sortOrder: 'asc' },
    { label: 'Parent Email Z→A', sortBy: 'email', sortOrder: 'desc' },
    { label: 'Classroom A-Z', sortBy: 'classroom', sortOrder: 'asc' },
    { label: 'Classroom Z-A', sortBy: 'classroom', sortOrder: 'desc' },
    { label: 'Parent A-Z', sortBy: 'parent', sortOrder: 'asc' },
    { label: 'Parent Z-A', sortBy: 'parent', sortOrder: 'desc' },
    { label: 'Progress High-Low', sortBy: 'progress', sortOrder: 'desc' },
  ];

  const filteredAndSortedStudents = useMemo(() =>
    sortItems(filteredStudents, sortBy, sortOrder, (s, key) => {
      if (key === 'firstName') return s.firstName ?? '';
      if (key === 'lastName') return s.lastName ?? '';
      if (key === 'email') return s.parent?.email ?? '';
      if (key === 'classroom') return s.classroom.name;
      if (key === 'parent') return s.parent.name;
      if (key === 'progress') return s.enrollmentProgress;
      return s.firstName ?? '';
    }),
  [filteredStudents, sortBy, sortOrder]);



  const {
    currentPage,
    totalPages,
    paginatedData: paginatedStudents,
    setCurrentPage
  } = usePagination({ data: filteredAndSortedStudents, itemsPerPage });

  const studentColumns = useMemo<ColumnDef<Student>[]>(() => [
    {
      id: 'select',
      header: (
        <Checkbox
          checked={selectedStudentsForBulkAction.length === paginatedStudents.length && paginatedStudents.length > 0}
          onCheckedChange={(checked) => {
            if (checked) {
              setSelectedStudentsForBulkAction(filteredAndSortedStudents.map(s => s.id));
            } else {
              setSelectedStudentsForBulkAction([]);
            }
          }}
        />
      ),
      className: 'text-center w-[5%]',
      hideInCardBody: true,
      cell: (student) => (
        <Checkbox
          checked={selectedStudentsForBulkAction.includes(student.id)}
          onCheckedChange={(checked) => {
            if (checked) {
              setSelectedStudentsForBulkAction(prev => [...prev, student.id]);
            } else {
              setSelectedStudentsForBulkAction(prev => prev.filter(id => id !== student.id));
            }
          }}
          className="flex-shrink-0"
        />
      )
    },
    {
      id: 'student',
      header: 'Student',
      className: 'w-[22%]',
      hideInCardBody: true,
      cell: (student) => (
        <div className="flex items-center">
          <AvatarInitials initials={`${student.firstName[0]}${student.lastName[0]}`} className="mr-3 bg-[#044ba0] text-white font-bold" />
          <div className="min-w-0">
            <Link to={`/admin/parents/${student.parent.id}?childId=${student.id}`} state={{ fromStudents: true, selectedChildId: student.id }} className="font-bold text-slate-900 hover:text-[#0F2D52] hover:underline transition-colors block truncate text-sm">
              {student.firstName} {student.lastName}
            </Link>
          </div>
        </div>
      )
    },
    {
      id: 'classroom',
      header: 'Classroom',
      className: 'w-[14%]',
      hideInCardBody: true,
      cell: (student) => (
        <Link to={`/admin/classrooms/${student.classroom.id}`} className="flex items-center text-[#1a6fc4] hover:text-[#0F2D52] font-semibold transition-colors group text-sm">
          <School className="h-4 w-4 mr-1.5 text-slate-400 group-hover:text-[#0F2D52] transition-colors flex-shrink-0" />
          <span className="group-hover:underline truncate">{student.classroom.name}</span>
        </Link>
      )
    },
    {
      id: 'parent',
      header: 'Parent',
      className: 'w-auto',
      hideInCardBody: true,
      cell: (student) => (
        <div className="min-w-0 space-y-1.5">
          <div>
            <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">Primary</p>
            <div className="flex items-center gap-1.5 flex-wrap">
              <Link to={`/admin/parents/${student.parent.id}`} state={{ fromStudents: true }} className="text-[#1a6fc4] hover:text-[#0F2D52] font-semibold hover:underline transition-colors truncate text-sm">
                {student.parent.name}
              </Link>
              {student.parent.relationType && (
                <Badge variant="outline" className={`text-[9px] px-1.5 py-0 rounded-full font-bold flex-shrink-0 ${student.parent.relationType.toUpperCase() === 'FATHER' ? 'border-emerald-200 text-emerald-700 bg-emerald-50' : 'border-pink-200 text-pink-700 bg-pink-50'}`}>
                  {student.parent.relationType.charAt(0) + student.parent.relationType.slice(1).toLowerCase()}
                </Badge>
              )}
            </div>
            <div className="whitespace-nowrap text-xs text-slate-400 font-medium mt-0.5">{student.parent.email}</div>
            {student.parent.phone && (
              <div className="whitespace-nowrap text-xs text-slate-400 font-medium">{student.parent.phone}</div>
            )}
          </div>
          {student.secondaryParent && (
            <div className="border-t border-slate-100 pt-1.5">
              <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">Secondary</p>
              <div className="flex items-center gap-1.5 flex-wrap">
                <Link to={`/admin/parents/${student.secondaryParent.id}`} state={{ fromStudents: true }} className="text-[#1a6fc4] hover:text-[#0F2D52] font-semibold hover:underline transition-colors truncate text-xs">
                  {student.secondaryParent.name}
                </Link>
                {student.secondaryParent.relationType && (
                  <Badge variant="outline" className={`text-[9px] px-1.5 py-0 rounded-full font-bold flex-shrink-0 ${student.secondaryParent.relationType.toUpperCase() === 'FATHER' ? 'border-emerald-200 text-emerald-700 bg-emerald-50' : 'border-pink-200 text-pink-700 bg-pink-50'}`}>
                    {student.secondaryParent.relationType.charAt(0) + student.secondaryParent.relationType.slice(1).toLowerCase()}
                  </Badge>
                )}
              </div>
              <div className="whitespace-nowrap text-[10px] text-slate-400 font-medium mt-0.5">{student.secondaryParent.email}</div>
              {student.secondaryParent.phone && (
                <div className="whitespace-nowrap text-[10px] text-slate-400 font-medium">{student.secondaryParent.phone}</div>
              )}
            </div>
          )}
        </div>
      )
    },
    {
      id: 'status',
      header: 'Status',
      className: 'text-center w-[14%]',
      hideInCardBody: true,
      cell: (student) => {
        const apiFormStatus = student.formStatus || 'incomplete';
        const displayStatus = apiFormStatus === 'incomplete' ? 'Incomplete' : apiFormStatus === 'completed' ? 'Completed' : apiFormStatus;
        const statusVariant = apiFormStatus === 'completed' ? 'success' : apiFormStatus === 'incomplete' ? 'secondary' : 'outline';
        const statusIcon = apiFormStatus === 'completed' ? <CheckCircle className="h-3.5 w-3.5 mr-1" /> : <Clock className="h-3.5 w-3.5 mr-1" />;
        return (
          <Badge variant={statusVariant as any} className="flex items-center justify-center w-fit mx-auto text-[10px] rounded-full px-2.5 py-0.5 font-bold">
            {statusIcon}
            <span className="truncate">{displayStatus}</span>
          </Badge>
        );
      }
    },
    {
      id: 'child_status',
      header: 'Child Status',
      className: 'text-center w-[10%]',
      hideInCardBody: true,
      cell: (student) => (
        <button
          onClick={() => {
            setSelectedStudent(student);
            setNewStatus(student.childStatus);
            setIsStatusDialogOpen(true);
          }}
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-extrabold transition-all border whitespace-nowrap ${
            student.childStatus === 'active'
              ? 'bg-emerald-50 text-emerald-700 border-emerald-100 hover:bg-emerald-100/50'
              : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100/50'
          }`}
        >
          <span>{student.childStatus === 'active' ? 'Active' : 'Archived'}</span>
          <Edit className="h-3 w-3 opacity-80" />
        </button>
      )
    },
    {
      id: 'actions',
      header: 'Actions',
      className: 'text-center w-[12%]',
      hideInCardBody: true,
      cell: (student) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="h-7 w-7 p-0">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => openEditChild(student)}>
              <Edit className="h-4 w-4 mr-2" />
              Edit Child Info
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => {
              setSelectedStudentForForms(student);
              loadFormsIfNeeded();
              setIsStudentFormDialogOpen(true);
            }}>
              <Settings className="h-4 w-4 mr-2" />
              Manage Forms
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => {
              setSelectedStudentForTransfer(student);
              setNewClassroomId('');
              setIsTransferDialogOpen(true);
            }}>
              <School className="h-4 w-4 mr-2" />
              Transfer Class
            </DropdownMenuItem>
            {!student.secondaryParent && student.enrollmentId && (
              <DropdownMenuItem onClick={() => {
                setAddSecondaryForStudent(student);
                setSecEmail(''); setSecFirstName(''); setSecLastName(''); setSecPhone(''); setSecRelationType('');
              }}>
                <UserPlus className="h-4 w-4 mr-2" />
                Add Secondary Parent
              </DropdownMenuItem>
            )}
            {student.enrollmentId && (
              <DropdownMenuItem
                disabled={downloadingEnrollmentId === student.enrollmentId}
                onClick={(e) => handleDownloadAllForms(student.enrollmentId!, e as any)}
                className={downloadingEnrollmentId === student.enrollmentId ? 'opacity-70' : ''}
              >
                {downloadingEnrollmentId === student.enrollmentId
                  ? <svg className="h-4 w-4 mr-2 animate-spin text-[#0F2D52]" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                  : <Download className="h-4 w-4 mr-2" />}
                {downloadingEnrollmentId === student.enrollmentId ? 'Downloading…' : 'Download All Forms'}
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )
    },
    {
      id: 'progress',
      header: 'Progress',
      className: 'text-right w-[12%]',
      hideInCardBody: true,
      cell: (student) => (
        <div className="text-right flex flex-col items-end">
          <div className="text-xs text-slate-400 font-bold mb-1">{student.formsCompleted} / {student.totalForms}</div>
          <div className="flex items-center justify-end space-x-1.5 w-full max-w-[80px]">
            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden flex">
              {student.totalForms > 0 && student.formsApproved > 0 && (
                <div
                  className="h-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${(student.formsApproved / student.totalForms) * 100}%` }}
                />
              )}
              {student.totalForms > 0 && student.formsInProgress > 0 && (
                <div
                  className="h-full bg-amber-400 transition-all duration-300"
                  style={{ width: `${(student.formsInProgress / student.totalForms) * 100}%` }}
                />
              )}
            </div>
            <div className="text-[10px] font-extrabold text-[#0F2D52] w-6">{student.enrollmentProgress}%</div>
          </div>
        </div>
      )
    }
  ], [selectedStudentsForBulkAction, filteredAndSortedStudents, paginatedStudents, downloadingEnrollmentId]);

  const completionRate = useMemo(() => {
    if (activeStudents.length === 0) return 0;
    const complete = activeStudents.filter(student => student.enrollmentStatus === 'Completed-AdminApproved').length;
    return Math.round(complete / activeStudents.length * 100);
  }, [activeStudents]);

  const toggleFilters = () => setShowFilters(prev => !prev);

  const activeFilterCount = useMemo(() => {
    return [formFilter, statusFilter, classroomFilter]
      .filter(arr => arr.length > 0).length;
  }, [formFilter, statusFilter, classroomFilter]);

  const clearAllFilters = () => {
    setFormFilter([]);
    setStatusFilter([]);
    setClassroomFilter([]);
    setCurrentPage(1);
  };

  const openEditChild = (student: Student) => {
    // Open dialog immediately — no waiting
    setEditChildFirstName(student.firstName);
    setEditChildLastName(student.lastName);
    setEditChildGender(student.childGender || '');
    setEditChildDob(student.childDob || '');
    setEditChildClassroomId('');
    setEditingChild(student);

    // Load classrooms in background, then pre-select the matched one
    if (availableClassrooms.length > 0) {
      const matched = availableClassrooms.find(c => c.name === student.classroom.name);
      setEditChildClassroomId(matched?.id || '');
    } else if (schoolId) {
      setIsLoadingClassrooms(true);
      fetchClassrooms(schoolId)
        .then(list => {
          setAvailableClassrooms(list);
          const matched = list.find(c => c.name === student.classroom.name);
          setEditChildClassroomId(matched?.id || '');
        })
        .catch(() => {})
        .finally(() => setIsLoadingClassrooms(false));
    }
  };

  const handleSaveChild = async () => {
    if (!editingChild || !editChildFirstName.trim() || !editChildLastName.trim()) return;
    const schoolId = localStorage.getItem('schoolId') ?? '';
    setIsSavingChild(true);
    try {
      const originalClassroomId = editingChild.classroom.id;
      await updateChildInfo(editingChild.id, {
        schoolId,
        firstName: editChildFirstName.trim(),
        lastName: editChildLastName.trim(),
        gender: editChildGender || undefined,
        birthDate: editChildDob || undefined,
        enrollmentId: editChildClassroomId !== originalClassroomId ? editingChild.enrollmentId : undefined,
        classroomId: editChildClassroomId !== originalClassroomId ? editChildClassroomId : undefined,
      });
      showToast('success', 'Child info updated');
      setEditingChild(null);
      await loadStudentData();
    } catch (error: any) {
      showToast('error', error.message || 'Failed to update child info');
    } finally {
      setIsSavingChild(false);
    }
  };

  const handleAddSecondaryParent = async () => {
    if (!addSecondaryForStudent?.enrollmentId || !secEmail.trim() || !secFirstName.trim() || !secLastName.trim()) return;
    const schoolId = localStorage.getItem('schoolId') ?? '';
    setIsAddingSecondary(true);
    try {
      const result = await addSecondaryParent(addSecondaryForStudent.enrollmentId, {
        schoolId,
        firstName: secFirstName.trim(),
        lastName: secLastName.trim(),
        email: secEmail.trim(),
        phoneNumber: secPhone.trim() || undefined,
        relationType: secRelationType || undefined,
      });
      const toastMsg = result.alreadyExisted
        ? `Secondary parent linked — ${secEmail} already has an account`
        : result.inviteSent
          ? `Secondary parent added — invite sent to ${secEmail}`
          : `Secondary parent added for ${secEmail}`;
      showToast('success', toastMsg);
      setAddSecondaryForStudent(null);
      setSecEmail(''); setSecFirstName(''); setSecLastName(''); setSecPhone(''); setSecRelationType('');
      await loadStudentData();
    } catch (error: any) {
      showToast('error', error.message || 'Failed to add secondary parent');
    } finally {
      setIsAddingSecondary(false);
    }
  };

  const handleStatusChange = async () => {
    if (!selectedStudent) return;

    try {
      setIsUpdatingStatus(true);
      await updateChildStatus(selectedStudent.id, newStatus);

      // Update local state
      setStudents(students.map(s =>
        s.id === selectedStudent.id ? { ...s, childStatus: newStatus } : s
      ));

      setIsStatusDialogOpen(false);
    } catch (error) {
      console.error('Error updating child status:', error);
    } finally {
      setIsUpdatingStatus(false);
    }
  };
  
  const handleStudentSelectForForm = (studentId: string) => {
    setSelectedStudentsForForm(prev => 
      prev.includes(studentId) 
        ? prev.filter(id => id !== studentId)
        : [...prev, studentId]
    );
  };
  
  const handleAssignFormToStudents = () => {
    if (!selectedFormToAssign || selectedStudentsForForm.length === 0) return;
    
    // console.log('Assigning form', selectedFormToAssign, 'to students', selectedStudentsForForm);
    
    setIsAssignFormDialogOpen(false);
    setSelectedStudentsForForm([]);
    setSelectedFormToAssign('');
    setAssignDialogClassroomFilter('all');
    setAssignDialogSearchTerm('');
  };
  const studentExportHeaders = [
    'Student Name', 'Classroom',
    'Primary Parent Name', 'Primary Parent Email', 'Primary Parent Phone', 'Primary Parent Address', 'Primary Parent Relation',
    'Secondary Parent Name', 'Secondary Parent Email', 'Secondary Parent Phone', 'Secondary Parent Relation',
    'Enrollment Status', 'Child Status', 'Forms Completed', 'Progress'
  ];
  const getStudentExportRows = () => filteredAndSortedStudents.map(s => [
    `${s.firstName} ${s.lastName}`,
    s.classroom.name,
    s.parent.name, s.parent.email, s.parent.phone ?? '', s.parent.address ?? '', s.parent.relationType ?? '',
    s.secondaryParent?.name ?? '', s.secondaryParent?.email ?? '', s.secondaryParent?.phone ?? '', s.secondaryParent?.relationType ?? '',
    s.enrollmentStatus, s.childStatus,
    `${s.formsCompleted}/${s.totalForms}`, `${s.enrollmentProgress}%`
  ]);

  const exportToCSV = () => downloadCSV(
    `students_export_${new Date().toISOString().split('T')[0]}.csv`,
    studentExportHeaders, getStudentExportRows()
  );
  const exportToPDF = () => printAsPDF('Student Directory Export', studentExportHeaders, getStudentExportRows());

  if (loading) {
    return (
      
        <div className="flex items-center justify-center min-h-[400px] bg-white rounded-2xl border border-slate-100 shadow-xs mt-12 sm:mt-10 p-12  mx-auto">
          <div className="text-center animate-pulse">
            <div className="animate-spin rounded-full border-b-2 border-[#0F2D52] mx-auto mb-3 h-8 w-8"></div>
            <p className="text-slate-500 text-sm font-semibold">Loading student data...</p>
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
        {/* Header Section */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-16 sm:mt-4 bg-white p-4 sm:p-6 rounded-2xl border border-slate-100 shadow-xs">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-950 tracking-tight">Student Management</h1>
            <p className="text-xs sm:text-sm text-slate-400 font-semibold mt-0.5">Manage student enrollments and track registration progress</p>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
          <div className="h-full">
            <StatCard
              label="Total Students"
              value={activeStudents.length}
              icon={GraduationCap}
              iconBgClass="bg-[#EFF5FB]"
              iconColorClass="text-[#0F2D52]"
              className="h-full border border-slate-100 hover:shadow-md transition-all duration-300 rounded-2xl shadow-xs"
            />
          </div>
          <div className="h-full">
            <StatCard
              label="Completion Rate"
              value={
                <div className="flex items-center gap-3">
                  <div className="relative w-12 h-12 flex-shrink-0">
                    <svg className="w-12 h-12 -rotate-90" viewBox="0 0 48 48">
                      <circle cx="24" cy="24" r="20" fill="none" stroke="#e2e8f0" strokeWidth="4" />
                      <circle
                        cx="24" cy="24" r="20" fill="none"
                        stroke="#10b981" strokeWidth="4"
                        strokeLinecap="round"
                        strokeDasharray={`${2 * Math.PI * 20}`}
                        strokeDashoffset={`${2 * Math.PI * 20 * (1 - completionRate / 100)}`}
                        className="transition-all duration-500"
                      />
                    </svg>
                    <span className="absolute inset-0 flex items-center justify-center text-[10px] font-extrabold text-emerald-600">{completionRate}%</span>
                  </div>
                  <span className="text-2xl font-extrabold text-slate-900 tracking-tight tabular-nums leading-none">
                    {completionRate}%
                  </span>
                </div>
              }
              icon={Users}
              iconBgClass="bg-emerald-50"
              iconColorClass="text-emerald-600"
              className="h-full border border-slate-100 hover:shadow-md transition-all duration-300 rounded-2xl shadow-xs"
            />
          </div>
          <div className="h-full">
            <StatCard
              label="Forms Pending"
              value={activeStudents.filter(s => s.enrollmentStatus !== 'Completed-AdminApproved').length}
              icon={AlertCircle}
              iconBgClass="bg-amber-50"
              iconColorClass="text-amber-600"
              className="h-full border border-slate-100 hover:shadow-md transition-all duration-300 rounded-2xl shadow-xs"
            />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden hover:shadow-md transition-all duration-300">
          <CardContent className="p-0">
            <div className="p-4 sm:p-6 border-b border-slate-50 bg-slate-50/50">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 sm:mb-6">
                <div>
                  <h2 className="text-lg sm:text-xl font-semibold">Student Directory</h2>
                  <div className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                    {filteredAndSortedStudents.length} of {activeTab === 'active' ? activeStudents.length : archivedStudents.length} students
                    {classroomFilter.length > 0 && (
                      <span className="ml-2 text-amazon-teal">• {classroomFilter.length} classroom{classroomFilter.length !== 1 ? 's' : ''}</span>
                    )}
                  </div>
                </div>

                {/* Segmented View Switcher */}
                <div className="flex items-center gap-1 bg-slate-100/80 p-1 rounded-xl border border-slate-200/50 self-start sm:self-auto shadow-xs">
                  <button
                    type="button"
                    onClick={() => handleViewModeChange('table')}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-all ${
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
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-all ${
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

              {/* Tabs */}
              <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as 'active' | 'archive')} className="mb-4">
                <TabsList className="w-full justify-start overflow-x-auto h-auto p-1 bg-slate-100/60 border border-slate-100 rounded-xl gap-1">
                  <TabsTrigger value="active" className="text-xs font-bold px-4 py-2 rounded-lg data-[state=active]:bg-white data-[state=active]:text-[#0F2D52] data-[state=active]:shadow-sm transition-all">
                    Active ({activeStudents.length})
                  </TabsTrigger>
                  <TabsTrigger value="archive" className="text-xs font-bold px-4 py-2 rounded-lg data-[state=active]:bg-white data-[state=active]:text-[#0F2D52] data-[state=active]:shadow-sm transition-all">
                    Archive ({archivedStudents.length})
                  </TabsTrigger>
                </TabsList>
              </Tabs>

              <div className="flex flex-col gap-3 mb-4">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1 min-w-0">
                    <Search className={`absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 transition-colors ${searchQuery ? 'text-[#0F2D52]' : 'text-slate-400'}`} />
                    <Input 
                      placeholder="Search students..." 
                      className="pl-10 pr-4 h-9 transition-all rounded-xl focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] bg-white border-slate-200 text-sm placeholder:text-slate-400" 
                      value={searchQuery} 
                      onChange={e => setSearchQuery(e.target.value)} 
                    />
                    {searchQuery && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="absolute right-2 top-1/2 transform -translate-y-1/2 h-6 w-6 text-slate-400 hover:text-slate-600 rounded-md"
                        onClick={() => setSearchQuery('')}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    )}
                  </div>

                  <Button
                    variant="outline"
                    onClick={toggleFilters}
                    size="sm"
                    className="h-9 rounded-xl bg-white text-[#0F2D52] border border-slate-200 hover:bg-slate-50 transition-all duration-200 relative font-bold text-xs px-3 flex-shrink-0"
                  >
                    {showFilters ? <X className="h-4 w-4 sm:mr-1.5" /> : <Filter className="h-4 w-4 sm:mr-1.5" />}
                    <span className="hidden sm:inline">{showFilters ? 'Hide Filters' : 'Filters'}</span>
                    {!showFilters && activeFilterCount > 0 && (
                      <span className="absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#0F2D52] text-[9px] font-bold text-white">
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

                  {selectedStudentsForBulkAction.length > 0 && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button size="sm" className="h-9 rounded-xl bg-[#EFF5FB] text-[#0F2D52] border border-blue-50 hover:bg-blue-50 font-bold text-xs px-3 flex-shrink-0">
                          <Download className="h-4 w-4 sm:mr-1.5 text-[#0F2D52]" />
                          <span className="hidden sm:inline">Export ({selectedStudentsForBulkAction.length})</span>
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="bg-white rounded-xl border border-slate-100 shadow-xl">
                        <DropdownMenuItem className="cursor-pointer" onClick={() => {
                          const selectedStudentObjects = students.filter(s => selectedStudentsForBulkAction.includes(s.id));
                          const rows = selectedStudentObjects.map(s => [
                            `${s.firstName} ${s.lastName}`,
                            s.classroom.name,
                            s.parent.name, s.parent.email, s.parent.phone ?? '', s.parent.address ?? '', s.parent.relationType ?? '',
                            s.secondaryParent?.name ?? '', s.secondaryParent?.email ?? '', s.secondaryParent?.phone ?? '', s.secondaryParent?.relationType ?? '',
                            s.enrollmentStatus, s.childStatus,
                            `${s.formsCompleted}/${s.totalForms}`, `${s.enrollmentProgress}%`
                          ]);
                          downloadCSV(`selected_students_export_${new Date().toISOString().split('T')[0]}.csv`, studentExportHeaders, rows);
                        }}>Export as CSV</DropdownMenuItem>
                        <DropdownMenuItem className="cursor-pointer" onClick={() => {
                          const selectedStudentObjects = students.filter(s => selectedStudentsForBulkAction.includes(s.id));
                          const rows = selectedStudentObjects.map(s => [
                            `${s.firstName} ${s.lastName}`,
                            s.classroom.name,
                            s.parent.name, s.parent.email, s.parent.phone ?? '', s.parent.address ?? '', s.parent.relationType ?? '',
                            s.secondaryParent?.name ?? '', s.secondaryParent?.email ?? '', s.secondaryParent?.phone ?? '', s.secondaryParent?.relationType ?? '',
                            s.enrollmentStatus, s.childStatus,
                            `${s.formsCompleted}/${s.totalForms}`, `${s.enrollmentProgress}%`
                          ]);
                          printAsPDF('Selected Students Export', studentExportHeaders, rows);
                        }}>Export as PDF</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}

                  {selectedStudentsForBulkAction.length > 0 && (
                    <Button
                      onClick={() => {
                        setSelectedStudentsForTransfer(selectedStudentsForBulkAction);
                        const selectedStudentObjects = students.filter(s => selectedStudentsForBulkAction.includes(s.id));
                        if (selectedStudentObjects.length > 0) setBulkTransferFromGrade(selectedStudentObjects[0].classroom.id);
                        setIsBulkTransferDialogOpen(true);
                      }}
                      size="sm"
                      className="bg-white text-[#0F2D52] border border-[#0F2D52] hover:bg-slate-50 rounded-xl h-9 font-bold text-xs px-3 flex-shrink-0"
                    >
                      <GraduationCap className="h-4 w-4 sm:mr-1.5" />
                      <span className="hidden sm:inline">Transfer Selected</span>
                    </Button>
                  )}

                  {filteredAndSortedStudents.length > 0 ? (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button size="sm" className="h-9 bg-gradient-to-br from-[#0F2D52] to-[#1E4B83] text-white hover:opacity-95 rounded-xl font-bold text-xs px-3 flex-shrink-0">
                          <Download className="h-4 w-4 sm:mr-1.5" />
                          <span className="hidden sm:inline">Export All</span>
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="bg-white rounded-xl border border-slate-100 shadow-xl">
                        <DropdownMenuItem className="cursor-pointer" onClick={exportToCSV}>Export as CSV</DropdownMenuItem>
                        <DropdownMenuItem className="cursor-pointer" onClick={exportToPDF}>Export as PDF</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  ) : (
                    <Button size="sm" className="h-9 rounded-xl font-bold text-xs px-3 flex-shrink-0" disabled>
                      <Download className="h-4 w-4 sm:mr-1.5" />
                      <span className="hidden sm:inline">Export All</span>
                    </Button>
                  )}
                </div>
              </div>
              {/* Filters */}
              {showFilters && (
                <div className="p-4 bg-slate-50/50 rounded-xl border border-slate-100 space-y-4">
                  {activeFilterCount > 0 && (
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-400 font-bold uppercase tracking-wider">
                        {activeFilterCount} {activeFilterCount === 1 ? 'filter' : 'filters'} applied
                      </span>
                      <Button variant="outline" size="sm" onClick={clearAllFilters} className="h-8 rounded-lg bg-white text-[#0F2D52] border border-slate-200 hover:bg-slate-50 transition-all font-bold text-xs">
                        <X className="h-3.5 w-3.5 mr-1" />
                        Clear All
                      </Button>
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                  <div className="space-y-2">
                    <label className="text-xs sm:text-sm font-medium text-muted-foreground">Status</label>
                    <MultiSelectDropdown
                      value={statusFilter}
                      onValueChange={setStatusFilter}
                      options={[
                        'incomplete',
                        'completed'
                      ]}
                      placeholder="Select statuses"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs sm:text-sm font-medium text-muted-foreground">Classroom</label>
                    <MultiSelectDropdown
                      value={classroomFilter}
                      onValueChange={setClassroomFilter}
                      options={allClassrooms}
                      placeholder="Select classrooms"
                    />
                  </div>
                  
                  </div>
                </div>
              )}
            </div>
            {/* Data Grid */}
            <DataGrid
              data={paginatedStudents}
              columns={studentColumns}
              viewMode={viewMode}
              loading={loading}
              loadingMessage="Loading students..."
              emptyMessage="No students match the current filters."
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={filteredAndSortedStudents.length}
              itemsPerPage={itemsPerPage}
              onPageChange={setCurrentPage}
              onPageSizeChange={setItemsPerPage}
              tableLayout="auto"
              gridClassName="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6"
              renderCard={(student, dynamicColumns) => {
                const apiFormStatus = student.formStatus || 'incomplete';
                return (
                  <Card key={student.id} className="p-5 rounded-2xl border border-slate-100 shadow-xs bg-white hover:shadow-md transition-all duration-300 hover:-translate-y-1 flex flex-col justify-between space-y-4">
                    <div>
                      {/* Header row */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <Checkbox
                            checked={selectedStudentsForBulkAction.includes(student.id)}
                            onCheckedChange={(checked) => {
                              if (checked) {
                                setSelectedStudentsForBulkAction(prev => [...prev, student.id]);
                              } else {
                                setSelectedStudentsForBulkAction(prev => prev.filter(id => id !== student.id));
                              }
                            }}
                            className="flex-shrink-0"
                          />
                          <AvatarInitials initials={`${student.firstName[0]}${student.lastName[0]}`} className="flex-shrink-0 bg-[#04488c] text-white font-extrabold w-10 h-10 rounded-full" />
                          <div className="min-w-0 flex-1">
                            <Link
                              to={`/admin/parents/${student.parent.id}?childId=${student.id}`}
                              state={{ fromStudents: true, selectedChildId: student.id }}
                              className="font-bold text-sm text-slate-900 hover:text-[#0F2D52] hover:underline block truncate leading-tight"
                            >
                              {student.firstName} {student.lastName}
                            </Link>
                            <p className="text-[11px] text-slate-400 font-medium truncate mt-0.5">{student.classroom.name}</p>
                          </div>
                        </div>
                        
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm" className="h-8 px-2 rounded-xl text-slate-400 hover:text-[#0F2D52] hover:bg-slate-50 flex-shrink-0">
                              <MoreHorizontal className="h-3.5 w-3.5" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="bg-white rounded-xl border border-slate-100 shadow-xl z-50">
                            <DropdownMenuItem className="cursor-pointer font-semibold text-xs text-slate-700" onClick={() => openEditChild(student)}>
                              <Edit className="h-4 w-4 mr-2 text-slate-400" />Edit Child Info
                            </DropdownMenuItem>
                            <DropdownMenuItem className="cursor-pointer font-semibold text-xs text-slate-700" onClick={() => { setSelectedStudentForForms(student); loadFormsIfNeeded(); setIsStudentFormDialogOpen(true); }}>
                              <FileText className="h-4 w-4 mr-2 text-slate-400" />Manage Forms
                            </DropdownMenuItem>
                            <DropdownMenuItem className="cursor-pointer font-semibold text-xs text-slate-700" onClick={() => { setSelectedStudentForTransfer(student); setNewClassroomId(''); setIsTransferDialogOpen(true); }}>
                              <School className="h-4 w-4 mr-2 text-slate-400" />Transfer Classroom
                            </DropdownMenuItem>
                            {!student.secondaryParent && student.enrollmentId && (
                              <DropdownMenuItem className="cursor-pointer font-semibold text-xs text-slate-700" onClick={() => { setAddSecondaryForStudent(student); setSecEmail(''); setSecFirstName(''); setSecLastName(''); setSecPhone(''); setSecRelationType(''); }}>
                                <UserPlus className="h-4 w-4 mr-2 text-slate-400" />Add Secondary Parent
                              </DropdownMenuItem>
                            )}
                            {student.enrollmentId && (
                              <DropdownMenuItem className="cursor-pointer font-semibold text-xs text-[#0F2D52]" disabled={downloadingEnrollmentId === student.enrollmentId} onClick={(e) => handleDownloadAllForms(student.enrollmentId!, e as any)} style={{opacity: downloadingEnrollmentId === student.enrollmentId ? 0.7 : 1}}>
                                {downloadingEnrollmentId === student.enrollmentId
                                  ? <svg className="h-4 w-4 mr-2 animate-spin text-[#0F2D52]" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                    </svg>
                                  : <Download className="h-4 w-4 mr-2 text-slate-400" />}
                                {downloadingEnrollmentId === student.enrollmentId ? 'Downloading…' : 'Download All Forms'}
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>

                      <div className="my-3 border-t border-slate-50" />

                      {/* Status row */}
                      <div className="py-2 flex items-center justify-between">
                        <Badge variant={apiFormStatus === 'completed' ? 'success' : 'secondary'} className="text-[10px] font-bold rounded-full px-2.5 py-0.5 flex items-center gap-1">
                          {apiFormStatus === 'completed' ? <CheckCircle className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                          {apiFormStatus === 'completed' ? 'Completed' : 'Incomplete'}
                        </Badge>
                        <button
                          onClick={() => {
                            setSelectedStudent(student);
                            setNewStatus(student.childStatus);
                            setIsStatusDialogOpen(true);
                          }}
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold transition-all border ${
                            student.childStatus === 'active'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-100 hover:bg-emerald-100/50'
                              : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100/50'
                          }`}
                        >
                          <span>{student.childStatus === 'active' ? 'Active' : 'Archived'}</span>
                          <Edit className="h-3 w-3 opacity-80" />
                        </button>
                      </div>

                      <div className="my-3 border-t border-slate-50" />

                      {/* Parents */}
                      <div className="py-2">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">Parents</p>
                        <div className="flex flex-col gap-1.5" style={{ minWidth: 'min-content' }}>
                          <div className="flex flex-col gap-0.5">
                            <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">Primary</p>
                            <div className="inline-flex items-center gap-1.5 bg-[#EFF5FB]/60 border border-slate-100 hover:bg-[#EFF5FB] rounded-full pl-2 pr-2.5 py-0.5 text-xs transition-all group w-fit max-w-full">
                              <Users className="h-3 w-3 text-[#0F2D52]/70 flex-shrink-0" />
                              <Link to={`/admin/parents/${student.parent.id}`} className="font-bold text-[#0F2D52]/90 hover:underline truncate max-w-[120px]">
                                {student.parent.name}
                              </Link>
                              {student.parent.relationType && (
                                <Badge variant="outline" className="text-[9px] px-1.5 py-0 rounded-full font-bold border-[#1a6fc4]/30 text-[#1a6fc4] bg-white flex-shrink-0">
                                  {student.parent.relationType.charAt(0) + student.parent.relationType.slice(1).toLowerCase()}
                                </Badge>
                              )}
                            </div>
                            {student.parent.phone && (
                              <div className="whitespace-nowrap text-[10px] text-slate-400 pl-2">{student.parent.phone}</div>
                            )}
                          </div>
                          {student.secondaryParent && (
                            <div className="flex flex-col gap-0.5">
                              <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">Secondary</p>
                              <div className="inline-flex items-center gap-1.5 bg-[#EFF5FB]/60 border border-slate-100 hover:bg-[#EFF5FB] rounded-full pl-2 pr-2.5 py-0.5 text-xs transition-all group w-fit max-w-full">
                                <Users className="h-3 w-3 text-[#0F2D52]/70 flex-shrink-0" />
                                <Link to={`/admin/parents/${student.secondaryParent.id}`} className="font-bold text-[#0F2D52]/90 hover:underline truncate max-w-[120px]">
                                  {student.secondaryParent.name}
                                </Link>
                                {student.secondaryParent.relationType && (
                                  <Badge variant="outline" className="text-[9px] px-1.5 py-0 rounded-full font-bold border-[#1a6fc4]/30 text-[#1a6fc4] bg-white flex-shrink-0">
                                    {student.secondaryParent.relationType.charAt(0) + student.secondaryParent.relationType.slice(1).toLowerCase()}
                                  </Badge>
                                )}
                              </div>
                              {student.secondaryParent.phone && (
                                <div className="whitespace-nowrap text-[10px] text-slate-400 pl-2">{student.secondaryParent.phone}</div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="my-3 border-t border-slate-50" />

                      {/* Progress */}
                      <div className="py-2 space-y-2">
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Forms Progress</span>
                          <span className="text-[#0F2D52] font-bold text-xs">{student.formsCompleted}/{student.totalForms} ({student.enrollmentProgress}%)</span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden flex">
                          {student.formsApproved > 0 && (
                            <div className="h-full bg-emerald-500 transition-all duration-300" style={{ width: `${(student.formsApproved / student.totalForms) * 100}%` }} />
                          )}
                          {student.formsInProgress > 0 && (
                            <div className="h-full bg-amber-400 transition-all duration-300" style={{ width: `${(student.formsInProgress / student.totalForms) * 100}%` }} />
                          )}
                        </div>
                      </div>
                      
                      {/* Dynamic Columns */}
                      {dynamicColumns.length > 0 && (
                        <div className="mt-3 pt-3 border-t border-slate-50 space-y-2">
                          {dynamicColumns.map(col => (
                            <div key={col.id} className="flex flex-col">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{col.header}</span>
                              <div className="text-sm">{col.cell(student)}</div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </Card>
                );
              }}
            />
          </CardContent>
        </div>
      </motion.div>

      <Dialog open={isStatusDialogOpen} onOpenChange={setIsStatusDialogOpen}>
        <DialogContent className="w-[95vw] max-w-sm sm:max-w-md rounded-2xl shadow-lg" preventClose>
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-slate-900">Change Child Status</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="mb-4 text-sm text-slate-500">
              Change status for <strong>{selectedStudent?.firstName} {selectedStudent?.lastName}</strong> to:
            </p>
            <Select value={newStatus} onValueChange={(v) => setNewStatus(v as 'active' | 'archive')}>
              <SelectTrigger className="w-full h-10 sm:h-11 rounded-xl border-slate-200 text-sm focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="rounded-xl border-slate-100 shadow-lg">
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="archive">Archive</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <DialogFooter className="flex-col sm:flex-row gap-2 sm:gap-3">
            <Button
              variant="outline"
              onClick={() => setIsStatusDialogOpen(false)}
              disabled={isUpdatingStatus}
              className="w-full sm:w-auto h-9 sm:h-10 text-sm rounded-xl bg-white text-[#0F2D52] border border-[#0F2D52] hover:bg-[#0F2D52] hover:text-white transition-all duration-200"
            >
              Cancel
            </Button>
            <Button
              onClick={handleStatusChange}
              disabled={isUpdatingStatus}
              className="w-full sm:w-auto h-9 sm:h-10 text-sm rounded-xl bg-[#0F2D52] hover:bg-[#163e6b] text-white transition-all duration-200 font-semibold"
            >
              {isUpdatingStatus ? 'Updating...' : 'Confirm'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isAssignFormDialogOpen} onOpenChange={setIsAssignFormDialogOpen}>
        <DialogContent className="w-[95vw] max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl shadow-lg">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-slate-900">Assign Form to Students</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Select Form</label>
              <Select value={selectedFormToAssign} onValueChange={setSelectedFormToAssign}>
                <SelectTrigger className="w-full h-10 sm:h-11 rounded-xl border-slate-200 text-sm focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500">
                  <SelectValue placeholder="Choose a form to assign" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-slate-100 shadow-lg">
                  {availableForms.map(form => (
                    <SelectItem key={form.id} value={form.id}>
                      {form.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Search Students</label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                  <Input
                    placeholder="Search by student name..."
                    value={assignDialogSearchTerm}
                    onChange={(e) => setAssignDialogSearchTerm(e.target.value)}
                    className="pl-10 h-10 sm:h-11 rounded-xl border-slate-200 text-sm focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Filter by Classroom</label>
                <Select value={assignDialogClassroomFilter} onValueChange={setAssignDialogClassroomFilter}>
                  <SelectTrigger className="w-full h-10 sm:h-11 rounded-xl border-slate-200 text-sm focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500">
                    <SelectValue placeholder="All Classrooms" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-slate-100 shadow-lg">
                    <SelectItem value="all">All Classrooms</SelectItem>
                    {allClassrooms.map(classroom => (
                      <SelectItem key={classroom} value={classroom}>
                        {classroom}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                Select Students ({selectedStudentsForForm.length} selected)
              </label>
              <div className="border border-slate-100 rounded-xl max-h-60 overflow-y-auto">
                {filteredAndSortedStudents.filter(student => {
                  const matchesClassroom = assignDialogClassroomFilter === 'all' || student.classroom.name === assignDialogClassroomFilter;
                  const matchesSearch = assignDialogSearchTerm === '' || 
                    `${student.firstName} ${student.lastName}`.toLowerCase().includes(assignDialogSearchTerm.toLowerCase());
                  return matchesClassroom && matchesSearch;
                }).map((student) => (
                  <div key={student.id} className="flex items-center space-x-3 p-3 border-b border-slate-50 last:border-b-0 hover:bg-slate-50/50">
                    <Checkbox
                      checked={selectedStudentsForForm.includes(student.id)}
                      onCheckedChange={() => handleStudentSelectForForm(student.id)}
                    />
                    <AvatarInitials initials={`${student.firstName[0]}${student.lastName[0]}`} />
                    <div className="flex-1">
                      <div className="font-medium text-sm text-slate-900">{student.firstName} {student.lastName}</div>
                      <div className="text-xs text-slate-400">
                        {student.classroom.name} • {student.parent.name}
                      </div>
                    </div>
                  </div>
                ))}
                {filteredAndSortedStudents.filter(student => {
                  const matchesClassroom = assignDialogClassroomFilter === 'all' || student.classroom.name === assignDialogClassroomFilter;
                  const matchesSearch = assignDialogSearchTerm === '' || 
                    `${student.firstName} ${student.lastName}`.toLowerCase().includes(assignDialogSearchTerm.toLowerCase());
                  return matchesClassroom && matchesSearch;
                }).length === 0 && (
                  <div className="p-4 text-center text-muted-foreground">
                    No students found matching your criteria.
                  </div>
                )}
              </div>
            </div>
          </div>
          <DialogFooter className="flex-col sm:flex-row gap-2 sm:gap-3">
            <Button variant="outline" onClick={() => setIsAssignFormDialogOpen(false)} className="w-full sm:w-auto h-9 sm:h-10 text-sm rounded-xl bg-white text-[#0F2D52] border border-[#0F2D52] hover:bg-[#0F2D52] hover:text-white transition-all duration-200">
              Cancel
            </Button>
            <Button 
              onClick={handleAssignFormToStudents} 
              className="w-full sm:w-auto h-9 sm:h-10 text-sm rounded-xl bg-[#0F2D52] hover:bg-[#163e6b] text-white transition-all duration-200 font-semibold"
              disabled={!selectedFormToAssign || selectedStudentsForForm.length === 0}
            >
              Assign Form ({selectedStudentsForForm.length} students)
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isStudentFormDialogOpen} onOpenChange={(open) => {
        if (!open) {
          setIsStudentFormDialogOpen(false);
          setSelectedFormsToAdd([]);
        }
      }}>
        <DialogContent className="w-[95vw] max-w-4xl max-h-[90vh] md:overflow-hidden overflow-y-auto no-scrollbar rounded-2xl shadow-lg">
          <DialogHeader className="pb-4 border-b border-slate-100">
            <div className="flex items-center space-x-3">
              <AvatarInitials initials={`${selectedStudentForForms?.firstName[0] ?? ''}${selectedStudentForForms?.lastName[0] ?? ''}`} size="lg" />
              <div>
                <DialogTitle className="text-xl font-bold text-slate-900">
                  {selectedStudentForForms?.firstName} {selectedStudentForForms?.lastName}
                </DialogTitle>
                <p className="text-sm text-slate-500">
                  {selectedStudentForForms?.classroom.name} • {selectedStudentForForms?.parent.name}
                </p>
              </div>
            </div>
          </DialogHeader>
          
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 py-6 md:overflow-y-auto md:max-h-[60vh]">
            {/* Currently Assigned Forms */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Assigned Forms</h3>
                <Badge variant="secondary" className="text-xs">
                  {selectedStudentForForms?.assignedForms?.length || 0} forms
                </Badge>
              </div>
              
              <div className="border rounded-lg max-h-48 sm:max-h-80 overflow-y-auto">
                {selectedStudentForForms?.assignedForms && selectedStudentForForms.assignedForms.length > 0 ? (
                  selectedStudentForForms.assignedForms.map((form, index) => {
                    const normalizedStatus = normalizeFormStatus(form.status);
                    const statusVariant = normalizedStatus === 'Approved' ? 'success' : 
                                        normalizedStatus === 'In Progress' ? 'secondary' : 'outline';
                    const statusIcon = normalizedStatus === 'Approved' ? 
                      <CheckCircle className="h-3 w-3" /> : 
                      normalizedStatus === 'In Progress' ? 
                      <Clock className="h-3 w-3" /> : 
                      <AlertCircle className="h-3 w-3" />;
                    

                    
                    return (
                      <div key={form.id} className={`flex items-center justify-between p-3 hover:bg-gray-50 transition-colors ${
                        index !== selectedStudentForForms.assignedForms.length - 1 ? 'border-b' : ''
                      }`}>
                        <div className="flex items-center space-x-3 flex-1 min-w-0">
                          <FileText className="h-4 w-4 text-amazon-teal flex-shrink-0" />
                          <div className="flex-1 min-w-0">
                            <h4 className="font-medium text-sm truncate">{form.name}</h4>
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                              <span>
                                Assigned: {form.assignedAt || 'No date'}
                              </span>

                            </div>
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-1">
                          <Badge variant={statusVariant as any} className="flex items-center gap-1 text-xs flex-shrink-0">
                            {statusIcon}
                            {normalizedStatus}
                          </Badge>

                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="p-6 text-center">
                    <div className="flex flex-col items-center space-y-2">
                      <FileText className="h-8 w-8 text-gray-400" />
                      <div>
                        <p className="font-medium text-sm">No forms assigned</p>
                        <p className="text-xs text-muted-foreground">Add forms from the available list</p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Add New Forms */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Available Forms</h3>
                <Badge variant="outline" className="text-xs">
                  {selectedFormsToAdd.length} selected
                </Badge>
              </div>
              
              <div className="space-y-3 max-h-48 sm:max-h-80 overflow-y-auto">
                {availableForms.filter(form => 
                  !selectedStudentForForms?.assignedForms.some(assigned => assigned.name === form.name)
                ).length > 0 ? (
                  availableForms.filter(form => 
                    !selectedStudentForForms?.assignedForms.some(assigned => assigned.name === form.name)
                  ).map((form) => {
                    const isInactive = form.status === 'inactive';
                    return (
                      <Card key={form.id} className={`p-4 cursor-pointer transition-all hover:shadow-md ${
                        isInactive ? 'opacity-60 cursor-not-allowed' : selectedFormsToAdd.includes(form.id) ? 'ring-2 ring-amazon-teal bg-amazon-teal/5' : 'hover:bg-gray-50'
                      }`}>
                        <div className="flex items-center space-x-3"
                             onClick={() => {
                               if (isInactive) return;
                               if (selectedFormsToAdd.includes(form.id)) {
                                 setSelectedFormsToAdd(prev => prev.filter(id => id !== form.id));
                               } else {
                                 setSelectedFormsToAdd(prev => [...prev, form.id]);
                               }
                             }}>
                          <Checkbox
                            checked={selectedFormsToAdd.includes(form.id)}
                            onChange={() => { /* noop */ }}
                            className="pointer-events-none"
                            disabled={isInactive}
                          />
                          <div className="p-2 bg-gray-100 rounded-lg">
                            <FileText className="h-4 w-4 text-gray-600" />
                          </div>
                          <div className="flex-1">
                            <h4 className="font-medium text-sm">{form.name}</h4>
                            <p className="text-xs text-muted-foreground">Click to select</p>
                          </div>
                          {isInactive && (
                            <Badge variant="secondary" className="text-xs flex-shrink-0">
                              Inactive
                            </Badge>
                          )}
                        </div>
                      </Card>
                    );
                  })
                ) : (
                  <Card className="p-8 text-center">
                    <div className="flex flex-col items-center space-y-3">
                      <div className="p-3 bg-green-100 rounded-full">
                        <CheckCircle className="h-6 w-6 text-green-600" />
                      </div>
                      <div>
                        <p className="font-medium text-sm">All forms assigned</p>
                        <p className="text-xs text-muted-foreground">This student has all available forms</p>
                      </div>
                    </div>
                  </Card>
                )}
              </div>
            </div>
          </div>
          
          <DialogFooter className="pt-4 border-t border-slate-100">
            <div className="flex flex-col sm:flex-row items-center justify-between w-full gap-3">
              <div className="text-sm text-slate-500 text-center sm:text-left">
                {selectedFormsToAdd.length > 0 && (
                  <span>{selectedFormsToAdd.length} form{selectedFormsToAdd.length !== 1 ? 's' : ''} selected</span>
                )}
              </div>
              <div className="flex space-x-3 w-full sm:w-auto justify-center sm:justify-end">
                <Button 
                  variant="outline" 
                  onClick={() => {
                    setIsStudentFormDialogOpen(false);
                    setSelectedFormsToAdd([]);
                  }}
                  className="h-9 sm:h-10 text-sm rounded-xl bg-white text-[#0F2D52] border border-[#0F2D52] hover:bg-[#0F2D52] hover:text-white transition-all duration-200 flex-1 sm:flex-none"
                >
                  Cancel
                </Button>
                <Button 
                  onClick={async () => {
                    if (selectedFormsToAdd.length > 0 && selectedStudentForForms) {
                      try {
                        // const user = await fetchUserContext();
                        if (!selectedStudentForForms.enrollmentId) {
                          console.error('No enrollment ID found for student');
                          return;
                        }
                        
                        const assignments = selectedFormsToAdd.map(formId => ({
                          enrollment_id: selectedStudentForForms.enrollmentId!,
                          child_id: selectedStudentForForms.id,
                          form_template_id: formId,
                          is_required: true
                        }));
                        
                        await assignFormsToStudent(schoolId || '', assignments);
                        setIsStudentFormDialogOpen(false);
                        setSelectedFormsToAdd([]);
                        await loadStudentData(true);
                      } catch (error) {
                        console.error('Error assigning forms:', error);
                      }
                    }

                  }}
                  className="h-9 sm:h-10 text-sm rounded-xl bg-[#0F2D52] hover:bg-[#163e6b] text-white transition-all duration-200 font-semibold flex-1 sm:flex-none"
                  disabled={selectedFormsToAdd.length === 0}
                >
                  <UserPlus className="h-4 w-4 mr-2" />
                  Assign Forms ({selectedFormsToAdd.length})
                </Button>
              </div>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isTransferDialogOpen} onOpenChange={setIsTransferDialogOpen}>
        <DialogContent className="w-[95vw] max-w-md rounded-2xl shadow-lg" preventClose>
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-slate-900">Transfer Student to New Class</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="p-3 bg-gray-50 rounded-lg">
              <div className="font-medium">{selectedStudentForTransfer?.firstName} {selectedStudentForTransfer?.lastName}</div>
              <div className="text-sm text-slate-500">Current: {selectedStudentForTransfer?.classroom.name}</div>
            </div>
            
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">New Classroom</label>
              <Select value={newClassroomId} onValueChange={setNewClassroomId}>
                <SelectTrigger className="w-full h-10 sm:h-11 rounded-xl border-slate-200 text-sm focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500">
                  <SelectValue placeholder="Select new classroom" />
                </SelectTrigger>
                <SelectContent>
                  {availableClassrooms
                    .filter(classroom => classroom.id !== selectedStudentForTransfer?.classroom.id)
                    .map(classroom => (
                    <SelectItem key={classroom.id} value={classroom.id}>
                      {classroom.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            

          </div>
          <DialogFooter className="flex-col sm:flex-row gap-2 sm:gap-3">
            <Button variant="outline" onClick={() => setIsTransferDialogOpen(false)} className="w-full sm:w-auto h-9 sm:h-10 text-sm rounded-xl bg-white text-[#0F2D52] border border-[#0F2D52] hover:bg-[#0F2D52] hover:text-white transition-all duration-200">
              Cancel
            </Button>
            <Button 
              onClick={async () => {
                if (!selectedStudentForTransfer || !newClassroomId) return;
                try {
                  setIsTransferring(true);
                  if (!selectedStudentForTransfer.enrollmentId) {
                    console.error('No enrollment ID found');
                    return;
                  }
                  
                  // Resolve the classroom UUID dynamically
                  let targetClassroomId = newClassroomId;
                  try {
                    const classrooms = await fetchClassrooms(schoolId || '');
                    const matched = classrooms.find(c => c.name === newClassroomId || c.id === newClassroomId);
                    if (matched) {
                      targetClassroomId = matched.id;
                    }
                  } catch (err) {
                    console.warn('Failed to resolve classroom UUID for transfer:', err);
                  }
                  
                  await promoteStudent(
                    selectedStudentForTransfer.enrollmentId,
                    targetClassroomId,
                    'Age progression to new class',
                    new Date().toISOString()
                  );
                  
                  setIsTransferDialogOpen(false);
                  showToast('success', 'Student transferred successfully!');
                  await loadStudentData(true);
                } catch (error) {
                  console.error('Error transferring student:', error);
                  showToast('error', 'Error transferring student. Please try again.');
                } finally {
                  setIsTransferring(false);
                }
              }}
              className="w-full sm:w-auto h-9 sm:h-10 text-sm rounded-xl bg-[#0F2D52] hover:bg-[#163e6b] text-white transition-all duration-200 font-semibold"
              disabled={!newClassroomId || isTransferring}
            >
              {isTransferring ? 'Transferring...' : 'Transfer Student'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isBulkTransferDialogOpen} onOpenChange={setIsBulkTransferDialogOpen}>
        <DialogContent className="w-[95vw] max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl shadow-lg" preventClose>
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-slate-900">Bulk Grade Transfer</DialogTitle>
          </DialogHeader>
          <div className="space-y-6 py-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">From Grade/Class</label>
                <Select value={bulkTransferFromGrade} onValueChange={setBulkTransferFromGrade} disabled={selectedStudentsForTransfer.length > 0}>
                  <SelectTrigger className={`w-full h-10 sm:h-11 rounded-xl border-slate-200 text-sm focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500 ${selectedStudentsForTransfer.length > 0 ? 'opacity-50 cursor-not-allowed' : ''}`}>
                    <SelectValue placeholder="Select current grade" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-slate-100 shadow-lg">
                    {availableClassrooms.map(classroom => (
                      <SelectItem key={classroom.id} value={classroom.id}>
                        {classroom.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">To Grade/Class</label>
                <Select value={bulkTransferToGrade} onValueChange={setBulkTransferToGrade}>
                  <SelectTrigger className="w-full h-10 sm:h-11 rounded-xl border-slate-200 text-sm focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500">
                    <SelectValue placeholder="Select target grade" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-slate-100 shadow-lg">
                    {availableClassrooms
                      .filter(classroom => classroom.id !== bulkTransferFromGrade)
                      .map(classroom => (
                      <SelectItem key={classroom.id} value={classroom.id}>
                        {classroom.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            
            {bulkTransferFromGrade && (
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Select Students to Transfer ({selectedStudentsForTransfer.length} selected)
                </label>
                <div className="border border-slate-100 rounded-xl max-h-80 overflow-y-auto">
                  {(selectedStudentsForTransfer.length > 0 
                    ? students.filter(student => selectedStudentsForTransfer.includes(student.id))
                    : students.filter(student => student.classroom.id === bulkTransferFromGrade)
                  ).map((student) => (
                    <div key={student.id} className="flex items-center space-x-3 p-3 border-b last:border-b-0 hover:bg-gray-50">
                      {selectedStudentsForTransfer.length === 0 && (
                        <Checkbox
                          checked={selectedStudentsForTransfer.includes(student.id)}
                          onCheckedChange={(checked) => {
                            if (checked) {
                              setSelectedStudentsForTransfer(prev => [...prev, student.id]);
                            } else {
                              setSelectedStudentsForTransfer(prev => prev.filter(id => id !== student.id));
                            }
                          }}
                        />
                      )}
                      <AvatarInitials initials={`${student.firstName[0]}${student.lastName[0]}`} />
                      <div className="flex-1">
                        <div className="font-medium">{student.firstName} {student.lastName}</div>
                        <div className="text-sm text-slate-500">
                          {student.parent.name} • Progress: {student.enrollmentProgress}%
                        </div>
                      </div>
                      <Badge variant={student.enrollmentStatus === 'Completed-AdminApproved' ? 'success' : 'secondary'} className="text-xs">
                        {student.enrollmentStatus}
                      </Badge>
                    </div>
                  ))}
                  {(selectedStudentsForTransfer.length > 0 
                    ? students.filter(student => selectedStudentsForTransfer.includes(student.id))
                    : students.filter(student => student.classroom.id === bulkTransferFromGrade)
                  ).length === 0 && (
                    <div className="p-4 text-center text-muted-foreground">
                      No students found in selected grade/class.
                    </div>
                  )}
                </div>
                
                 {selectedStudentsForTransfer.length === 0 && students.filter(student => student.classroom.id === bulkTransferFromGrade).length > 0 && (
                  <div className="flex justify-between items-center mt-3">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const allStudentIds = students
                          .filter(student => student.classroom.id === bulkTransferFromGrade)
                          .map(student => student.id);
                        setSelectedStudentsForTransfer(allStudentIds);
                      }}
                      className="rounded-xl bg-white text-[#0F2D52] border border-[#0F2D52] hover:bg-[#0F2D52] hover:text-white transition-all duration-200"
                    >
                      Select All
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedStudentsForTransfer([])}
                      className="rounded-xl bg-white text-[#0F2D52] border border-[#0F2D52] hover:bg-[#0F2D52] hover:text-white transition-all duration-200"
                    >
                      Clear All
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
          <DialogFooter className="flex-col sm:flex-row gap-2 sm:gap-3">
            <Button variant="outline" onClick={() => {
              setIsBulkTransferDialogOpen(false);
              setSelectedStudentsForTransfer([]);
              setBulkTransferFromGrade('');
              setBulkTransferToGrade('');
              setSelectedStudentsForBulkAction([]);
            }} className="w-full sm:w-auto h-9 sm:h-10 text-sm rounded-xl bg-white text-[#0F2D52] border border-[#0F2D52] hover:bg-[#0F2D52] hover:text-white transition-all duration-200">
              Cancel
            </Button>
            <Button 
              onClick={async () => {
                if (!bulkTransferToGrade || selectedStudentsForTransfer.length === 0) return;
                try {
                  // Resolve classroom UUID dynamically for bulk transfer
                  let targetClassroomId = bulkTransferToGrade;
                  try {
                    const classrooms = await fetchClassrooms(schoolId || '');
                    const matched = classrooms.find(c => c.name === bulkTransferToGrade || c.id === bulkTransferToGrade);
                    if (matched) {
                      targetClassroomId = matched.id;
                    }
                  } catch (err) {
                    console.warn('Failed to resolve classroom UUID for bulk transfer:', err);
                  }

                  // Prepare promotions array
                  const promotions = selectedStudentsForTransfer.map(studentId => {
                    const student = students.find(s => s.id === studentId);
                    return {
                      enrollment_id: student?.enrollmentId || '',
                      to_classroom_id: targetClassroomId,
                      reason: 'Bulk transfer to new class',
                      effective_date: new Date().toISOString()
                    };
                  }).filter(p => p.enrollment_id);
                  
                  // Use bulk promotion API
                  await bulkPromoteStudents(schoolId || '', promotions);
                  
                  // Show success message
                  showToast('success', `Successfully transferred ${selectedStudentsForTransfer.length} students!`);
                  
                  setIsBulkTransferDialogOpen(false);
                  setSelectedStudentsForTransfer([]);
                  setBulkTransferFromGrade('');
                  setBulkTransferToGrade('');
                  setSelectedStudentsForBulkAction([]);
                  await loadStudentData(true);
                } catch (error) {
                  console.error('Error in bulk transfer:', error);
                  showToast('error', 'Error transferring students. Please try again.');
                }
              }}
              className="w-full sm:w-auto h-9 sm:h-10 text-sm rounded-xl bg-[#0F2D52] hover:bg-[#163e6b] text-white transition-all duration-200 font-semibold"
              disabled={!bulkTransferToGrade || selectedStudentsForTransfer.length === 0}
            >
              Transfer {selectedStudentsForTransfer.length} Students
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Child Info Dialog */}
      <Dialog open={editingChild !== null} onOpenChange={(open) => { if (!open) setEditingChild(null); }}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-slate-900">Edit Child Info</DialogTitle>
            {editingChild && (
              <p className="text-sm text-slate-500 mt-1">Editing <strong>{editingChild.firstName} {editingChild.lastName}</strong></p>
            )}
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">First Name *</label>
                <input
                  value={editChildFirstName}
                  onChange={(e) => setEditChildFirstName(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/30"
                  placeholder="First name"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Last Name *</label>
                <input
                  value={editChildLastName}
                  onChange={(e) => setEditChildLastName(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/30"
                  placeholder="Last name"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Gender</label>
                <Select value={editChildGender} onValueChange={setEditChildGender}>
                  <SelectTrigger className="h-10 rounded-xl border-slate-200 text-sm">
                    <SelectValue placeholder="Select..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="male">Male</SelectItem>
                    <SelectItem value="female">Female</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Date of Birth</label>
                <input
                  type="date"
                  value={editChildDob}
                  onChange={(e) => setEditChildDob(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/30"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Classroom</label>
              <Select value={editChildClassroomId} onValueChange={setEditChildClassroomId} disabled={isLoadingClassrooms}>
                <SelectTrigger className="h-10 rounded-xl border-slate-200 text-sm">
                  <SelectValue placeholder={isLoadingClassrooms ? 'Loading...' : 'Select classroom...'} />
                </SelectTrigger>
                <SelectContent>
                  {availableClassrooms.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-[11px] text-slate-400">Changing classroom here directly corrects the enrollment — no transition record is created.</p>
            </div>
          </div>
          <DialogFooter className="flex-col sm:flex-row gap-2 mt-2">
            <Button variant="outline" onClick={() => setEditingChild(null)} disabled={isSavingChild} className="w-full sm:w-auto h-10 rounded-xl border-slate-200">
              Cancel
            </Button>
            <Button
              onClick={handleSaveChild}
              disabled={!editChildFirstName.trim() || !editChildLastName.trim() || isSavingChild}
              className="w-full sm:w-auto h-10 rounded-xl bg-[#0F2D52] hover:bg-[#163e6b] text-white font-semibold"
            >
              {isSavingChild ? (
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

      {/* Add Secondary Parent Dialog */}
      <Dialog open={addSecondaryForStudent !== null} onOpenChange={(open) => { if (!open) setAddSecondaryForStudent(null); }}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-slate-900">Add Secondary Parent</DialogTitle>
            {addSecondaryForStudent && (
              <p className="text-sm text-slate-500 mt-1">
                Adding secondary parent for <strong>{addSecondaryForStudent.firstName} {addSecondaryForStudent.lastName}</strong>
              </p>
            )}
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Email *</label>
              <input
                value={secEmail}
                onChange={(e) => setSecEmail(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/30"
                placeholder="parent@example.com"
                type="email"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">First Name *</label>
                <input
                  value={secFirstName}
                  onChange={(e) => setSecFirstName(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/30"
                  placeholder="First name"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Last Name *</label>
                <input
                  value={secLastName}
                  onChange={(e) => setSecLastName(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/30"
                  placeholder="Last name"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Phone</label>
                <input
                  value={secPhone}
                  onChange={(e) => setSecPhone(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/30"
                  placeholder="Phone number"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Relation Type</label>
                <Select value={secRelationType} onValueChange={setSecRelationType}>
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
            <p className="text-[11px] text-slate-400">If this email already exists in your school, the parent will be linked without a new invite.</p>
          </div>
          <DialogFooter className="flex-col sm:flex-row gap-2 mt-2">
            <Button variant="outline" onClick={() => setAddSecondaryForStudent(null)} disabled={isAddingSecondary} className="w-full sm:w-auto h-10 rounded-xl border-slate-200">
              Cancel
            </Button>
            <Button
              onClick={handleAddSecondaryParent}
              disabled={!secEmail.trim() || !secFirstName.trim() || !secLastName.trim() || isAddingSecondary}
              className="w-full sm:w-auto h-10 rounded-xl bg-[#0F2D52] hover:bg-[#163e6b] text-white font-semibold"
            >
              {isAddingSecondary ? (
                <>
                  <svg className="animate-spin h-4 w-4 mr-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Adding...
                </>
              ) : 'Add Secondary Parent'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
