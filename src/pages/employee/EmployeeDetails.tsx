import { useEffect, useState, useMemo, useRef } from 'react';
import { motion } from 'framer-motion';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../../components/ui/tabs';
import { Mail as MailIcon, CheckCircle, AlertCircle, FileText, ChevronLeft, Download, Printer, Eye, Upload, Pencil, Shield, Trash2, Search, MoreHorizontal, List, LayoutGrid, Filter, X, ShieldCheck } from 'lucide-react';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuSeparator } from '../../components/ui/dropdown-menu';
import { Badge } from '../../components/ui/badge';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { Dialog, DialogContent, DialogTitle } from '../../components/ui/dialog';
import { Textarea } from '../../components/ui/textarea';
import { useToast } from '../../contexts/ToastContext';
import { EmployeeService, type Employee, type EmployeeFormAssignment, revokeEmployeeFormAssignment, updateApprovedEmployeeFormMetadata, hardDeleteEmployeeFormAssignment, updateEmployeeFormAssignmentSecure } from '../../services/api/employee';
import { useUserContext } from '../../contexts/UserContext';
import { UserAvatar } from '../../components/ui/UserAvatar';
import { useAuth } from '../../services/auth/useAuth';
import { normalizeFormStatus } from '../../lib/formStatus';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../components/ui/select';
import { ManualUploadModal } from '../../components/admin/ManualUploadModal';
import { MultiSelectDropdown } from '../../components/ui/multi-select-dropdown';
import { ApproveFormModal } from '../../components/admin/ApproveFormModal';
import { UploadDocumentModal } from '../../components/admin/UploadDocumentModal';
import { fetchDocumentAssignments, reviewDocument, documentFileUrl, documentUploadIntent, completeDocumentUpload, updateDocumentMetadata, changeDocumentStatus, type DocumentAssignment, revokeDocumentAssignment, setDocumentExpiry, bulkSecureDocumentAssignments } from '../../services/api/documentRequests';
import { OfferLetterService, type OfferLetter } from '../../services/api/offerLetter';
import { CreateOfferLetterDialog } from '../../components/admin/CreateOfferLetterDialog';

export function EmployeeDetails() {
  const { schoolSlug, teacherId: employeeId } = useParams<{ schoolSlug: string; teacherId: string }>();
  const navigate = useNavigate();
  const { userData } = useUserContext();
  const { user } = useAuth();
  const { showToast } = useToast();

  const schoolId = userData?.schoolId || localStorage.getItem('schoolId') || '';

  const [employee, setEmployee] = useState<Employee | null>(null);
  const [assignments, setAssignments] = useState<(EmployeeFormAssignment & { formTitle: string; formDescription: string })[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  const [loadingAction, setLoadingAction] = useState<{ formId: string, action: 'download' | 'print' } | null>(null);
  const [selectedFormForUpload, setSelectedFormForUpload] = useState<{ form: EmployeeFormAssignment & { formTitle: string }; employeeName: string } | null>(null);
  const [isManualUploadOpen, setIsManualUploadOpen] = useState(false);

  const [approvingForm, setApprovingForm] = useState<{ form: EmployeeFormAssignment & { formTitle: string } } | null>(null);
  const [isApprovingForm, setIsApprovingForm] = useState(false);
  const [rejectingForm, setRejectingForm] = useState<{ form: EmployeeFormAssignment & { formTitle: string } } | null>(null);
  const [isRejectingForm, setIsRejectingForm] = useState(false);
  const [rejectNotes, setRejectNotes] = useState('');
  const [editingFormMeta, setEditingFormMeta] = useState<{ form: EmployeeFormAssignment & { formTitle: string } } | null>(null);
  const [isSavingFormMeta, setIsSavingFormMeta] = useState(false);
  const [isRevokeDialogOpen, setIsRevokeDialogOpen] = useState(false);
  const [revokeFormData, setRevokeFormData] = useState<{ form: EmployeeFormAssignment & { formTitle: string } } | null>(null);
  const [revokeNotes, setRevokeNotes] = useState('');
  const [revokeTargetStatus, setRevokeTargetStatus] = useState<'in_progress' | 'rejected'>('in_progress');
  const [isRevoking, setIsRevoking] = useState(false);

  const [employeeDocs, setEmployeeDocs] = useState<DocumentAssignment[]>([]);
  const [isLoadingDocuments, setIsLoadingDocuments] = useState(false);
  const [docApproving, setDocApproving] = useState<{ doc: DocumentAssignment } | null>(null);
  const [isApprovingDoc, setIsApprovingDoc] = useState(false);
  const [docLoadingAction, setDocLoadingAction] = useState<{ docId: string; action: 'download' | 'print' } | null>(null);
  const [docRejecting, setDocRejecting] = useState<{ doc: DocumentAssignment } | null>(null);
  const [isRejectingDoc, setIsRejectingDoc] = useState(false);
  const [docRejectReason, setDocRejectReason] = useState('');
  const [docUploading, setDocUploading] = useState<DocumentAssignment | null>(null);
  const [isUploadingDoc, setIsUploadingDoc] = useState(false);
  const [docEditingMeta, setDocEditingMeta] = useState<{ doc: DocumentAssignment } | null>(null);
  const [isSavingDocMeta, setIsSavingDocMeta] = useState(false);
  const [docChangingStatus, setDocChangingStatus] = useState<{ doc: DocumentAssignment } | null>(null);
  const [isChangingDocStatus, setIsChangingDocStatus] = useState(false);
  const [docChangeStatusReason, setDocChangeStatusReason] = useState('');
  const [docTargetStatus, setDocTargetStatus] = useState<'pending' | 'rejected'>('pending');

  const isAdminOrSuperAdmin = userData?.role === 'Admin' || userData?.role === 'SuperAdmin';
  const isSuperAdminOrOwner = userData?.role?.toLowerCase() === 'superadmin';

  const offerLetterEnabled = userData?.schoolData?.features?.offerLetterEnabled ?? false;
  const offerLetterFields = ((userData?.schoolData?.settings as any)?.offer_letter_fields) ?? [];

  const [offerLetter, setOfferLetter] = useState<OfferLetter | null>(null);
  const [offerEditOpen, setOfferEditOpen] = useState(false);
  const [isCreatingOffer, setIsCreatingOffer] = useState(false);
  const [offerSendConfirmOpen, setOfferSendConfirmOpen] = useState(false);
  const [isSendingOffer, setIsSendingOffer] = useState(false);
  const [offerReviewDialog, setOfferReviewDialog] = useState<{ action: 'approve' | 'reject' } | null>(null);
  const [offerRejectionReason, setOfferRejectionReason] = useState('');
  const [isProcessingOfferReview, setIsProcessingOfferReview] = useState(false);
  const [isUploadingOfferPdf, setIsUploadingOfferPdf] = useState(false);
  const offerPdfInputRef = useRef<HTMLInputElement>(null);

  // Tab & search/filter/sort/pagination state
  const [activeTab, setActiveTab] = useState('forms');
  const [formsSearch, setFormsSearch] = useState('');
  const [formsStatusFilter, setFormsStatusFilter] = useState<string[]>([]);
  const [formsSecureFilter, setFormsSecureFilter] = useState('');
  const [showFormsFilters, setShowFormsFilters] = useState(false);
  const [formsSortBy, setFormsSortBy] = useState('assignedOn');
  const [formsSortOrder, setFormsSortOrder] = useState<'asc' | 'desc'>('desc');
  const [formsPage, setFormsPage] = useState(1);
  const [formsPerPage, setFormsPerPage] = useState(10);
  const [docsSearch, setDocsSearch] = useState('');
  const [docsStatusFilter, setDocsStatusFilter] = useState<string[]>([]);
  const [docsSecureFilter, setDocsSecureFilter] = useState('');
  const [showDocsFilters, setShowDocsFilters] = useState(false);
  const [docsSortBy, setDocsSortBy] = useState('document_name');
  const [docsSortOrder, setDocsSortOrder] = useState<'asc' | 'desc'>('asc');
  const [docsPage, setDocsPage] = useState(1);
  const [docsPerPage, setDocsPerPage] = useState(10);
  const [formsView, setFormsView] = useState<'table' | 'card'>('table');
  const [docsView, setDocsView] = useState<'table' | 'card'>('table');

  const [assignmentToRevoke, setAssignmentToRevoke] = useState<{ id: string; name: string; type: 'form' | 'doc' } | null>(null);
  const [revokeAssignmentReason, setRevokeAssignmentReason] = useState('');
  const [isRevokingAssignment, setIsRevokingAssignment] = useState(false);

  const [securingForm, setSecuringForm] = useState<{ id: string; name: string; currentIsSecure: boolean; targetValue: boolean } | null>(null);
  const [isUpdatingSecure, setIsUpdatingSecure] = useState(false);
  const [securingDoc, setSecuringDoc] = useState<{ id: string; name: string; targetValue: boolean } | null>(null);
  const [isUpdatingDocSecure, setIsUpdatingDocSecure] = useState(false);

  const handleRevokeAssignment = async () => {
    if (!assignmentToRevoke || !revokeAssignmentReason.trim()) return;
    setIsRevokingAssignment(true);
    try {
      if (assignmentToRevoke.type === 'form') {
        await hardDeleteEmployeeFormAssignment(assignmentToRevoke.id, schoolId, revokeAssignmentReason.trim());
        setAssignments(prev => prev.filter(f => f.id !== assignmentToRevoke.id));
      } else {
        await revokeDocumentAssignment(assignmentToRevoke.id, revokeAssignmentReason.trim());
        setEmployeeDocs(prev => prev.filter(d => d.id !== assignmentToRevoke.id));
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

  const handleSecureUpdate = async (newValue: boolean) => {
    if (!securingForm) return;
    setIsUpdatingSecure(true);
    try {
      await updateEmployeeFormAssignmentSecure(securingForm.id, schoolId, newValue);
      setAssignments(prev => prev.map(f => f.id === securingForm.id ? { ...f, isSecure: newValue } : f));
      setSecuringForm(null);
      showToast('success', `Form marked as ${newValue ? 'Secure' : 'Not Secure'}`);
    } catch { showToast('error', 'Failed to update secure status'); }
    finally { setIsUpdatingSecure(false); }
  };

  const handleDocSecureUpdate = async (newValue: boolean) => {
    if (!securingDoc) return;
    setIsUpdatingDocSecure(true);
    try {
      await bulkSecureDocumentAssignments([securingDoc.id], schoolId, newValue);
      setEmployeeDocs(prev => prev.map(d => d.id === securingDoc.id ? { ...d, is_secure: newValue } : d));
      setSecuringDoc(null);
      showToast('success', `Document marked as ${newValue ? 'Secure' : 'Not Secure'}`);
    } catch { showToast('error', 'Failed to update secure status'); }
    finally { setIsUpdatingDocSecure(false); }
  };

  const handleUploadOfferPdf = async (file: File) => {
    if (!employeeId || !schoolId) return;
    setIsUploadingOfferPdf(true);
    try {
      const { storageKey, uploadUrl } = await OfferLetterService.uploadOfferLetterIntent(employeeId, schoolId, file.type, file.size);
      await fetch(uploadUrl, { method: 'PUT', body: file, headers: { 'Content-Type': file.type } });
      const updated = await OfferLetterService.uploadOfferLetterComplete(employeeId, schoolId, storageKey, file.size);
      setOfferLetter(updated);
      showToast('success', 'PDF uploaded successfully');
    } catch (err: any) {
      showToast('error', err.message || 'Failed to upload PDF');
    } finally {
      setIsUploadingOfferPdf(false);
      if (offerPdfInputRef.current) offerPdfInputRef.current.value = '';
    }
  };

  const handleViewOfferPdf = async () => {
    if (!employeeId || !schoolId) return;
    try {
      const url = await OfferLetterService.getOfferLetterManualPdfUrl(employeeId, schoolId);
      window.open(url, '_blank');
    } catch (err: any) {
      showToast('error', err.message || 'Failed to load PDF');
    }
  };

  useEffect(() => {
    let isMounted = true;
    (async () => {
      try {
        if (refreshKey === 0) setIsLoading(true);
        if (refreshKey === 0) setIsLoadingDocuments(true);
        if (!schoolId || !employeeId) return;

        const [empData, rawAssignments, docResult, offerLetterData] = await Promise.all([
          EmployeeService.fetchEmployeeDetails(employeeId, schoolId),
          EmployeeService.fetchEmployeeFormAssignments(employeeId),
          fetchDocumentAssignments({ school_id: schoolId, audience: 'employee', limit: 1000 }),
          offerLetterEnabled ? OfferLetterService.getOfferLetter(employeeId, schoolId).catch(() => null) : Promise.resolve(null),
        ]);

        if (!isMounted) return;

        if (!empData) {
          navigate(`/${schoolSlug}/admin/teachers`);
          return;
        }

        setEmployee(empData);
        setAssignments(rawAssignments.map(a => ({
          ...a,
          formTitle: a.formName || 'Unknown Form',
          formDescription: a.dueDate ? `Due: ${a.dueDate}` : 'Employee Form',
        })));

        const name = `${empData.firstName} ${empData.lastName}`;
        setEmployeeDocs(docResult.items.filter(d => d.subject_name === name));
        setOfferLetter(offerLetterData);
      } catch {
        showToast('error', 'Failed to load employee details');
      } finally {
        if (isMounted) {
          setIsLoading(false);
          setIsLoadingDocuments(false);
        }
      }
    })();
    return () => { isMounted = false; };
  }, [schoolId, employeeId, schoolSlug, navigate, refreshKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const displayedForms = useMemo(() => {
    let list = assignments.filter(form => {
      if (formsSearch && !form.formTitle.toLowerCase().includes(formsSearch.toLowerCase())) return false;
      if (formsStatusFilter.length > 0 && !formsStatusFilter.includes(normalizeFormStatus(form.status))) return false;
      if (formsSecureFilter) { if (formsSecureFilter === 'secure' ? !(form.isSecure ?? false) : (form.isSecure ?? false)) return false; }
      return true;
    });
    list = [...list].sort((a, b) => {
      let va: any = (a as any)[formsSortBy] ?? '';
      let vb: any = (b as any)[formsSortBy] ?? '';
      if (formsSortBy === 'status') { va = normalizeFormStatus(a.status); vb = normalizeFormStatus(b.status); }
      const cmp = String(va).localeCompare(String(vb));
      return formsSortOrder === 'asc' ? cmp : -cmp;
    });
    return list;
  }, [assignments, formsSearch, formsStatusFilter, formsSecureFilter, formsSortBy, formsSortOrder]);

  const formsTotalPages = Math.max(1, Math.ceil(displayedForms.length / formsPerPage));
  const paginatedForms = displayedForms.slice((formsPage - 1) * formsPerPage, formsPage * formsPerPage);

  const displayedDocs = useMemo(() => {
    let list = employeeDocs.filter(doc => {
      if (docsSearch && !doc.document_name.toLowerCase().includes(docsSearch.toLowerCase())) return false;
      if (docsStatusFilter.length > 0 && !docsStatusFilter.includes(doc.status)) return false;
      if (docsSecureFilter) { if (docsSecureFilter === 'secure' ? !doc.is_secure : doc.is_secure) return false; }
      return true;
    });
    list = [...list].sort((a, b) => {
      const va = String((a as any)[docsSortBy] ?? '');
      const vb = String((b as any)[docsSortBy] ?? '');
      const cmp = va.localeCompare(vb);
      return docsSortOrder === 'asc' ? cmp : -cmp;
    });
    return list;
  }, [employeeDocs, docsSearch, docsStatusFilter, docsSecureFilter, docsSortBy, docsSortOrder]);

  const docsTotalPages = Math.max(1, Math.ceil(displayedDocs.length / docsPerPage));
  const paginatedDocs = displayedDocs.slice((docsPage - 1) * docsPerPage, docsPage * docsPerPage);

  const formsActiveFilterCount = (formsStatusFilter.length > 0 ? 1 : 0) + (formsSecureFilter ? 1 : 0);
  const docsActiveFilterCount = (docsStatusFilter.length > 0 ? 1 : 0) + (docsSecureFilter ? 1 : 0);
  const clearFormsFilters = () => { setFormsStatusFilter([]); setFormsSecureFilter(''); };
  const clearDocsFilters = () => { setDocsStatusFilter([]); setDocsSecureFilter(''); };

  const totalForms = assignments.length;
  const approvedForms = assignments.filter(f => normalizeFormStatus(f.status) === 'Approved').length;
  const pendingForms = assignments.filter(f => { const ns = normalizeFormStatus(f.status); return ns === 'Submitted' || ns === 'In Progress' || ns === 'Needs Revision'; }).length;
  const draftForms = totalForms - approvedForms - pendingForms;
  const approvedPct = totalForms > 0 ? (approvedForms / totalForms) * 100 : 0;
  const pendingPct = totalForms > 0 ? (pendingForms / totalForms) * 100 : 0;
  const draftPct = totalForms > 0 ? (draftForms / totalForms) * 100 : 0;

  const appDocs = employeeDocs.filter(d => d.status === 'approved').length;
  const subDocs = employeeDocs.filter(d => d.status === 'submitted').length;
  const pendDocs = employeeDocs.length - appDocs - subDocs;
  const appDocPct = employeeDocs.length > 0 ? (appDocs / employeeDocs.length) * 100 : 0;
  const subDocPct = employeeDocs.length > 0 ? (subDocs / employeeDocs.length) * 100 : 0;
  const pendDocPct = employeeDocs.length > 0 ? (pendDocs / employeeDocs.length) * 100 : 0;

  const handleDownloadForm = async (form: EmployeeFormAssignment & { formTitle: string }) => {
    if (!form.recentPdfLink) return;
    setLoadingAction({ formId: form.id!, action: 'download' });
    try {
      const res = await fetch(form.recentPdfLink);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const el = document.createElement('a');
      el.href = url; el.download = `${form.approvedFormName || form.formTitle}.pdf`;
      document.body.appendChild(el); el.click(); el.remove();
      URL.revokeObjectURL(url);
    } catch { showToast('error', 'Download failed'); }
    finally { setLoadingAction(null); }
  };

  const handlePrintForm = async (form: EmployeeFormAssignment & { formTitle: string }) => {
    if (!form.recentPdfLink) return;
    setLoadingAction({ formId: form.id!, action: 'print' });
    try {
      const res = await fetch(form.recentPdfLink);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const w = window.open(url, '_blank');
      if (w) {
        w.onload = () => { setTimeout(() => { w.print(); w.onafterprint = () => { w.close(); URL.revokeObjectURL(url); }; }, 1000); };
        setTimeout(() => { setLoadingAction(null); URL.revokeObjectURL(url); }, 3000);
        showToast('success', 'Print dialog opening...');
      } else { throw new Error('Popup blocked'); }
    } catch (err: any) {
      showToast('error', err?.message === 'Popup blocked' ? 'Allow popups to print' : 'Print failed');
      setLoadingAction(null);
    }
  };

  const handleFormApproveConfirm = async (data: { formAcademicYear?: string; approvedFormName: string }) => {
    if (!approvingForm) return;
    setIsApprovingForm(true);
    try {
      await EmployeeService.reviewEmployeeForm(approvingForm.form.id!, approvingForm.form.schoolId, 'approved', undefined, data.approvedFormName);
      setRefreshKey(k => k + 1); setApprovingForm(null);
      showToast('success', 'Form approved');
    } catch { showToast('error', 'Failed to approve form'); }
    finally { setIsApprovingForm(false); }
  };

  const handleFormRejectConfirm = async () => {
    if (!rejectingForm) return;
    setIsRejectingForm(true);
    try {
      await EmployeeService.reviewEmployeeForm(rejectingForm.form.id!, rejectingForm.form.schoolId, 'rejected', rejectNotes || undefined);
      setRefreshKey(k => k + 1); setRejectingForm(null); setRejectNotes('');
      showToast('success', 'Form rejected');
    } catch { showToast('error', 'Failed to reject form'); }
    finally { setIsRejectingForm(false); }
  };

  const handleFormMetadataSave = async (data: { formAcademicYear?: string; approvedFormName: string }) => {
    if (!editingFormMeta || !schoolId) return;
    setIsSavingFormMeta(true);
    try {
      await updateApprovedEmployeeFormMetadata(editingFormMeta.form.id!, schoolId, data.approvedFormName);
      setRefreshKey(k => k + 1); setEditingFormMeta(null);
      showToast('success', 'Form metadata updated');
    } catch { showToast('error', 'Failed to update metadata'); }
    finally { setIsSavingFormMeta(false); }
  };

  const handleRevoke = async () => {
    if (!revokeFormData || !revokeNotes.trim()) { showToast('error', 'Please provide a reason'); return; }
    const revokedBy = user?.id || '00000000-0000-0000-0000-000000000000';
    setIsRevoking(true);
    try {
      await revokeEmployeeFormAssignment(revokeFormData.form.id!, revokeNotes, revokedBy, revokeTargetStatus);
      setRefreshKey(k => k + 1); setIsRevokeDialogOpen(false); setRevokeNotes(''); setRevokeFormData(null); setRevokeTargetStatus('in_progress');
      showToast('success', 'Form status updated');
    } catch { showToast('error', 'Failed to change status'); }
    finally { setIsRevoking(false); }
  };

  const handleDocDownloadFile = async (doc: DocumentAssignment) => {
    if (!doc.latest_submission_id) return;
    setDocLoadingAction({ docId: doc.id, action: 'download' });
    try {
      const { url } = await documentFileUrl(doc.latest_submission_id, true);
      const response = await fetch(url);
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = doc.approved_form_name || doc.latest_file_name || doc.document_name;
      document.body.appendChild(link); link.click(); document.body.removeChild(link);
      URL.revokeObjectURL(blobUrl);
    } catch { showToast('error', 'Download failed'); }
    finally { setDocLoadingAction(null); }
  };

  const handleDocPrint = async (doc: DocumentAssignment) => {
    if (!doc.latest_submission_id) return;
    setDocLoadingAction({ docId: doc.id, action: 'print' });
    try {
      const { url } = await documentFileUrl(doc.latest_submission_id, false);
      const response = await fetch(url);
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const printWindow = window.open(blobUrl, '_blank');
      if (printWindow) {
        printWindow.onload = () => { setTimeout(() => { printWindow.print(); printWindow.onafterprint = () => { printWindow.close(); URL.revokeObjectURL(blobUrl); }; }, 1000); };
        setTimeout(() => { setDocLoadingAction(null); URL.revokeObjectURL(blobUrl); }, 3000);
        showToast('success', 'Print dialog opening...');
      } else { throw new Error('Popup blocked'); }
    } catch (err: any) {
      showToast('error', err?.message === 'Popup blocked' ? 'Allow popups to print' : 'Print failed');
      setDocLoadingAction(null);
    }
  };

  const handleDocApproveConfirm = async (data: { formAcademicYear?: string; approvedFormName: string }) => {
    if (!docApproving || !schoolId) return;
    setIsApprovingDoc(true);
    try {
      await reviewDocument(docApproving.doc.id, 'approved', undefined, undefined, data.approvedFormName);
      const result = await fetchDocumentAssignments({ school_id: schoolId, audience: 'employee', limit: 1000 });
      const eName = employee ? `${employee.firstName} ${employee.lastName}` : '';
      setEmployeeDocs(result.items.filter(d => d.subject_name === eName));
      setDocApproving(null);
      showToast('success', 'Document approved');
    } catch { showToast('error', 'Failed to approve document'); }
    finally { setIsApprovingDoc(false); }
  };

  const handleDocRejectConfirm = async () => {
    if (!docRejecting || !schoolId) return;
    setIsRejectingDoc(true);
    try {
      await reviewDocument(docRejecting.doc.id, 'rejected', docRejectReason);
      const result = await fetchDocumentAssignments({ school_id: schoolId, audience: 'employee', limit: 1000 });
      const eName = employee ? `${employee.firstName} ${employee.lastName}` : '';
      setEmployeeDocs(result.items.filter(d => d.subject_name === eName));
      setDocRejecting(null); setDocRejectReason('');
      showToast('success', 'Document rejected');
    } catch { showToast('error', 'Failed to reject document'); }
    finally { setIsRejectingDoc(false); }
  };

  const handleDocUploadWithApproval = async (data: { file: File; approvedFormName: string; formAcademicYear?: string; issuedOn?: string; expiresOn?: string }) => {
    if (!docUploading) return;
    setIsUploadingDoc(true);
    try {
      const { storage_key, upload_url } = await documentUploadIntent(docUploading.id, data.file);
      await fetch(upload_url, { method: 'PUT', body: data.file, headers: { 'Content-Type': data.file.type } });
      await completeDocumentUpload(docUploading.id, { storage_key, file_name: data.file.name, content_type: data.file.type, file_size_bytes: data.file.size, auto_approve: true, approved_form_name: data.approvedFormName });
      if (data.issuedOn) {
        await setDocumentExpiry(docUploading.id, { schoolId, issuedOn: data.issuedOn, expiresOn: data.expiresOn || null });
      }
      const result = await fetchDocumentAssignments({ school_id: schoolId, audience: 'employee', limit: 1000 });
      const eName = employee ? `${employee.firstName} ${employee.lastName}` : '';
      setEmployeeDocs(result.items.filter(d => d.subject_name === eName));
      setDocUploading(null);
      showToast('success', 'Document uploaded and approved');
    } catch { showToast('error', 'Upload failed'); }
    finally { setIsUploadingDoc(false); }
  };

  const handleDocMetadataSave = async (data: { formAcademicYear?: string; approvedFormName: string }) => {
    if (!docEditingMeta || !schoolId) return;
    setIsSavingDocMeta(true);
    try {
      await updateDocumentMetadata(docEditingMeta.doc.id, { school_id: schoolId, approved_form_name: data.approvedFormName || undefined });
      const result = await fetchDocumentAssignments({ school_id: schoolId, audience: 'employee', limit: 1000 });
      const eName = employee ? `${employee.firstName} ${employee.lastName}` : '';
      setEmployeeDocs(result.items.filter(d => d.subject_name === eName));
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
      const result = await fetchDocumentAssignments({ school_id: schoolId, audience: 'employee', limit: 1000 });
      const eName = employee ? `${employee.firstName} ${employee.lastName}` : '';
      setEmployeeDocs(result.items.filter(d => d.subject_name === eName));
      setDocChangingStatus(null); setDocChangeStatusReason('');
      showToast('success', 'Document status updated');
    } catch { showToast('error', 'Failed to change status'); }
    finally { setIsChangingDocStatus(false); }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px] bg-white rounded-2xl border border-slate-100 shadow-xs mt-12 sm:mt-10 p-12 mx-auto">
        <div className="text-center animate-pulse">
          <div className="animate-spin rounded-full border-b-2 border-[#0F2D52] mx-auto mb-3 h-8 w-8"></div>
          <p className="text-slate-500 text-sm font-semibold">Loading employee details...</p>
        </div>
      </div>
    );
  }

  if (!employee) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
          <h2 className="text-lg font-semibold mb-2">Employee Not Found</h2>
          <Link to={`/${schoolSlug}/admin/teachers`}>
            <Button variant="outline">Back to Employees</Button>
          </Link>
        </div>
      </div>
    );
  }

  const empName = `${employee.firstName} ${employee.lastName}`;

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="container mx-auto px-2 sm:px-4 py-0 sm:pt-12 space-y-6 pb-12"
      >
        {/* Header */}
        {/* Compact info card */}
        <div className="mt-12 sm:mt-10 bg-white border border-slate-100 rounded-2xl shadow-sm p-5">
          <div className="flex flex-col sm:flex-row sm:items-start gap-4">
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <Button
                variant="outline"
                size="icon"
                className="h-9 w-9 flex-shrink-0 bg-white text-[#0F2D52] border border-slate-200 hover:bg-slate-50 rounded-xl transition-all"
                onClick={() => navigate(`/${schoolSlug}/admin/teachers`)}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <UserAvatar name={empName} profilePicUrl={employee.profilePicUrl ?? null} size="md" className="flex-shrink-0 shadow-sm" />
              <div className="min-w-0 flex-1">
                <div className="font-extrabold text-sm text-slate-900">{empName}</div>
                <div className="text-xs text-slate-400 mt-0.5">{employee.email}</div>
                <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                  {employee.employeeType && <span className="text-[10px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full">{employee.employeeType}</span>}
                  <Badge variant={employee.status === 'active' ? 'success' : 'secondary'} className="text-[10px] font-bold rounded-full px-2 py-0.5">{employee.status === 'active' ? 'Active' : 'Inactive'}</Badge>
                  {employee.phone && <span className="text-[10px] text-slate-400 font-medium">📞 {employee.phone}</span>}
                </div>
              </div>
            </div>
            {(totalForms > 0 || employeeDocs.length > 0) && (
              <div className="bg-[#0F2D52] rounded-xl p-3 flex flex-col gap-2 min-w-[180px]">
                {totalForms > 0 && (
                  <div className="flex items-center gap-2">
                    <span className="text-[9px] font-bold uppercase tracking-wider text-white/60 w-10 flex-shrink-0">Forms</span>
                    <div className="flex-1 h-1.5 bg-white/20 rounded-full overflow-hidden flex">
                      {approvedPct > 0 && <div className="h-full bg-emerald-400 transition-all" style={{ width: `${approvedPct}%` }} />}
                      {pendingPct > 0 && <div className="h-full bg-amber-400 transition-all" style={{ width: `${pendingPct}%` }} />}
                      {draftPct > 0 && <div className="h-full bg-white/30 transition-all" style={{ width: `${draftPct}%` }} />}
                    </div>
                    <span className="text-[9px] text-white/70 w-8 text-right flex-shrink-0 tabular-nums">{approvedForms}/{totalForms}</span>
                  </div>
                )}
                {employeeDocs.length > 0 && (
                  <div className="flex items-center gap-2">
                    <span className="text-[9px] font-bold uppercase tracking-wider text-white/60 w-10 flex-shrink-0">Docs</span>
                    <div className="flex-1 h-1.5 bg-white/20 rounded-full overflow-hidden flex">
                      {appDocPct > 0 && <div className="h-full bg-emerald-400 transition-all" style={{ width: `${appDocPct}%` }} />}
                      {subDocPct > 0 && <div className="h-full bg-amber-400 transition-all" style={{ width: `${subDocPct}%` }} />}
                      {pendDocPct > 0 && <div className="h-full bg-white/30 transition-all" style={{ width: `${pendDocPct}%` }} />}
                    </div>
                    <span className="text-[9px] text-white/70 w-8 text-right flex-shrink-0 tabular-nums">{appDocs}/{employeeDocs.length}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Full-width Tabs */}
        <Tabs value={activeTab} onValueChange={v => { setActiveTab(v); setFormsPage(1); setDocsPage(1); }}>
          <div className="bg-white border border-slate-100 rounded-2xl shadow-sm overflow-hidden">
            <div className="px-5 pt-4 pb-0 border-b border-slate-100">
              <TabsList className="h-auto p-1 bg-slate-100/60 border border-slate-100 rounded-xl gap-1">
                <TabsTrigger value="forms" className="text-xs font-bold px-4 py-2 rounded-lg data-[state=active]:bg-white data-[state=active]:text-[#0F2D52] data-[state=active]:shadow-sm transition-all">
                  Forms
                  <span className="ml-1.5 text-[10px] bg-blue-50 text-[#0F2D52] border border-blue-100 px-1.5 py-0.5 rounded-full">{assignments.length}</span>
                </TabsTrigger>
                <TabsTrigger value="documents" className="text-xs font-bold px-4 py-2 rounded-lg data-[state=active]:bg-white data-[state=active]:text-[#0F2D52] data-[state=active]:shadow-sm transition-all">
                  Documents
                  <span className="ml-1.5 text-[10px] bg-blue-50 text-[#0F2D52] border border-blue-100 px-1.5 py-0.5 rounded-full">{employeeDocs.length}</span>
                </TabsTrigger>
                {offerLetterEnabled && (
                  <TabsTrigger value="offer-letter" className="text-xs font-bold px-4 py-2 rounded-lg data-[state=active]:bg-white data-[state=active]:text-[#0F2D52] data-[state=active]:shadow-sm transition-all">
                    Offer Letter
                  </TabsTrigger>
                )}
              </TabsList>
            </div>

            {/* ── FORMS TAB ── */}
            <TabsContent value="forms" className="p-5 m-0">
              {isLoading ? (
                <div className="py-12 text-center">
                  <div className="animate-spin rounded-full border-b-2 border-[#0F2D52] mx-auto mb-3 h-8 w-8" />
                  <p className="text-slate-500 text-sm font-semibold">Loading forms...</p>
                </div>
              ) : (
                <>
                  <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center mb-2">
                    <div className="relative flex-1">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
                      <Input value={formsSearch} onChange={e => { setFormsSearch(e.target.value); setFormsPage(1); }} placeholder="Search forms..." className="pl-9 h-9 rounded-xl border-slate-200 text-sm" />
                    </div>
                    <Button variant="outline" onClick={() => setShowFormsFilters(prev => !prev)} className="h-9 rounded-xl bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 text-xs font-bold relative">
                      {showFormsFilters ? <><X className="h-3.5 w-3.5 sm:mr-1.5" /><span className="hidden sm:inline">Hide Filters</span></> : <><Filter className="h-3.5 w-3.5 sm:mr-1.5 text-slate-400" /><span className="hidden sm:inline">Filters</span></>}
                      {!showFormsFilters && formsActiveFilterCount > 0 && <span className="absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-600 text-[10px] font-extrabold text-white">{formsActiveFilterCount}</span>}
                    </Button>
                    <Select value={`${formsSortBy}:${formsSortOrder}`} onValueChange={v => { const [by, ord] = v.split(':'); setFormsSortBy(by); setFormsSortOrder(ord as 'asc' | 'desc'); }}>
                      <SelectTrigger className="w-full sm:w-[155px] h-9 text-xs font-semibold rounded-xl border-slate-200 bg-white"><SelectValue placeholder="Sort" /></SelectTrigger>
                      <SelectContent className="bg-white rounded-xl border border-slate-100 shadow-xl">
                        <SelectItem value="formTitle:asc">Name A→Z</SelectItem>
                        <SelectItem value="formTitle:desc">Name Z→A</SelectItem>
                        <SelectItem value="assignedOn:desc">Assigned (newest)</SelectItem>
                        <SelectItem value="assignedOn:asc">Assigned (oldest)</SelectItem>
                        <SelectItem value="dueDate:asc">Due Date (oldest)</SelectItem>
                        <SelectItem value="dueDate:desc">Due Date (newest)</SelectItem>
                        <SelectItem value="status:asc">Status</SelectItem>
                      </SelectContent>
                    </Select>
                    <div className="flex gap-0.5 border border-slate-200 rounded-lg p-0.5 bg-white self-center flex-shrink-0">
                      <button className={`p-1.5 rounded-md transition-colors ${formsView === 'table' ? 'bg-slate-100 text-slate-700' : 'text-slate-400 hover:text-slate-600'}`} onClick={() => setFormsView('table')} title="Table view"><List className="h-3.5 w-3.5" /></button>
                      <button className={`p-1.5 rounded-md transition-colors ${formsView === 'card' ? 'bg-slate-100 text-slate-700' : 'text-slate-400 hover:text-slate-600'}`} onClick={() => setFormsView('card')} title="Card view"><LayoutGrid className="h-3.5 w-3.5" /></button>
                    </div>
                  </div>
                  {showFormsFilters && (
                    <div className="p-4 bg-slate-50/50 border border-slate-100 rounded-xl space-y-3 mb-3">
                      {formsActiveFilterCount > 0 && (
                        <div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-2">
                          <span className="text-xs text-slate-500 font-bold">{formsActiveFilterCount} {formsActiveFilterCount === 1 ? 'filter' : 'filters'} applied</span>
                          <Button variant="outline" size="sm" onClick={clearFormsFilters} className="h-7 rounded-lg bg-white border-slate-200 text-slate-600 hover:bg-slate-50 text-[10px] font-extrabold"><X className="h-3 w-3 mr-1" />Clear All</Button>
                        </div>
                      )}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Status</label>
                          <MultiSelectDropdown value={formsStatusFilter} onValueChange={values => { setFormsStatusFilter(values); setFormsPage(1); }} options={['Approved', 'Submitted', 'Needs Revision', 'In Progress', 'Draft']} placeholder="Select statuses" />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Secure</label>
                          <Select value={formsSecureFilter || 'all'} onValueChange={v => { setFormsSecureFilter(v === 'all' ? '' : v); setFormsPage(1); }}>
                            <SelectTrigger className="w-full h-9 rounded-xl border-slate-200 text-xs font-semibold bg-white"><SelectValue placeholder="All" /></SelectTrigger>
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
                  <div className="flex justify-end items-center gap-2 mb-3">
                    <label className="text-xs font-medium text-slate-500">Records per page</label>
                    <select value={formsPerPage} onChange={e => { setFormsPerPage(Number(e.target.value)); setFormsPage(1); }} className="text-xs border border-slate-200 rounded-lg px-2 py-1.5 bg-white text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#0F2D52]/30">
                      <option value={10}>10</option>
                      <option value={25}>25</option>
                      <option value={50}>50</option>
                    </select>
                  </div>

                  {displayedForms.length === 0 ? (
                    <div className="text-center py-12">
                      <FileText className="w-10 h-10 text-slate-200 mx-auto mb-3" />
                      <p className="text-slate-400 font-medium text-sm">No forms found.</p>
                    </div>
                  ) : formsView === 'card' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {paginatedForms.map(form => {
                        const status = normalizeFormStatus(form.status);
                        const isSecureRestricted = (form.isSecure ?? false) && !isSuperAdminOrOwner;
                        return (
                          <div key={form.id} className="border border-slate-100 rounded-xl p-4 bg-white hover:border-[#0F2D52]/30 hover:shadow-sm transition-all group">
                            <div className="flex items-start gap-3">
                              <div className="w-9 h-9 rounded-lg bg-blue-50 flex items-center justify-center flex-shrink-0 group-hover:bg-blue-100 transition-colors">
                                <FileText className="h-4 w-4 text-[#0F2D52]" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="font-semibold text-sm text-slate-800 truncate">{form.formTitle}</div>
                                <div className="flex items-center gap-2 mt-1 flex-wrap">
                                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${status === 'Approved' ? 'bg-emerald-50 text-emerald-700' : status === 'Submitted' || status === 'In Progress' ? 'bg-amber-50 text-amber-700' : status === 'Needs Revision' ? 'bg-red-100 text-red-800' : 'bg-slate-100 text-slate-600'}`}>
                                    {(status === 'Submitted' || status === 'In Progress') ? 'Pending Approval' : status}
                                  </span>
                                  <button disabled={!isSuperAdminOrOwner} onClick={() => isSuperAdminOrOwner && setSecuringForm({ id: form.id!, name: form.formTitle, currentIsSecure: form.isSecure ?? false, targetValue: !(form.isSecure ?? false) })} className={isSuperAdminOrOwner ? 'cursor-pointer' : 'cursor-default'}>
                                    {form.isSecure
                                      ? <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold rounded bg-amber-100 text-amber-700"><ShieldCheck className="h-3 w-3" />Secure</span>
                                      : <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold rounded bg-slate-100 text-slate-500"><Shield className="h-3 w-3" />Not Secure</span>
                                    }
                                  </button>
                                  {form.dueDate && <span className="text-[10px] text-slate-400">Due {new Date(form.dueDate + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })}</span>}
                                </div>
                                {form.approvedFormName && status === 'Approved' && <div className="text-[10px] text-slate-400 mt-0.5 truncate">{form.approvedFormName}</div>}
                              </div>
                              <div className="flex gap-1 flex-shrink-0">
                                {status === 'Approved' && form.recentPdfLink && (
                                  <Button variant="outline" size="icon" className={`h-7 w-7 text-[#0F2D52] border-slate-200 hover:bg-slate-50 rounded-lg${isSecureRestricted ? ' opacity-40 cursor-not-allowed' : ''}`} onClick={() => handleDownloadForm(form)} disabled={isSecureRestricted} title={isSecureRestricted ? 'Restricted — confidential form' : 'Download'}>
                                    <Download className="h-3.5 w-3.5" />
                                  </Button>
                                )}
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild disabled={isSecureRestricted}>
                                    <Button variant="outline" size="icon" className={`h-7 w-7 text-slate-500 border-slate-200 hover:bg-slate-50 rounded-lg${isSecureRestricted ? ' opacity-40 cursor-not-allowed' : ''}`}><MoreHorizontal className="h-3.5 w-3.5" /></Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end" className="bg-white rounded-xl border border-slate-100 shadow-xl w-44 py-1">
                                    {status !== 'Approved' && <Link to={`/${schoolSlug || 'goddard'}/admin/forms/view/${form.formId}`} state={{ form, employeeId: employee.id, employeeName: empName, returnPath: `/${schoolSlug || 'goddard'}/admin/teachers/${employee.id}`, recentEditLink: form.recentEditLink, filloutFormId: form.filloutFormId, employeeFormAssignmentId: form.id, schoolId: form.schoolId, isEmployeeForm: true }}><button className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2"><Eye className="h-3.5 w-3.5" /> View Form</button></Link>}
                                    {status === 'Approved' && isAdminOrSuperAdmin && <button className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2" onClick={() => setEditingFormMeta({ form })}><Pencil className="h-3.5 w-3.5" /> Rename Form</button>}
                                    {isAdminOrSuperAdmin && <button className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2" onClick={() => { setSelectedFormForUpload({ form, employeeName: empName }); setIsManualUploadOpen(true); }}><Upload className="h-3.5 w-3.5" /> {status === 'Approved' ? 'Replace PDF' : 'Upload PDF'}</button>}
                                    {status === 'Submitted' && isAdminOrSuperAdmin && <><button className="w-full text-left px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 flex items-center gap-2" onClick={() => setApprovingForm({ form })}><CheckCircle className="h-3.5 w-3.5" /> Approve</button><button className="w-full text-left px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 flex items-center gap-2" onClick={() => { setRejectNotes(''); setRejectingForm({ form }); }}><AlertCircle className="h-3.5 w-3.5" /> Reject</button></>}
                                    {status === 'Approved' && isAdminOrSuperAdmin && <button className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2" onClick={() => { setRevokeTargetStatus('in_progress'); setRevokeFormData({ form }); setIsRevokeDialogOpen(true); }}><Shield className="h-3.5 w-3.5" /> Change Status</button>}
                                    {isAdminOrSuperAdmin && <><DropdownMenuSeparator /><button className="w-full text-left px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2" onClick={() => setAssignmentToRevoke({ id: form.id!, name: form.formTitle, type: 'form' })}><Trash2 className="h-3.5 w-3.5" /> Remove</button></>}
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-slate-100">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-100">
                            <th className="text-left text-xs font-bold text-slate-500 px-4 py-3">Form Name</th>
                            <th className="text-left text-xs font-bold text-slate-500 px-4 py-3">Status</th>
                            <th className="text-left text-xs font-bold text-slate-500 px-4 py-3">Secure</th>
                            <th className="text-left text-xs font-bold text-slate-500 px-4 py-3 whitespace-nowrap">Due Date</th>
                            <th className="text-right text-xs font-bold text-slate-500 px-4 py-3">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                          {paginatedForms.map(form => {
                            const status = normalizeFormStatus(form.status);
                            const isSecureRestricted = (form.isSecure ?? false) && !isSuperAdminOrOwner;
                            return (
                              <tr key={form.id} className="hover:bg-slate-50/50 transition-colors">
                                <td className="px-4 py-3">
                                  <div className="flex items-center gap-2">
                                    <FileText className="h-4 w-4 text-[#0F2D52] flex-shrink-0" />
                                    <div className="min-w-0">
                                      <div className="font-semibold text-slate-800 text-sm truncate max-w-[220px]">{form.formTitle}</div>
                                      {status === 'Approved' && form.approvedFormName && (
                                        <div className="text-[10px] text-slate-400 truncate max-w-[220px]">{form.approvedFormName}</div>
                                      )}
                                    </div>
                                  </div>
                                </td>
                                <td className="px-4 py-3 whitespace-nowrap">
                                  <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${status === 'Approved' ? 'bg-emerald-50 text-emerald-700' : status === 'Submitted' || status === 'In Progress' ? 'bg-amber-50 text-amber-700' : status === 'Needs Revision' ? 'bg-red-100 text-red-800' : 'bg-slate-100 text-slate-600'}`}>
                                    {(status === 'Submitted' || status === 'In Progress') ? 'Pending Approval' : status}
                                  </span>
                                </td>
                                <td className="px-4 py-3">
                                  <button disabled={!isSuperAdminOrOwner} onClick={() => isSuperAdminOrOwner && setSecuringForm({ id: form.id!, name: form.formTitle, currentIsSecure: form.isSecure ?? false, targetValue: !(form.isSecure ?? false) })} className={isSuperAdminOrOwner ? 'cursor-pointer' : 'cursor-default'}>
                                    {form.isSecure
                                      ? <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold rounded bg-amber-100 text-amber-700"><ShieldCheck className="h-3 w-3" />Secure</span>
                                      : <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold rounded bg-slate-100 text-slate-500"><Shield className="h-3 w-3" />Not Secure</span>
                                    }
                                  </button>
                                </td>
                                <td className="px-4 py-3 text-xs text-slate-500 font-medium whitespace-nowrap">
                                  {form.dueDate ? new Date(form.dueDate + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }) : '—'}
                                </td>
                                <td className="px-4 py-3">
                                  <div className="flex items-center gap-1 justify-end">
                                    {status === 'Approved' && form.recentPdfLink && (
                                      <>
                                        <Button variant="outline" size="icon" className={`h-7 w-7 text-[#0F2D52] border-slate-200 hover:bg-slate-50 rounded-lg${isSecureRestricted ? ' opacity-40 cursor-not-allowed' : ''}`} onClick={() => handleDownloadForm(form)} disabled={loadingAction?.formId === form.id || isSecureRestricted} title={isSecureRestricted ? 'Restricted — confidential form' : 'Download'}>
                                          {loadingAction?.formId === form.id && loadingAction?.action === 'download' ? <span className="animate-spin h-3 w-3 border-2 border-[#0F2D52] border-t-transparent rounded-full" /> : <Download className="h-3.5 w-3.5" />}
                                        </Button>
                                        <Button variant="outline" size="icon" className={`h-7 w-7 text-slate-600 border-slate-200 hover:bg-slate-50 rounded-lg${isSecureRestricted ? ' opacity-40 cursor-not-allowed' : ''}`} onClick={() => handlePrintForm(form)} disabled={isSecureRestricted} title={isSecureRestricted ? 'Restricted — confidential form' : 'Print'}><Printer className="h-3.5 w-3.5" /></Button>
                                      </>
                                    )}
                                    <DropdownMenu>
                                      <DropdownMenuTrigger asChild disabled={isSecureRestricted}>
                                        <Button variant="outline" size="icon" className={`h-7 w-7 text-slate-500 border-slate-200 hover:bg-slate-50 rounded-lg${isSecureRestricted ? ' opacity-40 cursor-not-allowed' : ''}`} title="More"><MoreHorizontal className="h-3.5 w-3.5" /></Button>
                                      </DropdownMenuTrigger>
                                      <DropdownMenuContent align="end" className="bg-white rounded-xl border border-slate-100 shadow-xl w-44 py-1">
                                        {status !== 'Approved' && <Link to={`/${schoolSlug || 'goddard'}/admin/forms/view/${form.formId}`} state={{ form, employeeId: employee.id, employeeName: empName, returnPath: `/${schoolSlug || 'goddard'}/admin/teachers/${employee.id}`, recentEditLink: form.recentEditLink, filloutFormId: form.filloutFormId, employeeFormAssignmentId: form.id, schoolId: form.schoolId, isEmployeeForm: true }}><button className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2"><Eye className="h-3.5 w-3.5" /> View Form</button></Link>}
                                        {status === 'Approved' && isAdminOrSuperAdmin && <button className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2" onClick={() => setEditingFormMeta({ form })}><Pencil className="h-3.5 w-3.5" /> Rename Form</button>}
                                        {isAdminOrSuperAdmin && <button className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2" onClick={() => { setSelectedFormForUpload({ form, employeeName: empName }); setIsManualUploadOpen(true); }}><Upload className="h-3.5 w-3.5" /> {status === 'Approved' ? 'Replace PDF' : 'Upload PDF'}</button>}
                                        {status === 'Submitted' && isAdminOrSuperAdmin && <><button className="w-full text-left px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 flex items-center gap-2" onClick={() => setApprovingForm({ form })}><CheckCircle className="h-3.5 w-3.5" /> Approve</button><button className="w-full text-left px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 flex items-center gap-2" onClick={() => { setRejectNotes(''); setRejectingForm({ form }); }}><AlertCircle className="h-3.5 w-3.5" /> Reject</button></>}
                                        {status === 'Approved' && isAdminOrSuperAdmin && <button className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2" onClick={() => { setRevokeTargetStatus('in_progress'); setRevokeFormData({ form }); setIsRevokeDialogOpen(true); }}><Shield className="h-3.5 w-3.5" /> Change Status</button>}
                                        {isAdminOrSuperAdmin && <><DropdownMenuSeparator /><button className="w-full text-left px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2" onClick={() => setAssignmentToRevoke({ id: form.id!, name: form.formTitle, type: 'form' })}><Trash2 className="h-3.5 w-3.5" /> Remove</button></>}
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
                  )}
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
              )}
            </TabsContent>

            {/* ── DOCUMENTS TAB ── */}
            <TabsContent value="documents" className="p-5 m-0">
              {isLoadingDocuments ? (
                <div className="py-12 text-center">
                  <div className="animate-spin rounded-full border-b-2 border-[#0F2D52] mx-auto mb-3 h-8 w-8" />
                  <p className="text-slate-500 text-sm font-semibold">Loading documents...</p>
                </div>
              ) : (
                <>
                  <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center mb-2">
                    <div className="relative flex-1">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
                      <Input value={docsSearch} onChange={e => { setDocsSearch(e.target.value); setDocsPage(1); }} placeholder="Search documents..." className="pl-9 h-9 rounded-xl border-slate-200 text-sm" />
                    </div>
                    <Button variant="outline" onClick={() => setShowDocsFilters(prev => !prev)} className="h-9 rounded-xl bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 text-xs font-bold relative">
                      {showDocsFilters ? <><X className="h-3.5 w-3.5 sm:mr-1.5" /><span className="hidden sm:inline">Hide Filters</span></> : <><Filter className="h-3.5 w-3.5 sm:mr-1.5 text-slate-400" /><span className="hidden sm:inline">Filters</span></>}
                      {!showDocsFilters && docsActiveFilterCount > 0 && <span className="absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-600 text-[10px] font-extrabold text-white">{docsActiveFilterCount}</span>}
                    </Button>
                    <Select value={`${docsSortBy}:${docsSortOrder}`} onValueChange={v => { const [by, ord] = v.split(':'); setDocsSortBy(by); setDocsSortOrder(ord as 'asc' | 'desc'); }}>
                      <SelectTrigger className="w-full sm:w-[155px] h-9 text-xs font-semibold rounded-xl border-slate-200 bg-white"><SelectValue placeholder="Sort" /></SelectTrigger>
                      <SelectContent className="bg-white rounded-xl border border-slate-100 shadow-xl">
                        <SelectItem value="document_name:asc">Name A→Z</SelectItem>
                        <SelectItem value="document_name:desc">Name Z→A</SelectItem>
                        <SelectItem value="status:asc">Status</SelectItem>
                        <SelectItem value="document_expires_on:asc">Expiry (soonest)</SelectItem>
                        <SelectItem value="document_expires_on:desc">Expiry (latest)</SelectItem>
                      </SelectContent>
                    </Select>
                    <div className="flex gap-0.5 border border-slate-200 rounded-lg p-0.5 bg-white self-center flex-shrink-0">
                      <button className={`p-1.5 rounded-md transition-colors ${docsView === 'table' ? 'bg-slate-100 text-slate-700' : 'text-slate-400 hover:text-slate-600'}`} onClick={() => setDocsView('table')} title="Table view"><List className="h-3.5 w-3.5" /></button>
                      <button className={`p-1.5 rounded-md transition-colors ${docsView === 'card' ? 'bg-slate-100 text-slate-700' : 'text-slate-400 hover:text-slate-600'}`} onClick={() => setDocsView('card')} title="Card view"><LayoutGrid className="h-3.5 w-3.5" /></button>
                    </div>
                  </div>
                  {showDocsFilters && (
                    <div className="p-4 bg-slate-50/50 border border-slate-100 rounded-xl space-y-3 mb-3">
                      {docsActiveFilterCount > 0 && (
                        <div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-2">
                          <span className="text-xs text-slate-500 font-bold">{docsActiveFilterCount} {docsActiveFilterCount === 1 ? 'filter' : 'filters'} applied</span>
                          <Button variant="outline" size="sm" onClick={clearDocsFilters} className="h-7 rounded-lg bg-white border-slate-200 text-slate-600 hover:bg-slate-50 text-[10px] font-extrabold"><X className="h-3 w-3 mr-1" />Clear All</Button>
                        </div>
                      )}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Status</label>
                          <MultiSelectDropdown value={docsStatusFilter} onValueChange={values => { setDocsStatusFilter(values); setDocsPage(1); }} options={['pending', 'submitted', 'approved', 'rejected', 'manually_uploaded']} placeholder="Select statuses" />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Secure</label>
                          <Select value={docsSecureFilter || 'all'} onValueChange={v => { setDocsSecureFilter(v === 'all' ? '' : v); setDocsPage(1); }}>
                            <SelectTrigger className="w-full h-9 rounded-xl border-slate-200 text-xs font-semibold bg-white"><SelectValue placeholder="All" /></SelectTrigger>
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
                  <div className="flex justify-end items-center gap-2 mb-3">
                    <label className="text-xs font-medium text-slate-500">Records per page</label>
                    <select value={docsPerPage} onChange={e => { setDocsPerPage(Number(e.target.value)); setDocsPage(1); }} className="text-xs border border-slate-200 rounded-lg px-2 py-1.5 bg-white text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#0F2D52]/30">
                      <option value={10}>10</option>
                      <option value={25}>25</option>
                      <option value={50}>50</option>
                    </select>
                  </div>

                  {displayedDocs.length === 0 ? (
                    <div className="text-center py-12">
                      <FileText className="w-10 h-10 text-slate-200 mx-auto mb-3" />
                      <p className="text-slate-400 font-medium text-sm">No documents found.</p>
                    </div>
                  ) : docsView === 'card' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {paginatedDocs.map(doc => (
                        <div key={doc.id} className="border border-slate-100 rounded-xl p-4 bg-white hover:border-[#0F2D52]/30 hover:shadow-sm transition-all group">
                          <div className="flex items-start gap-3">
                            <div className="w-9 h-9 rounded-lg bg-indigo-50 flex items-center justify-center flex-shrink-0 group-hover:bg-indigo-100 transition-colors">
                              <FileText className="h-4 w-4 text-indigo-500" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="font-semibold text-sm text-slate-800 truncate">{doc.document_name}</div>
                              <div className="flex items-center gap-2 mt-1 flex-wrap">
                                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${doc.status === 'approved' ? 'bg-emerald-50 text-emerald-700' : doc.status === 'submitted' ? 'bg-amber-50 text-amber-700' : doc.status === 'rejected' ? 'bg-red-100 text-red-800' : doc.status === 'manually_uploaded' ? 'bg-indigo-50 text-indigo-700' : 'bg-slate-100 text-slate-600'}`}>
                                  {doc.status === 'submitted' ? 'Pending Approval' : doc.status === 'manually_uploaded' ? 'Uploaded' : doc.status.charAt(0).toUpperCase() + doc.status.slice(1)}
                                </span>
                                {doc.document_expires_on && <span className="text-[10px] text-slate-400">Exp {new Date(doc.document_expires_on + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })}</span>}
                                {isSuperAdminOrOwner ? (
                                  <button onClick={() => setSecuringDoc({ id: doc.id, name: doc.document_name, targetValue: !doc.is_secure })} className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold rounded cursor-pointer hover:opacity-80 ${doc.is_secure ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-500'}`}>
                                    <ShieldCheck className="h-3 w-3" />{doc.is_secure ? 'Secure' : 'Not Secure'}
                                  </button>
                                ) : (
                                  <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold rounded ${doc.is_secure ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-500'}`}>
                                    <ShieldCheck className="h-3 w-3" />{doc.is_secure ? 'Secure' : 'Not Secure'}
                                  </span>
                                )}
                              </div>
                              {doc.approved_form_name && <div className="text-[10px] text-slate-400 mt-0.5 truncate">{doc.approved_form_name}</div>}
                            </div>
                            <div className="flex gap-1 flex-shrink-0">
                              {doc.status === 'approved' && doc.latest_submission_id && (
                                <Button variant="outline" size="icon" className={`h-7 w-7 text-[#0F2D52] border-slate-200 hover:bg-slate-50 rounded-lg${(doc.is_secure && !isSuperAdminOrOwner) ? ' opacity-40 cursor-not-allowed' : ''}`} onClick={() => handleDocDownloadFile(doc)} disabled={doc.is_secure && !isSuperAdminOrOwner} title={(doc.is_secure && !isSuperAdminOrOwner) ? 'Restricted — confidential document' : 'Download'}>
                                  <Download className="h-3.5 w-3.5" />
                                </Button>
                              )}
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild disabled={doc.is_secure && !isSuperAdminOrOwner}>
                                  <Button variant="outline" size="icon" className={`h-7 w-7 text-slate-500 border-slate-200 hover:bg-slate-50 rounded-lg${(doc.is_secure && !isSuperAdminOrOwner) ? ' opacity-40 cursor-not-allowed' : ''}`}><MoreHorizontal className="h-3.5 w-3.5" /></Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="bg-white rounded-xl border border-slate-100 shadow-xl w-48 py-1">
                                  {doc.status === 'approved' && isAdminOrSuperAdmin && <button className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2" onClick={() => setDocEditingMeta({ doc })}><Pencil className="h-3.5 w-3.5" /> Rename Document</button>}
                                  {isAdminOrSuperAdmin && <button className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2" onClick={() => setDocUploading(doc)}><Upload className="h-3.5 w-3.5" /> {doc.status === 'approved' || doc.status === 'submitted' || doc.status === 'rejected' ? 'Re-upload' : 'Upload'}</button>}
                                  {doc.status === 'submitted' && isAdminOrSuperAdmin && <><button className="w-full text-left px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 flex items-center gap-2" onClick={() => setDocApproving({ doc })}><CheckCircle className="h-3.5 w-3.5" /> Approve</button><button className="w-full text-left px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 flex items-center gap-2" onClick={() => { setDocRejecting({ doc }); setDocRejectReason(''); }}><AlertCircle className="h-3.5 w-3.5" /> Reject</button></>}
                                  {doc.status === 'approved' && isAdminOrSuperAdmin && <button className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2" onClick={() => { setDocTargetStatus('pending'); setDocChangeStatusReason(''); setDocChangingStatus({ doc }); }}><Shield className="h-3.5 w-3.5" /> Change Status</button>}
                                  {isAdminOrSuperAdmin && <><DropdownMenuSeparator /><button className="w-full text-left px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2" onClick={() => setAssignmentToRevoke({ id: doc.id, name: doc.document_name, type: 'doc' })}><Trash2 className="h-3.5 w-3.5" /> Remove</button></>}
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-slate-100">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-100">
                            <th className="text-left text-xs font-bold text-slate-500 px-4 py-3">Document</th>
                            <th className="text-left text-xs font-bold text-slate-500 px-4 py-3">Status</th>
                            <th className="text-left text-xs font-bold text-slate-500 px-4 py-3 whitespace-nowrap">Expiry</th>
                            <th className="text-left text-xs font-bold text-slate-500 px-4 py-3">Secure</th>
                            <th className="text-right text-xs font-bold text-slate-500 px-4 py-3">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                          {paginatedDocs.map(doc => (
                            <tr key={doc.id} className="hover:bg-slate-50/50 transition-colors">
                              <td className="px-4 py-3">
                                <div className="font-semibold text-slate-800 text-sm truncate max-w-[200px]">{doc.document_name}</div>
                                {doc.approved_form_name && <div className="text-[10px] text-slate-400 truncate max-w-[200px]">{doc.approved_form_name}</div>}
                                {doc.due_date && doc.status !== 'approved' && <div className="text-[10px] text-slate-400">Due {new Date(doc.due_date).toLocaleDateString()}</div>}
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap">
                                <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${doc.status === 'approved' ? 'bg-emerald-50 text-emerald-700' : doc.status === 'submitted' ? 'bg-amber-50 text-amber-700' : doc.status === 'rejected' ? 'bg-red-100 text-red-800' : doc.status === 'manually_uploaded' ? 'bg-indigo-50 text-indigo-700' : 'bg-slate-100 text-slate-600'}`}>
                                  {doc.status === 'submitted' ? 'Pending Approval' : doc.status === 'manually_uploaded' ? 'Uploaded' : doc.status.charAt(0).toUpperCase() + doc.status.slice(1)}
                                </span>
                                {doc.reviewed_at && doc.status === 'approved' && (
                                  <div className="text-[10px] text-emerald-600 font-semibold mt-0.5">on {new Date(doc.reviewed_at).toLocaleDateString()}</div>
                                )}
                              </td>
                              <td className="px-4 py-3 text-xs text-slate-500 font-medium whitespace-nowrap">
                                {doc.document_expires_on ? new Date(doc.document_expires_on + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }) : '—'}
                              </td>
                              <td className="px-4 py-3">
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
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-1 justify-end">
                                  {doc.status === 'approved' && doc.latest_submission_id && (
                                    <>
                                      <Button variant="outline" size="icon" className={`h-7 w-7 text-[#0F2D52] border-slate-200 hover:bg-slate-50 rounded-lg${(doc.is_secure && !isSuperAdminOrOwner) ? ' opacity-40 cursor-not-allowed' : ''}`} onClick={() => handleDocDownloadFile(doc)} disabled={docLoadingAction?.docId === doc.id || (doc.is_secure && !isSuperAdminOrOwner)} title={(doc.is_secure && !isSuperAdminOrOwner) ? 'Restricted — confidential document' : 'Download'}>
                                        {docLoadingAction?.docId === doc.id && docLoadingAction.action === 'download' ? <span className="animate-spin h-3 w-3 border-2 border-[#0F2D52] border-t-transparent rounded-full" /> : <Download className="h-3.5 w-3.5" />}
                                      </Button>
                                      <Button variant="outline" size="icon" className={`h-7 w-7 text-slate-600 border-slate-200 hover:bg-slate-50 rounded-lg${(doc.is_secure && !isSuperAdminOrOwner) ? ' opacity-40 cursor-not-allowed' : ''}`} onClick={() => handleDocPrint(doc)} disabled={doc.is_secure && !isSuperAdminOrOwner} title={(doc.is_secure && !isSuperAdminOrOwner) ? 'Restricted — confidential document' : 'Print'}><Printer className="h-3.5 w-3.5" /></Button>
                                    </>
                                  )}
                                  <DropdownMenu>
                                    <DropdownMenuTrigger asChild disabled={doc.is_secure && !isSuperAdminOrOwner}>
                                      <Button variant="outline" size="icon" className={`h-7 w-7 text-slate-500 border-slate-200 hover:bg-slate-50 rounded-lg${(doc.is_secure && !isSuperAdminOrOwner) ? ' opacity-40 cursor-not-allowed' : ''}`} title="More"><MoreHorizontal className="h-3.5 w-3.5" /></Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end" className="bg-white rounded-xl border border-slate-100 shadow-xl w-48 py-1">
                                      {doc.status === 'approved' && isAdminOrSuperAdmin && <button className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2" onClick={() => setDocEditingMeta({ doc })}><Pencil className="h-3.5 w-3.5" /> Rename Document</button>}
                                      {isAdminOrSuperAdmin && <button className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2" disabled={isUploadingDoc && docUploading?.id === doc.id} onClick={() => setDocUploading(doc)}><Upload className="h-3.5 w-3.5" /> {(doc.status === 'approved' || doc.status === 'submitted' || doc.status === 'rejected') ? 'Re-upload' : 'Upload'}</button>}
                                      {doc.status === 'submitted' && isAdminOrSuperAdmin && <><button className="w-full text-left px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 flex items-center gap-2" onClick={() => setDocApproving({ doc })}><CheckCircle className="h-3.5 w-3.5" /> Approve</button><button className="w-full text-left px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 flex items-center gap-2" onClick={() => { setDocRejecting({ doc }); setDocRejectReason(''); }}><AlertCircle className="h-3.5 w-3.5" /> Reject</button></>}
                                      {doc.status === 'approved' && isAdminOrSuperAdmin && <button className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2" onClick={() => { setDocTargetStatus('pending'); setDocChangeStatusReason(''); setDocChangingStatus({ doc }); }}><Shield className="h-3.5 w-3.5" /> Change Status</button>}
                                      {isAdminOrSuperAdmin && <><DropdownMenuSeparator /><button className="w-full text-left px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2" onClick={() => setAssignmentToRevoke({ id: doc.id, name: doc.document_name, type: 'doc' })}><Trash2 className="h-3.5 w-3.5" /> Remove</button></>}
                                    </DropdownMenuContent>
                                  </DropdownMenu>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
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
              )}
            </TabsContent>

            {/* ── OFFER LETTER TAB ── */}
            {offerLetterEnabled && (
              <TabsContent value="offer-letter" className="p-5 m-0">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-sm font-bold text-slate-900">Offer Letter</h4>
                  {offerLetter && (
                    <span className={`inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                      offerLetter.status === 'draft' ? 'bg-slate-100 text-slate-600 border-slate-200' :
                      (offerLetter.status === 'offer_sent' || offerLetter.status === 'viewed') ? 'bg-amber-50 text-amber-700 border-amber-200' :
                      (offerLetter.status === 'employee_signed' || offerLetter.status === 'offer_accepted') ? 'bg-blue-50 text-blue-700 border-blue-200' :
                      (offerLetter.status === 'approved' || offerLetter.status === 'active') ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                      'bg-red-50 text-red-700 border-red-200'
                    }`}>
                      {offerLetter.status === 'draft' ? 'Draft' :
                       offerLetter.status === 'offer_sent' ? 'Offer Sent' :
                       offerLetter.status === 'viewed' ? 'Viewed' :
                       offerLetter.status === 'employee_signed' ? 'Awaiting Approval' :
                       offerLetter.status === 'offer_accepted' ? 'Awaiting Approval' :
                       (offerLetter.status === 'approved' || offerLetter.status === 'active') ? 'Active' : 'Rejected'}
                    </span>
                  )}
                </div>
                <input
                  ref={offerPdfInputRef}
                  type="file"
                  accept=".pdf"
                  className="hidden"
                  onChange={e => { const f = e.target.files?.[0]; if (f) handleUploadOfferPdf(f); }}
                />
                {!offerLetter ? (
                  <div className="flex flex-col items-center justify-center py-8 text-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center">
                      <svg className="w-5 h-5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-slate-700">No offer letter on file</p>
                      <p className="text-xs text-slate-400 mt-0.5">Create an offer letter or upload a signed PDF directly.</p>
                    </div>
                    {isAdminOrSuperAdmin && (
                      <div className="flex gap-2 mt-1">
                        <Button size="sm" variant="outline" onClick={() => offerPdfInputRef.current?.click()} disabled={isUploadingOfferPdf} className="h-7 rounded-lg text-xs px-3">
                          {isUploadingOfferPdf ? 'Uploading…' : 'Upload PDF'}
                        </Button>
                        <Button size="sm" onClick={() => setIsCreatingOffer(true)} className="h-7 rounded-lg bg-[#0F2D52] hover:bg-[#1c477c] text-white text-xs px-3">
                          Create Offer Letter
                        </Button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* STATUS */}
                    <div>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Status</p>
                      <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                        <div className="flex items-start gap-3">
                          <div className={`w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center ${
                            (offerLetter.status === 'approved' || offerLetter.status === 'active') ? 'bg-emerald-100' :
                            offerLetter.status === 'rejected' ? 'bg-red-100' :
                            (offerLetter.status === 'offer_accepted' || offerLetter.status === 'employee_signed') ? 'bg-blue-100' :
                            (offerLetter.status === 'offer_sent' || offerLetter.status === 'viewed') ? 'bg-amber-100' :
                            'bg-slate-200'
                          }`}>
                            {(offerLetter.status === 'approved' || offerLetter.status === 'active') && (
                              <svg className="w-4 h-4 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" /></svg>
                            )}
                            {offerLetter.status === 'rejected' && (
                              <svg className="w-4 h-4 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
                            )}
                            {(offerLetter.status === 'offer_accepted' || offerLetter.status === 'employee_signed') && (
                              <svg className="w-4 h-4 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" /></svg>
                            )}
                            {(offerLetter.status === 'offer_sent' || offerLetter.status === 'viewed') && (
                              <svg className="w-4 h-4 text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 12 3.269 3.125A59.769 59.769 0 0 1 21.485 12 59.768 59.768 0 0 1 3.27 20.875L5.999 12Zm0 0h7.5" /></svg>
                            )}
                            {offerLetter.status === 'draft' && (
                              <svg className="w-4 h-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125" /></svg>
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-slate-800">
                              {(offerLetter.status === 'approved' || offerLetter.status === 'active') ? 'Offer Letter Active' :
                               offerLetter.status === 'rejected' ? 'Offer Rejected' :
                               (offerLetter.status === 'offer_accepted' || offerLetter.status === 'employee_signed') ? 'Awaiting Approval' :
                               offerLetter.status === 'viewed' ? 'Viewed by Employee' :
                               offerLetter.status === 'offer_sent' ? 'Offer Sent' : 'Draft'}
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {(offerLetter.status === 'approved' || offerLetter.status === 'active') ? 'The offer has been approved and is active.' :
                               offerLetter.status === 'rejected' ? 'The offer was rejected.' :
                               (offerLetter.status === 'offer_accepted' || offerLetter.status === 'employee_signed') ? 'Employee accepted. Review and approve or reject.' :
                               offerLetter.status === 'viewed' ? 'Employee has viewed the offer.' :
                               offerLetter.status === 'offer_sent' ? 'Waiting for the employee to respond.' : 'Not yet sent to the employee.'}
                            </p>
                          </div>
                        </div>
                        {isAdminOrSuperAdmin && (
                          <div className="flex gap-2 mt-3 pt-3 flex-wrap border-t border-slate-200">
                            {(offerLetter.status === 'draft' || offerLetter.status === 'offer_sent') && (
                              <Button size="sm" variant="outline" onClick={() => setOfferEditOpen(true)} className="h-7 rounded-lg text-xs px-3">Edit</Button>
                            )}
                            {offerLetter.status === 'draft' && (
                              <Button size="sm" onClick={() => setOfferSendConfirmOpen(true)} className="h-7 rounded-lg bg-[#0F2D52] hover:bg-[#1c477c] text-white text-xs px-3">Send</Button>
                            )}
                            {offerLetter.status === 'offer_sent' && (
                              <Button size="sm" variant="outline" onClick={async () => {
                                try { await OfferLetterService.resendOfferLetter(offerLetter.employeeId, schoolId); showToast('success', 'Offer letter resent'); }
                                catch (err: any) { showToast('error', err.message || 'Failed to resend'); }
                              }} className="h-7 rounded-lg text-xs px-3">Resend</Button>
                            )}
                            {offerLetter.status === 'offer_accepted' && (
                              <>
                                <Button size="sm" onClick={() => setOfferReviewDialog({ action: 'approve' })} className="h-7 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs px-3">Approve</Button>
                                <Button size="sm" variant="outline" onClick={() => { setOfferReviewDialog({ action: 'reject' }); setOfferRejectionReason(''); }} className="h-7 rounded-lg text-red-600 border-red-200 hover:bg-red-50 text-xs px-3">Reject</Button>
                              </>
                            )}
                            <Button size="sm" variant="outline" onClick={() => offerPdfInputRef.current?.click()} disabled={isUploadingOfferPdf} className="h-7 rounded-lg text-xs px-3">
                              {isUploadingOfferPdf ? 'Uploading…' : offerLetter.isManuallyUploaded ? 'Replace PDF' : 'Upload PDF'}
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* OFFER DETAILS */}
                    <div>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Offer Details</p>
                      <div className="rounded-xl border border-slate-100 divide-y divide-slate-100">
                        {[
                          ...(offerLetter.customFields
                            ? Object.entries(offerLetter.customFields).map(([key, value]) => {
                                const field = offerLetterFields?.find((f: any) => f.filloutParam === key);
                                return { label: field?.label ?? key, value: String(value) };
                              })
                            : []),
                          ...(offerLetter.sentAt
                            ? [{ label: 'Sent', value: new Date(offerLetter.sentAt).toLocaleDateString() }]
                            : []),
                        ].reduce<{ label: string; value: string }[][]>((acc, item, idx) => {
                          if (idx % 2 === 0) acc.push([item]);
                          else acc[acc.length - 1].push(item);
                          return acc;
                        }, []).map((pair, i) => (
                          <div key={i} className="grid grid-cols-2 divide-x divide-slate-100">
                            {pair.map(({ label, value }) => (
                              <div key={label} className="px-4 py-3">
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">{label}</p>
                                <p className="text-sm font-semibold text-slate-800 mt-0.5">{value}</p>
                              </div>
                            ))}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* SIGNED PDF — only shown when a PDF has been uploaded */}
                    {isAdminOrSuperAdmin && offerLetter.isManuallyUploaded && (
                      <div>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Signed PDF</p>
                        <div className="rounded-xl border border-slate-100 px-4 py-3 flex items-center justify-between gap-3">
                          <p className="text-sm text-slate-500">Signed copy uploaded</p>
                          <div className="flex gap-1.5 flex-shrink-0">
                            <Button size="sm" variant="outline" onClick={handleViewOfferPdf} className="h-7 rounded-lg text-xs px-3">View</Button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </TabsContent>
            )}
          </div>
        </Tabs>

        {/* Offer Letter Dialogs */}
        {offerLetterEnabled && employeeId && (
          <>
            <CreateOfferLetterDialog
              open={isCreatingOffer || offerEditOpen}
              onOpenChange={v => { if (!v) { setIsCreatingOffer(false); setOfferEditOpen(false); } }}
              employeeId={employeeId}
              schoolId={schoolId}
              schoolFormId={userData?.schoolData?.offerLetterFilloutFormId}
              offerLetterFields={offerLetterFields}
              prefill={{ firstName: employee?.firstName, lastName: employee?.lastName, email: employee?.email, address: employee?.address ?? undefined }}
              existingOffer={offerEditOpen ? offerLetter : null}
              onSaved={saved => { setOfferLetter(saved); setIsCreatingOffer(false); setOfferEditOpen(false); if (saved.profilePicUrl != null) setEmployee(prev => prev ? { ...prev, profilePicUrl: saved.profilePicUrl } : prev); }}
            />

            <Dialog open={offerSendConfirmOpen} onOpenChange={v => { if (!v) setOfferSendConfirmOpen(false); }}>
              <DialogContent className="w-[95vw] max-w-sm rounded-2xl bg-white p-6">
                <DialogTitle className="text-base font-bold text-slate-900 mb-2">Send Offer Letter</DialogTitle>
                <p className="text-xs text-slate-500 mb-4">Send the offer letter to <strong>{empName}</strong>?</p>
                <div className="flex gap-2 justify-end">
                  <Button variant="outline" onClick={() => setOfferSendConfirmOpen(false)} disabled={isSendingOffer} className="rounded-xl text-xs h-8">Cancel</Button>
                  <Button disabled={isSendingOffer} onClick={async () => {
                    setIsSendingOffer(true);
                    try { const sent = await OfferLetterService.sendOfferLetter(employeeId, schoolId); setOfferLetter(sent); setOfferSendConfirmOpen(false); showToast('success', 'Offer letter sent'); }
                    catch (err: any) { showToast('error', err.message || 'Failed to send'); }
                    finally { setIsSendingOffer(false); }
                  }} className="rounded-xl bg-[#0F2D52] hover:bg-[#1c477c] text-white text-xs h-8 px-4">
                    {isSendingOffer ? 'Sending…' : 'Send'}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>

            <Dialog open={!!offerReviewDialog} onOpenChange={v => { if (!v) { setOfferReviewDialog(null); setOfferRejectionReason(''); } }}>
              <DialogContent className="w-[95vw] max-w-sm rounded-2xl bg-white p-6">
                <DialogTitle className="text-base font-bold text-slate-900 mb-2">
                  {offerReviewDialog?.action === 'approve' ? 'Approve Offer Letter' : 'Reject Offer Letter'}
                </DialogTitle>
                <p className="text-xs text-slate-500 mb-3">
                  {offerReviewDialog?.action === 'approve' ? `Approving will activate ${empName}'s account.` : 'Rejecting will notify the employee.'}
                </p>
                {offerReviewDialog?.action === 'reject' && (
                  <textarea value={offerRejectionReason} onChange={e => setOfferRejectionReason(e.target.value)} placeholder="Optional rejection reason" rows={3}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm mb-3 focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/20 resize-none" />
                )}
                <div className="flex gap-2 justify-end">
                  <Button variant="outline" onClick={() => { setOfferReviewDialog(null); setOfferRejectionReason(''); }} disabled={isProcessingOfferReview} className="rounded-xl text-xs h-8">Cancel</Button>
                  <Button disabled={isProcessingOfferReview} onClick={async () => {
                    if (!offerReviewDialog) return;
                    setIsProcessingOfferReview(true);
                    try {
                      await OfferLetterService.adminReviewOffer(employeeId, schoolId, { approved: offerReviewDialog.action === 'approve', rejectionReason: offerRejectionReason.trim() || undefined });
                      showToast('success', offerReviewDialog.action === 'approve' ? 'Offer approved — employee activated' : 'Offer rejected');
                      setOfferReviewDialog(null); setOfferRejectionReason(''); setRefreshKey(k => k + 1);
                    } catch (err: any) { showToast('error', err.message || 'Failed'); }
                    finally { setIsProcessingOfferReview(false); }
                  }} className={`rounded-xl text-white text-xs h-8 px-4 ${offerReviewDialog?.action === 'approve' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-red-600 hover:bg-red-700'}`}>
                    {isProcessingOfferReview ? 'Processing…' : offerReviewDialog?.action === 'approve' ? 'Approve & Activate' : 'Reject'}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </>
        )}

        {/* Manual Upload Modal */}
        {selectedFormForUpload && (
          <ManualUploadModal
            isOpen={isManualUploadOpen}
            onClose={() => { setIsManualUploadOpen(false); setSelectedFormForUpload(null); }}
            onSuccess={() => { setIsManualUploadOpen(false); setSelectedFormForUpload(null); setRefreshKey(k => k + 1); }}
            assignmentId={selectedFormForUpload.form.id!}
            schoolId={selectedFormForUpload.form.schoolId || schoolId}
            studentName={selectedFormForUpload.employeeName}
            uploadedBy={userData?.email || 'Admin'}
            formType="employee"
            formTemplateName={selectedFormForUpload.form.formTitle}
            isEditable={isAdminOrSuperAdmin}
          />
        )}

        {/* Form: Approve Modal */}
        {approvingForm && (
          <ApproveFormModal
            open={true}
            onClose={() => setApprovingForm(null)}
            onConfirm={handleFormApproveConfirm}
            isEmployee={true}
            formTemplateName={approvingForm.form.formTitle}
            personName={empName}
            isEditable={true}
            isSubmitting={isApprovingForm}
            initialFormName={approvingForm.form.approvedFormName || undefined}
          />
        )}

        {/* Form: Reject Dialog */}
        <Dialog open={!!rejectingForm} onOpenChange={open => { if (!open && !isRejectingForm) { setRejectingForm(null); setRejectNotes(''); } }}>
          <DialogContent className="w-[95vw] max-w-sm sm:max-w-md rounded-2xl border border-slate-100 bg-white overflow-hidden shadow-2xl p-0 gap-0">
            <div className="flex-shrink-0 px-6 py-4 border-b bg-slate-50/50">
              <DialogTitle className="text-lg font-bold text-slate-900">Reject Form</DialogTitle>
            </div>
            <div className="px-6 py-4 space-y-3">
              <p className="text-sm font-semibold text-slate-600">{rejectingForm?.form.formTitle}</p>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">Reason <span className="text-red-500">*</span></label>
              <Textarea placeholder="Provide a reason for rejection..." value={rejectNotes} onChange={e => setRejectNotes(e.target.value)} className="h-24 rounded-xl border-slate-200 text-sm" />
            </div>
            <div className="px-6 py-4 border-t bg-slate-50/20 flex gap-3 justify-end">
              <Button variant="outline" className="h-10 rounded-xl text-xs font-bold border-slate-200" onClick={() => { setRejectingForm(null); setRejectNotes(''); }} disabled={isRejectingForm}>Cancel</Button>
              <Button onClick={handleFormRejectConfirm} className="h-10 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white" disabled={isRejectingForm || !rejectNotes.trim()}>
                {isRejectingForm ? 'Rejecting...' : 'Reject'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Form: Rename Modal */}
        {editingFormMeta && (
          <ApproveFormModal
            open={true}
            onClose={() => setEditingFormMeta(null)}
            onConfirm={handleFormMetadataSave}
            isEmployee={true}
            formTemplateName={editingFormMeta.form.formTitle}
            personName={empName}
            isEditable={true}
            isSubmitting={isSavingFormMeta}
            initialFormName={editingFormMeta.form.approvedFormName || undefined}
            title="Rename Form"
            confirmLabel="Save Changes"
          />
        )}

        {/* Form: Change Status Dialog */}
        <Dialog open={isRevokeDialogOpen} onOpenChange={setIsRevokeDialogOpen}>
          <DialogContent className="w-[95vw] max-w-sm sm:max-w-md rounded-2xl border border-slate-100 bg-white overflow-hidden shadow-2xl p-0 gap-0">
            <div className="flex-shrink-0 px-6 py-4 border-b bg-slate-50/50">
              <DialogTitle className="text-lg font-bold text-slate-900">Change Form Status</DialogTitle>
            </div>
            <div className="flex-shrink-0 px-6 py-4 space-y-4">
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">New Status</label>
                <Select value={revokeTargetStatus} onValueChange={v => setRevokeTargetStatus(v as 'in_progress' | 'rejected')}>
                  <SelectTrigger className="h-10 rounded-xl border-slate-200 text-sm focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] bg-white"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="in_progress">Send Back for Revision</SelectItem>
                    <SelectItem value="rejected">Reject</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Reason <span className="text-red-500">*</span></label>
                <Textarea
                  placeholder={revokeTargetStatus === 'rejected' ? 'Provide a reason for rejecting this form...' : 'Provide a reason for sending back for revision...'}
                  value={revokeNotes} onChange={e => setRevokeNotes(e.target.value)}
                  className="h-24 rounded-xl border-slate-200 text-sm focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52]"
                />
              </div>
            </div>
            <div className="flex-shrink-0 px-6 py-4 border-t bg-slate-50/20 flex gap-3 justify-end">
              <Button variant="outline" className="h-10 border-slate-200 hover:bg-slate-50 rounded-xl text-xs font-bold text-slate-600 px-4"
                onClick={() => { setIsRevokeDialogOpen(false); setRevokeNotes(''); setRevokeFormData(null); setRevokeTargetStatus('in_progress'); }}
                disabled={isRevoking}>Cancel</Button>
              <Button onClick={handleRevoke} className="h-10 rounded-xl text-xs font-bold px-4 bg-[#0F2D52] hover:bg-[#1E4B83] text-white" disabled={isRevoking || !revokeNotes.trim()}>
                {isRevoking ? <span className="flex items-center"><span className="animate-spin h-4 w-4 mr-1 border-2 border-white border-t-transparent rounded-full" />{revokeTargetStatus === 'rejected' ? 'Rejecting...' : 'Sending...'}</span> : revokeTargetStatus === 'rejected' ? 'Reject' : 'Send Back'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Doc: Approve Modal */}
        {docApproving && (
          <ApproveFormModal
            open={true}
            onClose={() => setDocApproving(null)}
            onConfirm={handleDocApproveConfirm}
            isEmployee={true}
            formTemplateName={docApproving.doc.document_name}
            personName={empName}
            isEditable={true}
            isSubmitting={isApprovingDoc}
            initialFormName={docApproving.doc.approved_form_name || undefined}
          />
        )}

        <UploadDocumentModal
          open={!!docUploading}
          onClose={() => setDocUploading(null)}
          onConfirm={handleDocUploadWithApproval}
          isStudent={false}
          documentName={docUploading?.document_name || ''}
          personName={empName}
          uploaderEmail={userData?.email}
          isSubmitting={isUploadingDoc}
          validityPeriodValue={docUploading?.validity_period_value}
          validityPeriodUnit={docUploading?.validity_period_unit}
        />

        {/* Doc: Reject Dialog */}
        <Dialog open={!!docRejecting} onOpenChange={open => { if (!open && !isRejectingDoc) { setDocRejecting(null); setDocRejectReason(''); } }}>
          <DialogContent className="w-[95vw] max-w-sm sm:max-w-md rounded-2xl border border-slate-100 bg-white overflow-hidden shadow-2xl p-0 gap-0">
            <div className="flex-shrink-0 px-6 py-4 border-b bg-slate-50/50">
              <DialogTitle className="text-lg font-bold text-slate-900">Reject Document</DialogTitle>
            </div>
            <div className="px-6 py-4 space-y-3">
              <p className="text-sm text-slate-600 font-semibold">{docRejecting?.doc.document_name}</p>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">Reason <span className="text-red-500">*</span></label>
              <Textarea placeholder="Provide a reason for rejection..." value={docRejectReason} onChange={e => setDocRejectReason(e.target.value)} className="h-24 rounded-xl border-slate-200 text-sm" />
            </div>
            <div className="px-6 py-4 border-t bg-slate-50/20 flex gap-3 justify-end">
              <Button variant="outline" className="h-10 rounded-xl text-xs font-bold border-slate-200" onClick={() => { setDocRejecting(null); setDocRejectReason(''); }} disabled={isRejectingDoc}>Cancel</Button>
              <Button onClick={handleDocRejectConfirm} className="h-10 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white" disabled={isRejectingDoc || !docRejectReason.trim()}>
                {isRejectingDoc ? 'Rejecting...' : 'Reject'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Doc: Rename Modal */}
        {docEditingMeta && (
          <ApproveFormModal
            open={true}
            onClose={() => setDocEditingMeta(null)}
            onConfirm={handleDocMetadataSave}
            isEmployee={true}
            formTemplateName={docEditingMeta.doc.document_name}
            personName={empName}
            isEditable={true}
            isSubmitting={isSavingDocMeta}
            initialFormName={docEditingMeta.doc.approved_form_name || undefined}
            title="Rename Document"
            confirmLabel="Save Changes"
          />
        )}

        {/* Doc: Change Status Dialog */}
        <Dialog open={!!docChangingStatus} onOpenChange={open => { if (!open && !isChangingDocStatus) { setDocChangingStatus(null); setDocChangeStatusReason(''); } }}>
          <DialogContent className="w-[95vw] max-w-sm sm:max-w-md rounded-2xl border border-slate-100 bg-white overflow-hidden shadow-2xl p-0 gap-0">
            <div className="flex-shrink-0 px-6 py-4 border-b bg-slate-50/50">
              <DialogTitle className="text-lg font-bold text-slate-900">Change Document Status</DialogTitle>
            </div>
            <div className="px-6 py-4 space-y-3">
              <p className="text-sm font-semibold text-slate-600">{docChangingStatus?.doc.document_name}</p>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">New Status</label>
              <Select value={docTargetStatus} onValueChange={v => setDocTargetStatus(v as 'pending' | 'rejected')}>
                <SelectTrigger className="h-10 rounded-xl border-slate-200 text-sm focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] bg-white"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="pending">Send Back (Pending)</SelectItem>
                  <SelectItem value="rejected">Reject</SelectItem>
                </SelectContent>
              </Select>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">Reason {docTargetStatus === 'rejected' && <span className="text-red-500">*</span>}</label>
              <Textarea value={docChangeStatusReason} onChange={e => setDocChangeStatusReason(e.target.value)} placeholder="Provide a reason..." className="h-20 rounded-xl border-slate-200 text-sm" />
            </div>
            <div className="px-6 py-4 border-t bg-slate-50/20 flex gap-3 justify-end">
              <Button variant="outline" className="h-10 rounded-xl text-xs font-bold border-slate-200" onClick={() => { setDocChangingStatus(null); setDocChangeStatusReason(''); }} disabled={isChangingDocStatus}>Cancel</Button>
              <Button onClick={handleDocChangeStatus} disabled={isChangingDocStatus || (docTargetStatus === 'rejected' && !docChangeStatusReason.trim())} className="h-10 rounded-xl text-xs font-bold bg-[#0F2D52] hover:bg-[#1E4B83] text-white">
                {isChangingDocStatus ? 'Updating...' : 'Confirm'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>

      </motion.div>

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
              <Button variant="outline" size="sm" className="rounded-xl" onClick={() => { setAssignmentToRevoke(null); setRevokeAssignmentReason(''); }} disabled={isRevokingAssignment}>Cancel</Button>
              <Button size="sm" className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white" onClick={handleRevokeAssignment} disabled={!revokeAssignmentReason.trim() || isRevokingAssignment}>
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
