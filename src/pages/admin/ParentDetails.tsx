import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Button } from '../../components/ui/button';
import { Mail as MailIcon, CheckCircle, AlertCircle, FileText, ChevronLeft, Eye, Download, Printer, Phone, MapPin, Upload, Pencil, Trash2, Search, MoreHorizontal, List, LayoutGrid, Shield, ShieldCheck } from 'lucide-react';
import { Badge } from '../../components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../components/ui/select';
import { Link, useParams, useLocation, useNavigate } from 'react-router-dom';
import { Dialog, DialogContent, DialogTitle } from '../../components/ui/dialog';
import { Textarea } from '../../components/ui/textarea';
import { useToast } from '../../contexts/ToastContext';
import { fetchParentDetails, revokeStudentFormAssignment, updateApprovedFormMetadata, hardDeleteStudentFormAssignment, updateStudentFormAssignmentSecure } from '../../services/api/admin';
import { fetchDocumentAssignments, reviewDocument, documentFileUrl, documentUploadIntent, completeDocumentUpload, updateDocumentMetadata, changeDocumentStatus, DocumentAssignment, revokeDocumentAssignment, setDocumentExpiry, bulkSecureDocumentAssignments } from '../../services/api/documentRequests';
import { ApproveFormModal } from '../../components/admin/ApproveFormModal';
import { UploadDocumentModal } from '../../components/admin/UploadDocumentModal';
import { fetchFormTemplates } from '../../services/api/dashboard';
import { reviewForm } from '../../services/api/forms';
import { normalizeFormStatus, COMPLETION_STATUSES } from '../../lib/formStatus';
import { useUserContext } from '../../contexts/UserContext';
import { useAuth } from '../../services/auth/useAuth';
import { UserAvatar } from '../../components/ui/UserAvatar';
import { ManualUploadModal } from '../../components/admin/ManualUploadModal';
import { Input } from '../../components/ui/input';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuSeparator } from '../../components/ui/dropdown-menu';
type FormStatus = 'Approved' | 'Submitted' | 'In Progress' | 'Needs Revision' | 'Draft';
interface Form {
  id: string;
  title: string;
  description: string;
  lastUpdated: string;
  status: FormStatus;
  link: string;
  recentEditLink: string | null;
  filloutFormId: string;
  studentFormAssignmentId: string | null;
  recentPdfLink: string | null;
  approvedOn: string | null;
  manualPdfUploadedAt?: string | null;
  submissionSource?: string;
  formAcademicYear?: string | null;
  approvedFormName?: string | null;
  isSecure?: boolean;
}
interface ChildInfo {
  id: string;
  firstName: string;
  lastName: string;
  dob: string;
  gender?: string;
  classroom: {
    id: string;
    name: string;
  };
  forms: Form[];
  enrollmentProgress: number;
  childStatus: 'active' | 'archive';
  primaryParentEmail?: string | null;
  primaryParentFirstName?: string | null;
  primaryParentLastName?: string | null;
  secondaryParentEmail?: string | null;
  secondaryParentFirstName?: string | null;
  secondaryParentLastName?: string | null;
}
interface ParentDetailView {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address?: string | null;
  relationType?: string | null;
  children: ChildInfo[];
  familyForms: Form[];
  additionalParentEmail?: string | null;
  additionalParentName?: string | null;
  primaryParentEmail?: string | null;
  secondaryParentEmail?: string | null;
  profilePicUrl?: string | null;
}
const mapToFormStatus = (value: string | null | undefined): FormStatus => {
  const normalized = normalizeFormStatus(value);
  switch (normalized) {
    case 'Approved':
      return 'Approved';
    case 'Submitted':
      return 'Submitted';
    case 'Needs Revision':
      return 'Needs Revision';
    case 'Draft':
      return 'Draft';
    default:
      return 'In Progress';
  }
};
const isInvalidFormId = (id: string | null | undefined): boolean => {
  if (!id) return true;
  const trimmed = id.trim().toLowerCase();
  return (
    trimmed === '' ||
    trimmed === '#' ||
    trimmed === 'test' ||
    trimmed === 'undefined' ||
    trimmed === 'null' ||
    trimmed === 'placeholder' ||
    trimmed === 'none' ||
    trimmed === 'dummy' ||
    (trimmed.length < 4 && !/^https?:\/\//i.test(trimmed))
  );
};
const makeFriendlyName = (email: string) => {
  const local = email.split('@')[0] ?? 'guardian';
  const parts = local.replace(/[._]/g, ' ').split(' ').filter(Boolean);
  const first = parts[0] ? parts[0][0].toUpperCase() + parts[0].slice(1) : 'Guardian';
  const last = parts.slice(1).map(part => part[0].toUpperCase() + part.slice(1)).join(' ') || 'Family';
  return {
    first,
    last
  };
};
export function ParentDetails() {
  const {
    schoolSlug,
    parentId
  } = useParams<{
    schoolSlug: string;
    parentId: string;
  }>();
  const location = useLocation();
  const navigate = useNavigate();
  const passedParentData = location.state?.parentData;
  const [parent, setParent] = useState<ParentDetailView | null>(null);
  const [selectedChildId, setSelectedChildId] = useState<string>('');
  const [selectedYear, setSelectedYear] = useState<string>('all');
  const [activeTab, setActiveTab] = useState('forms');
  const [formsSearch, setFormsSearch] = useState('');
  const [formsStatusFilter, setFormsStatusFilter] = useState('all');
  const [formsSecureFilter, setFormsSecureFilter] = useState('all');
  const [formsSortBy, setFormsSortBy] = useState('title');
  const [formsSortOrder, setFormsSortOrder] = useState<'asc'|'desc'>('asc');
  const [formsPage, setFormsPage] = useState(1);
  const [formsPerPage, setFormsPerPage] = useState(10);
  const [formsView, setFormsView] = useState<'table'|'card'>('table');
  const [docsSearch, setDocsSearch] = useState('');
  const [docsStatusFilter, setDocsStatusFilter] = useState('all');
  const [docsSecureFilter, setDocsSecureFilter] = useState('all');
  const [docsSortBy, setDocsSortBy] = useState('document_name');
  const [docsSortOrder, setDocsSortOrder] = useState<'asc'|'desc'>('asc');
  const [docsPage, setDocsPage] = useState(1);
  const [docsPerPage, setDocsPerPage] = useState(10);
  const [docsView, setDocsView] = useState<'table'|'card'>('table');
  const [selectedForm, setSelectedForm] = useState<Form | null>(null);
  const [isReviewDialogOpen, setIsReviewDialogOpen] = useState(false);
  const [reviewNotes, setReviewNotes] = useState('');
  const [formAction, setFormAction] = useState<'approve' | 'reject' | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loadingAction, setLoadingAction] = useState<{ formId: string, action: 'download' | 'print' } | null>(null);
  const [isReviewing, setIsReviewing] = useState(false);
  const [selectedFormForUpload, setSelectedFormForUpload] = useState<{ form: Form; childName: string } | null>(null);
  const [isManualUploadOpen, setIsManualUploadOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [editingFormMeta, setEditingFormMeta] = useState<{ form: Form; childName: string } | null>(null);
  const [isSavingMeta, setIsSavingMeta] = useState(false);
  const [isRevokeDialogOpen, setIsRevokeDialogOpen] = useState(false);
  const [revokeFormData, setRevokeFormData] = useState<{ form: Form; childId: string } | null>(null);
  const [revokeNotes, setRevokeNotes] = useState('');
  const [revokeTargetStatus, setRevokeTargetStatus] = useState<'in_progress' | 'rejected'>('in_progress');
  const [isRevoking, setIsRevoking] = useState(false);
  const [childDocuments, setChildDocuments] = useState<Record<string, DocumentAssignment[]>>({});
  const [docApproving, setDocApproving] = useState<{ doc: DocumentAssignment; childName: string } | null>(null);
  const [isApprovingDoc, setIsApprovingDoc] = useState(false);
  const [docLoadingAction, setDocLoadingAction] = useState<{ docId: string; action: 'download' | 'print' } | null>(null);
  const [docRejecting, setDocRejecting] = useState<{ doc: DocumentAssignment } | null>(null);
  const [isRejectingDoc, setIsRejectingDoc] = useState(false);
  const [docRejectReason, setDocRejectReason] = useState('');
  const [docUploading, setDocUploading] = useState<{ doc: DocumentAssignment; childName: string } | null>(null);
  const [isUploadingDoc, setIsUploadingDoc] = useState(false);
  const [docEditingMeta, setDocEditingMeta] = useState<{ doc: DocumentAssignment; childName: string } | null>(null);
  const [isSavingDocMeta, setIsSavingDocMeta] = useState(false);
  const [docChangingStatus, setDocChangingStatus] = useState<{ doc: DocumentAssignment } | null>(null);
  const [isChangingDocStatus, setIsChangingDocStatus] = useState(false);
  const [docChangeStatusReason, setDocChangeStatusReason] = useState('');
  const [docTargetStatus, setDocTargetStatus] = useState<'pending' | 'rejected'>('pending');
  const [assignmentToRevoke, setAssignmentToRevoke] = useState<{ id: string; name: string; type: 'form' | 'doc' } | null>(null);
  const [revokeAssignmentReason, setRevokeAssignmentReason] = useState('');
  const [isRevokingAssignment, setIsRevokingAssignment] = useState(false);
  const [securingForm, setSecuringForm] = useState<{ id: string; name: string; currentIsSecure: boolean; targetValue: boolean } | null>(null);
  const [isUpdatingSecure, setIsUpdatingSecure] = useState(false);
  const [securingDoc, setSecuringDoc] = useState<{ id: string; name: string; targetValue: boolean } | null>(null);
  const [isUpdatingDocSecure, setIsUpdatingDocSecure] = useState(false);
  const { showToast } = useToast();
  const { userData } = useUserContext();
  const { user } = useAuth();
  const isAdminOrSuperAdmin = userData?.role === 'Admin' || userData?.role === 'SuperAdmin';
  const isSuperAdminOrOwner = userData?.role?.toLowerCase() === 'superadmin';

  const schoolId = localStorage.getItem('schoolId');
  useEffect(() => {
    let isMounted = true;
    (async () => {
      try {
        if (refreshKey === 0) setIsLoading(true);
        setError(null);
        // const user = await fetchUserContext();
        if (!schoolId || !parentId) return;
        // Always fetch from parent details API which has the forms data
        const parentDetailsResponse = await fetchParentDetails(schoolId).catch(() => ({ activeParents: [], inactiveParents: [] }));
        // Search in both active and inactive parents
        let parentRecord = parentDetailsResponse.activeParents.find(detail => detail.parentId === parentId)
          || parentDetailsResponse.inactiveParents.find(detail => detail.parentId === parentId)
          || null;
        // If not found in parent details, use passed data as fallback
        if (!parentRecord && passedParentData) {
          parentRecord = {
            parentId: passedParentData.id,
            email: passedParentData.email,
            firstName: passedParentData.firstName,
            lastName: passedParentData.lastName,
            signedStatus: passedParentData.signupStatus === 'Signed' ? 'signed' : 'not signed',
            createdAt: null,
            children: passedParentData.children.map((child: any) => ({
              childId: child.id,
              childFullName: `${child.firstName} ${child.lastName}`,
              childDob: child.dob,
              classroomId: child.classroom.id,
              classroomName: child.classroom.name,
              enrollmentId: child.id,
              forms: []
            }))
          };
        }
        if (!parentRecord) {
          if (isMounted) {
            window.location.href = '/admin/parents';
          }
          return;
        }
        const [templates] = await Promise.all([fetchFormTemplates(schoolId).catch(() => [])]);
        if (!isMounted) return;
        // Process children directly from parent record which has forms data
        const processedChildren = parentRecord.children?.map((child: any) => {
          let formsArray: Form[] = [];
          // Only use the child's specific forms array - no fallback to templates
          if (child.forms && Array.isArray(child.forms) && child.forms.length > 0) {
            formsArray = child.forms.map((form: any) => {
              // Find template by matching form ID or name
              const formId = form.form_id || form.formId;
              const formName = form.form_name || form.formName;
              const template = templates.find(t => t.id === formId || t.formName === formName || (t as any).form_name === formName);
              const formObj = {
                id: formId,
                title: formName,
                description: template?.formType || (template as any)?.form_type || 'Enrollment form',
                lastUpdated: template?.createdAt ? new Date(template.createdAt).toLocaleDateString() : '—',
                status: mapToFormStatus(form.status),
                link: (!isInvalidFormId(form.recent_edit_link) ? form.recent_edit_link : null) ||
                  (!isInvalidFormId(form.fillout_form_id) ? form.fillout_form_id : null) ||
                  (!isInvalidFormId(form.filloutFormId) ? form.filloutFormId : null) ||
                  template?.filloutFormUrl ||
                  (template as any)?.fillout_form_url ||
                  '#',
                recentEditLink: !isInvalidFormId(form.recent_edit_link) ? form.recent_edit_link : null,
                filloutFormId: (!isInvalidFormId(form.fillout_form_id) ? form.fillout_form_id : null) ||
                  (!isInvalidFormId(form.filloutFormId) ? form.filloutFormId : null) ||
                  template?.filloutFormUrl ||
                  (template as any)?.fillout_form_url ||
                  '#',
                studentFormAssignmentId: form.student_form_assignment_id || form.studentFormAssignmentId || null,
                recentPdfLink: form.recent_pdf_link || form.recentPdfLink || null,
                approvedOn: form.approved_on || form.approvedOn || null,
                manualPdfUploadedAt: form.manual_pdf_uploaded_at || form.manualPdfUploadedAt || null,
                formAcademicYear: form.form_academic_year || form.formAcademicYear || null,
                approvedFormName: form.approved_form_name || form.approvedFormName || null,
                isSecure: form.is_secure ?? form.isSecure ?? false,
              } satisfies Form;



              return formObj;
            });
          }
          const completed = formsArray.filter(form => COMPLETION_STATUSES.has(form.status)).length;
          const progress = formsArray.length > 0 ? Math.round(completed / formsArray.length * 100) : 0;
          const classroomInfo = {
            id: child.classroomId ?? 'Unassigned',
            name: child.classroomName ?? 'Unassigned'
          };
          const [firstName, ...lastNameParts] = child.childFullName.split(' ');
          return {
            id: child.childId,
            firstName: firstName || 'Unknown',
            lastName: lastNameParts.join(' ') || 'Child',
            dob: child.childDob || '—',
            gender: child.childGender,
            classroom: classroomInfo,
            forms: formsArray,
            enrollmentProgress: progress,
            childStatus: (child.childStatus || 'active') as 'active' | 'archive',
            primaryParentEmail: (child as any).primaryParentEmail ?? null,
            primaryParentFirstName: (child as any).primaryParentFirstName ?? null,
            primaryParentLastName: (child as any).primaryParentLastName ?? null,
            secondaryParentEmail: (child as any).secondaryParentEmail ?? null,
            secondaryParentFirstName: (child as any).secondaryParentFirstName ?? null,
            secondaryParentLastName: (child as any).secondaryParentLastName ?? null,
          } satisfies ChildInfo;
        }) || [];
        // Create family forms from all unique forms across children
        const allForms = new Map<string, Form>();
        processedChildren.forEach((child: ChildInfo) => {
          child.forms.forEach((form: Form) => {
            allForms.set(form.id, form);
          });
        });
        const friendly = makeFriendlyName(parentRecord.email);

        // Find additional parent email and name from children
        // The additional parent is whichever email (primary or secondary) differs from the main parent_email
        const firstChild = parentRecord.children?.[0];
        let additionalParentEmail: string | null = null;
        let additionalParentName: string | null = null;

        if (firstChild) {
          const primaryEmail = (firstChild as any).primaryParentEmail;
          const secondaryEmail = (firstChild as any).secondaryParentEmail;

          // Check if primary parent email differs from main parent email
          if (primaryEmail && primaryEmail !== parentRecord.email) {
            additionalParentEmail = primaryEmail;
            const firstName = (firstChild as any).primaryParentFirstName || '';
            const lastName = (firstChild as any).primaryParentLastName || '';
            additionalParentName = `${firstName} ${lastName}`.trim() || null;
          }
          // Or if secondary parent email exists and differs
          else if (secondaryEmail && secondaryEmail !== parentRecord.email) {
            additionalParentEmail = secondaryEmail;
            const firstName = (firstChild as any).secondaryParentFirstName || '';
            const lastName = (firstChild as any).secondaryParentLastName || '';
            additionalParentName = `${firstName} ${lastName}`.trim() || null;
          }
        }

        const finalParentData = {
          id: parentRecord.parentId,
          firstName: parentRecord.firstName || friendly.first,
          lastName: parentRecord.lastName || friendly.last,
          email: parentRecord.email,
          phone: (parentRecord as any).phoneNumber || '—',
          address: (parentRecord as any).address || null,
          relationType: (parentRecord as any).relationType || null,
          children: processedChildren,
          familyForms: Array.from(allForms.values()),
          additionalParentEmail,
          additionalParentName,
          primaryParentEmail: firstChild ? (firstChild as any).primaryParentEmail : null,
          secondaryParentEmail: firstChild ? (firstChild as any).secondaryParentEmail : null,
          profilePicUrl: (parentRecord as any).profilePicUrl ?? null,
        };
        setParent(finalParentData);
        if (processedChildren.length > 0) {
          const routeSelectedChildId = location.state?.selectedChildId;
          let targetId = processedChildren[0].id;

          if (routeSelectedChildId) {
            const found = processedChildren.find(child => child.id === routeSelectedChildId);
            if (found) targetId = found.id;
          } else {
            const urlParams = new URLSearchParams(location.search);
            const childIdFromUrl = urlParams.get('childId');
            if (childIdFromUrl) {
              const found = processedChildren.find(child => child.id === childIdFromUrl);
              if (found) targetId = found.id;
            }
          }

          setSelectedChildId(targetId);
        }
      } catch (error) {
        if (isMounted) {
          setError('Failed to load parent details. Please try again.');
          showToast('error', 'Failed to load parent details');
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    })();
    return () => {
      isMounted = false;
    };
  }, [parentId, refreshKey]);

  // Fetch all student document assignments for this school, grouped by child name
  useEffect(() => {
    if (!schoolId) return;
    fetchDocumentAssignments({ school_id: schoolId, audience: 'student', limit: 1000 })
      .then(result => {
        const grouped: Record<string, DocumentAssignment[]> = {};
        result.items.forEach(doc => {
          if (!grouped[doc.subject_name]) grouped[doc.subject_name] = [];
          grouped[doc.subject_name].push(doc);
        });
        setChildDocuments(grouped);
      })
      .catch(() => {});
  }, [schoolId, refreshKey]);

  const selectedChild = useMemo(() => parent?.children.find(child => child.id === selectedChildId) || parent?.children[0], [parent?.children, selectedChildId]);

  // Extract all available academic years from formAcademicYear field
  const availableAcademicYears = useMemo(() => {
    if (!parent) return [];
    const yearsSet = new Set<string>();

    parent.children.forEach(child => {
      child.forms.forEach(form => {
        if (form.formAcademicYear) yearsSet.add(form.formAcademicYear);
      });
    });

    // Also include years from document assignments
    Object.values(childDocuments).flat().forEach(doc => {
      if (doc.form_academic_year) yearsSet.add(doc.form_academic_year);
    });

    // Always include current academic year so the filter is always visible
    const y = new Date().getFullYear();
    yearsSet.add(`${y}-${y + 1}`);

    return Array.from(yearsSet).sort((a, b) => b.localeCompare(a));
  }, [parent, childDocuments]);

  useEffect(() => {
    setFormsPage(1);
    setDocsPage(1);
  }, [selectedChildId]);

  const childName = selectedChild ? `${selectedChild.firstName} ${selectedChild.lastName}` : '';
  const rawForms = selectedChild?.forms ?? [];
  const rawDocs = childDocuments[childName] ?? [];

  const displayedForms = useMemo(() => {
    let list = rawForms.filter(f => {
      if (formsSearch && !f.title.toLowerCase().includes(formsSearch.toLowerCase())) return false;
      if (formsStatusFilter !== 'all') {
        const ns = normalizeFormStatus(f.status).toLowerCase();
        if (ns !== formsStatusFilter) return false;
      }
      if (formsSecureFilter !== 'all') { const secure = formsSecureFilter === 'secure'; if ((f.isSecure ?? false) !== secure) return false; }
      if (selectedYear !== 'all' && f.formAcademicYear && f.formAcademicYear !== selectedYear) return false;
      return true;
    });
    list = [...list].sort((a, b) => {
      let va = (a as any)[formsSortBy] ?? '';
      let vb = (b as any)[formsSortBy] ?? '';
      if (formsSortBy === 'status') { va = normalizeFormStatus(a.status); vb = normalizeFormStatus(b.status); }
      const cmp = String(va).localeCompare(String(vb));
      return formsSortOrder === 'asc' ? cmp : -cmp;
    });
    return list;
  }, [rawForms, formsSearch, formsStatusFilter, formsSecureFilter, formsSortBy, formsSortOrder, selectedYear]);

  const formsTotalPages = Math.max(1, Math.ceil(displayedForms.length / formsPerPage));
  const paginatedForms = displayedForms.slice((formsPage - 1) * formsPerPage, formsPage * formsPerPage);

  const displayedDocs = useMemo(() => {
    let list = rawDocs.filter(d => {
      if (docsSearch && !d.document_name.toLowerCase().includes(docsSearch.toLowerCase())) return false;
      if (docsStatusFilter !== 'all' && d.status !== docsStatusFilter) return false;
      if (docsSecureFilter !== 'all') { const secure = docsSecureFilter === 'secure'; if ((d.is_secure ?? false) !== secure) return false; }
      if (selectedYear !== 'all' && d.form_academic_year && d.form_academic_year !== selectedYear) return false;
      return true;
    });
    list = [...list].sort((a, b) => {
      const va = (a as any)[docsSortBy] ?? '';
      const vb = (b as any)[docsSortBy] ?? '';
      const cmp = String(va).localeCompare(String(vb));
      return docsSortOrder === 'asc' ? cmp : -cmp;
    });
    return list;
  }, [rawDocs, docsSearch, docsStatusFilter, docsSecureFilter, docsSortBy, docsSortOrder, selectedYear]);

  const docsTotalPages = Math.max(1, Math.ceil(displayedDocs.length / docsPerPage));
  const paginatedDocs = displayedDocs.slice((docsPage - 1) * docsPerPage, docsPage * docsPerPage);

  const openReviewDialog = (form: Form, action: 'approve' | 'reject') => {
    setSelectedForm(form);
    setFormAction(action);
    setReviewNotes('');
    setIsReviewDialogOpen(true);
  };

  const handleDownload = async (form: Form, childName?: string) => {
    if (!form.recentPdfLink) return;

    setLoadingAction({ formId: form.id, action: 'download' });

    try {
      // Fetch the PDF as a blob
      const response = await fetch(form.recentPdfLink);
      if (!response.ok) throw new Error('Failed to download PDF');

      const blob = await response.blob();

      // Create a download link
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      
      const formattedChildName = childName 
        ? childName.replace(/\s+/g, '_') 
        : `${selectedChild?.firstName || 'student'}_${selectedChild?.lastName || ''}`;
        
      link.download = `${form.approvedFormName || `${form.title.replace(/\s+/g, '_')}_${formattedChildName}`}.pdf`;

      // Trigger download
      document.body.appendChild(link);
      link.click();

      // Cleanup
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      showToast('success', `${form.title} downloading...`);
    } catch (error) {
      console.error('Download failed:', error);
      showToast('error', 'Download failed');
    } finally {
      setLoadingAction(null);
    }
  };

  const handlePrint = async (form: Form) => {
    if (!form.recentPdfLink) return;

    setLoadingAction({ formId: form.id, action: 'print' });

    try {
      // Fetch the PDF as a blob first
      const response = await fetch(form.recentPdfLink);
      if (!response.ok) throw new Error('Failed to fetch PDF');

      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);

      // Open in new window and trigger print
      const printWindow = window.open(blobUrl, '_blank');

      if (printWindow) {
        // Wait for the PDF to load in the new window
        printWindow.onload = () => {
          setTimeout(() => {
            printWindow.print();

            // Close the window after print dialog is closed
            printWindow.onafterprint = () => {
              printWindow.close();
              window.URL.revokeObjectURL(blobUrl);
            };
          }, 1000);
        };

        // Set timeout to clean up
        setTimeout(() => {
          setLoadingAction(null);
          window.URL.revokeObjectURL(blobUrl);
        }, 3000);

        showToast('success', 'Print dialog opening...');
      } else {
        throw new Error('Popup blocked');
      }

    } catch (error) {
      console.error('Print failed:', error);

      // Fallback: Open PDF in new tab for manual print
      const printWindow = window.open(form.recentPdfLink, '_blank');
      if (printWindow) {
        showToast('success', 'Use Ctrl+P to print');
      } else {
        showToast('error', 'Print failed - enable popups');
      }

      setLoadingAction(null);
    }
  };
  const handleFormReview = async () => {
    if (!selectedForm || !formAction || !selectedChild) return;
    setIsReviewing(true);
    try {
      const result = await reviewForm({
        formId: selectedForm.id,
        childId: selectedChild.id,
        action: formAction,
        notes: reviewNotes
      });
      if (result.success) {
        const newStatus: FormStatus = result.updatedStatus as FormStatus;
        setParent(current => {
          if (!current) return current;
          return {
            ...current,
            familyForms: current.familyForms.map(form => form.id === selectedForm.id ? {
              ...form,
              status: newStatus,
              lastUpdated: new Date().toLocaleDateString()
            } : form),
            children: current.children.map(child => ({
              ...child,
              forms: child.forms.map(form => form.id === selectedForm.id ? {
                ...form,
                status: newStatus,
                lastUpdated: new Date().toLocaleDateString()
              } : form)
            }))
          };
        });
        showToast('success', 'Form review completed');
      } else {
        showToast('error', 'Form review failed');
      }
    } catch (error) {
      showToast('error', 'Failed to review form');
    } finally {
      setIsReviewing(false);
    }
    setIsReviewDialogOpen(false);
  };

  const handleEditMetaConfirm = async (data: { formAcademicYear?: string; approvedFormName: string }) => {
    if (!editingFormMeta?.form.studentFormAssignmentId || !schoolId) return;
    setIsSavingMeta(true);
    try {
      await updateApprovedFormMetadata(
        editingFormMeta.form.studentFormAssignmentId,
        schoolId,
        data.formAcademicYear,
        data.approvedFormName,
      );
      setRefreshKey(k => k + 1);
      setEditingFormMeta(null);
      showToast('success', 'Form details updated');
    } catch {
      showToast('error', 'Failed to update form details');
    } finally {
      setIsSavingMeta(false);
    }
  };

  const handleDocApproveConfirm = async (data: { formAcademicYear?: string; approvedFormName: string }) => {
    if (!docApproving || !schoolId) return;
    setIsApprovingDoc(true);
    try {
      await reviewDocument(docApproving.doc.id, 'approved', undefined, data.formAcademicYear, data.approvedFormName);
      const result = await fetchDocumentAssignments({ school_id: schoolId, audience: 'student', limit: 1000 });
      const grouped: Record<string, DocumentAssignment[]> = {};
      result.items.forEach(doc => {
        if (!grouped[doc.subject_name]) grouped[doc.subject_name] = [];
        grouped[doc.subject_name].push(doc);
      });
      setChildDocuments(grouped);
      setDocApproving(null);
      showToast('success', 'Document approved successfully');
    } catch {
      showToast('error', 'Failed to approve document');
    } finally {
      setIsApprovingDoc(false);
    }
  };

  const handleDocDownloadFile = async (doc: DocumentAssignment) => {
    if (!doc.latest_submission_id) return;
    setDocLoadingAction({ docId: doc.id, action: 'download' });
    try {
      const { url } = await documentFileUrl(doc.latest_submission_id, true);
      const response = await fetch(url);
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = doc.approved_form_name || doc.latest_file_name || doc.document_name;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(blobUrl);
    } catch {
      showToast('error', 'Download failed');
    } finally {
      setDocLoadingAction(null);
    }
  };

  const handleDocPrint = async (doc: DocumentAssignment) => {
    if (!doc.latest_submission_id) return;
    setDocLoadingAction({ docId: doc.id, action: 'print' });
    try {
      const { url } = await documentFileUrl(doc.latest_submission_id, false);
      const response = await fetch(url);
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const printWindow = window.open(blobUrl, '_blank');
      if (printWindow) {
        printWindow.onload = () => {
          setTimeout(() => {
            printWindow.print();
            printWindow.onafterprint = () => { printWindow.close(); window.URL.revokeObjectURL(blobUrl); };
          }, 1000);
        };
        setTimeout(() => { setDocLoadingAction(null); window.URL.revokeObjectURL(blobUrl); }, 3000);
        showToast('success', 'Print dialog opening...');
      } else {
        throw new Error('Popup blocked');
      }
    } catch (err: any) {
      showToast('error', err?.message === 'Popup blocked' ? 'Allow popups to print' : 'Print failed');
      setDocLoadingAction(null);
    }
  };

  const handleDocRejectConfirm = async () => {
    if (!docRejecting) return;
    setIsRejectingDoc(true);
    try {
      await reviewDocument(docRejecting.doc.id, 'rejected', docRejectReason);
      const result = await fetchDocumentAssignments({ school_id: schoolId!, audience: 'student', limit: 1000 });
      const grouped: Record<string, DocumentAssignment[]> = {};
      result.items.forEach(d => { if (!grouped[d.subject_name]) grouped[d.subject_name] = []; grouped[d.subject_name].push(d); });
      setChildDocuments(grouped);
      setDocRejecting(null);
      setDocRejectReason('');
      showToast('success', 'Document rejected');
    } catch {
      showToast('error', 'Failed to reject document');
    } finally {
      setIsRejectingDoc(false);
    }
  };

  const handleDocUploadWithApproval = async (data: { file: File; approvedFormName: string; formAcademicYear?: string; issuedOn?: string; expiresOn?: string }) => {
    if (!docUploading) return;
    setIsUploadingDoc(true);
    try {
      const { storage_key, upload_url } = await documentUploadIntent(docUploading.doc.id, data.file);
      await fetch(upload_url, { method: 'PUT', body: data.file, headers: { 'Content-Type': data.file.type } });
      await completeDocumentUpload(docUploading.doc.id, { storage_key, file_name: data.file.name, content_type: data.file.type, file_size_bytes: data.file.size, auto_approve: true, approved_form_name: data.approvedFormName, form_academic_year: data.formAcademicYear });
      if (data.issuedOn && schoolId) {
        await setDocumentExpiry(docUploading.doc.id, { schoolId, issuedOn: data.issuedOn, expiresOn: data.expiresOn || null });
      }
      const result = await fetchDocumentAssignments({ school_id: schoolId!, audience: 'student', limit: 1000 });
      const grouped: Record<string, DocumentAssignment[]> = {};
      result.items.forEach(d => { if (!grouped[d.subject_name]) grouped[d.subject_name] = []; grouped[d.subject_name].push(d); });
      setChildDocuments(grouped);
      setDocUploading(null);
      showToast('success', 'Document uploaded and approved');
    } catch {
      showToast('error', 'Upload failed');
    } finally {
      setIsUploadingDoc(false);
    }
  };

  const handleDocMetadataSave = async (data: { formAcademicYear?: string; approvedFormName: string }) => {
    if (!docEditingMeta || !schoolId) return;
    setIsSavingDocMeta(true);
    try {
      await updateDocumentMetadata(docEditingMeta.doc.id, {
        school_id: schoolId,
        form_academic_year: data.formAcademicYear || undefined,
        approved_form_name: data.approvedFormName || undefined,
      });
      const result = await fetchDocumentAssignments({ school_id: schoolId, audience: 'student', limit: 1000 });
      const grouped: Record<string, DocumentAssignment[]> = {};
      result.items.forEach(d => { if (!grouped[d.subject_name]) grouped[d.subject_name] = []; grouped[d.subject_name].push(d); });
      setChildDocuments(grouped);
      setDocEditingMeta(null);
      showToast('success', 'Document metadata updated');
    } catch { showToast('error', 'Failed to update metadata'); }
    finally { setIsSavingDocMeta(false); }
  };

  const handleDocChangeStatus = async () => {
    if (!docChangingStatus || !schoolId) return;
    setIsChangingDocStatus(true);
    try {
      await changeDocumentStatus(docChangingStatus.doc.id, { status: docTargetStatus, reason: docChangeStatusReason || undefined });
      const result = await fetchDocumentAssignments({ school_id: schoolId, audience: 'student', limit: 1000 });
      const grouped: Record<string, DocumentAssignment[]> = {};
      result.items.forEach(d => { if (!grouped[d.subject_name]) grouped[d.subject_name] = []; grouped[d.subject_name].push(d); });
      setChildDocuments(grouped);
      setDocChangingStatus(null);
      setDocChangeStatusReason('');
      showToast('success', 'Document status updated');
    } catch { showToast('error', 'Failed to change status'); }
    finally { setIsChangingDocStatus(false); }
  };

  const handleSecureUpdate = async (newValue: boolean) => {
    if (!securingForm) return;
    setIsUpdatingSecure(true);
    try {
      await updateStudentFormAssignmentSecure(securingForm.id, schoolId!, newValue);
      setParent(prev => !prev ? prev : ({
        ...prev,
        children: prev.children.map(c => ({
          ...c,
          forms: c.forms.map(f => f.studentFormAssignmentId === securingForm.id ? { ...f, isSecure: newValue } : f)
        })),
        familyForms: prev.familyForms.map(f => f.studentFormAssignmentId === securingForm.id ? { ...f, isSecure: newValue } : f)
      }));
      setSecuringForm(null);
      showToast('success', `Form marked as ${newValue ? 'Secure' : 'Not Secure'}`);
    } catch { showToast('error', 'Failed to update secure status'); }
    finally { setIsUpdatingSecure(false); }
  };

  const handleDocSecureUpdate = async (newValue: boolean) => {
    if (!securingDoc) return;
    setIsUpdatingDocSecure(true);
    try {
      await bulkSecureDocumentAssignments([securingDoc.id], schoolId!, newValue);
      setChildDocuments(prev => { const next = { ...prev }; Object.keys(next).forEach(k => { next[k] = next[k].map(d => d.id === securingDoc.id ? { ...d, is_secure: newValue } : d); }); return next; });
      setSecuringDoc(null);
      showToast('success', `Document marked as ${newValue ? 'Secure' : 'Not Secure'}`);
    } catch { showToast('error', 'Failed to update secure status'); }
    finally { setIsUpdatingDocSecure(false); }
  };

  const handleRevokeAssignment = async () => {
    if (!assignmentToRevoke || !revokeAssignmentReason.trim()) return;
    setIsRevokingAssignment(true);
    try {
      if (assignmentToRevoke.type === 'form') {
        await hardDeleteStudentFormAssignment(assignmentToRevoke.id, schoolId!, revokeAssignmentReason.trim());
        setParent(p => !p ? p : ({ ...p, children: p.children.map(c => ({ ...c, forms: c.forms.filter(f => f.studentFormAssignmentId !== assignmentToRevoke.id) })) }));
      } else {
        await revokeDocumentAssignment(assignmentToRevoke.id, revokeAssignmentReason.trim());
        setChildDocuments(prev => { const next = { ...prev }; Object.keys(next).forEach(k => { next[k] = next[k].filter(d => d.id !== assignmentToRevoke.id); }); return next; });
      }
      setAssignmentToRevoke(null);
      setRevokeAssignmentReason('');
      showToast('success', 'Assignment removed successfully');
    } catch {
      showToast('error', 'Failed to remove assignment');
    } finally {
      setIsRevokingAssignment(false);
    }
  };

  const handleRevoke = async () => {
    if (!revokeFormData || !user?.id) {
      showToast('error', 'User information missing');
      return;
    }

    if (!revokeNotes.trim()) {
      showToast('error', 'Please provide a reason');
      return;
    }

    setIsRevoking(true);
    try {
      if (revokeFormData.form.studentFormAssignmentId) {
        await revokeStudentFormAssignment(
          revokeFormData.form.studentFormAssignmentId,
          revokeNotes,
          user.id,
          revokeTargetStatus
        );

        const displayStatus = revokeTargetStatus === 'rejected' ? 'Rejected' : 'In Progress';
        setParent(current => {
          if (!current) return current;
          return {
            ...current,
            children: current.children.map(child => ({
              ...child,
              forms: child.forms.map(form =>
                form.id === revokeFormData.form.id
                  ? { ...form, status: displayStatus as FormStatus, lastUpdated: new Date().toLocaleDateString() }
                  : form
              )
            }))
          };
        });

        showToast('success', `Form ${displayStatus.toLowerCase()} successfully`);
        setIsRevokeDialogOpen(false);
        setRevokeNotes('');
        setRevokeFormData(null);
        setRevokeTargetStatus('in_progress');
      }
    } catch (error) {
      console.error('Error revoking form:', error);
      showToast('error', 'Failed to revoke form approval');
    } finally {
      setIsRevoking(false);
    }
  };

  if (isLoading) {
    return (
      
        <div className="flex items-center justify-center min-h-[400px] bg-white rounded-2xl border border-slate-100 shadow-xs mt-12 sm:mt-10 p-12  mx-auto">
          <div className="text-center animate-pulse">
            <div className="animate-spin rounded-full border-b-2 border-[#0F2D52] mx-auto mb-3 h-8 w-8"></div>
            <p className="text-slate-500 text-sm font-semibold">Loading parent details...</p>
          </div>
        </div>
      
    );
  }
  if (!parent) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
          <h2 className="text-lg font-semibold mb-2">Parent Not Found</h2>
          <p className="text-muted-foreground mb-4">
            The requested parent could not be found.
          </p>
          <Link to="/admin/parents">
            <Button variant="outline">Back to Parents</Button>
          </Link>
        </div>
      </div>
    );
  }
  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
          <h2 className="text-lg font-semibold mb-2">
            Error Loading Parent Details
          </h2>
          <p className="text-muted-foreground mb-4">{error}</p>
          <Button onClick={() => window.location.reload()} variant="outline">
            Try Again
          </Button>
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
        <div className="mt-12 sm:mt-10 bg-white p-4 sm:p-5 rounded-2xl border border-slate-100 shadow-xs">
          <div className="flex items-start gap-4">
            <Button 
              variant="ghost" 
              size="icon" 
              className="h-8 w-8 sm:h-10 sm:w-10 rounded-xl hover:bg-slate-100 flex-shrink-0"
              onClick={() => {
                if (location.state?.fromStudents) navigate('/admin/students');
                else navigate('/admin/parents');
              }}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            
            <div className="min-w-0 w-full">
              {(() => {
                const primaryEmail = selectedChild?.primaryParentEmail ?? parent.primaryParentEmail;
                const isPrimaryParent = parent.email === primaryEmail;

                const otherName = isPrimaryParent
                  ? [selectedChild?.secondaryParentFirstName, selectedChild?.secondaryParentLastName].filter(Boolean).join(' ')
                      || parent.additionalParentName || 'Secondary Parent'
                  : [selectedChild?.primaryParentFirstName, selectedChild?.primaryParentLastName].filter(Boolean).join(' ')
                      || parent.additionalParentName || 'Primary Parent';

                const otherEmail = isPrimaryParent
                  ? (selectedChild?.secondaryParentEmail ?? parent.additionalParentEmail ?? '')
                  : (selectedChild?.primaryParentEmail ?? parent.additionalParentEmail ?? '');

                const primaryData = isPrimaryParent
                  ? { name: `${parent.firstName} ${parent.lastName}`, email: parent.email }
                  : { name: otherName, email: otherEmail };

                const secondaryData = !isPrimaryParent
                  ? { name: `${parent.firstName} ${parent.lastName}`, email: parent.email }
                  : (otherEmail ? { name: otherName, email: otherEmail } : null);

                return (
                  <div className="flex flex-col sm:flex-row gap-6 sm:gap-8">
                    {/* Primary Parent */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0 w-full">
                          <div className="flex flex-wrap items-center gap-2">
                            <UserAvatar name={primaryData.name} profilePicUrl={isPrimaryParent ? (parent.profilePicUrl ?? null) : null} size="md" className="rounded-xl flex-shrink-0 shadow-sm" />
                            <h1 className="text-lg sm:text-2xl font-extrabold text-slate-950 tracking-tight truncate">
                              {primaryData.name}
                            </h1>
                            <Badge variant="secondary" className="text-[10px] rounded-md px-2 py-0.5 font-bold uppercase tracking-wider bg-[#0F2D52]/10 text-[#0F2D52] hover:bg-[#0F2D52]/15 border-0">Primary Parent</Badge>
                            {isPrimaryParent && parent.relationType && (
                              <Badge variant="outline" className={`text-[10px] rounded-md px-2 py-0.5 font-bold uppercase tracking-wider border-0 ${parent.relationType.toUpperCase() === 'FATHER' ? 'bg-emerald-50 text-emerald-700' : 'bg-pink-50 text-pink-700'}`}>
                                {parent.relationType.charAt(0) + parent.relationType.slice(1).toLowerCase()}
                              </Badge>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 mt-0.5 sm:mt-1">
                            <MailIcon className="h-3.5 w-3.5 text-slate-400 flex-shrink-0" />
                            <span className="text-xs sm:text-sm text-slate-500 font-medium truncate">{primaryData.email}</span>
                          </div>
                          {isPrimaryParent && parent.phone && parent.phone !== '—' && (
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <Phone className="h-3.5 w-3.5 text-slate-400 flex-shrink-0" />
                              <span className="text-xs text-slate-500 font-medium">{parent.phone}</span>
                            </div>
                          )}
                          {isPrimaryParent && parent.address && (
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <MapPin className="h-3.5 w-3.5 text-slate-400 flex-shrink-0" />
                              <span className="text-xs text-slate-500 font-medium">{parent.address}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Secondary Parent */}
                    {secondaryData && (
                      <>
                        <div className="hidden sm:block w-px bg-slate-100 self-stretch" />
                        <div className="sm:hidden h-px bg-slate-100 w-full" />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0 w-full">
                              <div className="flex flex-wrap items-center gap-2">
                                <UserAvatar name={secondaryData.name} profilePicUrl={!isPrimaryParent ? (parent.profilePicUrl ?? null) : null} size="md" className="rounded-xl flex-shrink-0 shadow-sm" />
                                <h2 className="text-base sm:text-lg font-extrabold text-slate-800 tracking-tight truncate">
                                  {secondaryData.name}
                                </h2>
                                <Badge variant="outline" className="text-[10px] rounded-md px-2 py-0.5 font-bold uppercase tracking-wider text-slate-500 border-slate-200">Secondary Parent</Badge>
                                {!isPrimaryParent && parent.relationType && (
                                  <Badge variant="outline" className={`text-[10px] rounded-md px-2 py-0.5 font-bold uppercase tracking-wider border-0 ${parent.relationType.toUpperCase() === 'FATHER' ? 'bg-emerald-50 text-emerald-700' : 'bg-pink-50 text-pink-700'}`}>
                                    {parent.relationType.charAt(0) + parent.relationType.slice(1).toLowerCase()}
                                  </Badge>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 mt-0.5">
                                <MailIcon className="h-3.5 w-3.5 text-slate-400 flex-shrink-0" />
                                <span className="text-xs sm:text-sm text-slate-500 font-medium truncate">{secondaryData.email}</span>
                              </div>
                              {!isPrimaryParent && parent.phone && parent.phone !== '—' && (
                                <div className="flex items-center gap-1.5 mt-0.5">
                                  <Phone className="h-3.5 w-3.5 text-slate-400 flex-shrink-0" />
                                  <span className="text-xs text-slate-500 font-medium">{parent.phone}</span>
                                </div>
                              )}
                              {!isPrimaryParent && parent.address && (
                                <div className="flex items-center gap-1.5 mt-0.5">
                                  <MapPin className="h-3.5 w-3.5 text-slate-400 flex-shrink-0" />
                                  <span className="text-xs text-slate-500 font-medium">{parent.address}</span>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>

        <div className="w-full space-y-4">
          {/* Child selector pills */}
          {(
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
              <div className="px-4 py-2.5 bg-[#0F2D52]/5 border-b border-[#0F2D52]/10 flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-[#0F2D52]/40" />
                <span className="text-[11px] font-bold text-[#0F2D52]/70 uppercase tracking-wider">{parent.children.length > 1 ? 'Select Student' : 'Student'}</span>
              </div>
              <div className="flex flex-wrap gap-2 p-4">
              {parent.children.map(child => {
                const isActive = selectedChild?.id === child.id;
                const totalForms = child.forms.length;
                const approvedForms = child.forms.filter(f => f.status === 'Approved').length;
                const pendingForms = child.forms.filter(f => f.status === 'Submitted' || f.status === 'In Progress').length;
                const revisionForms = child.forms.filter(f => f.status === 'Needs Revision').length;
                const formPct = totalForms > 0 ? Math.round((approvedForms / totalForms) * 100) : 0;
                const approvedFormW = totalForms > 0 ? (approvedForms / totalForms) * 100 : 0;
                const pendingFormW = totalForms > 0 ? (pendingForms / totalForms) * 100 : 0;
                const revisionFormW = totalForms > 0 ? (revisionForms / totalForms) * 100 : 0;
                const cDocs = childDocuments[`${child.firstName} ${child.lastName}`] || [];
                const approvedDocs = cDocs.filter(d => d.status === 'approved').length;
                const pendingDocs = cDocs.filter(d => d.status === 'submitted').length;
                const rejectedDocs = cDocs.filter(d => d.status === 'rejected').length;
                const docPct = cDocs.length > 0 ? Math.round((approvedDocs / cDocs.length) * 100) : 0;
                const approvedDocW = cDocs.length > 0 ? (approvedDocs / cDocs.length) * 100 : 0;
                const pendingDocW = cDocs.length > 0 ? (pendingDocs / cDocs.length) * 100 : 0;
                const rejectedDocW = cDocs.length > 0 ? (rejectedDocs / cDocs.length) * 100 : 0;
                return (
                  <button key={child.id}
                    onClick={() => setSelectedChildId(child.id)}
                    className={`flex flex-col items-start gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-all border min-w-[160px] ${isActive ? 'bg-[#0F2D52] text-white border-[#0F2D52] shadow-sm' : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50'}`}>
                    <span className="text-xs font-extrabold">{child.firstName} {child.lastName}</span>
                    <div className="w-full space-y-1">
                      {totalForms > 0 && (
                        <div className="flex items-center gap-1.5">
                          <span className={`text-[9px] font-bold uppercase tracking-wider w-5 flex-shrink-0 ${isActive ? 'text-white/60' : 'text-slate-400'}`}>F</span>
                          <div className={`flex-1 h-1.5 rounded-full overflow-hidden flex ${isActive ? 'bg-white/20' : 'bg-slate-100'}`}>
                            {approvedFormW > 0 && <div className="h-full bg-emerald-500 transition-all" style={{ width: `${approvedFormW}%` }} />}
                            {pendingFormW > 0 && <div className="h-full bg-amber-400 transition-all" style={{ width: `${pendingFormW}%` }} />}
                            {revisionFormW > 0 && <div className="h-full bg-red-400 transition-all" style={{ width: `${revisionFormW}%` }} />}
                          </div>
                          <span className={`text-[9px] font-bold w-7 text-right flex-shrink-0 tabular-nums ${isActive ? 'text-white/80' : formPct === 100 ? 'text-emerald-600' : formPct > 0 ? 'text-amber-600' : 'text-slate-400'}`}>
                            {formPct}%
                          </span>
                        </div>
                      )}
                      {cDocs.length > 0 && (
                        <div className="flex items-center gap-1.5">
                          <span className={`text-[9px] font-bold uppercase tracking-wider w-5 flex-shrink-0 ${isActive ? 'text-white/60' : 'text-slate-400'}`}>D</span>
                          <div className={`flex-1 h-1.5 rounded-full overflow-hidden flex ${isActive ? 'bg-white/20' : 'bg-slate-100'}`}>
                            {approvedDocW > 0 && <div className="h-full bg-emerald-500 transition-all" style={{ width: `${approvedDocW}%` }} />}
                            {pendingDocW > 0 && <div className="h-full bg-amber-400 transition-all" style={{ width: `${pendingDocW}%` }} />}
                            {rejectedDocW > 0 && <div className="h-full bg-red-400 transition-all" style={{ width: `${rejectedDocW}%` }} />}
                          </div>
                          <span className={`text-[9px] font-bold w-7 text-right flex-shrink-0 tabular-nums ${isActive ? 'text-white/80' : docPct === 100 ? 'text-emerald-600' : docPct > 0 ? 'text-amber-600' : 'text-slate-400'}`}>
                            {docPct}%
                          </span>
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
              </div>
            </div>
          )}

          {/* Forms + Docs tabs for selected child */}
          {selectedChild && (
            <div className="bg-white border border-slate-100 rounded-2xl shadow-sm">
              {/* Child name header */}
              <div className="flex items-center gap-3 px-5 pt-5 pb-4 border-b border-slate-50">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#0F2D52] to-[#1E4B83] text-white flex items-center justify-center font-bold text-sm flex-shrink-0 shadow-xs">
                  {selectedChild.firstName.charAt(0)}{selectedChild.lastName.charAt(0)}
                </div>
                <div className="min-w-0">
                  <div className="font-extrabold text-sm text-slate-900">{selectedChild.firstName} {selectedChild.lastName}</div>
                  <div className="text-xs text-slate-400 font-semibold mt-0.5">
                    {selectedChild.classroom.name} · DOB: {selectedChild.dob}
                    {selectedChild.childStatus === 'archive' && <span className="ml-2 text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded-full text-[10px] font-bold">Archived</span>}
                  </div>
                </div>
              </div>

              <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                <div className="px-5 pt-4">
                  <TabsList className="bg-slate-50 rounded-xl border border-slate-100 h-9 p-0.5">
                    <TabsTrigger value="forms" className="rounded-lg text-xs font-bold h-8 px-4 data-[state=active]:bg-white data-[state=active]:shadow-sm">
                      Forms <span className="ml-1.5 text-[10px] font-bold bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded-full">{rawForms.length}</span>
                    </TabsTrigger>
                    <TabsTrigger value="documents" className="rounded-lg text-xs font-bold h-8 px-4 data-[state=active]:bg-white data-[state=active]:shadow-sm">
                      Documents <span className="ml-1.5 text-[10px] font-bold bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded-full">{rawDocs.length}</span>
                    </TabsTrigger>
                  </TabsList>
                </div>

                {/* FORMS TAB */}
                <TabsContent value="forms" className="p-5 pt-4">
                  {selectedChild.childStatus === 'archive' ? (
                    <div className="border border-amber-100 rounded-xl p-8 bg-amber-50/50 text-center">
                      <AlertCircle className="h-10 w-10 mx-auto text-amber-500 mb-3" />
                      <h3 className="font-bold text-amber-950 mb-1 text-base">Student is Archived</h3>
                      <p className="text-xs text-amber-700 font-semibold">Form viewing is disabled for archived students.</p>
                    </div>
                  ) : (
                    <>
                      {/* Controls row 1 */}
                      <div className="flex flex-wrap items-center gap-2 mb-2">
                        <div className="relative flex-1 min-w-[180px]">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                          <Input value={formsSearch} onChange={e => { setFormsSearch(e.target.value); setFormsPage(1); }}
                            placeholder="Search forms..." className="pl-8 h-9 text-xs rounded-xl border-slate-200" />
                        </div>
                        <Select value={formsStatusFilter} onValueChange={v => { setFormsStatusFilter(v); setFormsPage(1); }}>
                          <SelectTrigger className="h-9 text-xs font-semibold rounded-xl border-slate-200 bg-white w-[150px]">
                            <SelectValue placeholder="All Statuses" />
                          </SelectTrigger>
                          <SelectContent className="bg-white rounded-xl border border-slate-100 shadow-xl">
                            <SelectItem value="all">All Statuses</SelectItem>
                            <SelectItem value="draft">Draft</SelectItem>
                            <SelectItem value="in progress">In Progress</SelectItem>
                            <SelectItem value="submitted">Pending Approval</SelectItem>
                            <SelectItem value="approved">Approved</SelectItem>
                            <SelectItem value="needs revision">Needs Revision</SelectItem>
                          </SelectContent>
                        </Select>
                        <Select value={formsSecureFilter} onValueChange={v => { setFormsSecureFilter(v); setFormsPage(1); }}>
                          <SelectTrigger className="h-9 text-xs font-semibold rounded-xl border-slate-200 bg-white w-[130px]">
                            <SelectValue placeholder="All" />
                          </SelectTrigger>
                          <SelectContent className="bg-white rounded-xl border border-slate-100 shadow-xl">
                            <SelectItem value="all">All</SelectItem>
                            <SelectItem value="secure">Secure</SelectItem>
                            <SelectItem value="not_secure">Not Secure</SelectItem>
                          </SelectContent>
                        </Select>
                        {availableAcademicYears.length > 0 && (
                          <Select value={selectedYear} onValueChange={v => { setSelectedYear(v); setFormsPage(1); }}>
                            <SelectTrigger className="h-9 text-xs font-semibold rounded-xl border-slate-200 bg-white w-[140px]">
                              <SelectValue placeholder="All Years" />
                            </SelectTrigger>
                            <SelectContent className="bg-white rounded-xl border border-slate-100 shadow-xl">
                              <SelectItem value="all">All Years</SelectItem>
                              {availableAcademicYears.map(yr => <SelectItem key={yr} value={yr}>{yr}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        )}
                        <Select value={`${formsSortBy}:${formsSortOrder}`} onValueChange={v => { const [by, order] = v.split(':'); setFormsSortBy(by); setFormsSortOrder(order as 'asc'|'desc'); setFormsPage(1); }}>
                          <SelectTrigger className="h-9 text-xs font-semibold rounded-xl border-slate-200 bg-white w-[150px]">
                            <SelectValue placeholder="Sort" />
                          </SelectTrigger>
                          <SelectContent className="bg-white rounded-xl border border-slate-100 shadow-xl">
                            <SelectItem value="title:asc">Name A→Z</SelectItem>
                            <SelectItem value="title:desc">Name Z→A</SelectItem>
                            <SelectItem value="status:asc">Status A→Z</SelectItem>
                            <SelectItem value="status:desc">Status Z→A</SelectItem>
                            <SelectItem value="formAcademicYear:desc">Year (Newest)</SelectItem>
                            <SelectItem value="formAcademicYear:asc">Year (Oldest)</SelectItem>
                          </SelectContent>
                        </Select>
                        <div className="ml-auto flex gap-1">
                          <Button variant={formsView === 'table' ? 'default' : 'outline'} size="icon"
                            className={`h-9 w-9 rounded-xl ${formsView === 'table' ? 'bg-[#0F2D52] text-white hover:bg-[#1E4B83]' : 'border-slate-200 text-slate-500 hover:bg-slate-50'}`}
                            onClick={() => setFormsView('table')} title="Table view">
                            <List className="h-3.5 w-3.5" />
                          </Button>
                          <Button variant={formsView === 'card' ? 'default' : 'outline'} size="icon"
                            className={`h-9 w-9 rounded-xl ${formsView === 'card' ? 'bg-[#0F2D52] text-white hover:bg-[#1E4B83]' : 'border-slate-200 text-slate-500 hover:bg-slate-50'}`}
                            onClick={() => setFormsView('card')} title="Card view">
                            <LayoutGrid className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                      {/* Controls row 2: records per page */}
                      <div className="flex justify-end items-center gap-2 mb-3">
                        <label className="text-xs font-medium text-slate-500">Records per page</label>
                        <select value={formsPerPage} onChange={e => { setFormsPerPage(Number(e.target.value)); setFormsPage(1); }}
                          className="text-xs border border-slate-200 rounded-lg px-2 py-1.5 bg-white text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#0F2D52]/30">
                          <option value={10}>10</option>
                          <option value={25}>25</option>
                          <option value={50}>50</option>
                        </select>
                      </div>

                      {formsView === 'table' ? (
                        displayedForms.length === 0 ? (
                          <div className="border border-slate-100 rounded-xl p-8 bg-slate-50/10 text-center shadow-xs">
                            <FileText className="h-10 w-10 mx-auto text-slate-300 mb-3" />
                            <h3 className="font-bold text-slate-800 mb-1 text-sm">No Forms Found</h3>
                            <p className="text-xs text-slate-400 font-semibold">{formsSearch || formsStatusFilter !== 'all' || selectedYear !== 'all' ? 'No forms match your filters.' : `No forms have been assigned to ${selectedChild.firstName} yet.`}</p>
                          </div>
                        ) : (
                          <>
                            <div className="overflow-x-auto rounded-xl border border-slate-100">
                              <table className="w-full text-xs">
                                <thead>
                                  <tr className="bg-slate-50 border-b border-slate-100">
                                    <th className="py-3 px-4 text-left font-bold text-slate-500 uppercase tracking-wider text-[10px]">Form Name</th>
                                    <th className="py-3 px-4 text-left font-bold text-slate-500 uppercase tracking-wider text-[10px]">Academic Year</th>
                                    <th className="py-3 px-4 text-left font-bold text-slate-500 uppercase tracking-wider text-[10px]">Status</th>
                                    <th className="py-3 px-4 text-left font-bold text-slate-500 uppercase tracking-wider text-[10px]">Secure</th>
                                    <th className="py-3 px-4 text-right font-bold text-slate-500 uppercase tracking-wider text-[10px]">Actions</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-50">
                                  {paginatedForms.map(form => {
                                    const status = normalizeFormStatus(form.status);
                                    const isSecureRestricted = (form.isSecure ?? false) && !isSuperAdminOrOwner;
                                    const statusColor = status === 'Approved' ? 'text-emerald-700 bg-emerald-50 border-emerald-100'
                                      : status === 'Submitted' ? 'text-amber-700 bg-amber-50 border-amber-100'
                                      : status === 'Needs Revision' ? 'text-red-600 bg-red-50 border-red-100'
                                      : status === 'In Progress' ? 'text-blue-600 bg-blue-50 border-blue-100'
                                      : 'text-slate-500 bg-slate-50 border-slate-100';
                                    return (
                                      <tr key={form.id} className="hover:bg-slate-50/50 transition-colors">
                                        <td className="py-3 px-4">
                                          <div className="font-semibold text-slate-800">{form.title}</div>
                                          {form.approvedFormName && form.approvedFormName !== form.title && (
                                            <div className="text-[10px] text-slate-400 mt-0.5 truncate max-w-[200px]">{form.approvedFormName}</div>
                                          )}
                                        </td>
                                        <td className="py-3 px-4">
                                          <span className="text-slate-500">{form.formAcademicYear || '—'}</span>
                                        </td>
                                        <td className="py-3 px-4">
                                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusColor}`}>
                                            {status === 'Submitted' ? 'Pending Approval' : status}
                                          </span>
                                        </td>
                                        <td className="py-3 px-4">
                                          <button
                                            disabled={!isSuperAdminOrOwner || !form.studentFormAssignmentId}
                                            onClick={() => isSuperAdminOrOwner && form.studentFormAssignmentId && setSecuringForm({ id: form.studentFormAssignmentId, name: form.title, currentIsSecure: form.isSecure ?? false, targetValue: !(form.isSecure ?? false) })}
                                            className={isSuperAdminOrOwner && form.studentFormAssignmentId ? 'cursor-pointer' : 'cursor-default'}
                                          >
                                            {form.isSecure
                                              ? <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold rounded bg-amber-100 text-amber-700"><ShieldCheck className="h-3 w-3" />Secure</span>
                                              : <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold rounded bg-slate-100 text-slate-500"><Shield className="h-3 w-3" />Not Secure</span>
                                            }
                                          </button>
                                        </td>
                                        <td className="py-3 px-4">
                                          <div className="flex items-center justify-end gap-1.5">
                                            {status === 'Approved' && form.recentPdfLink && (
                                              <>
                                                <Button variant="outline" size="icon" className={`h-7 w-7 text-[#0F2D52] border-slate-200 hover:bg-slate-50 rounded-lg${isSecureRestricted ? ' opacity-40 cursor-not-allowed' : ''}`} title={isSecureRestricted ? 'Restricted — confidential form' : 'Download'}
                                                  onClick={() => handleDownload(form, childName)} disabled={loadingAction?.formId === form.id || isSecureRestricted}>
                                                  {loadingAction?.formId === form.id && loadingAction.action === 'download'
                                                    ? <span className="animate-spin h-3 w-3 border-2 border-[#0F2D52] border-t-transparent rounded-full" />
                                                    : <Download className="h-3.5 w-3.5" />}
                                                </Button>
                                                <Button variant="outline" size="icon" className={`h-7 w-7 text-slate-600 border-slate-200 hover:bg-slate-50 rounded-lg${isSecureRestricted ? ' opacity-40 cursor-not-allowed' : ''}`} title={isSecureRestricted ? 'Restricted — confidential form' : 'Print'}
                                                  onClick={() => handlePrint(form)} disabled={loadingAction?.formId === form.id || isSecureRestricted}>
                                                  {loadingAction?.formId === form.id && loadingAction.action === 'print'
                                                    ? <span className="animate-spin h-3 w-3 border-2 border-slate-400 border-t-transparent rounded-full" />
                                                    : <Printer className="h-3.5 w-3.5" />}
                                                </Button>
                                              </>
                                            )}
                                            <DropdownMenu>
                                              <DropdownMenuTrigger asChild disabled={isSecureRestricted}>
                                                <Button variant="outline" size="icon" className={`h-7 w-7 text-slate-500 border-slate-200 hover:bg-slate-50 rounded-lg${isSecureRestricted ? ' opacity-40 cursor-not-allowed' : ''}`} title="More">
                                                  <MoreHorizontal className="h-3.5 w-3.5" />
                                                </Button>
                                              </DropdownMenuTrigger>
                                              <DropdownMenuContent align="end" className="bg-white rounded-xl border border-slate-100 shadow-xl w-44 py-1">
                                                {status !== 'Approved' && (
                                                  <Link to={`/${schoolSlug || 'goddard'}/admin/forms/view/${form.id}`} state={{
                                                    form, childId: selectedChild.id, childName,
                                                    childDob: selectedChild.dob, childGender: selectedChild.gender,
                                                    parentEmail: parent.email, classDetails: selectedChild.classroom?.name || 'Unassigned',
                                                    parentId: parent.id, returnPath: `/${schoolSlug || 'goddard'}/admin/parents/${parentId}`,
                                                    filloutFormUrl: form.link, recentEditLink: form.recentEditLink,
                                                    filloutFormId: form.filloutFormId, studentFormAssignmentId: form.studentFormAssignmentId,
                                                    recentPdfLink: form.recentPdfLink
                                                  }}>
                                                    <button className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded-lg transition-colors">
                                                      <Eye className="h-3.5 w-3.5" /> View Form
                                                    </button>
                                                  </Link>
                                                )}
                                                {status === 'Approved' && isAdminOrSuperAdmin && (
                                                  <button className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded-lg transition-colors"
                                                    onClick={() => setEditingFormMeta({ form, childName })}>
                                                    <Pencil className="h-3.5 w-3.5" /> Rename Form
                                                  </button>
                                                )}
                                                {form.studentFormAssignmentId && isAdminOrSuperAdmin && (
                                                  <button className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded-lg transition-colors"
                                                    onClick={() => { setSelectedFormForUpload({ form, childName }); setIsManualUploadOpen(true); }}>
                                                    <Upload className="h-3.5 w-3.5" /> {status === 'Approved' ? 'Replace PDF' : 'Upload PDF'}
                                                  </button>
                                                )}
                                                {status === 'Submitted' && isAdminOrSuperAdmin && (
                                                  <>
                                                    <button className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded-lg transition-colors"
                                                      onClick={() => { setSelectedChildId(selectedChild.id); openReviewDialog(form, 'approve'); }}>
                                                      <CheckCircle className="h-3.5 w-3.5" /> Approve
                                                    </button>
                                                    <button className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded-lg transition-colors"
                                                      onClick={() => { setSelectedChildId(selectedChild.id); openReviewDialog(form, 'reject'); }}>
                                                      <AlertCircle className="h-3.5 w-3.5" /> Revise
                                                    </button>
                                                  </>
                                                )}
                                                {status === 'Approved' && isAdminOrSuperAdmin && (
                                                  <button className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded-lg transition-colors"
                                                    onClick={() => { setRevokeTargetStatus('in_progress'); setRevokeFormData({ form, childId: selectedChild.id }); setIsRevokeDialogOpen(true); }}>
                                                    <Shield className="h-3.5 w-3.5" /> Change Status
                                                  </button>
                                                )}
                                                {form.studentFormAssignmentId && isAdminOrSuperAdmin && (
                                                  <>
                                                    <DropdownMenuSeparator />
                                                    <button className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                                                      onClick={() => setAssignmentToRevoke({ id: form.studentFormAssignmentId!, name: form.title, type: 'form' })}>
                                                      <Trash2 className="h-3.5 w-3.5" /> Remove
                                                    </button>
                                                  </>
                                                )}
                                              </DropdownMenuContent>
                                            </DropdownMenu>
                                          </div>
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                            {displayedForms.length > 0 && (
                              <div className="flex items-center justify-between pt-4 mt-2 border-t border-slate-100">
                                <span className="text-xs text-slate-400">Showing {(formsPage - 1) * formsPerPage + 1}–{Math.min(formsPage * formsPerPage, displayedForms.length)} of {displayedForms.length}</span>
                                {formsTotalPages > 1 && (
                                  <div className="flex gap-1">
                                    <Button variant="outline" size="sm" className="h-7 w-7 p-0 rounded-lg text-xs" disabled={formsPage === 1} onClick={() => setFormsPage(p => p - 1)}>◀</Button>
                                    {Array.from({ length: Math.min(formsTotalPages, 5) }, (_, i) => {
                                      const page = formsTotalPages <= 5 ? i + 1 : formsPage <= 3 ? i + 1 : formsPage >= formsTotalPages - 2 ? formsTotalPages - 4 + i : formsPage - 2 + i;
                                      return <Button key={page} size="sm" className={`h-7 w-7 p-0 rounded-lg text-xs ${page === formsPage ? 'bg-[#0F2D52] text-white hover:bg-[#1E4B83]' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'}`} onClick={() => setFormsPage(page)}>{page}</Button>;
                                    })}
                                    <Button variant="outline" size="sm" className="h-7 w-7 p-0 rounded-lg text-xs" disabled={formsPage === formsTotalPages} onClick={() => setFormsPage(p => p + 1)}>▶</Button>
                                  </div>
                                )}
                              </div>
                            )}
                          </>
                        )
                      ) : (
                        displayedForms.length === 0 ? (
                          <div className="border border-slate-100 rounded-xl p-8 bg-slate-50/10 text-center shadow-xs">
                            <FileText className="h-10 w-10 mx-auto text-slate-300 mb-3" />
                            <h3 className="font-bold text-slate-800 mb-1 text-sm">No Forms Found</h3>
                            <p className="text-xs text-slate-400 font-semibold">{formsSearch || formsStatusFilter !== 'all' || selectedYear !== 'all' ? 'No forms match your filters.' : `No forms assigned to ${selectedChild.firstName} yet.`}</p>
                          </div>
                        ) : (
                          <>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              {paginatedForms.map(form => {
                                const status = normalizeFormStatus(form.status);
                                const isSecureRestricted = (form.isSecure ?? false) && !isSuperAdminOrOwner;
                                const statusColor = status === 'Approved' ? 'text-emerald-700 bg-emerald-50 border-emerald-100'
                                  : status === 'Submitted' ? 'text-amber-700 bg-amber-50 border-amber-100'
                                  : status === 'Needs Revision' ? 'text-red-600 bg-red-50 border-red-100'
                                  : status === 'In Progress' ? 'text-blue-600 bg-blue-50 border-blue-100'
                                  : 'text-slate-500 bg-slate-50 border-slate-100';
                                return (
                                  <div key={form.id} className="border border-slate-100 rounded-xl p-4 bg-white hover:border-slate-200 hover:shadow-sm transition-all">
                                    <div className="flex items-start justify-between gap-2">
                                      <div className="min-w-0 flex-1">
                                        <div className="font-semibold text-sm text-slate-800 truncate">{form.title}</div>
                                        {form.formAcademicYear && <div className="text-[10px] text-slate-400 mt-0.5">{form.formAcademicYear}</div>}
                                        <button
                                          disabled={!isAdminOrSuperAdmin || !form.studentFormAssignmentId}
                                          onClick={() => isAdminOrSuperAdmin && form.studentFormAssignmentId && setSecuringForm({ id: form.studentFormAssignmentId, name: form.title, currentIsSecure: form.isSecure ?? false, targetValue: !(form.isSecure ?? false) })}
                                          className={`mt-1 ${isSuperAdminOrOwner && form.studentFormAssignmentId ? 'cursor-pointer' : 'cursor-default'}`}
                                        >
                                          {form.isSecure
                                            ? <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold rounded bg-amber-100 text-amber-700"><ShieldCheck className="h-3 w-3" />Secure</span>
                                            : <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold rounded bg-slate-100 text-slate-500"><Shield className="h-3 w-3" />Not Secure</span>
                                          }
                                        </button>
                                      </div>
                                      <span className={`flex-shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusColor}`}>
                                        {status === 'Submitted' ? 'Pending' : status}
                                      </span>
                                    </div>
                                    <div className="flex items-center justify-end gap-1.5 mt-3">
                                      {status === 'Approved' && form.recentPdfLink && (
                                        <>
                                          <Button variant="outline" size="icon" className={`h-7 w-7 text-[#0F2D52] border-slate-200 hover:bg-slate-50 rounded-lg${isSecureRestricted ? ' opacity-40 cursor-not-allowed' : ''}`} title={isSecureRestricted ? 'Restricted — confidential form' : 'Download'}
                                            onClick={() => handleDownload(form, childName)} disabled={isSecureRestricted}>
                                            <Download className="h-3.5 w-3.5" />
                                          </Button>
                                          <Button variant="outline" size="icon" className={`h-7 w-7 text-slate-600 border-slate-200 hover:bg-slate-50 rounded-lg${isSecureRestricted ? ' opacity-40 cursor-not-allowed' : ''}`} title={isSecureRestricted ? 'Restricted — confidential form' : 'Print'}
                                            onClick={() => handlePrint(form)} disabled={isSecureRestricted}>
                                            <Printer className="h-3.5 w-3.5" />
                                          </Button>
                                        </>
                                      )}
                                      <DropdownMenu>
                                        <DropdownMenuTrigger asChild disabled={isSecureRestricted}>
                                          <Button variant="outline" size="icon" className={`h-7 w-7 text-slate-500 border-slate-200 hover:bg-slate-50 rounded-lg${isSecureRestricted ? ' opacity-40 cursor-not-allowed' : ''}`} title="More">
                                            <MoreHorizontal className="h-3.5 w-3.5" />
                                          </Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent align="end" className="bg-white rounded-xl border border-slate-100 shadow-xl w-44 py-1">
                                          {status !== 'Approved' && (
                                            <Link to={`/${schoolSlug || 'goddard'}/admin/forms/view/${form.id}`} state={{
                                              form, childId: selectedChild.id, childName,
                                              childDob: selectedChild.dob, childGender: selectedChild.gender,
                                              parentEmail: parent.email, classDetails: selectedChild.classroom?.name || 'Unassigned',
                                              parentId: parent.id, returnPath: `/${schoolSlug || 'goddard'}/admin/parents/${parentId}`,
                                              filloutFormUrl: form.link, recentEditLink: form.recentEditLink,
                                              filloutFormId: form.filloutFormId, studentFormAssignmentId: form.studentFormAssignmentId,
                                              recentPdfLink: form.recentPdfLink
                                            }}>
                                              <button className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded-lg transition-colors">
                                                <Eye className="h-3.5 w-3.5" /> View Form
                                              </button>
                                            </Link>
                                          )}
                                          {status === 'Approved' && isAdminOrSuperAdmin && (
                                            <button className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded-lg transition-colors"
                                              onClick={() => setEditingFormMeta({ form, childName })}>
                                              <Pencil className="h-3.5 w-3.5" /> Rename Form
                                            </button>
                                          )}
                                          {form.studentFormAssignmentId && isAdminOrSuperAdmin && (
                                            <button className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded-lg transition-colors"
                                              onClick={() => { setSelectedFormForUpload({ form, childName }); setIsManualUploadOpen(true); }}>
                                              <Upload className="h-3.5 w-3.5" /> {status === 'Approved' ? 'Replace PDF' : 'Upload PDF'}
                                            </button>
                                          )}
                                          {status === 'Submitted' && isAdminOrSuperAdmin && (
                                            <>
                                              <button className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded-lg transition-colors"
                                                onClick={() => { setSelectedChildId(selectedChild.id); openReviewDialog(form, 'approve'); }}>
                                                <CheckCircle className="h-3.5 w-3.5" /> Approve
                                              </button>
                                              <button className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded-lg transition-colors"
                                                onClick={() => { setSelectedChildId(selectedChild.id); openReviewDialog(form, 'reject'); }}>
                                                <AlertCircle className="h-3.5 w-3.5" /> Revise
                                              </button>
                                            </>
                                          )}
                                          {status === 'Approved' && isAdminOrSuperAdmin && (
                                            <button className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded-lg transition-colors"
                                              onClick={() => { setRevokeTargetStatus('in_progress'); setRevokeFormData({ form, childId: selectedChild.id }); setIsRevokeDialogOpen(true); }}>
                                              <Shield className="h-3.5 w-3.5" /> Change Status
                                            </button>
                                          )}
                                          {form.studentFormAssignmentId && isAdminOrSuperAdmin && (
                                            <>
                                              <DropdownMenuSeparator />
                                              <button className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                                                onClick={() => setAssignmentToRevoke({ id: form.studentFormAssignmentId!, name: form.title, type: 'form' })}>
                                                <Trash2 className="h-3.5 w-3.5" /> Remove
                                              </button>
                                            </>
                                          )}
                                        </DropdownMenuContent>
                                      </DropdownMenu>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                            {displayedForms.length > 0 && (
                              <div className="flex items-center justify-between pt-4 mt-2 border-t border-slate-100">
                                <span className="text-xs text-slate-400">Showing {(formsPage - 1) * formsPerPage + 1}–{Math.min(formsPage * formsPerPage, displayedForms.length)} of {displayedForms.length}</span>
                                {formsTotalPages > 1 && (
                                  <div className="flex gap-1">
                                    <Button variant="outline" size="sm" className="h-7 w-7 p-0 rounded-lg text-xs" disabled={formsPage === 1} onClick={() => setFormsPage(p => p - 1)}>◀</Button>
                                    {Array.from({ length: Math.min(formsTotalPages, 5) }, (_, i) => {
                                      const page = formsTotalPages <= 5 ? i + 1 : formsPage <= 3 ? i + 1 : formsPage >= formsTotalPages - 2 ? formsTotalPages - 4 + i : formsPage - 2 + i;
                                      return <Button key={page} size="sm" className={`h-7 w-7 p-0 rounded-lg text-xs ${page === formsPage ? 'bg-[#0F2D52] text-white hover:bg-[#1E4B83]' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'}`} onClick={() => setFormsPage(page)}>{page}</Button>;
                                    })}
                                    <Button variant="outline" size="sm" className="h-7 w-7 p-0 rounded-lg text-xs" disabled={formsPage === formsTotalPages} onClick={() => setFormsPage(p => p + 1)}>▶</Button>
                                  </div>
                                )}
                              </div>
                            )}
                          </>
                        )
                      )}
                    </>
                  )}
                </TabsContent>

                {/* DOCUMENTS TAB */}
                <TabsContent value="documents" className="p-5 pt-4">
                  {/* Controls row 1 */}
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <div className="relative flex-1 min-w-[180px]">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                      <Input value={docsSearch} onChange={e => { setDocsSearch(e.target.value); setDocsPage(1); }}
                        placeholder="Search documents..." className="pl-8 h-9 text-xs rounded-xl border-slate-200" />
                    </div>
                    <Select value={docsStatusFilter} onValueChange={v => { setDocsStatusFilter(v); setDocsPage(1); }}>
                      <SelectTrigger className="h-9 text-xs font-semibold rounded-xl border-slate-200 bg-white w-[150px]">
                        <SelectValue placeholder="All Statuses" />
                      </SelectTrigger>
                      <SelectContent className="bg-white rounded-xl border border-slate-100 shadow-xl">
                        <SelectItem value="all">All Statuses</SelectItem>
                        <SelectItem value="pending">Pending</SelectItem>
                        <SelectItem value="submitted">Pending Approval</SelectItem>
                        <SelectItem value="approved">Approved</SelectItem>
                        <SelectItem value="rejected">Rejected</SelectItem>
                        <SelectItem value="overdue">Overdue</SelectItem>
                      </SelectContent>
                    </Select>
                    <Select value={docsSecureFilter} onValueChange={v => { setDocsSecureFilter(v); setDocsPage(1); }}>
                      <SelectTrigger className="h-9 text-xs font-semibold rounded-xl border-slate-200 bg-white w-[130px]">
                        <SelectValue placeholder="All" />
                      </SelectTrigger>
                      <SelectContent className="bg-white rounded-xl border border-slate-100 shadow-xl">
                        <SelectItem value="all">All</SelectItem>
                        <SelectItem value="secure">Secure</SelectItem>
                        <SelectItem value="not_secure">Not Secure</SelectItem>
                      </SelectContent>
                    </Select>
                    {availableAcademicYears.length > 0 && (
                      <Select value={selectedYear} onValueChange={v => { setSelectedYear(v); setDocsPage(1); }}>
                        <SelectTrigger className="h-9 text-xs font-semibold rounded-xl border-slate-200 bg-white w-[140px]">
                          <SelectValue placeholder="All Years" />
                        </SelectTrigger>
                        <SelectContent className="bg-white rounded-xl border border-slate-100 shadow-xl">
                          <SelectItem value="all">All Years</SelectItem>
                          {availableAcademicYears.map(yr => <SelectItem key={yr} value={yr}>{yr}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    )}
                    <Select value={`${docsSortBy}:${docsSortOrder}`} onValueChange={v => { const [by, order] = v.split(':'); setDocsSortBy(by); setDocsSortOrder(order as 'asc'|'desc'); setDocsPage(1); }}>
                      <SelectTrigger className="h-9 text-xs font-semibold rounded-xl border-slate-200 bg-white w-[150px]">
                        <SelectValue placeholder="Sort" />
                      </SelectTrigger>
                      <SelectContent className="bg-white rounded-xl border border-slate-100 shadow-xl">
                        <SelectItem value="document_name:asc">Name A→Z</SelectItem>
                        <SelectItem value="document_name:desc">Name Z→A</SelectItem>
                        <SelectItem value="status:asc">Status A→Z</SelectItem>
                        <SelectItem value="status:desc">Status Z→A</SelectItem>
                      </SelectContent>
                    </Select>
                    <div className="ml-auto flex gap-1">
                      <Button variant={docsView === 'table' ? 'default' : 'outline'} size="icon"
                        className={`h-9 w-9 rounded-xl ${docsView === 'table' ? 'bg-[#0F2D52] text-white hover:bg-[#1E4B83]' : 'border-slate-200 text-slate-500 hover:bg-slate-50'}`}
                        onClick={() => setDocsView('table')} title="Table view">
                        <List className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant={docsView === 'card' ? 'default' : 'outline'} size="icon"
                        className={`h-9 w-9 rounded-xl ${docsView === 'card' ? 'bg-[#0F2D52] text-white hover:bg-[#1E4B83]' : 'border-slate-200 text-slate-500 hover:bg-slate-50'}`}
                        onClick={() => setDocsView('card')} title="Card view">
                        <LayoutGrid className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                  {/* Controls row 2: records per page */}
                  <div className="flex justify-end items-center gap-2 mb-3">
                    <label className="text-xs font-medium text-slate-500">Records per page</label>
                    <select value={docsPerPage} onChange={e => { setDocsPerPage(Number(e.target.value)); setDocsPage(1); }}
                      className="text-xs border border-slate-200 rounded-lg px-2 py-1.5 bg-white text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#0F2D52]/30">
                      <option value={10}>10</option>
                      <option value={25}>25</option>
                      <option value={50}>50</option>
                    </select>
                  </div>

                  {docsView === 'table' ? (
                    displayedDocs.length === 0 ? (
                      <div className="border border-slate-100 rounded-xl p-8 bg-slate-50/10 text-center shadow-xs">
                        <FileText className="h-10 w-10 mx-auto text-slate-300 mb-3" />
                        <h3 className="font-bold text-slate-800 mb-1 text-sm">No Documents Found</h3>
                        <p className="text-xs text-slate-400 font-semibold">{docsSearch || docsStatusFilter !== 'all' || selectedYear !== 'all' ? 'No documents match your filters.' : `No documents assigned to ${selectedChild.firstName} yet.`}</p>
                      </div>
                    ) : (
                      <>
                        <div className="overflow-x-auto rounded-xl border border-slate-100">
                          <table className="w-full text-xs">
                            <thead>
                              <tr className="bg-slate-50 border-b border-slate-100">
                                <th className="py-3 px-4 text-left font-bold text-slate-500 uppercase tracking-wider text-[10px]">Document</th>
                                <th className="py-3 px-4 text-left font-bold text-slate-500 uppercase tracking-wider text-[10px]">Status</th>
                                <th className="py-3 px-4 text-left font-bold text-slate-500 uppercase tracking-wider text-[10px]">Expiry</th>
                                <th className="py-3 px-4 text-left font-bold text-slate-500 uppercase tracking-wider text-[10px]">Secure</th>
                                <th className="py-3 px-4 text-right font-bold text-slate-500 uppercase tracking-wider text-[10px]">Actions</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50">
                              {paginatedDocs.map(doc => {
                                const docStatusColor = doc.status === 'approved' ? 'text-emerald-700 bg-emerald-50 border-emerald-100'
                                  : doc.status === 'submitted' ? 'text-amber-700 bg-amber-50 border-amber-100'
                                  : doc.status === 'rejected' ? 'text-red-600 bg-red-50 border-red-100'
                                  : doc.status === 'overdue' ? 'text-orange-600 bg-orange-50 border-orange-100'
                                  : 'text-slate-500 bg-slate-50 border-slate-100';
                                return (
                                  <tr key={doc.id} className="hover:bg-slate-50/50 transition-colors">
                                    <td className="py-3 px-4">
                                      <div className="font-semibold text-slate-800">{doc.document_name}</div>
                                      {doc.approved_form_name && doc.approved_form_name !== doc.document_name && (
                                        <div className="text-[10px] text-slate-400 mt-0.5 truncate max-w-[200px]">{doc.approved_form_name}</div>
                                      )}
                                      {doc.form_academic_year && <div className="text-[10px] text-slate-400 mt-0.5">{doc.form_academic_year}</div>}
                                    </td>
                                    <td className="py-3 px-4">
                                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${docStatusColor}`}>
                                        {doc.status === 'submitted' ? 'Pending Approval' : doc.status.charAt(0).toUpperCase() + doc.status.slice(1)}
                                      </span>
                                    </td>
                                    <td className="py-3 px-4">
                                      <span className="text-slate-500">{doc.due_date ? new Date(doc.due_date).toLocaleDateString() : '—'}</span>
                                    </td>
                                    <td className="py-3 px-4">
                                      {isSuperAdminOrOwner ? (
                                        <button onClick={() => setSecuringDoc({ id: doc.id, name: doc.document_name, targetValue: !doc.is_secure })} className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold rounded cursor-pointer hover:opacity-80 ${doc.is_secure ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-500'}`}>
                                          <ShieldCheck className="h-3 w-3" />{doc.is_secure ? 'Secure' : 'Not Secure'}
                                        </button>
                                      ) : (
                                        <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold rounded ${doc.is_secure ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-500'}`}>
                                          <ShieldCheck className="h-3 w-3" />{doc.is_secure ? 'Secure' : 'Not Secure'}
                                        </span>
                                      )}
                                    </td>
                                    <td className="py-3 px-4">
                                      <div className="flex items-center justify-end gap-1.5">
                                        {doc.status === 'approved' && doc.latest_submission_id && (
                                          <>
                                            <Button variant="outline" size="icon" className={`h-7 w-7 text-[#0F2D52] border-slate-200 hover:bg-slate-50 rounded-lg${(doc.is_secure && !isSuperAdminOrOwner) ? ' opacity-40 cursor-not-allowed' : ''}`} title={(doc.is_secure && !isSuperAdminOrOwner) ? 'Restricted — confidential document' : 'Download'}
                                              onClick={() => handleDocDownloadFile(doc)} disabled={docLoadingAction?.docId === doc.id || (doc.is_secure && !isSuperAdminOrOwner)}>
                                              {docLoadingAction?.docId === doc.id && docLoadingAction.action === 'download'
                                                ? <span className="animate-spin h-3 w-3 border-2 border-[#0F2D52] border-t-transparent rounded-full" />
                                                : <Download className="h-3.5 w-3.5" />}
                                            </Button>
                                            <Button variant="outline" size="icon" className={`h-7 w-7 text-slate-600 border-slate-200 hover:bg-slate-50 rounded-lg${(doc.is_secure && !isSuperAdminOrOwner) ? ' opacity-40 cursor-not-allowed' : ''}`} title={(doc.is_secure && !isSuperAdminOrOwner) ? 'Restricted — confidential document' : 'Print'}
                                              onClick={() => handleDocPrint(doc)} disabled={docLoadingAction?.docId === doc.id || (doc.is_secure && !isSuperAdminOrOwner)}>
                                              {docLoadingAction?.docId === doc.id && docLoadingAction.action === 'print'
                                                ? <span className="animate-spin h-3 w-3 border-2 border-slate-400 border-t-transparent rounded-full" />
                                                : <Printer className="h-3.5 w-3.5" />}
                                            </Button>
                                          </>
                                        )}
                                        <DropdownMenu>
                                          <DropdownMenuTrigger asChild disabled={doc.is_secure && !isSuperAdminOrOwner}>
                                            <Button variant="outline" size="icon" className={`h-7 w-7 text-slate-500 border-slate-200 hover:bg-slate-50 rounded-lg${(doc.is_secure && !isSuperAdminOrOwner) ? ' opacity-40 cursor-not-allowed' : ''}`} title="More">
                                              <MoreHorizontal className="h-3.5 w-3.5" />
                                            </Button>
                                          </DropdownMenuTrigger>
                                          <DropdownMenuContent align="end" className="bg-white rounded-xl border border-slate-100 shadow-xl w-48 py-1">
                                            {doc.status === 'approved' && isAdminOrSuperAdmin && (
                                              <button className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded-lg transition-colors"
                                                onClick={() => setDocEditingMeta({ doc, childName })}>
                                                <Pencil className="h-3.5 w-3.5" /> Rename Document
                                              </button>
                                            )}
                                            {isAdminOrSuperAdmin && (
                                              <button className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded-lg transition-colors"
                                                onClick={() => setDocUploading({ doc, childName })}>
                                                <Upload className="h-3.5 w-3.5" /> {doc.status === 'approved' || doc.status === 'submitted' || doc.status === 'rejected' ? 'Re-upload' : 'Upload'}
                                              </button>
                                            )}
                                            {doc.status === 'submitted' && isAdminOrSuperAdmin && (
                                              <>
                                                <button className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded-lg transition-colors"
                                                  onClick={() => setDocApproving({ doc, childName })}>
                                                  <CheckCircle className="h-3.5 w-3.5" /> Approve
                                                </button>
                                                <button className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded-lg transition-colors"
                                                  onClick={() => { setDocRejecting({ doc }); setDocRejectReason(''); }}>
                                                  <AlertCircle className="h-3.5 w-3.5" /> Reject
                                                </button>
                                              </>
                                            )}
                                            {doc.status === 'approved' && isAdminOrSuperAdmin && (
                                              <button className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded-lg transition-colors"
                                                onClick={() => { setDocTargetStatus('pending'); setDocChangeStatusReason(''); setDocChangingStatus({ doc }); }}>
                                                <Shield className="h-3.5 w-3.5" /> Change Status
                                              </button>
                                            )}
                                            {isAdminOrSuperAdmin && (
                                              <>
                                                <DropdownMenuSeparator />
                                                <button className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                                                  onClick={() => setAssignmentToRevoke({ id: doc.id, name: doc.document_name, type: 'doc' })}>
                                                  <Trash2 className="h-3.5 w-3.5" /> Remove
                                                </button>
                                              </>
                                            )}
                                          </DropdownMenuContent>
                                        </DropdownMenu>
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                        {displayedDocs.length > 0 && (
                          <div className="flex items-center justify-between pt-4 mt-2 border-t border-slate-100">
                            <span className="text-xs text-slate-400">Showing {(docsPage - 1) * docsPerPage + 1}–{Math.min(docsPage * docsPerPage, displayedDocs.length)} of {displayedDocs.length}</span>
                            {docsTotalPages > 1 && (
                              <div className="flex gap-1">
                                <Button variant="outline" size="sm" className="h-7 w-7 p-0 rounded-lg text-xs" disabled={docsPage === 1} onClick={() => setDocsPage(p => p - 1)}>◀</Button>
                                {Array.from({ length: Math.min(docsTotalPages, 5) }, (_, i) => {
                                  const page = docsTotalPages <= 5 ? i + 1 : docsPage <= 3 ? i + 1 : docsPage >= docsTotalPages - 2 ? docsTotalPages - 4 + i : docsPage - 2 + i;
                                  return <Button key={page} size="sm" className={`h-7 w-7 p-0 rounded-lg text-xs ${page === docsPage ? 'bg-[#0F2D52] text-white hover:bg-[#1E4B83]' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'}`} onClick={() => setDocsPage(page)}>{page}</Button>;
                                })}
                                <Button variant="outline" size="sm" className="h-7 w-7 p-0 rounded-lg text-xs" disabled={docsPage === docsTotalPages} onClick={() => setDocsPage(p => p + 1)}>▶</Button>
                              </div>
                            )}
                          </div>
                        )}
                      </>
                    )
                  ) : (
                    displayedDocs.length === 0 ? (
                      <div className="border border-slate-100 rounded-xl p-8 bg-slate-50/10 text-center shadow-xs">
                        <FileText className="h-10 w-10 mx-auto text-slate-300 mb-3" />
                        <h3 className="font-bold text-slate-800 mb-1 text-sm">No Documents Found</h3>
                        <p className="text-xs text-slate-400 font-semibold">{docsSearch || docsStatusFilter !== 'all' || selectedYear !== 'all' ? 'No documents match your filters.' : `No documents assigned to ${selectedChild.firstName} yet.`}</p>
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {paginatedDocs.map(doc => {
                            const docStatusColor = doc.status === 'approved' ? 'text-emerald-700 bg-emerald-50 border-emerald-100'
                              : doc.status === 'submitted' ? 'text-amber-700 bg-amber-50 border-amber-100'
                              : doc.status === 'rejected' ? 'text-red-600 bg-red-50 border-red-100'
                              : doc.status === 'overdue' ? 'text-orange-600 bg-orange-50 border-orange-100'
                              : 'text-slate-500 bg-slate-50 border-slate-100';
                            return (
                              <div key={doc.id} className="border border-slate-100 rounded-xl p-4 bg-white hover:border-slate-200 hover:shadow-sm transition-all">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0 flex-1">
                                    <div className="font-semibold text-sm text-slate-800 truncate">{doc.document_name}</div>
                                    {doc.form_academic_year && <div className="text-[10px] text-slate-400 mt-0.5">{doc.form_academic_year}</div>}
                                    {doc.due_date && doc.status !== 'approved' && <div className="text-[10px] text-slate-400 mt-0.5">Due {new Date(doc.due_date).toLocaleDateString()}</div>}
                                    {isSuperAdminOrOwner ? (
                                      <button onClick={() => setSecuringDoc({ id: doc.id, name: doc.document_name, targetValue: !doc.is_secure })} className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold rounded cursor-pointer hover:opacity-80 mt-0.5 ${doc.is_secure ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-500'}`}>
                                        <ShieldCheck className="h-3 w-3" />{doc.is_secure ? 'Secure' : 'Not Secure'}
                                      </button>
                                    ) : (
                                      <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold rounded mt-0.5 ${doc.is_secure ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-500'}`}>
                                        <ShieldCheck className="h-3 w-3" />{doc.is_secure ? 'Secure' : 'Not Secure'}
                                      </span>
                                    )}
                                  </div>
                                  <span className={`flex-shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${docStatusColor}`}>
                                    {doc.status === 'submitted' ? 'Pending' : doc.status.charAt(0).toUpperCase() + doc.status.slice(1)}
                                  </span>
                                </div>
                                <div className="flex items-center justify-end gap-1.5 mt-3">
                                  {doc.status === 'approved' && doc.latest_submission_id && (
                                    <>
                                      <Button variant="outline" size="icon" className={`h-7 w-7 text-[#0F2D52] border-slate-200 hover:bg-slate-50 rounded-lg${(doc.is_secure && !isSuperAdminOrOwner) ? ' opacity-40 cursor-not-allowed' : ''}`} title={(doc.is_secure && !isSuperAdminOrOwner) ? 'Restricted — confidential document' : 'Download'}
                                        onClick={() => handleDocDownloadFile(doc)} disabled={doc.is_secure && !isSuperAdminOrOwner}>
                                        <Download className="h-3.5 w-3.5" />
                                      </Button>
                                      <Button variant="outline" size="icon" className={`h-7 w-7 text-slate-600 border-slate-200 hover:bg-slate-50 rounded-lg${(doc.is_secure && !isSuperAdminOrOwner) ? ' opacity-40 cursor-not-allowed' : ''}`} title={(doc.is_secure && !isSuperAdminOrOwner) ? 'Restricted — confidential document' : 'Print'}
                                        onClick={() => handleDocPrint(doc)} disabled={doc.is_secure && !isSuperAdminOrOwner}>
                                        <Printer className="h-3.5 w-3.5" />
                                      </Button>
                                    </>
                                  )}
                                  <DropdownMenu>
                                    <DropdownMenuTrigger asChild disabled={doc.is_secure && !isSuperAdminOrOwner}>
                                      <Button variant="outline" size="icon" className={`h-7 w-7 text-slate-500 border-slate-200 hover:bg-slate-50 rounded-lg${(doc.is_secure && !isSuperAdminOrOwner) ? ' opacity-40 cursor-not-allowed' : ''}`} title="More">
                                        <MoreHorizontal className="h-3.5 w-3.5" />
                                      </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end" className="bg-white rounded-xl border border-slate-100 shadow-xl w-48 py-1">
                                      {doc.status === 'approved' && isAdminOrSuperAdmin && (
                                        <button className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded-lg transition-colors"
                                          onClick={() => setDocEditingMeta({ doc, childName })}>
                                          <Pencil className="h-3.5 w-3.5" /> Rename Document
                                        </button>
                                      )}
                                      {isAdminOrSuperAdmin && (
                                        <button className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded-lg transition-colors"
                                          onClick={() => setDocUploading({ doc, childName })}>
                                          <Upload className="h-3.5 w-3.5" /> {doc.status === 'approved' || doc.status === 'submitted' || doc.status === 'rejected' ? 'Re-upload' : 'Upload'}
                                        </button>
                                      )}
                                      {doc.status === 'submitted' && isAdminOrSuperAdmin && (
                                        <>
                                          <button className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded-lg transition-colors"
                                            onClick={() => setDocApproving({ doc, childName })}>
                                            <CheckCircle className="h-3.5 w-3.5" /> Approve
                                          </button>
                                          <button className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded-lg transition-colors"
                                            onClick={() => { setDocRejecting({ doc }); setDocRejectReason(''); }}>
                                            <AlertCircle className="h-3.5 w-3.5" /> Reject
                                          </button>
                                        </>
                                      )}
                                      {doc.status === 'approved' && isAdminOrSuperAdmin && (
                                        <button className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded-lg transition-colors"
                                          onClick={() => { setDocTargetStatus('pending'); setDocChangeStatusReason(''); setDocChangingStatus({ doc }); }}>
                                          <Shield className="h-3.5 w-3.5" /> Change Status
                                        </button>
                                      )}
                                      {isAdminOrSuperAdmin && (
                                        <>
                                          <DropdownMenuSeparator />
                                          <button className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                                            onClick={() => setAssignmentToRevoke({ id: doc.id, name: doc.document_name, type: 'doc' })}>
                                            <Trash2 className="h-3.5 w-3.5" /> Remove
                                          </button>
                                        </>
                                      )}
                                    </DropdownMenuContent>
                                  </DropdownMenu>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                        {displayedDocs.length > 0 && (
                          <div className="flex items-center justify-between pt-4 mt-2 border-t border-slate-100">
                            <span className="text-xs text-slate-400">Showing {(docsPage - 1) * docsPerPage + 1}–{Math.min(docsPage * docsPerPage, displayedDocs.length)} of {displayedDocs.length}</span>
                            {docsTotalPages > 1 && (
                              <div className="flex gap-1">
                                <Button variant="outline" size="sm" className="h-7 w-7 p-0 rounded-lg text-xs" disabled={docsPage === 1} onClick={() => setDocsPage(p => p - 1)}>◀</Button>
                                {Array.from({ length: Math.min(docsTotalPages, 5) }, (_, i) => {
                                  const page = docsTotalPages <= 5 ? i + 1 : docsPage <= 3 ? i + 1 : docsPage >= docsTotalPages - 2 ? docsTotalPages - 4 + i : docsPage - 2 + i;
                                  return <Button key={page} size="sm" className={`h-7 w-7 p-0 rounded-lg text-xs ${page === docsPage ? 'bg-[#0F2D52] text-white hover:bg-[#1E4B83]' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'}`} onClick={() => setDocsPage(page)}>{page}</Button>;
                                })}
                                <Button variant="outline" size="sm" className="h-7 w-7 p-0 rounded-lg text-xs" disabled={docsPage === docsTotalPages} onClick={() => setDocsPage(p => p + 1)}>▶</Button>
                              </div>
                            )}
                          </div>
                        )}
                      </>
                    )
                  )}
                </TabsContent>
              </Tabs>
            </div>
          )}
        </div>
      </motion.div>

      {/* Review Dialog */}
      <Dialog open={isReviewDialogOpen} onOpenChange={setIsReviewDialogOpen}>
        <DialogContent className="w-[95vw] max-w-sm sm:max-w-md rounded-2xl border border-slate-100 bg-white overflow-hidden shadow-2xl p-0 gap-0" preventClose>
          <div className="flex-shrink-0 px-6 py-4 border-b bg-slate-50/50">
            <DialogTitle className="text-lg font-bold text-slate-900">
              {formAction === 'approve' ? 'Approve Form' : 'Request Revision'}
            </DialogTitle>
          </div>
          <div className="p-6 space-y-4">
            <div>
              <p className="font-bold text-slate-800 text-sm">{selectedForm?.title}</p>
              <p className="text-xs text-slate-400 font-semibold mt-1">
                {selectedForm?.description}
              </p>
            </div>
            <div className="space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                {formAction === 'approve' ? 'Approval Notes (Optional)' : 'Revision Notes'}
                {formAction === 'reject' && <span className="text-red-500 ml-1">*</span>}
              </label>
              <Textarea 
                value={reviewNotes} 
                onChange={e => setReviewNotes(e.target.value)} 
                placeholder={formAction === 'approve' ? 'Add any notes about this approval (optional)' : 'Explain what needs to be revised'} 
                className={`w-full rounded-xl border-slate-200 text-xs font-medium focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] bg-white ${formAction === 'reject' && !reviewNotes.trim() ? 'border-red-300 focus:ring-red-100/50 focus:border-red-400' : ''}`} 
                rows={4} 
                maxLength={500} 
              />
              <div className="flex justify-between items-center text-[10px]">
                <div>
                  {formAction === 'reject' && !reviewNotes.trim() && (
                    <p className="text-red-500 font-bold">
                      Revision notes are required
                    </p>
                  )}
                </div>
                <p className="text-slate-400 font-bold">
                  {reviewNotes.length}/500
                </p>
              </div>
            </div>
            <div className={`p-3 rounded-xl border text-xs font-semibold ${formAction === 'approve' ? 'bg-emerald-50/50 border-emerald-100 text-emerald-800' : 'bg-amber-50/50 border-amber-100 text-amber-800'}`}>
              <p className="font-bold">
                {formAction === 'approve' ? '✓ This will approve the form and notify the parent via email.' : '⚠ This will request revisions and notify the parent of required changes.'}
              </p>
              {formAction === 'approve' && (
                <p className="text-[10px] text-emerald-600 mt-1">
                  The parent will receive a confirmation email and can proceed with enrollment.
                </p>
              )}
            </div>
          </div>
          <div className="flex-shrink-0 px-6 py-4 border-t bg-slate-50/20 flex gap-3 justify-end">
            <Button 
              variant="outline" 
              onClick={() => setIsReviewDialogOpen(false)}
              className="h-10 border-slate-200 hover:bg-slate-50 rounded-xl text-xs font-bold text-slate-600 px-4"
            >
              Cancel
            </Button>
            <Button 
              onClick={handleFormReview} 
              className={`h-10 rounded-xl text-xs font-bold px-4 text-white ${formAction === 'approve' ? 'bg-[#0F2D52] hover:bg-[#1E4B83]' : 'bg-amber-600 hover:bg-amber-700'}`} 
              disabled={formAction === 'reject' && !reviewNotes.trim() || isReviewing}
            >
              {isReviewing ? (
                <div className="flex items-center gap-1.5">
                  <span className="animate-spin h-3.5 w-3.5 border-2 border-white border-t-transparent rounded-full" />
                  <span>Processing...</span>
                </div>
              ) : formAction === 'approve' ? (
                <div className="flex items-center gap-1.5">
                  <CheckCircle className="h-4 w-4" /> 
                  <span>Confirm Approval</span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5">
                  <AlertCircle className="h-4 w-4" /> 
                  <span>Request Revision</span>
                </div>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {selectedFormForUpload && (
        <ManualUploadModal
          isOpen={isManualUploadOpen}
          onClose={() => {
            setIsManualUploadOpen(false);
            setSelectedFormForUpload(null);
          }}
          onSuccess={() => {
            setIsManualUploadOpen(false);
            setSelectedFormForUpload(null);
            showToast('success', 'PDF uploaded successfully');
            setRefreshKey(k => k + 1);
          }}
          assignmentId={selectedFormForUpload.form.studentFormAssignmentId!}
          schoolId={schoolId || localStorage.getItem('schoolId') || ''}
          studentName={selectedFormForUpload.childName}
          uploadedBy={userData?.email || userData?.name || 'Admin'}
          formType="student"
          isReplacing={selectedFormForUpload.form.status === 'Approved'}
          formTemplateName={selectedFormForUpload.form.title}
          isEditable={userData?.role === 'Admin' || userData?.role === 'SuperAdmin'}
        />
      )}

      {editingFormMeta && (
        <ApproveFormModal
          open={true}
          onClose={() => setEditingFormMeta(null)}
          onConfirm={handleEditMetaConfirm}
          isEmployee={false}
          formTemplateName={editingFormMeta.form.title}
          personName={editingFormMeta.childName}
          isEditable={isAdminOrSuperAdmin}
          isSubmitting={isSavingMeta}
          initialFormName={editingFormMeta.form.approvedFormName || undefined}
          initialAcademicYear={editingFormMeta.form.formAcademicYear || undefined}
        />
      )}

      {docApproving && (
        <ApproveFormModal
          open={true}
          onClose={() => setDocApproving(null)}
          onConfirm={handleDocApproveConfirm}
          isEmployee={false}
          formTemplateName={docApproving.doc.document_name}
          personName={docApproving.childName}
          isEditable={true}
          isSubmitting={isApprovingDoc}
          initialFormName={docApproving.doc.approved_form_name || undefined}
          initialAcademicYear={docApproving.doc.form_academic_year || undefined}
        />
      )}

      <UploadDocumentModal
        open={!!docUploading}
        onClose={() => setDocUploading(null)}
        onConfirm={handleDocUploadWithApproval}
        isStudent={true}
        documentName={docUploading?.doc.document_name || ''}
        personName={docUploading?.childName || ''}
        uploaderEmail={userData?.email}
        isSubmitting={isUploadingDoc}
        validityPeriodValue={docUploading?.doc.validity_period_value}
        validityPeriodUnit={docUploading?.doc.validity_period_unit}
      />

      {/* Reject Document Dialog */}
      <Dialog open={!!docRejecting} onOpenChange={open => { if (!open && !isRejectingDoc) { setDocRejecting(null); setDocRejectReason(''); } }}>
        <DialogContent className="w-[95vw] max-w-sm sm:max-w-md rounded-2xl border border-slate-100 bg-white overflow-hidden shadow-2xl p-0 gap-0">
          <div className="flex-shrink-0 px-6 py-4 border-b bg-slate-50/50">
            <DialogTitle className="text-lg font-bold text-slate-900">Reject Document</DialogTitle>
          </div>
          <div className="px-6 py-4 space-y-3">
            <p className="text-sm text-slate-600 font-semibold">{docRejecting?.doc.document_name}</p>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
              Reason <span className="text-red-500">*</span>
            </label>
            <Textarea
              placeholder="Provide a reason for rejection..."
              value={docRejectReason}
              onChange={e => setDocRejectReason(e.target.value)}
              className="h-24 rounded-xl border-slate-200 text-sm"
            />
          </div>
          <div className="px-6 py-4 border-t bg-slate-50/20 flex gap-3 justify-end">
            <Button variant="outline" className="h-10 rounded-xl text-xs font-bold border-slate-200"
              onClick={() => { setDocRejecting(null); setDocRejectReason(''); }}
              disabled={isRejectingDoc}>
              Cancel
            </Button>
            <Button
              onClick={handleDocRejectConfirm}
              className="h-10 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white"
              disabled={isRejectingDoc || !docRejectReason.trim()}>
              {isRejectingDoc ? 'Rejecting...' : 'Reject'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Document Metadata Modal */}
      {docEditingMeta && (
        <ApproveFormModal
          open={true}
          onClose={() => setDocEditingMeta(null)}
          onConfirm={handleDocMetadataSave}
          isEmployee={false}
          formTemplateName={docEditingMeta.doc.document_name}
          personName={docEditingMeta.childName}
          isEditable={true}
          isSubmitting={isSavingDocMeta}
          initialFormName={docEditingMeta.doc.approved_form_name || undefined}
          initialAcademicYear={docEditingMeta.doc.form_academic_year || undefined}
          title="Edit Document Metadata"
          confirmLabel="Save Changes"
        />
      )}

      {/* Change Document Status Dialog */}
      <Dialog open={!!docChangingStatus} onOpenChange={open => { if (!open && !isChangingDocStatus) { setDocChangingStatus(null); setDocChangeStatusReason(''); } }}>
        <DialogContent className="w-[95vw] max-w-sm sm:max-w-md rounded-2xl border border-slate-100 bg-white overflow-hidden shadow-2xl p-0 gap-0">
          <div className="flex-shrink-0 px-6 py-4 border-b bg-slate-50/50">
            <DialogTitle className="text-lg font-bold text-slate-900">Change Document Status</DialogTitle>
          </div>
          <div className="px-6 py-4 space-y-3">
            <p className="text-sm font-semibold text-slate-600">{docChangingStatus?.doc.document_name}</p>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">New Status</label>
            <Select value={docTargetStatus} onValueChange={v => setDocTargetStatus(v as 'pending' | 'rejected')}>
              <SelectTrigger className="h-10 rounded-xl border-slate-200 text-sm focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] bg-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="pending">Send Back (Pending)</SelectItem>
                <SelectItem value="rejected">Reject</SelectItem>
              </SelectContent>
            </Select>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
              Reason {docTargetStatus === 'rejected' && <span className="text-red-500">*</span>}
            </label>
            <Textarea
              value={docChangeStatusReason}
              onChange={e => setDocChangeStatusReason(e.target.value)}
              placeholder="Provide a reason..."
              className="h-20 rounded-xl border-slate-200 text-sm"
            />
          </div>
          <div className="px-6 py-4 border-t bg-slate-50/20 flex gap-3 justify-end">
            <Button variant="outline" className="h-10 rounded-xl text-xs font-bold border-slate-200"
              onClick={() => { setDocChangingStatus(null); setDocChangeStatusReason(''); }}
              disabled={isChangingDocStatus}>
              Cancel
            </Button>
            <Button
              onClick={handleDocChangeStatus}
              disabled={isChangingDocStatus || (docTargetStatus === 'rejected' && !docChangeStatusReason.trim())}
              className="h-10 rounded-xl text-xs font-bold bg-[#0F2D52] hover:bg-[#1E4B83] text-white">
              {isChangingDocStatus ? 'Updating...' : 'Confirm'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Revoke Approval Dialog */}
      <Dialog open={isRevokeDialogOpen} onOpenChange={setIsRevokeDialogOpen}>
        <DialogContent className="w-[95vw] max-w-sm sm:max-w-md rounded-2xl border border-slate-100 bg-white overflow-hidden shadow-2xl p-0 gap-0">
          <div className="flex-shrink-0 px-6 py-4 border-b bg-slate-50/50">
            <DialogTitle className="text-lg font-bold text-slate-900">Change Form Status</DialogTitle>
          </div>
          <div className="flex-shrink-0 px-6 py-4 space-y-4">
            <div className="space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">New Status</label>
              <Select
                value={revokeTargetStatus}
                onValueChange={(v) => setRevokeTargetStatus(v as 'in_progress' | 'rejected')}
              >
                <SelectTrigger className="h-10 rounded-xl border-slate-200 text-sm focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="in_progress">Send Back for Revision</SelectItem>
                  <SelectItem value="rejected">Reject</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                Reason <span className="text-red-500">*</span>
              </label>
              <Textarea
                placeholder={revokeTargetStatus === 'rejected'
                  ? 'Provide a reason for rejecting this form...'
                  : 'Provide a reason for sending back for revision...'}
                value={revokeNotes}
                onChange={(e) => setRevokeNotes(e.target.value)}
                className="h-24 rounded-xl border-slate-200 text-sm focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52]"
              />
            </div>
          </div>
          <div className="flex-shrink-0 px-6 py-4 border-t bg-slate-50/20 flex gap-3 justify-end">
            <Button
              variant="outline"
              className="h-10 border-slate-200 hover:bg-slate-50 rounded-xl text-xs font-bold text-slate-600 px-4"
              onClick={() => {
                setIsRevokeDialogOpen(false);
                setRevokeNotes('');
                setRevokeFormData(null);
                setRevokeTargetStatus('in_progress');
              }}
              disabled={isRevoking}
            >
              Cancel
            </Button>
            <Button
              onClick={handleRevoke}
              className="h-10 rounded-xl text-xs font-bold px-4 bg-[#0F2D52] hover:bg-[#1E4B83] text-white transition-all"
              disabled={isRevoking || !revokeNotes.trim()}
            >
              {isRevoking ? (
                <span className="flex items-center">
                  <span className="animate-spin h-4 w-4 mr-1 border-2 border-white border-t-transparent rounded-full" />
                  {revokeTargetStatus === 'rejected' ? 'Rejecting...' : 'Sending...'}
                </span>
              ) : (
                revokeTargetStatus === 'rejected' ? 'Reject' : 'Send Back'
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {assignmentToRevoke && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
            <h2 className="text-base font-extrabold text-slate-900">
              {assignmentToRevoke.type === 'form' ? 'Remove Form' : 'Remove Document'}
            </h2>
            <p className="text-sm text-slate-600">
              This permanently removes <span className="font-semibold">{assignmentToRevoke.name}</span> and cannot be undone.
            </p>
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Reason (required)</label>
              <textarea
                className="w-full border border-slate-200 rounded-xl p-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                rows={3}
                placeholder="Explain why this assignment is being removed..."
                value={revokeAssignmentReason}
                onChange={e => setRevokeAssignmentReason(e.target.value)}
              />
            </div>
            <div className="flex gap-3 justify-end">
              <Button variant="outline" size="sm" className="rounded-xl"
                onClick={() => { setAssignmentToRevoke(null); setRevokeAssignmentReason(''); }}
                disabled={isRevokingAssignment}>Cancel</Button>
              <Button size="sm" className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white"
                onClick={handleRevokeAssignment}
                disabled={!revokeAssignmentReason.trim() || isRevokingAssignment}>
                {isRevokingAssignment ? 'Removing...' : assignmentToRevoke.type === 'form' ? 'Remove Form' : 'Remove Document'}
              </Button>
            </div>
          </div>
        </div>
      )}

      <Dialog open={!!securingDoc} onOpenChange={open => { if (!open && !isUpdatingDocSecure) setSecuringDoc(null); }}>
        <DialogContent className="w-[95vw] max-w-sm rounded-2xl bg-white shadow-2xl p-6 border-0">
          <DialogTitle className="text-base font-bold text-slate-900 mb-2">
            {securingDoc?.targetValue ? 'Mark as Secure' : 'Mark as Not Secure'}
          </DialogTitle>
          <p className="text-sm text-slate-600 mb-6">
            {securingDoc?.targetValue
              ? <>This will mark <strong>{securingDoc?.name}</strong> as confidential.</>
              : <>This will remove the confidential marking from <strong>{securingDoc?.name}</strong>.</>
            }
          </p>
          <div className="flex items-center justify-end gap-3">
            <Button variant="outline" className="rounded-full px-5 h-10 text-sm font-medium" onClick={() => setSecuringDoc(null)} disabled={isUpdatingDocSecure}>
              Cancel
            </Button>
            <button
              onClick={() => void handleDocSecureUpdate(securingDoc!.targetValue)}
              disabled={isUpdatingDocSecure}
              className={`inline-flex items-center justify-center gap-2 rounded-full px-5 h-10 text-sm font-semibold text-white transition-colors disabled:opacity-70 ${securingDoc?.targetValue ? 'bg-amber-500 hover:bg-amber-600' : 'bg-[#0F2D52] hover:bg-[#1E4B83]'}`}
            >
              {isUpdatingDocSecure
                ? <><span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" /> Loading...</>
                : securingDoc?.targetValue ? 'Mark Secure' : 'Mark Not Secure'
              }
            </button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!securingForm} onOpenChange={open => { if (!open && !isUpdatingSecure) setSecuringForm(null); }}>
        <DialogContent className="w-[95vw] max-w-sm rounded-2xl bg-white shadow-2xl p-6 border-0">
          <DialogTitle className="text-base font-bold text-slate-900 mb-2">
            {securingForm?.targetValue ? 'Mark as Secure' : 'Mark as Not Secure'}
          </DialogTitle>
          <p className="text-sm text-slate-600 mb-6">
            {securingForm?.targetValue
              ? <>This will mark <strong>{securingForm?.name}</strong> as confidential.</>
              : <>This will remove the confidential marking from <strong>{securingForm?.name}</strong>.</>
            }
          </p>
          <div className="flex items-center justify-end gap-3">
            <Button variant="outline" className="rounded-full px-5 h-10 text-sm font-medium" onClick={() => setSecuringForm(null)} disabled={isUpdatingSecure}>
              Cancel
            </Button>
            <button
              onClick={() => void handleSecureUpdate(securingForm!.targetValue)}
              disabled={isUpdatingSecure}
              className={`inline-flex items-center justify-center gap-2 rounded-full px-5 h-10 text-sm font-semibold text-white transition-colors disabled:opacity-70 ${securingForm?.targetValue ? 'bg-amber-500 hover:bg-amber-600' : 'bg-[#0F2D52] hover:bg-[#1E4B83]'}`}
            >
              {isUpdatingSecure
                ? <><span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" /> Loading...</>
                : securingForm?.targetValue ? 'Mark Secure' : 'Mark Not Secure'
              }
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}