import { createPortal } from 'react-dom';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Check, Eye, FileCheck2, Filter, Mail, MoreHorizontal, Pencil, Plus, RefreshCw, Search, Send, ShieldCheck, Upload, X } from 'lucide-react';
import { MultiSelectDropdown } from '../../components/ui/multi-select-dropdown';
import { SortDropdown, sortItems } from '../../components/ui/sort-dropdown';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../components/ui/dialog';
import { Input } from '../../components/ui/input';
import { Pagination } from '../../components/ui/pagination';
import { PageSizeSelector } from '../../components/ui/page-size-selector';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../components/ui/select';
import { usePageSize } from '../../hooks/usePageSize';
import { useUserContext } from '../../contexts/UserContext';
import { useToast } from '../../contexts/ToastContext';
import { createDocumentRequest, documentFileUrl, documentUploadIntent, completeDocumentUpload, sendDocumentReminders, fetchDocumentAssignments, fetchDocumentRecipients, fetchDocumentRequests, fetchRecipientsForRequest, publishDocumentRequest, reviewDocument, updateDocumentRequest, assignDocumentRecipients, setDocumentExpiry, bulkReviewDocumentAssignments, bulkDeleteDocumentAssignments, updateDocumentAssignmentSecureSelf, type DocumentAssignment, type DocumentRecipient, type DocumentRequest } from '../../services/api/documentRequests';
import { Checkbox } from '../../components/ui/checkbox';
import { BulkActionBar } from '../../components/ui/BulkActionBar';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '../../components/ui/dropdown-menu';
import { ApproveFormModal } from '../../components/admin/ApproveFormModal';
import { UploadDocumentModal } from '../../components/admin/UploadDocumentModal';

type Props = { audience:'student'|'employee'; mode:'manage'|'due'|'review' };
const label = (audience:Props['audience']) => audience === 'student' ? 'Student' : 'Staff';
function getPresetAcademicYears(): string[] {
  const y = new Date().getFullYear();
  return [`${y-3}-${y-2}`, `${y-2}-${y-1}`, `${y-1}-${y}`, `${y}-${y+1}`];
}
const YEAR_RE = /^(\d{4})-(\d{4})$/;
function isValidCustomYear(val: string): boolean {
  const m = val.match(YEAR_RE);
  return !!m && parseInt(m[2]) === parseInt(m[1]) + 1;
}
const displayDate = (value?:string) => value || '—';

export function DocumentWorkspace({ audience, mode }:Props) {
  const { userData } = useUserContext();
  const { showToast } = useToast();
  const schoolId = userData?.schoolId;
  const navigate = useNavigate();
  const { schoolSlug } = useParams<{ schoolSlug: string }>();
  const [requests, setRequests] = useState<DocumentRequest[]>([]);
  const [page, setPage] = useState({items:[] as DocumentAssignment[], total:0, page:1, limit:10});
  const [loading, setLoading] = useState(true); const [search,setSearch] = useState(''); const [status,setStatus] = useState('');
  const [itemsPerPage,setItemsPerPage] = usePageSize(`documents-${audience}-${mode}`,10); const [currentPage,setCurrentPage]=useState(1);
  const [showFilters, setShowFilters] = useState(false);
  const [roleFilter, setRoleFilter] = useState<string[]>([]);
  const [docNameFilter, setDocNameFilter] = useState<string[]>([]);
  const [classroomFilter, setClassroomFilter] = useState<string[]>([]);
  const [sortBy, setSortBy] = useState('document_name');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [pageSortBy, setPageSortBy] = useState('subject_name');
  const [pageSortOrder, setPageSortOrder] = useState<'asc' | 'desc'>('asc');
  const [manageCurrentPage, setManageCurrentPage] = useState(1);
  const [manageItemsPerPage, setManageItemsPerPage] = usePageSize(`documents-requests-${audience}`, 10);
  const [createOpen,setCreateOpen]=useState(false); const [reviewing,setReviewing]=useState<DocumentAssignment|null>(null); const [reason,setReason]=useState('');
  const [isSubmittingReview, setIsSubmittingReview] = useState(false); const [rejectError, setRejectError] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isDocApproveModalOpen, setIsDocApproveModalOpen] = useState(false);
  const [createError, setCreateError] = useState('');
  const [dueDateError, setDueDateError] = useState('');
  const [editDueDateError, setEditDueDateError] = useState('');
  const [docUploading, setDocUploading] = useState<DocumentAssignment | null>(null);
  const [isUploadingDoc, setIsUploadingDoc] = useState(false);
  const [remindingIds, setRemindingIds] = useState<Set<string>>(new Set());
  const isEditable = userData?.role === 'Admin' || userData?.role === 'SuperAdmin';
  const hasElevatedAccess = userData?.role === 'SuperAdmin';
  const [validityValue, setValidityValue] = useState<number|null>(null);
  const [validityUnit, setValidityUnit] = useState<'days'|'months'|'years'>('months');
  const [isSecureFilter, setIsSecureFilter] = useState<'' | 'true' | 'false'>('');
  const [form,setForm]=useState({document_name:'',instructions:'',due_date:'',target:'all'});
  const [recipients,setRecipients]=useState<DocumentRecipient[]>([]); const [selectedIds,setSelectedIds]=useState<string[]>([]);
  const [bulkReviewIds, setBulkReviewIds] = useState<string[]>([]);
  const [bulkApproveOpen, setBulkApproveOpen] = useState(false);
  const [bulkRejectOpen, setBulkRejectOpen] = useState(false);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [bulkApproveYear, setBulkApproveYear] = useState(() => getPresetAcademicYears()[3]);
  const [bulkIsCustomYear, setBulkIsCustomYear] = useState(false);
  const [bulkCustomYearInput, setBulkCustomYearInput] = useState('');
  const effectiveBulkYear = bulkIsCustomYear ? (isValidCustomYear(bulkCustomYearInput) ? bulkCustomYearInput : '') : bulkApproveYear;
  const [bulkRejectReason, setBulkRejectReason] = useState('');
  const [isBulkLoading, setIsBulkLoading] = useState(false);
  const [pendingRowSecure, setPendingRowSecure] = useState<{ rowId: string; name: string; newVal: boolean } | null>(null);
  const [isRowSecureLoading, setIsRowSecureLoading] = useState(false);
  const [editTarget,setEditTarget]=useState<DocumentRequest|null>(null); const [editForm,setEditForm]=useState({document_name:'',instructions:'',due_date:'',validity_period_value:null as number|null,validity_period_unit:'months' as 'days'|'months'|'years'}); const [isSavingEdit,setIsSavingEdit]=useState(false);
  const [assignTarget,setAssignTarget]=useState<DocumentRequest|null>(null); const [assignMode,setAssignMode]=useState<'all'|'selected'|null>(null); const [assignRecipients,setAssignRecipients]=useState<(DocumentRecipient&{is_assigned:boolean})[]>([]); const [assignSelectedIds,setAssignSelectedIds]=useState<string[]>([]); const [isAssigning,setIsAssigning]=useState(false); const [recipientSearch,setRecipientSearch]=useState(''); const [assignRecipientSearch,setAssignRecipientSearch]=useState('');
  const load = async () => { if (!schoolId) return; setLoading(true); try {
    if (mode === 'manage') setRequests(await fetchDocumentRequests(schoolId,audience));
    else setPage(await fetchDocumentAssignments({school_id:schoolId,audience,status:mode === 'review' ? 'submitted' : status || undefined,search,page:currentPage,limit:itemsPerPage}, mode === 'review'));
  } finally { setLoading(false); } };
  useEffect(() => {
    setRequests([]);
    setPage({items:[], total:0, page:1, limit:10});
    setSearch('');
    setCurrentPage(1);
    setStatus('');
  }, [audience, mode]);
  useEffect(()=>{ void load(); },[schoolId,audience,mode,currentPage,itemsPerPage,status]);
  useEffect(()=>{ if(createOpen&&schoolId)void fetchDocumentRecipients(schoolId,audience).then(setRecipients); },[createOpen,schoolId,audience]);
  useEffect(()=>{ if(editTarget)setEditForm({document_name:editTarget.document_name,instructions:editTarget.instructions||'',due_date:editTarget.due_date||'',validity_period_value:editTarget.validity_period_value??null,validity_period_unit:(editTarget.validity_period_unit as 'days'|'months'|'years')||'months'}); },[editTarget]);
  useEffect(()=>{ if(assignTarget&&assignMode==='selected'&&schoolId)void fetchRecipientsForRequest(schoolId,audience,assignTarget.id).then(setAssignRecipients); },[assignTarget,assignMode,schoolId,audience]);
  const title = mode === 'manage' ? `${label(audience)} Document Requests` : mode === 'review' ? `Review ${label(audience)} Documents` : `${label(audience)} Documents Due`;
  const subtitle = mode === 'manage' ? `Create, publish, and track document requests for ${audience === 'student' ? 'students and parents' : 'employees'}.` : mode === 'review' ? 'Review submitted documents and approve or request a re-upload.' : 'Track documents that are pending, rejected, or overdue.';
  const totalPages=Math.max(1,Math.ceil(page.total/itemsPerPage));
  const filtered = useMemo(()=>{
    let result = requests.filter(r=>!search || `${r.document_name} ${r.instructions||''}`.toLowerCase().includes(search.toLowerCase()));
    result.sort((a, b) => {
      let aVal: string, bVal: string;
      if (sortBy === 'due_date') { aVal = a.due_date || ''; bVal = b.due_date || ''; }
      else { aVal = a.document_name; bVal = b.document_name; }
      const comparison = aVal.localeCompare(bVal);
      return sortOrder === 'asc' ? comparison : -comparison;
    });
    return result;
  },[requests,search,sortBy,sortOrder]);

  const allReviewDocNames = useMemo(() => [...new Set(page.items.map(i => i.document_name).filter(Boolean))].sort(), [page.items]);
  const allReviewClassrooms = useMemo(() => [...new Set(page.items.map(i => i.classroom_name).filter(Boolean))].sort() as string[], [page.items]);
  const activeReviewFilterCount = useMemo(() =>
    [docNameFilter, classroomFilter, ...(audience === 'employee' ? [roleFilter] : [])].filter(a => a.length > 0).length + (audience === 'employee' && isSecureFilter ? 1 : 0),
    [roleFilter, docNameFilter, classroomFilter, isSecureFilter, audience]
  );
  const sortedPageItems = useMemo(() => {
    let items = page.items;
    if (audience === 'employee' && roleFilter.length > 0) {
      items = items.filter(item => roleFilter.includes(item.assignee_type || 'employee'));
    }
    if (docNameFilter.length > 0) {
      items = items.filter(item => docNameFilter.includes(item.document_name));
    }
    if (audience === 'student' && classroomFilter.length > 0) {
      items = items.filter(item => classroomFilter.includes(item.classroom_name || ''));
    }
    if (audience === 'employee' && isSecureFilter !== '') {
      items = items.filter(item => item.is_secure === (isSecureFilter === 'true'));
    }
    return sortItems(items, pageSortBy, pageSortOrder, (item, key) => {
      if (key === 'subject_name') return item.subject_name || '';
      if (key === 'document_name') return item.document_name || '';
      if (key === 'due_date') return item.due_date || '';
      return '';
    });
  }, [page.items, pageSortBy, pageSortOrder, roleFilter, docNameFilter, classroomFilter, isSecureFilter, audience]);

  // Calculate pagination for manage mode
  const manageTotalPages = Math.max(1, Math.ceil(filtered.length / manageItemsPerPage));
  const managePaginatedData = useMemo(() => {
    const start = (manageCurrentPage - 1) * manageItemsPerPage;
    return filtered.slice(start, start + manageItemsPerPage);
  }, [filtered, manageCurrentPage, manageItemsPerPage]);
  const create = async () => {
    if (!schoolId || !form.document_name.trim() || (form.target==='selected'&&!selectedIds.length) || isPublishing) return;
    const today = new Date().toISOString().split('T')[0];
    if (form.due_date && form.due_date < today) {
      setDueDateError('Due date cannot be in the past.');
      return;
    }
    setDueDateError('');
    setIsPublishing(true);
    setCreateError('');
    try {
      const empIds = selectedIds.filter(id => { const r = recipients.find(r=>r.id===id); return !r?.recipientType || r.recipientType==='employee'; });
      const adminIds = selectedIds.filter(id => recipients.find(r=>r.id===id)?.recipientType==='admin');
      const vendorIds = selectedIds.filter(id => recipients.find(r=>r.id===id)?.recipientType==='vendor');
      const created=await createDocumentRequest({school_id:schoolId,audience,document_name:form.document_name,instructions:form.instructions||null,due_date:form.due_date||null,target:form.target,validity_period_value:validityValue||null,validity_period_unit:validityValue?validityUnit:null, ...(audience==='student'?{child_ids:selectedIds}:{employee_ids:empIds.length?empIds:undefined,admin_user_ids:adminIds.length?adminIds:undefined,vendor_ids:vendorIds.length?vendorIds:undefined})});
      await publishDocumentRequest(created.id);
      setCreateOpen(false);
      setForm({document_name:'',instructions:'',due_date:'',target:'all'});
      setValidityValue(null);
      setSelectedIds([]);
      await load();
    } catch (error) {
      const errText = (error as any)?.response?.error || (error as any)?.response?.message || '';
      setCreateError(typeof errText === 'string' && errText.toLowerCase().includes('already exists') ? 'A document request with this name already exists.' : 'Failed to create document request. Please try again.');
    } finally {
      setIsPublishing(false);
    }
  };
  const review = async (next:'approved'|'rejected') => { 
    if (!reviewing || isSubmittingReview) return;
    if (next === 'rejected' && !reason.trim()) {
      setRejectError(true);
      return;
    }
    setRejectError(false);
    setIsSubmittingReview(true);
    try {
      await reviewDocument(reviewing.id, next, reason || undefined);
      setReviewing(null);
      setReason('');
      await load();
    } finally {
      setIsSubmittingReview(false);
    }
  };
  const handleDocApproveConfirm = async (data: { formAcademicYear?: string; approvedFormName: string }) => {
    if (!reviewing || isSubmittingReview) return;
    setIsSubmittingReview(true);
    try {
      await reviewDocument(reviewing.id, 'approved', reason || undefined, data.formAcademicYear, data.approvedFormName);
      setIsDocApproveModalOpen(false);
      setReviewing(null);
      setReason('');
      await load();
    } finally {
      setIsSubmittingReview(false);
    }
  };
  const handleDocUploadWithApproval = async (data: { file: File; approvedFormName: string; formAcademicYear?: string; issuedOn?: string; expiresOn?: string }) => {
    if (!docUploading || !schoolId) return;
    setIsUploadingDoc(true);
    try {
      const { storage_key, upload_url } = await documentUploadIntent(docUploading.id, data.file);
      await fetch(upload_url, { method: 'PUT', body: data.file, headers: { 'Content-Type': data.file.type } });
      await completeDocumentUpload(docUploading.id, { storage_key, file_name: data.file.name, content_type: data.file.type, file_size_bytes: data.file.size, auto_approve: true, approved_form_name: data.approvedFormName, form_academic_year: data.formAcademicYear });
      if (data.issuedOn) {
        await setDocumentExpiry(docUploading.id, { schoolId, issuedOn: data.issuedOn, expiresOn: data.expiresOn || null });
      }
      setDocUploading(null);
      showToast('success', 'Document uploaded and approved successfully.');
      await load();
    } catch {
      showToast('error', 'Upload failed. Please try again.');
    }
    finally { setIsUploadingDoc(false); }
  };
  const handleRemind = async (assignmentId: string) => {
    if (!schoolId || remindingIds.has(assignmentId)) return;
    setRemindingIds(prev => new Set(prev).add(assignmentId));
    try { await sendDocumentReminders(schoolId, [assignmentId]); }
    finally { setRemindingIds(prev => { const s = new Set(prev); s.delete(assignmentId); return s; }); }
  };
  const handleBulkApprove = async () => {
    if (!schoolId || !bulkReviewIds.length) return;
    setIsBulkLoading(true);
    try {
      await bulkReviewDocumentAssignments(schoolId, bulkReviewIds, 'approved', undefined, audience === 'student' ? (effectiveBulkYear || undefined) : undefined, undefined);
      setBulkReviewIds([]); setBulkApproveOpen(false); setBulkApproveYear(getPresetAcademicYears()[3]); setBulkIsCustomYear(false); setBulkCustomYearInput('');
      await load();
    } finally { setIsBulkLoading(false); }
  };
  const handleBulkReject = async () => {
    if (!schoolId || !bulkReviewIds.length || !bulkRejectReason.trim()) return;
    setIsBulkLoading(true);
    try {
      await bulkReviewDocumentAssignments(schoolId, bulkReviewIds, 'rejected', bulkRejectReason.trim());
      setBulkReviewIds([]); setBulkRejectOpen(false); setBulkRejectReason('');
      await load();
    } finally { setIsBulkLoading(false); }
  };
  const handleBulkDelete = async () => {
    if (!schoolId || !bulkReviewIds.length) return;
    setIsBulkLoading(true);
    try {
      await bulkDeleteDocumentAssignments(schoolId, bulkReviewIds);
      setBulkReviewIds([]); setBulkDeleteOpen(false);
      await load();
    } finally { setIsBulkLoading(false); }
  };
  const saveEdit = async () => { if (!editTarget||!schoolId||!editForm.document_name.trim()||isSavingEdit) return; const _today=new Date().toISOString().split('T')[0]; if(editForm.due_date&&editForm.due_date<_today){setEditDueDateError('Due date cannot be in the past.');return;} setEditDueDateError(''); setIsSavingEdit(true); try { await updateDocumentRequest(editTarget.id,{school_id:schoolId,document_name:editForm.document_name,instructions:editForm.instructions||null,due_date:editForm.due_date||null,validity_period_value:editForm.validity_period_value,validity_period_unit:editForm.validity_period_value?editForm.validity_period_unit:null}); setEditTarget(null); await load(); } finally { setIsSavingEdit(false); } };
  const confirmAssign = async () => {
    if (!assignTarget||!schoolId||isAssigning) return;
    setIsAssigning(true);
    try {
      const aEmpIds = assignSelectedIds.filter(id => { const r = assignRecipients.find(r=>r.id===id); return !r?.recipientType || r.recipientType==='employee'; });
      const aAdminIds = assignSelectedIds.filter(id => assignRecipients.find(r=>r.id===id)?.recipientType==='admin');
      const aVendorIds = assignSelectedIds.filter(id => assignRecipients.find(r=>r.id===id)?.recipientType==='vendor');
      const result = await assignDocumentRecipients(assignTarget.id,{school_id:schoolId,target:assignMode==='all'?'all':'selected',...(audience==='student'?{child_ids:assignSelectedIds}:{employee_ids:aEmpIds.length?aEmpIds:undefined,admin_user_ids:aAdminIds.length?aAdminIds:undefined,vendor_ids:aVendorIds.length?aVendorIds:undefined})});
      setAssignTarget(null); setAssignMode(null); setAssignSelectedIds([]);
      await load();
      if (result.newly_assigned > 0) {
        showToast('success', `Document assigned to ${result.newly_assigned} recipient${result.newly_assigned === 1 ? '' : 's'} successfully`);
      } else {
        showToast('success', 'All selected recipients were already assigned');
      }
    } catch {
      showToast('error', 'Failed to assign document');
    } finally {
      setIsAssigning(false);
    }
  };
  const openFile = async (item:DocumentAssignment, download=false) => { if (!item.latest_submission_id) return; const {url}=await documentFileUrl(item.latest_submission_id,download); window.open(url,'_blank','noopener,noreferrer'); };
  const handleConfirmRowSecure = async () => {
    if (!pendingRowSecure || !schoolId) return;
    const { rowId, newVal } = pendingRowSecure;
    setIsRowSecureLoading(true);
    setPage(prev => ({ ...prev, items: prev.items.map(i => i.id === rowId ? { ...i, is_secure: newVal } : i) }));
    try {
      await updateDocumentAssignmentSecureSelf(rowId, schoolId, newVal);
      setPendingRowSecure(null);
      showToast('success', newVal ? 'Marked as Secure' : 'Secure flag removed');
    } catch {
      setPage(prev => ({ ...prev, items: prev.items.map(i => i.id === rowId ? { ...i, is_secure: !newVal } : i) }));
      showToast('error', 'Failed to update secure flag');
    } finally { setIsRowSecureLoading(false); }
  };
  return (<main className="container mx-auto px-2 sm:px-4 pb-12 pt-0 sm:pt-12 space-y-6">
    <section className="mt-16 sm:mt-4 rounded-2xl border border-slate-100 bg-white p-6 shadow-xs flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div><h1 className="text-xl sm:text-2xl font-extrabold text-slate-950">{title}</h1><p className="mt-1 text-sm font-medium text-slate-500">{subtitle}</p></div>{mode==='manage' && <Button onClick={()=>setCreateOpen(true)} className="rounded-xl bg-gradient-to-br from-[#0F2D52] to-[#1E4B83] text-white"><Plus className="mr-2 h-4 w-4"/>New document request</Button>}</section>
    {mode==='manage' ? <>
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
      {[['Active',filtered.filter(x=>x.status==='active').length],['Submitted',filtered.reduce((n,x)=>n+x.submitted,0)],['Approved',filtered.reduce((n,x)=>n+x.approved,0)],['Pending',filtered.reduce((n,x)=>n+x.pending,0)]].map(([name,value])=><Card key={String(name)} className="rounded-2xl border-slate-100 shadow-xs"><CardContent className="p-5"><p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{name}</p><p className="mt-1 text-2xl font-extrabold text-slate-900">{value}</p></CardContent></Card>)}
    </div>
    <Card className="rounded-2xl border-slate-100 shadow-sm">
      <CardHeader className="border-b border-slate-100">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-base">Document requests</CardTitle>
          <div className="flex items-center gap-2">
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"/>
              <Input value={search} onChange={e=>setSearch(e.target.value)} className="h-10 rounded-xl pl-9" placeholder="Search document requests..."/>
            </div>
            <SortDropdown
              currentSortBy={sortBy}
              currentSortOrder={sortOrder}
              options={[
                { label: 'Name A→Z', sortBy: 'document_name', sortOrder: 'asc' },
                { label: 'Name Z→A', sortBy: 'document_name', sortOrder: 'desc' },
                { label: 'Due Date Soonest', sortBy: 'due_date', sortOrder: 'asc' },
                { label: 'Due Date Latest', sortBy: 'due_date', sortOrder: 'desc' },
              ]}
              labels={{ document_name: 'Name', due_date: 'Due Date' }}
              onSort={(by, order) => { setSortBy(by); setSortOrder(order); }}
            />
          </div>
        </div>
      </CardHeader>
      <div className="flex justify-end border-b border-slate-100 p-3"><PageSizeSelector pageSize={manageItemsPerPage} onPageSizeChange={setManageItemsPerPage} options={[10,25,50,100]}/></div>
      <CardContent className="p-0 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-[10px] uppercase tracking-wider text-slate-500">
            <tr>
              <th className="p-4">Document</th>
              <th className="p-4">Due date</th>
              <th className="p-4">Validity</th>
              <th className="p-4">Progress</th>
              <th className="p-4">Status</th>
              <th className="p-4"/>
            </tr>
          </thead>
          <tbody>{loading?<tr>
            <td colSpan={6} className="p-12 text-center text-slate-500">Loading document requests...</td>
            </tr>:managePaginatedData.map(item=><tr key={item.id} className="border-t border-slate-100 cursor-pointer hover:bg-[#F8FAFC] transition-colors duration-150" onClick={()=>navigate(`/${schoolSlug}/admin/${audience==='student'?'documents':'staff-documents'}/${item.id}`)}>
              <td className="p-4">
                <p className="font-bold text-slate-800">{item.document_name}</p>
                <p className="max-w-md truncate text-xs text-slate-500">{item.instructions||'No instructions'}</p>
              </td>
              <td className="p-4 text-slate-600">{displayDate(item.due_date)}</td>
              <td className="p-4 text-slate-600">{item.validity_period_value ? `${item.validity_period_value} ${item.validity_period_unit || 'months'}` : <span className="text-slate-400">—</span>}</td>
              <td className="p-4">
                <div className="space-y-1.5 min-w-[140px]">
                  {item.total > 0 && (
                    <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      {item.approved > 0 && <div className="bg-emerald-500" style={{width:`${item.approved/item.total*100}%`}}/>}
                      {item.submitted > 0 && <div className="bg-blue-400" style={{width:`${item.submitted/item.total*100}%`}}/>}
                      {item.rejected > 0 && <div className="bg-rose-500" style={{width:`${item.rejected/item.total*100}%`}}/>}
                      {item.pending > 0 && <div className="bg-amber-400" style={{width:`${item.pending/item.total*100}%`}}/>}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-x-2 gap-y-0.5 text-[11px] font-medium">
                    <span className="text-slate-500">{item.total} total</span>
                    {item.approved > 0 && <span className="text-emerald-600">{item.approved} approved</span>}
                    {item.submitted > 0 && <span className="text-blue-600">{item.submitted} submitted</span>}
                    {item.rejected > 0 && <span className="text-rose-600">{item.rejected} rejected</span>}
                    {item.pending > 0 && <span className="text-amber-600">{item.pending} pending</span>}
                    {item.total === 0 && <span className="text-slate-400">No assignments yet</span>}
                  </div>
                </div>
              </td>
              <td className="p-4">
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">{item.status}</span>
              </td>
                <td className="p-4 text-right" onClick={e=>e.stopPropagation()}>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild><Button variant="outline" size="sm" className="h-8 w-8 p-0 rounded-xl"><MoreHorizontal className="h-4 w-4"/></Button></DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={()=>setEditTarget(item)}><Pencil className="mr-2 h-4 w-4"/>Edit</DropdownMenuItem>
                      <DropdownMenuSeparator/>
                      <DropdownMenuItem onClick={()=>{setAssignTarget(item);setAssignMode('all');}}>Assign to all {audience==='student'?'students':'staff'}</DropdownMenuItem>
                      <DropdownMenuItem onClick={()=>{setAssignTarget(item);setAssignMode('selected');setAssignSelectedIds([]);}}>Assign to selected</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </td></tr>)}{!loading&&!managePaginatedData.length&&<tr>
                  <td colSpan={6} className="p-12 text-center text-slate-500">No document requests yet.</td>
            </tr>}
          </tbody>
        </table>
      </CardContent>
      {!loading && filtered.length > 0 && (
        <div className="border-t border-slate-100 p-4">
          <Pagination
            currentPage={manageCurrentPage}
            totalPages={manageTotalPages}
            totalItems={filtered.length}
            itemsPerPage={manageItemsPerPage}
            onPageSizeChange={setManageItemsPerPage}
            onPageChange={setManageCurrentPage}
          />
        </div>
      )}
      </Card></> : <Card className="rounded-2xl border-slate-100 shadow-sm"><CardHeader className="border-b border-slate-100"><div className="flex flex-col gap-3"><CardTitle className="text-base">{mode==='review'?'Documents ready for review':'Document assignments'}</CardTitle><div className="flex flex-wrap gap-2"><div className="relative flex-1 min-w-48"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"/><Input value={search} onChange={e=>setSearch(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){setCurrentPage(1);void load();}}} className="h-10 w-full rounded-xl pl-9" placeholder="Search people or documents..."/></div>{mode==='due'&&<select value={status} onChange={e=>{setStatus(e.target.value);setCurrentPage(1)}} className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm"><option value="">All statuses</option><option value="pending">Pending</option><option value="rejected">Rejected</option></select>}{mode==='review'&&<Button variant="outline" onClick={()=>setShowFilters(prev=>!prev)} className="h-10 rounded-xl bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 text-xs font-bold relative">{showFilters?<><X className="h-4 w-4 sm:mr-1.5"/><span className="hidden sm:inline">Hide Filters</span></>:<><Filter className="h-4 w-4 sm:mr-1.5 text-slate-400"/><span className="hidden sm:inline">Filters</span></>}{!showFilters&&activeReviewFilterCount>0&&<span className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-[10px] font-extrabold text-white animate-pulse">{activeReviewFilterCount}</span>}</Button>}<SortDropdown currentSortBy={pageSortBy} currentSortOrder={pageSortOrder} options={[{label:'Person A→Z',sortBy:'subject_name',sortOrder:'asc'},{label:'Person Z→A',sortBy:'subject_name',sortOrder:'desc'},{label:'Document A→Z',sortBy:'document_name',sortOrder:'asc'},{label:'Document Z→A',sortBy:'document_name',sortOrder:'desc'},{label:'Due Date Soonest',sortBy:'due_date',sortOrder:'asc'},{label:'Due Date Latest',sortBy:'due_date',sortOrder:'desc'}]} labels={{subject_name:'Person',document_name:'Document',due_date:'Due Date'}} onSort={(by,order)=>{setPageSortBy(by);setPageSortOrder(order);}}/><Button variant="outline" onClick={()=>void load()} className="h-10 rounded-xl"><RefreshCw className="mr-2 h-4 w-4"/>Refresh</Button></div></div>{mode==='review'&&showFilters&&<div className="p-4 bg-slate-50/50 border border-slate-100 rounded-xl space-y-3 mt-3">{activeReviewFilterCount>0&&<div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-2"><span className="text-xs text-slate-500 font-bold">{activeReviewFilterCount} {activeReviewFilterCount===1?'filter':'filters'} applied</span><Button variant="outline" size="sm" onClick={()=>{setRoleFilter([]);setDocNameFilter([]);setIsSecureFilter('');setClassroomFilter([]);}} className="h-8 rounded-lg bg-white border-slate-200 text-slate-600 hover:bg-slate-50 text-[10px] font-extrabold"><X className="h-3.5 w-3.5 mr-1"/>Clear All</Button></div>}<div className="grid grid-cols-1 gap-4 sm:grid-cols-3"><div className="space-y-1.5"><label className="text-xs font-bold uppercase tracking-wider text-slate-500">Document</label><MultiSelectDropdown value={docNameFilter} onValueChange={setDocNameFilter} options={allReviewDocNames} placeholder="Select documents"/></div>{audience==='student'&&<div className="space-y-1.5"><label className="text-xs font-bold uppercase tracking-wider text-slate-500">Classroom</label><MultiSelectDropdown value={classroomFilter} onValueChange={setClassroomFilter} options={allReviewClassrooms} placeholder="Select classrooms"/></div>}{audience==='employee'&&<div className="space-y-1.5"><label className="text-xs font-bold uppercase tracking-wider text-slate-500">Role</label><MultiSelectDropdown value={roleFilter} onValueChange={setRoleFilter} options={['employee','vendor','admin']} placeholder="Select roles"/></div>}{audience==='employee'&&<div className="space-y-1.5"><label className="text-xs font-bold uppercase tracking-wider text-slate-500">Security</label><select className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold" value={isSecureFilter} onChange={e=>setIsSecureFilter(e.target.value as ''|'true'|'false')}><option value="">All</option><option value="true">Secure Only</option></select></div>}</div></div>}</CardHeader><div className="flex justify-end border-b border-slate-100 p-3"><PageSizeSelector pageSize={itemsPerPage} onPageSizeChange={setItemsPerPage} options={[10,25,50,100]}/></div><CardContent className="p-0 overflow-x-auto"><table className="w-full text-sm"><thead className="bg-slate-50 text-left text-[10px] uppercase tracking-wider text-slate-500"><tr>{mode==='review'&&<th className="p-4 w-10"><Checkbox checked={sortedPageItems.length>0&&sortedPageItems.every(r=>bulkReviewIds.includes(r.id))} indeterminate={bulkReviewIds.length>0&&sortedPageItems.some(r=>bulkReviewIds.includes(r.id))&&!sortedPageItems.every(r=>bulkReviewIds.includes(r.id))} onCheckedChange={checked=>setBulkReviewIds(Boolean(checked)?sortedPageItems.map(r=>r.id):[])} /></th>}<th className="p-4">{label(audience)}</th>{audience==='student'&&<th className="p-4">Classroom</th>}{audience==='employee'&&<th className="p-4">Role</th>}<th className="p-4">Document</th><th className="p-4">Due date</th><th className="p-4">Expiry</th><th className="p-4">Status</th>{audience==='employee'&&<th className="p-4 hidden sm:table-cell">Secure</th>}<th className="p-4"/></tr></thead><tbody>{loading?<tr><td colSpan={(mode==='review'?8:7)+(audience==='employee'?1:0)} className="p-12 text-center text-slate-500">Loading documents...</td></tr>:sortedPageItems.map(item=><tr key={item.id} className="border-t border-slate-100">{mode==='review'&&<td className="p-4 w-10" onClick={e=>e.stopPropagation()}><Checkbox checked={bulkReviewIds.includes(item.id)} onCheckedChange={checked=>setBulkReviewIds(prev=>Boolean(checked)?[...new Set([...prev,item.id])]:prev.filter(x=>x!==item.id))}/></td>}<td className="p-4"><p className="font-bold text-slate-800">{item.subject_name}</p><p className="text-xs text-slate-500">{audience==='student'?`${item.parent_name||'—'} · ${item.parent_email||''}`:item.employee_email}</p></td>{audience==='student'&&<td className="p-4 text-slate-600">{item.classroom_name??'—'}</td>}{audience==='employee'&&<td className="p-4"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${{ admin: 'bg-purple-50 text-purple-700', super_admin: 'bg-indigo-50 text-indigo-700', owner: 'bg-blue-50 text-blue-700', vendor: 'bg-orange-50 text-orange-700', employee: 'bg-teal-50 text-teal-700' }[item.assignee_type ?? 'employee'] ?? 'bg-teal-50 text-teal-700'}`}>{{ admin: 'Admin', super_admin: 'SuperAdmin', owner: 'Owner', vendor: 'Vendor', employee: 'Teacher' }[item.assignee_type ?? 'employee'] ?? 'Teacher'}</span></td>}<td className="p-4 font-semibold text-slate-700">{item.document_name}</td><td className="p-4 text-slate-600">{displayDate(item.due_date)}</td><td className="p-4 whitespace-nowrap">{item.document_expires_on?(<div className="flex flex-col gap-0.5"><span className={item.expiry_status==='expired'?'text-sm font-semibold text-rose-600':item.expiry_status==='expiring_soon'||item.expiry_status==='expiring_in_2_days'||item.expiry_status==='expiring_tomorrow'||item.expiry_status==='expiring_today'?'text-sm font-semibold text-amber-600':'text-sm font-semibold text-slate-600'}>{new Date(`${item.document_expires_on}T00:00:00`).toLocaleDateString('en-US',{month:'short',day:'2-digit',year:'numeric'})}</span>{item.expiry_status==='expired'&&<span className="inline-flex w-fit rounded-full bg-rose-50 px-2 py-0.5 text-xs font-bold text-rose-700">Expired</span>}{(item.expiry_status==='expiring_today'||item.expiry_status==='expiring_tomorrow'||item.expiry_status==='expiring_in_2_days'||item.expiry_status==='expiring_soon')&&<span className="inline-flex w-fit rounded-full bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-700">Expiring soon</span>}</div>):(<span className="text-slate-400">—</span>)}</td><td className="p-4"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${item.derived_status==='overdue'||item.status==='rejected'?'bg-rose-50 text-rose-700':item.status==='approved'?'bg-emerald-50 text-emerald-700':'bg-amber-50 text-amber-700'}`}>{item.derived_status}</span></td>{audience==='employee'&&<td className="p-4 hidden sm:table-cell">{hasElevatedAccess?(<button type="button" onClick={e=>{e.stopPropagation();setPendingRowSecure({rowId:item.id,name:item.subject_name,newVal:!item.is_secure});}} className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded cursor-pointer transition-colors ${item.is_secure?'bg-amber-100 text-amber-800 hover:bg-amber-200':'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}><ShieldCheck className="h-3 w-3"/>{item.is_secure?'Secure':'Not Secure'}</button>):item.is_secure?(<span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold bg-amber-100 text-amber-800 rounded"><ShieldCheck className="h-3 w-3"/>Secure</span>):<span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded bg-slate-100 text-slate-500"><ShieldCheck className="h-3 w-3"/>Not Secure</span>}</td>}<td className="p-4 text-right flex justify-end gap-2">{item.latest_submission_id&&<Button variant="outline" size="sm" onClick={()=>void openFile(item)} className={`rounded-xl${(audience==='employee'&&item.is_secure&&!hasElevatedAccess)?' opacity-40 cursor-not-allowed':''}`} disabled={audience==='employee'&&item.is_secure&&!hasElevatedAccess} title={(audience==='employee'&&item.is_secure&&!hasElevatedAccess)?'Restricted — confidential document':undefined}><Eye className="mr-1 h-3.5 w-3.5"/>View</Button>}{mode==='review'&&<Button size="sm" onClick={()=>setReviewing(item)} className={`rounded-xl bg-gradient-to-br from-[#0F2D52] to-[#1E4B83] text-white${(audience==='employee'&&item.is_secure&&!hasElevatedAccess)?' opacity-40 cursor-not-allowed':''}`} disabled={audience==='employee'&&item.is_secure&&!hasElevatedAccess} title={(audience==='employee'&&item.is_secure&&!hasElevatedAccess)?'Restricted — confidential document':undefined}><FileCheck2 className="mr-1 h-3.5 w-3.5"/>Review</Button>}{mode==='due'&&<><Button variant="outline" size="sm" className={`h-8 px-3 text-xs rounded-xl bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 font-bold${(audience==='employee'&&item.is_secure&&!hasElevatedAccess)?' opacity-40 cursor-not-allowed':''}`} onClick={()=>setDocUploading(item)} disabled={audience==='employee'&&item.is_secure&&!hasElevatedAccess} title={(audience==='employee'&&item.is_secure&&!hasElevatedAccess)?'Restricted — confidential document':undefined}><Upload className="h-3.5 w-3.5 mr-1"/>Upload</Button><Button size="sm" disabled={remindingIds.has(item.id)} className="h-8 px-3 text-xs rounded-xl bg-gradient-to-br from-[#0F2D52] to-[#1E4B83] text-white hover:opacity-90 font-bold" onClick={()=>void handleRemind(item.id)}>{remindingIds.has(item.id)?<span className="h-3 w-3 border-2 border-current border-t-transparent rounded-full animate-spin"/>:<Mail className="h-3.5 w-3.5 mr-1"/>}{remindingIds.has(item.id)?'Sending...':'Remind'}</Button></>}</td></tr>)}{!loading&&!sortedPageItems.length&&<tr><td colSpan={(mode==='review'?8:7)+(audience==='employee'?1:0)} className="p-12 text-center text-slate-500">No matching document assignments.</td></tr>}</tbody></table></CardContent><div className="border-t border-slate-100 p-4"><Pagination currentPage={currentPage} totalPages={totalPages} totalItems={page.total} itemsPerPage={itemsPerPage} onPageSizeChange={setItemsPerPage} onPageChange={setCurrentPage}/></div></Card>}
    <Dialog open={createOpen} onOpenChange={(open)=>{if(isPublishing)return;setCreateOpen(open);if(!open){setCreateError('');setRecipientSearch('');}}}><DialogContent><DialogHeader><DialogTitle>Create document request</DialogTitle></DialogHeader><div className="space-y-4"><div><label className="mb-1 block text-sm font-semibold">Document name</label><Input disabled={isPublishing} value={form.document_name} onChange={e=>{setForm({...form,document_name:e.target.value});if(createError)setCreateError('');}} placeholder="Income Certificate"/>{createError&&<p className="mt-1 text-xs text-red-500">{createError}</p>}</div><div><label className="mb-1 block text-sm font-semibold">Instructions</label><textarea disabled={isPublishing} value={form.instructions} onChange={e=>setForm({...form,instructions:e.target.value})} className="min-h-24 w-full rounded-xl border border-slate-200 p-3 text-sm disabled:opacity-50" placeholder="Explain what is required..."/></div><div><label className="mb-1 block text-sm font-semibold">Due date (optional)</label><Input disabled={isPublishing} type="date" min={new Date().toISOString().split('T')[0]} value={form.due_date} onChange={e=>{setForm({...form,due_date:e.target.value});if(dueDateError)setDueDateError('');}} />{dueDateError&&<p className="mt-1 text-xs text-red-500">{dueDateError}</p>}</div><div><label className="mb-1 block text-sm font-semibold">Validity period (optional)</label><div className="flex gap-2"><input type="number" min="1" max="999" placeholder="e.g. 6" disabled={isPublishing} value={validityValue??''} onChange={e=>setValidityValue(e.target.value?Math.max(1,parseInt(e.target.value)):null)} className="h-10 w-28 rounded-xl border border-slate-200 bg-white px-3 text-sm disabled:opacity-50"/><select disabled={isPublishing} value={validityUnit} onChange={e=>setValidityUnit(e.target.value as 'days'|'months'|'years')} className="h-10 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-sm disabled:opacity-50"><option value="days">Days</option><option value="months">Months</option><option value="years">Years</option></select></div>{!validityValue?<p className="mt-1 text-xs text-slate-500">Leave blank for no expiry.</p>:<p className="mt-1 text-xs text-slate-500">Documents expire {validityValue} {validityUnit} after the issue date.</p>}</div><div><label className="mb-1 block text-sm font-semibold">Recipients</label><select disabled={isPublishing} value={form.target} onChange={e=>setForm({...form,target:e.target.value})} className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm md:hidden lg:block disabled:opacity-50"><option value="all">All active {audience==='student'?'students':'employees'}</option><option value="selected">Selected {audience==='student'?'students':'employees'}</option></select><div className="hidden md:block lg:hidden"><Select disabled={isPublishing} value={form.target} onValueChange={val=>setForm({...form,target:val})}><SelectTrigger className="h-10 w-full rounded-xl border-slate-200 bg-white px-3 text-sm shadow-none focus:ring-0 disabled:opacity-50"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All active {audience==='student'?'students':'employees'}</SelectItem><SelectItem value="selected">Selected {audience==='student'?'students':'employees'}</SelectItem></SelectContent></Select></div></div>{form.target==='selected'&&(()=>{const q=recipientSearch.toLowerCase();if(audience==='student'){const rStudents=recipients.filter(p=>p.recipientType==='student'&&p.name.toLowerCase().includes(q));const classrooms=Array.from(new Set(rStudents.map(p=>p.classroom_name||''))).sort();const hasStudents=rStudents.length>0;return(<div className="space-y-1.5"><div className="relative"><Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none"/><input type="text" placeholder="Search students..." value={recipientSearch} onChange={e=>setRecipientSearch(e.target.value)} className="w-full h-9 pl-8 pr-3 text-sm border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] bg-white"/></div><div className="max-h-56 overflow-y-auto rounded-xl border border-slate-200">{!hasStudents&&<p className="py-4 text-center text-sm text-slate-400">No students found.</p>}{classrooms.map(cls=>{const inClass=rStudents.filter(p=>(p.classroom_name||'')===cls);return <span key={cls||'no-cls'}>{cls&&<div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400 bg-slate-50 sticky top-0">{cls}</div>}{inClass.map(person=><label key={person.id} className="flex cursor-pointer items-center gap-2 px-3 py-2.5 hover:bg-slate-50"><input type="checkbox" disabled={isPublishing} checked={selectedIds.includes(person.id)} onChange={()=>setSelectedIds(ids=>ids.includes(person.id)?ids.filter(id=>id!==person.id):[...ids,person.id])}/><div className="flex-1 min-w-0"><div className="font-medium text-sm text-slate-900 truncate">{person.name}</div></div></label>)}</span>;})}</div></div>);}const rEmps=recipients.filter(p=>(!p.recipientType||p.recipientType==='employee')&&p.name.toLowerCase().includes(q));const rVendors=recipients.filter(p=>p.recipientType==='vendor'&&p.name.toLowerCase().includes(q));const rOwners=recipients.filter(p=>p.recipientType==='admin'&&p.role==='Owner'&&p.name.toLowerCase().includes(q));const rSuperAdmins=recipients.filter(p=>p.recipientType==='admin'&&p.role==='SuperAdmin'&&p.name.toLowerCase().includes(q));const rAdmins=recipients.filter(p=>p.recipientType==='admin'&&p.role==='Admin'&&p.name.toLowerCase().includes(q));const hasResults=rEmps.length>0||rVendors.length>0||rOwners.length>0||rSuperAdmins.length>0||rAdmins.length>0;const adminRow=(person:typeof recipients[0],badge:string,badgeClass:string)=><label key={person.id} className="flex cursor-pointer items-center gap-2 px-3 py-2.5 hover:bg-slate-50"><input type="checkbox" disabled={isPublishing} checked={selectedIds.includes(person.id)} onChange={()=>setSelectedIds(ids=>ids.includes(person.id)?ids.filter(id=>id!==person.id):[...ids,person.id])}/><div className="flex-1 min-w-0"><div className="font-medium text-sm text-slate-900 truncate">{person.name}</div>{person.email&&<div className="text-xs text-blue-600 truncate">{person.email}</div>}</div><span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${badgeClass}`}>{badge}</span></label>;return(<div className="space-y-1.5"><div className="relative"><Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none"/><input type="text" placeholder="Search staff..." value={recipientSearch} onChange={e=>setRecipientSearch(e.target.value)} className="w-full h-9 pl-8 pr-3 text-sm border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] bg-white"/></div><div className="max-h-56 overflow-y-auto rounded-xl border border-slate-200">{!hasResults&&<p className="py-4 text-center text-sm text-slate-400">No staff found.</p>}{rEmps.length>0&&<><div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400 bg-slate-50 sticky top-0">Teachers</div>{rEmps.map(person=><label key={person.id} className="flex cursor-pointer items-center gap-2 px-3 py-2.5 hover:bg-slate-50"><input type="checkbox" disabled={isPublishing} checked={selectedIds.includes(person.id)} onChange={()=>setSelectedIds(ids=>ids.includes(person.id)?ids.filter(id=>id!==person.id):[...ids,person.id])}/><div className="flex-1 min-w-0"><div className="font-medium text-sm text-slate-900 truncate">{person.name}</div>{person.email&&<div className="text-xs text-slate-500 truncate">{person.email}</div>}</div></label>)}</>}{rVendors.length>0&&<><div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400 bg-slate-50 sticky top-0">Vendors</div>{rVendors.map(person=><label key={person.id} className="flex cursor-pointer items-center gap-2 px-3 py-2.5 hover:bg-slate-50"><input type="checkbox" disabled={isPublishing} checked={selectedIds.includes(person.id)} onChange={()=>setSelectedIds(ids=>ids.includes(person.id)?ids.filter(id=>id!==person.id):[...ids,person.id])}/><div className="flex-1 min-w-0"><div className="font-medium text-sm text-slate-900 truncate">{person.name}</div>{person.email&&<div className="text-xs text-teal-600 truncate">{person.email}</div>}</div><span className="shrink-0 rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-teal-700">Vendor</span></label>)}</>}{rOwners.length>0&&<><div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400 bg-slate-50 sticky top-0">Owner</div>{rOwners.map(p=>adminRow(p,'Owner','bg-amber-50 text-amber-700'))}</>}{rSuperAdmins.length>0&&<><div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400 bg-slate-50 sticky top-0">SuperAdmin</div>{rSuperAdmins.map(p=>adminRow(p,'SuperAdmin','bg-indigo-50 text-indigo-700'))}</>}{rAdmins.length>0&&<><div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400 bg-slate-50 sticky top-0">Admin</div>{rAdmins.map(p=>adminRow(p,'Admin','bg-blue-50 text-blue-700'))}</>}</div></div>);})()}<div className="flex justify-end gap-2"><Button variant="outline" disabled={isPublishing} onClick={()=>setCreateOpen(false)}>Cancel</Button><Button disabled={!form.document_name.trim()||(form.target==='selected'&&!selectedIds.length)||isPublishing} onClick={()=>void create()} className="bg-[#0F2D52] text-white disabled:opacity-50"><Send className="mr-2 h-4 w-4"/>{isPublishing ? 'Publishing...' : 'Publish request'}</Button></div></div></DialogContent></Dialog>
    <Dialog open={Boolean(reviewing) && !isDocApproveModalOpen} onOpenChange={open=>{if(!open&&!isSubmittingReview){setReviewing(null);setRejectError(false);setReason('');}}}><DialogContent><DialogHeader><DialogTitle>Review document</DialogTitle></DialogHeader>{reviewing&&<div className="space-y-4"><div className="rounded-xl bg-slate-50 p-3"><p className="font-bold">{reviewing.document_name}</p><p className="text-sm text-slate-600">{reviewing.subject_name}</p>{reviewing.latest_file_name&&<Button variant="link" className="mt-2 h-auto p-0" onClick={()=>void openFile(reviewing)}><Eye className="mr-1 h-4 w-4"/>Preview uploaded document</Button>}</div><div><textarea value={reason} onChange={e=>{setReason(e.target.value);if(e.target.value.trim())setRejectError(false);}} className={`min-h-24 w-full rounded-xl border p-3 text-sm focus:outline-none focus:ring-2 focus:ring-offset-1 ${rejectError ? 'border-rose-500 focus:ring-rose-500' : 'border-slate-200 focus:ring-[#0F2D52]'}`} placeholder="Reason or re-upload instructions (required only when rejecting)"/>{rejectError && <p className="mt-1 text-xs text-rose-500 font-medium">Please provide a reason for rejecting this document.</p>}</div><div className="flex justify-end gap-2"><Button variant="outline" disabled={isSubmittingReview} onClick={()=>void review('rejected')} className="border-rose-200 text-rose-700 disabled:opacity-50"><X className="mr-1 h-4 w-4"/>{isSubmittingReview ? 'Processing...' : 'Reject'}</Button><Button disabled={isSubmittingReview} onClick={()=>setIsDocApproveModalOpen(true)} className="bg-[#0F2D52] text-white disabled:opacity-50"><Check className="mr-1 h-4 w-4"/>{isSubmittingReview ? 'Processing...' : 'Approve'}</Button></div></div>}</DialogContent></Dialog>
    {/* Edit document request */}
    <Dialog open={!!editTarget} onOpenChange={open=>{if(!isSavingEdit&&!open){setEditTarget(null);setEditDueDateError('');}}}>
      <DialogContent><DialogHeader><DialogTitle>Edit document request</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div><label className="mb-1 block text-sm font-semibold">Document name</label><Input disabled={isSavingEdit} value={editForm.document_name} onChange={e=>setEditForm({...editForm,document_name:e.target.value})} placeholder="Income Certificate"/></div>
          <div><label className="mb-1 block text-sm font-semibold">Instructions</label><textarea disabled={isSavingEdit} value={editForm.instructions} onChange={e=>setEditForm({...editForm,instructions:e.target.value})} className="min-h-24 w-full rounded-xl border border-slate-200 p-3 text-sm disabled:opacity-50" placeholder="Explain what is required..."/></div>
          <div><label className="mb-1 block text-sm font-semibold">Due date (optional)</label><Input disabled={isSavingEdit} type="date" min={new Date().toISOString().split('T')[0]} value={editForm.due_date} onChange={e=>{setEditForm({...editForm,due_date:e.target.value});if(editDueDateError)setEditDueDateError('');}} />{editDueDateError&&<p className="mt-1 text-xs text-red-500">{editDueDateError}</p>}</div>
          <div><label className="mb-1 block text-sm font-semibold">Validity period (optional)</label><div className="flex gap-2"><input type="number" min="1" max="999" placeholder="e.g. 6" disabled={isSavingEdit} value={editForm.validity_period_value??''} onChange={e=>setEditForm({...editForm,validity_period_value:e.target.value?Math.max(1,parseInt(e.target.value)):null})} className="h-10 w-28 rounded-xl border border-slate-200 bg-white px-3 text-sm disabled:opacity-50"/><select disabled={isSavingEdit} value={editForm.validity_period_unit} onChange={e=>setEditForm({...editForm,validity_period_unit:e.target.value as 'days'|'months'|'years'})} className="h-10 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-sm disabled:opacity-50"><option value="days">Days</option><option value="months">Months</option><option value="years">Years</option></select></div>{!editForm.validity_period_value?<p className="mt-1 text-xs text-slate-500">Leave blank for no expiry.</p>:<p className="mt-1 text-xs text-slate-500">Documents expire {editForm.validity_period_value} {editForm.validity_period_unit} after the issue date.</p>}</div>
          <div className="flex justify-end gap-2"><Button variant="outline" disabled={isSavingEdit} onClick={()=>setEditTarget(null)}>Cancel</Button><Button disabled={!editForm.document_name.trim()||isSavingEdit} onClick={()=>void saveEdit()} className="bg-[#0F2D52] text-white disabled:opacity-50">{isSavingEdit?'Saving...':'Save changes'}</Button></div>
        </div>
      </DialogContent>
    </Dialog>
    {/* Assign recipients */}
    <Dialog open={!!assignTarget&&!!assignMode} onOpenChange={open=>{if(!isAssigning&&!open){setAssignTarget(null);setAssignMode(null);setAssignSelectedIds([]);}}}>
      <DialogContent><DialogHeader><DialogTitle>{assignMode==='all'?`Assign to all ${audience==='student'?'students':'staff'}`:`Assign to selected ${audience==='student'?'students':'staff'}`}</DialogTitle></DialogHeader>
        <div className="space-y-4">
          {assignMode==='all'&&<p className="text-sm text-slate-600">This will assign <b>{assignTarget?.document_name}</b> to all active {audience==='student'?'students':'staff'} who are not yet assigned. Already assigned recipients will be skipped.</p>}
          {assignMode==='selected'&&(()=>{if(assignRecipients.length===0)return <p className="py-4 text-center text-sm text-slate-400">Loading...</p>;const q=assignRecipientSearch.toLowerCase();if(audience==='student'){const aStudents=assignRecipients.filter(p=>p.recipientType==='student'&&p.name.toLowerCase().includes(q));const classrooms=Array.from(new Set(aStudents.map(p=>p.classroom_name||''))).sort();const hasStudents=aStudents.length>0;const renderStudent=(person:typeof assignRecipients[0])=><label key={person.id} className={`flex items-center gap-2 px-3 py-2.5 ${person.is_assigned?'opacity-60':'cursor-pointer hover:bg-slate-50'}`}><input type="checkbox" disabled={person.is_assigned||isAssigning} checked={person.is_assigned||assignSelectedIds.includes(person.id)} onChange={()=>setAssignSelectedIds(ids=>ids.includes(person.id)?ids.filter(i=>i!==person.id):[...ids,person.id])}/><div className="flex-1 min-w-0"><div className="font-medium text-sm text-slate-900 truncate">{person.name}</div></div>{person.is_assigned&&<span className="shrink-0 rounded-full bg-green-50 px-2 py-0.5 text-[10px] font-bold text-green-700">Assigned</span>}</label>;return(<div className="space-y-1.5"><div className="relative"><Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none"/><input type="text" placeholder="Search students..." value={assignRecipientSearch} onChange={e=>setAssignRecipientSearch(e.target.value)} className="w-full h-9 pl-8 pr-3 text-sm border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] bg-white"/></div><div className="max-h-64 overflow-y-auto rounded-xl border border-slate-200">{!hasStudents&&<p className="py-4 text-center text-sm text-slate-400">No students found.</p>}{classrooms.map(cls=>{const inClass=aStudents.filter(p=>(p.classroom_name||'')===cls);return <span key={cls||'no-cls'}>{cls&&<div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400 bg-slate-50 sticky top-0">{cls}</div>}{inClass.map(renderStudent)}</span>;})}</div></div>);}const aEmps=assignRecipients.filter(p=>(!p.recipientType||p.recipientType==='employee')&&p.name.toLowerCase().includes(q));const aVendors=assignRecipients.filter(p=>p.recipientType==='vendor'&&p.name.toLowerCase().includes(q));const aOwners=assignRecipients.filter(p=>p.recipientType==='admin'&&p.role==='Owner'&&p.name.toLowerCase().includes(q));const aSuperAdmins=assignRecipients.filter(p=>p.recipientType==='admin'&&p.role==='SuperAdmin'&&p.name.toLowerCase().includes(q));const aAdmins=assignRecipients.filter(p=>p.recipientType==='admin'&&p.role==='Admin'&&p.name.toLowerCase().includes(q));const hasResults=aEmps.length>0||aVendors.length>0||aOwners.length>0||aSuperAdmins.length>0||aAdmins.length>0;const aAdminRow=(person:typeof assignRecipients[0],badge:string,badgeClass:string)=><label key={person.id} className={`flex items-center gap-2 px-3 py-2.5 ${person.is_assigned?'opacity-60':'cursor-pointer hover:bg-slate-50'}`}><input type="checkbox" disabled={person.is_assigned||isAssigning} checked={person.is_assigned||assignSelectedIds.includes(person.id)} onChange={()=>setAssignSelectedIds(ids=>ids.includes(person.id)?ids.filter(i=>i!==person.id):[...ids,person.id])}/><div className="flex-1 min-w-0"><div className="font-medium text-sm text-slate-900 truncate">{person.name}</div>{person.email&&<div className="text-xs text-blue-600 truncate">{person.email}</div>}</div>{person.is_assigned?<span className="shrink-0 rounded-full bg-green-50 px-2 py-0.5 text-[10px] font-bold text-green-700">Assigned</span>:<span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${badgeClass}`}>{badge}</span>}</label>;return(<div className="space-y-1.5"><div className="relative"><Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none"/><input type="text" placeholder="Search staff..." value={assignRecipientSearch} onChange={e=>setAssignRecipientSearch(e.target.value)} className="w-full h-9 pl-8 pr-3 text-sm border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] bg-white"/></div><div className="max-h-64 overflow-y-auto rounded-xl border border-slate-200">{!hasResults&&<p className="py-4 text-center text-sm text-slate-400">No staff found.</p>}{aEmps.length>0&&<><div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400 bg-slate-50 sticky top-0">Teachers</div>{aEmps.map(person=><label key={person.id} className={`flex items-center gap-2 px-3 py-2.5 ${person.is_assigned?'opacity-60':'cursor-pointer hover:bg-slate-50'}`}><input type="checkbox" disabled={person.is_assigned||isAssigning} checked={person.is_assigned||assignSelectedIds.includes(person.id)} onChange={()=>setAssignSelectedIds(ids=>ids.includes(person.id)?ids.filter(i=>i!==person.id):[...ids,person.id])}/><div className="flex-1 min-w-0"><div className="font-medium text-sm text-slate-900 truncate">{person.name}</div>{person.email&&<div className="text-xs text-slate-500 truncate">{person.email}</div>}</div>{person.is_assigned&&<span className="shrink-0 rounded-full bg-green-50 px-2 py-0.5 text-[10px] font-bold text-green-700">Assigned</span>}</label>)}</>}{aVendors.length>0&&<><div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400 bg-slate-50 sticky top-0">Vendors</div>{aVendors.map(person=><label key={person.id} className={`flex items-center gap-2 px-3 py-2.5 ${person.is_assigned?'opacity-60':'cursor-pointer hover:bg-slate-50'}`}><input type="checkbox" disabled={person.is_assigned||isAssigning} checked={person.is_assigned||assignSelectedIds.includes(person.id)} onChange={()=>setAssignSelectedIds(ids=>ids.includes(person.id)?ids.filter(i=>i!==person.id):[...ids,person.id])}/><div className="flex-1 min-w-0"><div className="font-medium text-sm text-slate-900 truncate">{person.name}</div>{person.email&&<div className="text-xs text-teal-600 truncate">{person.email}</div>}</div>{person.is_assigned?<span className="shrink-0 rounded-full bg-green-50 px-2 py-0.5 text-[10px] font-bold text-green-700">Assigned</span>:<span className="shrink-0 rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-teal-700">Vendor</span>}</label>)}</>}{aOwners.length>0&&<><div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400 bg-slate-50 sticky top-0">Owner</div>{aOwners.map(p=>aAdminRow(p,'Owner','bg-amber-50 text-amber-700'))}</>}{aSuperAdmins.length>0&&<><div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400 bg-slate-50 sticky top-0">SuperAdmin</div>{aSuperAdmins.map(p=>aAdminRow(p,'SuperAdmin','bg-indigo-50 text-indigo-700'))}</>}{aAdmins.length>0&&<><div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400 bg-slate-50 sticky top-0">Admin</div>{aAdmins.map(p=>aAdminRow(p,'Admin','bg-blue-50 text-blue-700'))}</>}</div></div>);})()}
          <div className="flex justify-end gap-2">
            <Button variant="outline" disabled={isAssigning} onClick={()=>{setAssignTarget(null);setAssignMode(null);setAssignSelectedIds([]);setAssignRecipientSearch('');}}>Cancel</Button>
            <Button disabled={isAssigning||(assignMode==='selected'&&!assignSelectedIds.length)} onClick={()=>void confirmAssign()} className="bg-[#0F2D52] text-white disabled:opacity-50">{isAssigning?'Assigning...':'Confirm'}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
    <ApproveFormModal
      open={isDocApproveModalOpen}
      onClose={() => setIsDocApproveModalOpen(false)}
      onConfirm={handleDocApproveConfirm}
      isEmployee={audience === 'employee'}
      formTemplateName={reviewing?.document_name || ''}
      personName={reviewing?.subject_name || ''}
      isEditable={isEditable}
      isSubmitting={isSubmittingReview}
    />
    <UploadDocumentModal
      open={!!docUploading}
      onClose={() => setDocUploading(null)}
      onConfirm={handleDocUploadWithApproval}
      isStudent={audience === 'student'}
      documentName={docUploading?.document_name || ''}
      personName={docUploading?.subject_name || ''}
      uploaderEmail={userData?.email}
      isSubmitting={isUploadingDoc}
      validityPeriodValue={docUploading?.validity_period_value}
      validityPeriodUnit={docUploading?.validity_period_unit}
    />
    {bulkApproveOpen && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
        <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
          <h2 className="text-base font-extrabold text-slate-900">Approve {bulkReviewIds.length} Document{bulkReviewIds.length !== 1 ? 's' : ''}</h2>
          <p className="text-sm text-slate-600">The approved name will be generated per person.</p>
          {audience === 'student' ? (
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Academic Year <span className="text-red-500">*</span></label>
              <Select value={bulkIsCustomYear ? 'custom' : bulkApproveYear} onValueChange={val => { if (val === 'custom') { setBulkIsCustomYear(true); } else { setBulkIsCustomYear(false); setBulkApproveYear(val); } }}>
                <SelectTrigger className="w-full h-10 rounded-xl border-slate-200 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent className="bg-white rounded-xl border border-slate-100 shadow-xl">
                  {getPresetAcademicYears().map(y => <SelectItem key={y} value={y} className="text-xs">{y}</SelectItem>)}
                  <SelectItem value="custom" className="text-xs">Custom…</SelectItem>
                </SelectContent>
              </Select>
              {bulkIsCustomYear && (
                <div className="mt-1.5">
                  <Input value={bulkCustomYearInput} onChange={e => setBulkCustomYearInput(e.target.value)} placeholder="e.g. 2021-2022" className="w-full h-10 rounded-xl border-slate-200 text-sm" />
                  {bulkCustomYearInput && !isValidCustomYear(bulkCustomYearInput) && <p className="text-xs text-red-500 mt-1">Enter as YYYY-YYYY with consecutive years.</p>}
                </div>
              )}
              <p className="text-xs text-slate-400">Format: [Document Name] - [Student Name] - {effectiveBulkYear || 'Academic Year'}</p>
            </div>
          ) : (
            <p className="text-xs text-slate-400">Format: [Document Name] - [Employee Name]</p>
          )}
          <div className="flex gap-3 justify-end">
            <button type="button" className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-bold text-slate-700 hover:bg-slate-50" onClick={() => { setBulkApproveOpen(false); setBulkApproveYear(getPresetAcademicYears()[3]); setBulkIsCustomYear(false); setBulkCustomYearInput(''); }} disabled={isBulkLoading}>Cancel</button>
            <button type="button" className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700 disabled:opacity-50" onClick={() => void handleBulkApprove()} disabled={isBulkLoading || (audience === 'student' && !effectiveBulkYear.trim())}>{isBulkLoading ? 'Approving...' : 'Approve'}</button>
          </div>
        </div>
      </div>
    )}
    {bulkRejectOpen && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
        <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
          <h2 className="text-base font-extrabold text-slate-900">Reject {bulkReviewIds.length} Document{bulkReviewIds.length !== 1 ? 's' : ''}</h2>
          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Reason <span className="text-red-500">*</span></label>
            <textarea className="w-full border border-slate-200 rounded-xl p-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500" rows={3} placeholder="Explain why these documents are being rejected..." value={bulkRejectReason} onChange={e => setBulkRejectReason(e.target.value)} />
          </div>
          <div className="flex gap-3 justify-end">
            <button type="button" className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-bold text-slate-700 hover:bg-slate-50" onClick={() => setBulkRejectOpen(false)} disabled={isBulkLoading}>Cancel</button>
            <button type="button" className="px-4 py-2 rounded-xl bg-rose-600 text-white text-sm font-bold hover:bg-rose-700 disabled:opacity-50" onClick={() => void handleBulkReject()} disabled={!bulkRejectReason.trim() || isBulkLoading}>{isBulkLoading ? 'Rejecting...' : 'Reject'}</button>
          </div>
        </div>
      </div>
    )}
    {bulkDeleteOpen && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
        <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
          <h2 className="text-base font-extrabold text-slate-900">Delete {bulkReviewIds.length} Assignment{bulkReviewIds.length !== 1 ? 's' : ''}?</h2>
          <p className="text-sm text-slate-600">This permanently removes these assignments and cannot be undone.</p>
          <div className="flex gap-3 justify-end">
            <button type="button" className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-bold text-slate-700 hover:bg-slate-50" onClick={() => setBulkDeleteOpen(false)} disabled={isBulkLoading}>Cancel</button>
            <button type="button" className="px-4 py-2 rounded-xl bg-rose-600 text-white text-sm font-bold hover:bg-rose-700 disabled:opacity-50" onClick={() => void handleBulkDelete()} disabled={isBulkLoading}>{isBulkLoading ? 'Deleting...' : 'Delete'}</button>
          </div>
        </div>
      </div>
    )}
    {audience === 'employee' && pendingRowSecure !== null && createPortal(
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => { if (!isRowSecureLoading) setPendingRowSecure(null); }}>
        <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4" onClick={e => e.stopPropagation()}>
          <h2 className="text-base font-extrabold text-slate-900">{pendingRowSecure.newVal ? 'Mark as Secure' : 'Remove Secure Flag'}</h2>
          <p className="text-sm text-slate-600">{pendingRowSecure.newVal ? <><span>This will mark </span><span className="font-semibold">{pendingRowSecure.name}</span><span>'s assignment as confidential, hiding it from regular Admins.</span></> : <><span>This will remove the confidential flag from </span><span className="font-semibold">{pendingRowSecure.name}</span><span>'s assignment.</span></>}</p>
          <div className="flex gap-3 justify-end">
            <Button variant="outline" size="sm" className="rounded-xl" onClick={() => setPendingRowSecure(null)} disabled={isRowSecureLoading}>Cancel</Button>
            <Button size="sm" className={`rounded-xl text-white ${pendingRowSecure.newVal ? 'bg-amber-600 hover:bg-amber-700' : 'bg-slate-600 hover:bg-slate-700'}`} onClick={() => void handleConfirmRowSecure()} disabled={isRowSecureLoading}>{isRowSecureLoading ? 'Saving...' : pendingRowSecure.newVal ? 'Mark Secure' : 'Remove Secure'}</Button>
          </div>
        </div>
      </div>,
      document.body
    )}
    {mode === 'review' && (
      <BulkActionBar
        count={bulkReviewIds.length}
        reviewableCount={bulkReviewIds.length}
        onApprove={() => setBulkApproveOpen(true)}
        onReject={() => setBulkRejectOpen(true)}
        onDelete={() => setBulkDeleteOpen(true)}
        onClear={() => setBulkReviewIds([])}
        loading={isBulkLoading}
      />
    )}
  </main>);
}
