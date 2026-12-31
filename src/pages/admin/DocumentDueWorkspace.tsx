import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckSquare, Filter, LayoutGrid, List, Mail, RefreshCw, Search, ShieldCheck, Trash2, Upload, X } from 'lucide-react';
import { MultiSelectDropdown } from '../../components/ui/multi-select-dropdown';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../components/ui/select';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Checkbox } from '../../components/ui/checkbox';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../../components/ui/dropdown-menu';
import { Input } from '../../components/ui/input';
import { PageSizeSelector } from '../../components/ui/page-size-selector';
import { Pagination } from '../../components/ui/pagination';
import { usePageSize } from '../../hooks/usePageSize';
import { useToast } from '../../contexts/ToastContext';
import { useUserContext } from '../../contexts/UserContext';
import { fetchDocumentAssignments, sendDocumentReminders, documentUploadIntent, completeDocumentUpload, setDocumentExpiry, bulkReviewDocumentAssignments, bulkDeleteDocumentAssignments, bulkSecureDocumentAssignments, updateDocumentAssignmentSecureSelf, type DocumentAssignment } from '../../services/api/documentRequests';
import { UploadDocumentModal } from '../../components/admin/UploadDocumentModal';

type Audience = 'student' | 'employee';
type Status = 'pending' | 'rejected' | 'overdue';
const eligible = (item: DocumentAssignment) => ['pending', 'rejected', 'overdue'].includes(item.derived_status || item.status);
const dueStatus = (item: DocumentAssignment): Status => item.derived_status === 'overdue' ? 'overdue' : item.status === 'rejected' ? 'rejected' : 'pending';
const dueDate = (value?: string) => value ? new Intl.DateTimeFormat('en-US', { month: 'short', day: '2-digit', year: 'numeric' }).format(new Date(`${value}T00:00:00`)) : 'No due date';

export function DocumentDueWorkspace({ audience }: { audience: Audience }) {
  const { userData } = useUserContext();
  const { showToast } = useToast();
  const [items, setItems] = useState<DocumentAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState<Set<string>>(new Set());
  const [bulkSending, setBulkSending] = useState(false);
  const [bulkApproving, setBulkApproving] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string[]>([]);
  const [roleFilter, setRoleFilter] = useState<string[]>([]);
  const [docNameFilter, setDocNameFilter] = useState<string[]>([]);
  const [classroomFilter, setClassroomFilter] = useState<string[]>([]);
  const [secureFilter, setSecureFilter] = useState('');
  const [view, setView] = useState<'table' | 'card'>('table');
  const [pageSize, setPageSize] = usePageSize(`document-due-${audience}`, 10);
  const [page, setPage] = useState(1);
  const [docUploading, setDocUploading] = useState<DocumentAssignment | null>(null);
  const [isUploadingDoc, setIsUploadingDoc] = useState(false);
  const schoolId = userData?.schoolId;
  const isSuperAdminOrOwner = userData?.role?.toLowerCase() === 'superadmin';
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [isBulkDeleteLoading, setIsBulkDeleteLoading] = useState(false);
  const [bulkSecureTarget, setBulkSecureTarget] = useState<boolean | null>(null);
  const [isBulkSecureLoading, setIsBulkSecureLoading] = useState(false);
  const [pendingRowSecure, setPendingRowSecure] = useState<{ rowId: string; name: string; newVal: boolean } | null>(null);
  const [isRowSecureLoading, setIsRowSecureLoading] = useState(false);
  const audienceLabel = audience === 'student' ? 'Student' : 'Teacher';

  const load = async () => {
    if (!schoolId) return;
    setLoading(true);
    try {
      const first = await fetchDocumentAssignments({ school_id: schoolId, audience, page: 1, limit: 100 });
      const pageCount = Math.min(3, Math.ceil(first.total / 100));
      const remaining = await Promise.all(Array.from({ length: Math.max(0, pageCount - 1) }, (_, index) => fetchDocumentAssignments({ school_id: schoolId, audience, page: index + 2, limit: 100 })));
      setItems([first, ...remaining].flatMap(result => result.items).filter(eligible));
      setSelected([]);
      setPage(1);
    } catch (error) {
      console.error('Unable to load due documents', error);
      showToast('error', 'Unable to load due documents');
    } finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, [schoolId, audience]);

  const allDocNames = useMemo(() => [...new Set(items.map(i => i.document_name).filter(Boolean))].sort(), [items]);
  const allClassrooms = useMemo(() => [...new Set(items.map(i => i.classroom_name).filter(Boolean))].sort() as string[], [items]);
  const activeFilterCount = useMemo(() =>
    [statusFilter, docNameFilter, classroomFilter, ...(audience === 'employee' ? [roleFilter] : [])].filter(a => a.length > 0).length + (audience === 'employee' && secureFilter ? 1 : 0),
    [statusFilter, roleFilter, docNameFilter, classroomFilter, secureFilter, audience]
  );
  const clearAllFilters = () => { setStatusFilter([]); setRoleFilter([]); setDocNameFilter([]); setClassroomFilter([]); setSecureFilter(''); };
  const filtered = useMemo(() => items.filter(item => {
    const matchesStatus = statusFilter.length === 0 || statusFilter.includes(dueStatus(item));
    const matchesRole = audience !== 'employee' || roleFilter.length === 0 || roleFilter.includes(item.assignee_type || 'employee');
    const matchesDoc = docNameFilter.length === 0 || docNameFilter.includes(item.document_name);
    const matchesClassroom = audience !== 'student' || classroomFilter.length === 0 || classroomFilter.includes(item.classroom_name || '');
    const matchesSecure = audience === 'student' || !secureFilter || (secureFilter === 'secure' ? item.is_secure : !item.is_secure);
    const needle = search.trim().toLowerCase();
    const matchesSearch = !needle || `${item.document_name} ${item.subject_name} ${item.parent_name || ''} ${item.parent_email || ''} ${item.employee_email || ''} ${item.classroom_name || ''}`.toLowerCase().includes(needle);
    return matchesStatus && matchesRole && matchesDoc && matchesClassroom && matchesSecure && matchesSearch;
  }), [items, search, statusFilter, roleFilter, docNameFilter, classroomFilter, secureFilter, audience]);
  const reviewableSelected = useMemo(() =>
    selected.filter(id => {
      const item = items.find(d => d.id === id);
      return item ? dueStatus(item) === 'rejected' : false;
    }),
    [selected, items]
  );
  const hasSecureInSelection = useMemo(() =>
    audience === 'employee' && !isSuperAdminOrOwner && selected.some(id => items.find(d => d.id === id)?.is_secure ?? false),
    [audience, selected, items, isSuperAdminOrOwner]
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pageItems = filtered.slice((page - 1) * pageSize, page * pageSize);
  const selectedVisible = pageItems.filter(item => selected.includes(item.id));
  const send = async (ids: string[], bulk = false) => {
    if (!schoolId || !ids.length) { showToast('error', 'Select at least one eligible document'); return; }
    if (ids.length > 300) { showToast('error', 'Select no more than 300 documents at one time'); return; }
    if (bulk) setBulkSending(true); else setSending(previous => new Set([...previous, ...ids]));
    try {
      const result = await sendDocumentReminders(schoolId, ids);
      showToast(result.total_failed ? 'error' : 'success', result.total_failed ? `${result.message}. Failed: ${result.failed_emails.join(', ')}` : result.message);
      setSelected([]);
    } catch (error) {
      console.error('Unable to send document reminder', error);
      showToast('error', 'Unable to send document reminder emails');
    } finally {
      if (bulk) setBulkSending(false); else setSending(previous => { const next = new Set(previous); ids.forEach(id => next.delete(id)); return next; });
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
  const toggle = (id: string, checked: boolean) => setSelected(previous => checked ? [...new Set([...previous, id])] : previous.filter(value => value !== id));
  const selectPage = (checked: boolean) => setSelected(previous => checked ? [...new Set([...previous, ...pageItems.map(item => item.id)])] : previous.filter(id => !pageItems.some(item => item.id === id)));
  const count = (next: Status) => filtered.filter(item => dueStatus(item) === next).map(item => item.id);
  const handleBulkApprove = async (ids: string[]) => {
    if (!schoolId || !ids.length) return;
    setBulkApproving(true);
    try {
      await bulkReviewDocumentAssignments(schoolId, ids, 'approved');
      setSelected([]);
      await load();
    } catch (error) {
      console.error('Unable to bulk approve documents', error);
      showToast('error', 'Unable to approve selected documents');
    } finally { setBulkApproving(false); }
  };
  const handleBulkDelete = async () => {
    if (!schoolId || !selected.length) return;
    setIsBulkDeleteLoading(true);
    try {
      await bulkDeleteDocumentAssignments(schoolId, selected);
      setItems(prev => prev.filter(i => !selected.includes(i.id)));
      setSelected([]);
      setBulkDeleteOpen(false);
      showToast('success', `${selected.length} assignment(s) deleted`);
    } catch { showToast('error', 'Failed to delete assignments'); }
    finally { setIsBulkDeleteLoading(false); }
  };
  const handleBulkSecure = async (isSecure: boolean) => {
    if (!schoolId || !selected.length) return;
    setIsBulkSecureLoading(true);
    const snapshot = [...items];
    setItems(prev => prev.map(i => selected.includes(i.id) ? { ...i, is_secure: isSecure } : i));
    try {
      await bulkSecureDocumentAssignments(selected, schoolId, isSecure);
      setBulkSecureTarget(null);
      showToast('success', isSecure ? 'Marked as Secure' : 'Secure flag removed');
    } catch {
      setItems(snapshot);
      showToast('error', 'Failed to update secure flag');
    } finally { setIsBulkSecureLoading(false); }
  };
  const handleConfirmRowSecure = async () => {
    if (!pendingRowSecure || !schoolId) return;
    const { rowId, newVal } = pendingRowSecure;
    setIsRowSecureLoading(true);
    setItems(prev => prev.map(i => i.id === rowId ? { ...i, is_secure: newVal } : i));
    try {
      await updateDocumentAssignmentSecureSelf(rowId, schoolId, newVal);
      setPendingRowSecure(null);
      showToast('success', newVal ? 'Marked as Secure' : 'Secure flag removed');
    } catch {
      setItems(prev => prev.map(i => i.id === rowId ? { ...i, is_secure: !newVal } : i));
      showToast('error', 'Failed to update secure flag');
    } finally { setIsRowSecureLoading(false); }
  };

  return (<main className="container mx-auto space-y-6 px-2 pb-12 pt-0 sm:px-4 sm:pt-12">
    <section className="mt-16 flex flex-col gap-4 rounded-2xl border border-slate-100 bg-white p-6 shadow-xs sm:mt-4 sm:flex-row sm:items-center sm:justify-between"><div><h1 className="text-xl font-extrabold text-slate-950 sm:text-2xl">{audienceLabel} Documents Due</h1><p className="mt-1 text-sm font-medium text-slate-500">Track outstanding uploads and send document reminders.</p></div><Button variant="outline" onClick={() => void load()} disabled={loading} className="rounded-xl"><RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Refresh</Button></section>
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-3"><Metric label="Pending upload" value={items.filter(item => dueStatus(item) === 'pending').length} /><Metric label="Re-upload required" value={items.filter(item => dueStatus(item) === 'rejected').length} /><Metric label="Overdue" value={items.filter(item => dueStatus(item) === 'overdue').length} alert /></section>
    <Card className="overflow-hidden rounded-2xl border-slate-100 bg-white shadow-sm"><CardHeader className="border-b border-slate-100 bg-slate-50/50"><div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"><CardTitle className="text-base">Documents needing action ({filtered.length})</CardTitle><div className="flex flex-wrap gap-2"><div className="relative flex-1 min-w-48"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><Input value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} className="h-10 w-full rounded-xl pl-9" placeholder={audience === 'student' ? 'Search students, parents, or documents...' : 'Search employees or documents...'} /></div><Button variant="outline" onClick={() => setShowFilters(prev => !prev)} className="h-10 rounded-xl bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 text-xs font-bold relative">{showFilters ? <><X className="h-4 w-4 sm:mr-1.5" /><span className="hidden sm:inline">Hide Filters</span></> : <><Filter className="h-4 w-4 sm:mr-1.5 text-slate-400" /><span className="hidden sm:inline">Filters</span></>}{!showFilters && activeFilterCount > 0 && <span className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-[10px] font-extrabold text-white animate-pulse">{activeFilterCount}</span>}</Button><div className="flex rounded-xl border border-slate-200 bg-white p-1"><button onClick={() => setView('table')} className={`rounded-lg p-2 ${view === 'table' ? 'bg-slate-100 text-[#0F2D52]' : 'text-slate-400'}`}><List className="h-4 w-4" /></button><button onClick={() => setView('card')} className={`rounded-lg p-2 ${view === 'card' ? 'bg-slate-100 text-[#0F2D52]' : 'text-slate-400'}`}><LayoutGrid className="h-4 w-4" /></button></div><DropdownMenu><DropdownMenuTrigger asChild><Button disabled={bulkSending || bulkApproving} className="rounded-xl bg-gradient-to-br from-[#0F2D52] to-[#1E4B83] text-white hover:text-white"><Mail className="mr-2 h-4 w-4" />{bulkSending ? 'Sending...' : 'Remind'}</Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem disabled={!selected.length || bulkSending} onClick={() => void send(selected, true)}>Remind Selected ({selected.length})</DropdownMenuItem><DropdownMenuItem disabled={!count('pending').length || bulkSending} onClick={() => void send(count('pending'), true)}>Remind Pending ({count('pending').length})</DropdownMenuItem><DropdownMenuItem disabled={!count('rejected').length || bulkSending} onClick={() => void send(count('rejected'), true)}>Remind Re-upload Required ({count('rejected').length})</DropdownMenuItem><DropdownMenuItem disabled={!count('overdue').length || bulkSending} onClick={() => void send(count('overdue'), true)}>Remind Overdue ({count('overdue').length})</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
{audience === 'employee' && isSuperAdminOrOwner && selected.length > 0 && (<><Button size="sm" variant="outline" className="rounded-xl border-amber-300 text-amber-700 hover:bg-amber-50 text-xs font-bold" onClick={() => setBulkSecureTarget(true)} disabled={isBulkSecureLoading}><ShieldCheck className="h-3.5 w-3.5 mr-1.5" />Mark Secure</Button><Button size="sm" variant="outline" className="rounded-xl border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-bold" onClick={() => setBulkSecureTarget(false)} disabled={isBulkSecureLoading}><ShieldCheck className="h-3.5 w-3.5 mr-1.5" />Remove Secure</Button></>)}{isSuperAdminOrOwner && selected.length > 0 && (<Button size="sm" variant="outline" className="rounded-xl border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-bold" onClick={() => setBulkDeleteOpen(true)} disabled={isBulkDeleteLoading}><Trash2 className="h-3.5 w-3.5 mr-1.5" />Delete</Button>)}</div></div>{showFilters && <div className="p-4 bg-slate-50/50 border border-slate-100 rounded-xl space-y-3 mt-3">{activeFilterCount > 0 && <div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-2"><span className="text-xs text-slate-500 font-bold">{activeFilterCount} {activeFilterCount === 1 ? 'filter' : 'filters'} applied</span><Button variant="outline" size="sm" onClick={clearAllFilters} className="h-8 rounded-lg bg-white border-slate-200 text-slate-600 hover:bg-slate-50 text-[10px] font-extrabold"><X className="h-3.5 w-3.5 mr-1" />Clear All</Button></div>}<div className={`grid grid-cols-1 gap-4 ${audience === 'employee' ? 'sm:grid-cols-4' : 'sm:grid-cols-3'}`}><div className="space-y-1.5"><label className="text-xs font-bold uppercase tracking-wider text-slate-500">Status</label><MultiSelectDropdown value={statusFilter} onValueChange={values => { setStatusFilter(values); setPage(1); }} options={['pending', 'rejected', 'overdue']} placeholder="Select statuses" /></div><div className="space-y-1.5"><label className="text-xs font-bold uppercase tracking-wider text-slate-500">Document</label><MultiSelectDropdown value={docNameFilter} onValueChange={values => { setDocNameFilter(values); setPage(1); }} options={allDocNames} placeholder="Select documents" /></div>{audience === 'student' && <div className="space-y-1.5"><label className="text-xs font-bold uppercase tracking-wider text-slate-500">Classroom</label><MultiSelectDropdown value={classroomFilter} onValueChange={values => { setClassroomFilter(values); setPage(1); }} options={allClassrooms} placeholder="Select classrooms" /></div>}{audience === 'employee' && <div className="space-y-1.5"><label className="text-xs font-bold uppercase tracking-wider text-slate-500">Role</label><MultiSelectDropdown value={roleFilter} onValueChange={values => { setRoleFilter(values); setPage(1); }} options={['employee', 'vendor', 'admin', 'super_admin', 'owner']} placeholder="Select roles" /></div>}{audience === 'employee' && <div className="space-y-1.5"><label className="text-xs font-bold uppercase tracking-wider text-slate-500">Secure</label><Select value={secureFilter || 'all'} onValueChange={v => { setSecureFilter(v === 'all' ? '' : v); setPage(1); }}><SelectTrigger className="w-full h-9 rounded-xl border-slate-200 text-xs font-semibold bg-white"><SelectValue placeholder="All" /></SelectTrigger><SelectContent className="bg-white rounded-xl border border-slate-100 shadow-xl"><SelectItem value="all" className="cursor-pointer text-xs">All</SelectItem><SelectItem value="secure" className="cursor-pointer text-xs">Secure</SelectItem><SelectItem value="not_secure" className="cursor-pointer text-xs">Not Secure</SelectItem></SelectContent></Select></div>}</div></div>}</CardHeader><div className="flex justify-end border-b border-slate-100 p-3"><PageSizeSelector pageSize={pageSize} onPageSizeChange={size => { setPageSize(size); setPage(1); }} options={[10,25,50,100]} /></div><CardContent className="p-0">{loading ? <Empty label="Loading due documents..." /> : !filtered.length ? <Empty label="No documents currently need action." /> : view === 'table' ? <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="bg-slate-50 text-left text-[10px] font-bold uppercase tracking-wider text-slate-500"><tr><th className="w-12 p-4"><Checkbox checked={pageItems.length > 0 && selectedVisible.length === pageItems.length} indeterminate={selectedVisible.length > 0 && selectedVisible.length < pageItems.length} onCheckedChange={checked => selectPage(Boolean(checked))} /></th><th className="p-4">{audience === 'student' ? 'Student / Parent' : 'Staff'}</th>{audience === 'student' && <th className="p-4">Classroom</th>}{audience === 'employee' && <th className="p-4">Role</th>}<th className="p-4">Document</th><th className="p-4">Due date</th><th className="p-4">Expiry</th><th className="p-4">Status</th>{audience === 'employee' && <th className="p-4 hidden sm:table-cell">Secure</th>}<th className="p-4" /></tr></thead><tbody>{pageItems.map(item => <tr key={item.id} className="border-t border-slate-100"><td className="p-4"><Checkbox checked={selected.includes(item.id)} onCheckedChange={checked => toggle(item.id, Boolean(checked))} /></td><td className="p-4"><p className="font-bold text-slate-800">{item.subject_name}</p><p className="text-xs text-slate-500">{audience === 'student' ? `${item.parent_name || '—'} · ${item.parent_email || ''}` : item.employee_email}</p></td>{audience === 'student' && <td className="p-4 text-slate-600">{item.classroom_name ?? '—'}</td>}{audience === 'employee' && <td className="p-4"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${{ admin: 'bg-purple-50 text-purple-700', super_admin: 'bg-indigo-50 text-indigo-700', owner: 'bg-blue-50 text-blue-700', vendor: 'bg-orange-50 text-orange-700', employee: 'bg-teal-50 text-teal-700' }[item.assignee_type ?? 'employee'] ?? 'bg-teal-50 text-teal-700'}`}>{{ admin: 'Admin', super_admin: 'SuperAdmin', owner: 'Owner', vendor: 'Vendor', employee: 'Teacher' }[item.assignee_type ?? 'employee'] ?? 'Teacher'}</span></td>}<td className="p-4"><p className="font-semibold text-slate-700">{item.document_name}</p>{item.rejection_reason && <p className="mt-1 max-w-xs truncate text-xs text-rose-600">{item.rejection_reason}</p>}</td><td className="p-4 whitespace-nowrap text-slate-600">{dueDate(item.due_date)}</td><td className="p-4 whitespace-nowrap">{item.document_expires_on?(<div className="flex flex-col gap-0.5"><span className={item.expiry_status==='expired'?'text-sm font-semibold text-rose-600':item.expiry_status==='expiring_soon'||item.expiry_status==='expiring_in_2_days'||item.expiry_status==='expiring_tomorrow'||item.expiry_status==='expiring_today'?'text-sm font-semibold text-amber-600':'text-sm font-semibold text-slate-600'}>{new Date(`${item.document_expires_on}T00:00:00`).toLocaleDateString('en-US',{month:'short',day:'2-digit',year:'numeric'})}</span>{item.expiry_status==='expired'&&<span className="inline-flex w-fit rounded-full bg-rose-50 px-2 py-0.5 text-xs font-bold text-rose-700">Expired</span>}{(item.expiry_status==='expiring_today'||item.expiry_status==='expiring_tomorrow'||item.expiry_status==='expiring_in_2_days'||item.expiry_status==='expiring_soon')&&<span className="inline-flex w-fit rounded-full bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-700">Expiring soon</span>}</div>):(<span className="text-slate-400">—</span>)}</td><td className="p-4"><StatusBadge value={dueStatus(item)} /></td>{audience === 'employee' && <td className="p-4 hidden sm:table-cell">{isSuperAdminOrOwner ? (<button type="button" onClick={e => { e.stopPropagation(); setPendingRowSecure({ rowId: item.id, name: item.subject_name, newVal: !item.is_secure }); }} className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded cursor-pointer transition-colors ${item.is_secure ? 'bg-amber-100 text-amber-800 hover:bg-amber-200' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}><ShieldCheck className="h-3 w-3" />{item.is_secure ? 'Secure' : 'Not Secure'}</button>) : item.is_secure ? (<span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded bg-amber-100 text-amber-800"><ShieldCheck className="h-3 w-3" />Secure</span>) : <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded bg-slate-100 text-slate-500"><ShieldCheck className="h-3 w-3" />Not Secure</span>}</td>}<td className="p-4 text-right"><div className="flex justify-end gap-2"><Button variant="outline" size="sm" className={`rounded-xl bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 font-bold${(audience==='employee'&&item.is_secure&&!isSuperAdminOrOwner)?' opacity-40 cursor-not-allowed':''}`} onClick={() => setDocUploading(item)} disabled={audience==='employee'&&item.is_secure&&!isSuperAdminOrOwner} title={(audience==='employee'&&item.is_secure&&!isSuperAdminOrOwner)?'Restricted — confidential document':undefined}><Upload className="mr-1.5 h-3.5 w-3.5" />Upload</Button><Button size="sm" onClick={() => void send([item.id])} disabled={sending.has(item.id)} className="rounded-xl bg-gradient-to-br from-[#0F2D52] to-[#1E4B83] text-white hover:text-white"><Mail className="mr-1.5 h-3.5 w-3.5" />{sending.has(item.id) ? 'Sending...' : 'Remind'}</Button></div></td></tr>)}</tbody></table></div> : <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">{pageItems.map(item => <Card key={item.id} className="rounded-2xl border-slate-100"><CardContent className="space-y-4 p-5"><div className="flex items-start gap-3"><Checkbox checked={selected.includes(item.id)} onCheckedChange={checked => toggle(item.id, Boolean(checked))} /><div className="min-w-0"><p className="font-bold text-slate-900">{item.document_name}</p><p className="mt-1 text-xs text-slate-500">{item.subject_name}</p></div></div><div className="space-y-2 border-y border-slate-100 py-3 text-sm"><p className="text-slate-600">Due: <span className="font-semibold">{dueDate(item.due_date)}</span></p><StatusBadge value={dueStatus(item)} />{audience === 'employee' && (isSuperAdminOrOwner ? (<button type="button" onClick={e => { e.stopPropagation(); setPendingRowSecure({ rowId: item.id, name: item.subject_name, newVal: !item.is_secure }); }} className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded cursor-pointer transition-colors ${item.is_secure ? 'bg-amber-100 text-amber-800 hover:bg-amber-200' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}><ShieldCheck className="h-3 w-3" />{item.is_secure ? 'Secure' : 'Not Secure'}</button>) : item.is_secure ? (<span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded bg-amber-100 text-amber-800"><ShieldCheck className="h-3 w-3" />Secure</span>) : <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded bg-slate-100 text-slate-500"><ShieldCheck className="h-3 w-3" />Not Secure</span>)}{item.rejection_reason && <p className="text-xs text-rose-600">{item.rejection_reason}</p>}</div><Button onClick={() => void send([item.id])} disabled={sending.has(item.id)} className="w-full rounded-xl bg-gradient-to-br from-[#0F2D52] to-[#1E4B83] text-white hover:text-white"><Mail className="mr-2 h-4 w-4" />{sending.has(item.id) ? 'Sending...' : 'Remind'}</Button></CardContent></Card>)}</div>}<div className="border-t border-slate-100 p-4"><Pagination currentPage={page} totalPages={totalPages} totalItems={filtered.length} itemsPerPage={pageSize} onPageSizeChange={setPageSize} onPageChange={setPage} /></div></CardContent></Card>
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
    {bulkDeleteOpen && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
        <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
          <h2 className="text-base font-extrabold text-slate-900">Delete {selected.length} Assignment{selected.length !== 1 ? 's' : ''}</h2>
          <p className="text-sm text-slate-600">This will permanently delete the selected document assignments. This action cannot be undone.</p>
          <div className="flex gap-3 justify-end">
            <Button variant="outline" size="sm" className="rounded-xl" onClick={() => setBulkDeleteOpen(false)} disabled={isBulkDeleteLoading}>Cancel</Button>
            <Button size="sm" className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white" onClick={() => void handleBulkDelete()} disabled={isBulkDeleteLoading}>
              {isBulkDeleteLoading ? 'Deleting...' : 'Delete'}
            </Button>
          </div>
        </div>
      </div>
    )}
    {audience === 'employee' && bulkSecureTarget !== null && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
        <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
          <h2 className="text-base font-extrabold text-slate-900">
            {bulkSecureTarget ? 'Mark as Secure' : 'Remove Secure Flag'}
          </h2>
          <p className="text-sm text-slate-600">
            {bulkSecureTarget
              ? `This will mark ${selected.length} selected assignment(s) as confidential, hiding them from regular Admins.`
              : `This will remove the confidential flag from ${selected.length} selected assignment(s).`}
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
    {audience === 'employee' && pendingRowSecure !== null && (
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
  </main>);
}

function Metric({ label, value, alert = false }: { label: string; value: number; alert?: boolean }) { return <Card className="rounded-2xl border-slate-100 shadow-xs"><CardContent className="p-5"><p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</p><p className={`mt-1 text-2xl font-extrabold ${alert ? 'text-rose-600' : 'text-slate-900'}`}>{value}</p></CardContent></Card>; }
function StatusBadge({ value }: { value: Status }) { const style = value === 'overdue' ? 'bg-rose-50 text-rose-700' : value === 'rejected' ? 'bg-amber-50 text-amber-700' : 'bg-blue-50 text-blue-700'; const label = value === 'rejected' ? 'Re-upload required' : value[0].toUpperCase() + value.slice(1); return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${style}`}>{value === 'overdue' && <AlertTriangle className="mr-1 h-3.5 w-3.5" />}{label}</span>; }
function Empty({ label }: { label: string }) { return <div className="py-16 text-center text-sm font-medium text-slate-500"><CheckSquare className="mx-auto mb-3 h-8 w-8 text-slate-300" />{label}</div>; }
