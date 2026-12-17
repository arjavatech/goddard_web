import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarClock, CheckCircle2, Download, Eye, FileImage, FileText, Printer, RefreshCw, ShieldCheck, Upload, XCircle } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { useSearchParams } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { Card, CardContent } from '../components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/ui/dialog';
import { ChildSelector } from '../components/dashboard/ChildSelector';
import { EmployeeLayout } from './employee/EmployeeLayout';
import { ParentLayout } from './parent/ParentLayout';
import { AdminLayout } from './admin/AdminLayout';
import { useUserContext } from '../contexts/UserContext';
import { completeDocumentUpload, documentFileUrl, documentUploadIntent, fetchDocumentHistory, fetchMyDocumentAssignments, updateDocumentAssignmentSecureSelf, type DocumentAssignment } from '../services/api/documentRequests';

type Audience = 'student' | 'employee' | 'admin';
type Status = 'pending' | 'submitted' | 'approved' | 'rejected' | 'overdue' | 'expired';
const statusStyle: Record<Status, string> = { pending: 'bg-amber-50 text-amber-700', submitted: 'bg-blue-50 text-blue-700', approved: 'bg-emerald-50 text-emerald-700', rejected: 'bg-rose-50 text-rose-700', overdue: 'bg-rose-50 text-rose-700', expired: 'bg-rose-50 text-rose-700' };
const statusBorder: Record<Status, string> = { pending: 'border-amber-200', submitted: 'border-blue-200', approved: 'border-emerald-200', rejected: 'border-rose-200', overdue: 'border-rose-200', expired: 'border-rose-200' };
const statusLabel: Record<Status, string> = { pending: 'Upload required', submitted: 'Submitted', approved: 'Approved', rejected: 'Re-upload required', overdue: 'Overdue · upload required', expired: 'Expired · re-upload required' };
const assignmentStatus = (item: DocumentAssignment): Status => {
  if (item.expiry_status === 'expired') return 'expired';
  if (item.derived_status === 'overdue') return 'overdue';
  return item.status as Status;
};
const date = (value?: string) => value ? new Intl.DateTimeFormat('en-US', { month: 'short', day: '2-digit', year: 'numeric', ...(value.includes('T') ? { hour: 'numeric', minute: '2-digit' } : {}) }).format(new Date(value)) : 'No due date';
const fileSize = (value?: number) => !value ? '' : value >= 1024 * 1024 ? `${(value / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(value / 1024))} KB`;

export function MyDocuments({ audience, noLayout }: { audience: Audience; noLayout?: boolean }) {
  const { userData } = useUserContext();
  const [searchParams, setSearchParams] = useSearchParams();
  const [items, setItems] = useState<DocumentAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedChildId, setSelectedChildId] = useState(searchParams.get('child') || '');
  const [selected, setSelected] = useState<DocumentAssignment | null>(null);
  const [history, setHistory] = useState<Array<{event_type:string;actor_name?:string;reason?:string;created_at:string}>>([]);
  const [uploading, setUploading] = useState<DocumentAssignment | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [uploadSuccess, setUploadSuccess] = useState('');
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [issueDateOpen, setIssueDateOpen] = useState(false);
  const [issuedOn, setIssuedOn] = useState('');
  const [yearFilter, setYearFilter] = useState('all');
  const [docActionLoading, setDocActionLoading] = useState<{ id: string; action: 'download' | 'print' } | null>(null);
  const [secureOverrides, setSecureOverrides] = useState<Record<string, boolean>>({});
  const [pendingDocSecure, setPendingDocSecure] = useState<DocumentAssignment | null>(null);
  const [isDocSecureLoading, setIsDocSecureLoading] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const isParent = audience === 'student';
  const isAdmin = audience === 'admin';
  const schoolId = userData?.schoolId;
  const load = async () => {
    if (!schoolId) return;
    setLoading(true);
    try {
      const apiAudience = audience === 'admin' ? undefined : audience;
      const first = await fetchMyDocumentAssignments({ school_id: schoolId, audience: apiAudience, page: 1, limit: 100 });
      const rest = await Promise.all(Array.from({ length: Math.max(0, Math.min(3, Math.ceil(first.total / 100)) - 1) }, (_, index) => fetchMyDocumentAssignments({ school_id: schoolId, audience: apiAudience, page: index + 2, limit: 100 })));
      setItems([first, ...rest].flatMap(page => page.items));
    } catch (error) { console.error('Unable to load documents', error); setUploadError('Unable to load documents. Please refresh and try again.'); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, [schoolId, audience]);
  const children = useMemo(() => Array.from(new Map(items.map(item => [item.subject_name, item])).values()).map(item => ({ id: item.subject_name, name: item.subject_name, initials: item.subject_name.split(' ').map(part => part[0]).join('').slice(0, 2).toUpperCase(), age: '', dob: '', enrollmentProgress: 0, formsCompleted: 0, totalForms: 0, classroomName: item.classroom_name || '' })), [items]);
  useEffect(() => { if (isParent && children.length && !children.some(child => child.id === selectedChildId)) setSelectedChildId(children[0].id); }, [children, isParent, selectedChildId]);
  useEffect(() => { if (isParent && selectedChildId) setSearchParams({ child: selectedChildId }, { replace: true }); }, [isParent, selectedChildId, setSearchParams]);
  useEffect(() => { setYearFilter('all'); }, [selectedChildId]);
  const availableYears = useMemo(() => {
    const s = new Set<string>();
    items.forEach(d => { if (d.form_academic_year) s.add(d.form_academic_year); });
    return Array.from(s).sort((a, b) => b.localeCompare(a));
  }, [items]);
  const visibleItems = useMemo(() => {
    let list = isParent ? items.filter(item => item.subject_name === selectedChildId) : items;
    if (yearFilter !== 'all') list = list.filter(i => i.form_academic_year === yearFilter);
    return list;
  }, [items, isParent, selectedChildId, yearFilter]);
  const handleDocDownload = async (item: DocumentAssignment) => {
    if (!item.latest_submission_id) return;
    setDocActionLoading({ id: item.id, action: 'download' });
    try {
      const { url: dlUrl } = await (await import('../services/api/documentRequests')).documentFileUrl(item.latest_submission_id, true);
      const a = document.createElement('a');
      a.href = dlUrl;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
    } finally { setDocActionLoading(null); }
  };
  const handleDocPrint = async (item: DocumentAssignment) => {
    if (!item.latest_submission_id) return;
    setDocActionLoading({ id: item.id, action: 'print' });
    try {
      const { url } = await (await import('../services/api/documentRequests')).documentFileUrl(item.latest_submission_id);
      const w = window.open(url);
      w?.addEventListener('load', () => { w.print(); });
    } finally { setDocActionLoading(null); }
  };
  const summary = useMemo(() => ({ required: visibleItems.filter(item => ['pending', 'overdue', 'expired'].includes(assignmentStatus(item))).length, submitted: visibleItems.filter(item => assignmentStatus(item) === 'submitted').length, approved: visibleItems.filter(item => assignmentStatus(item) === 'approved').length, rejected: visibleItems.filter(item => assignmentStatus(item) === 'rejected').length }), [visibleItems]);
  const openDetails = async (item: DocumentAssignment) => { setHistory([]); setSelected(item); try { setHistory(await fetchDocumentHistory(item.id)); } catch { setHistory([]); } };
  const startUpload = (item: DocumentAssignment) => { setUploading(item); setUploadError(''); window.setTimeout(() => input.current?.click(), 0); };
  const handleConfirmDocSecure = async () => {
    if (!schoolId || !pendingDocSecure) return;
    const item = pendingDocSecure;
    const current = secureOverrides[item.id] ?? item.is_secure;
    const newVal = !current;
    setIsDocSecureLoading(true);
    setSecureOverrides(prev => ({ ...prev, [item.id]: newVal }));
    try {
      await updateDocumentAssignmentSecureSelf(item.id, schoolId, newVal);
      setPendingDocSecure(null);
    } catch {
      setSecureOverrides(prev => ({ ...prev, [item.id]: current }));
    } finally {
      setIsDocSecureLoading(false);
    }
  };
  const upload = async (file: File, documentIssuedOn?: string) => {
    if (!uploading || isUploading) return;
    if (!['application/pdf', 'image/jpeg', 'image/png'].includes(file.type) || file.size > 10 * 1024 * 1024) { setUploadError('Choose a PDF, JPG/JPEG, or PNG no larger than 10 MB.'); return; }
    setIsUploading(true);
    setUploadError('');
    setUploadSuccess('');
    try {
      const intent = await documentUploadIntent(uploading.id, file);
      const response = await fetch(intent.upload_url, { method: 'PUT', headers: { 'Content-Type': file.type }, body: file });
      if (!response.ok) throw new Error('Upload failed');
      await completeDocumentUpload(uploading.id, { storage_key: intent.storage_key, file_name: file.name, content_type: file.type, file_size_bytes: file.size, ...(documentIssuedOn ? { document_issued_on: documentIssuedOn } : {}) });
      setUploading(null);
      setPendingFile(null);
      setUploadSuccess('Document uploaded successfully.');
      setTimeout(() => setUploadSuccess(''), 5000);
      await load();
    } catch (error) {
      console.error('Document upload failed', error);
      setUploadError(error instanceof Error && error.message ? error.message : 'Document upload failed. Please try again.');
      setTimeout(() => setUploadError(''), 2000);
    }
    finally { setIsUploading(false); }
  };
  const content = <div className={`mx-auto w-full max-w-6xl space-y-6 mt-16 transition-opacity duration-200 ${isUploading ? 'pointer-events-none opacity-60' : ''}`}>
    <section className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-950">{isParent ? 'Documents' : isAdmin ? 'My Documents' : 'Employee Documents'}
          </h1>
          <p className="mt-1 text-sm text-slate-500">View required documents, upload or replace files, and follow their review status.</p>
        </div>
        <Button variant="outline" onClick={() => void load()} disabled={loading || isUploading} className="rounded-xl text-xs font-bold disabled:opacity-50">
          <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>
        {isParent && children.length >
         0 && 
        <div className="border-t border-slate-100">
          <ChildSelector children={children} selectedChildId={selectedChildId} onSelectChild={setSelectedChildId} />
        </div>}
        </section>
        
        {isParent && selectedChildId && 
          <p className="-mt-2 text-sm text-slate-500">
            Showing document requirements for <span className="font-semibold text-slate-700">{selectedChildId}</span>.</p>}<section className="grid grid-cols-2 gap-4 sm:grid-cols-4"><Summary label="Upload required" value={summary.required} /><Summary label="Submitted" value={summary.submitted} /><Summary label="Approved" value={summary.approved} /><Summary label="Re-upload needed" value={summary.rejected} /></section>{availableYears.length > 0 && <div className="flex items-center gap-2"><Select value={yearFilter} onValueChange={setYearFilter}><SelectTrigger className="h-8 w-auto min-w-[130px] text-xs border-slate-200 focus:ring-[#0F2D52]/30"><SelectValue placeholder="All Years" /></SelectTrigger><SelectContent><SelectItem value="all">All Years</SelectItem>{availableYears.map(yr => <SelectItem key={yr} value={yr}>{yr}</SelectItem>)}</SelectContent></Select></div>}{loading ? <div className="py-16 text-center text-sm text-slate-500">Loading documents…</div> : !visibleItems.length ? <div className="rounded-2xl border border-slate-100 bg-white py-16 text-center text-sm text-slate-500">{yearFilter !== 'all' ? 'No documents match the selected year.' : 'No document requests are currently assigned.'}</div> : <section className="grid auto-rows-fr items-stretch gap-5 sm:grid-cols-2">{visibleItems.map(item => <DocumentCard key={item.id} item={item} isSecure={secureOverrides[item.id] ?? item.is_secure} isUploading={isUploading} isDownloading={docActionLoading?.id === item.id && docActionLoading?.action === 'download'} isPrinting={docActionLoading?.id === item.id && docActionLoading?.action === 'print'} onView={() => void openDetails(item)} onUpload={() => startUpload(item)} onDownload={() => void handleDocDownload(item)} onPrint={() => void handleDocPrint(item)} onToggleSecure={() => setPendingDocSecure(item)} />)}</section>}<input ref={input} type="file" accept="application/pdf,image/jpeg,image/png" className="hidden" onChange={e => { const file = e.target.files?.[0]; e.currentTarget.value = ''; if (!file || !uploading) return; if (uploading.validity_period_value) { setPendingFile(file); setIssuedOn(''); setIssueDateOpen(true); } else { void upload(file); } }} /><Dialog open={issueDateOpen} onOpenChange={open => { if (!open && !isUploading) { setIssueDateOpen(false); setPendingFile(null); } }}><DialogContent><DialogHeader><DialogTitle>When was this document issued?</DialogTitle></DialogHeader><div className="space-y-4"><p className="text-sm text-slate-600">Enter the date shown on the document (e.g. issue date, certificate date, or start date).</p><div><label className="mb-1 block text-sm font-semibold">Issue date <span className="text-red-500">*</span></label><input type="date" max={new Date().toISOString().split('T')[0]} value={issuedOn} onChange={e => setIssuedOn(e.target.value)} className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm" disabled={isUploading} />{issuedOn && uploading?.validity_period_value && (() => { const d = new Date(`${issuedOn}T00:00:00`); const unit = uploading.validity_period_unit || 'months'; if (unit === 'days') d.setDate(d.getDate() + uploading.validity_period_value); else if (unit === 'years') d.setFullYear(d.getFullYear() + uploading.validity_period_value); else d.setMonth(d.getMonth() + uploading.validity_period_value); return <p className="mt-1 text-xs text-slate-500">This document will expire on {d.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })}.</p>; })()}</div><div className="flex justify-end gap-2"><Button variant="outline" disabled={isUploading} onClick={() => { setIssueDateOpen(false); setPendingFile(null); }}>Cancel</Button><Button disabled={!issuedOn || !pendingFile || isUploading} onClick={() => { setIssueDateOpen(false); void upload(pendingFile!, issuedOn); }} className="bg-[#0F2D52] text-white disabled:opacity-50"><Upload className="mr-2 h-4 w-4" />{isUploading ? 'Uploading…' : 'Upload document'}</Button></div></div></DialogContent></Dialog>{uploadError && <div className="fixed top-14 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-rose-600 px-4 py-3 text-sm font-medium text-white shadow-lg"><XCircle className="mr-2 inline h-4 w-4" />{uploadError}</div>}{uploadSuccess && <div className="fixed top-24 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-medium text-white shadow-lg flex items-center"><CheckCircle2 className="mr-2 h-4 w-4" />{uploadSuccess}</div>}{isUploading && <div className="fixed top-1/2 left-1/2 z-50 -translate-x-1/2 -translate-y-1/2 rounded-xl bg-slate-800 px-6 py-4 text-sm font-medium text-white shadow-2xl flex items-center"><RefreshCw className="mr-3 h-5 w-5 animate-spin" />Uploading...</div>}<DocumentDetails item={selected} history={history} onClose={() => setSelected(null)} onUpload={() => { if (selected) { setSelected(null); startUpload(selected); } }} />
      {pendingDocSecure !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
            <h2 className="text-base font-extrabold text-slate-900">
              {(secureOverrides[pendingDocSecure.id] ?? pendingDocSecure.is_secure) ? 'Remove Confidential Flag' : 'Mark as Confidential'}
            </h2>
            <p className="text-sm text-slate-600">
              {(secureOverrides[pendingDocSecure.id] ?? pendingDocSecure.is_secure)
                ? <>This will remove the confidential flag from <span className="font-semibold">{pendingDocSecure.document_name}</span>.</>
                : <>This will mark <span className="font-semibold">{pendingDocSecure.document_name}</span> as confidential.</>}
            </p>
            <div className="flex gap-3 justify-end">
              <Button variant="outline" size="sm" className="rounded-xl" onClick={() => setPendingDocSecure(null)} disabled={isDocSecureLoading}>Cancel</Button>
              <Button size="sm" className={`rounded-xl text-white ${(secureOverrides[pendingDocSecure.id] ?? pendingDocSecure.is_secure) ? 'bg-slate-600 hover:bg-slate-700' : 'bg-amber-600 hover:bg-amber-700'}`} onClick={() => void handleConfirmDocSecure()} disabled={isDocSecureLoading}>
                {isDocSecureLoading ? 'Saving...' : (secureOverrides[pendingDocSecure.id] ?? pendingDocSecure.is_secure) ? 'Remove Confidential' : 'Mark Confidential'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>;
  if (noLayout) return <>{content}</>;
  const Wrapper = isParent ? ParentLayout : isAdmin ? AdminLayout : EmployeeLayout;
  return <Wrapper>{content}</Wrapper>;
}

function Summary({ label, value }: { label: string; value: number }) { return <Card className="rounded-2xl border-slate-100 shadow-xs"><CardContent className="p-5"><p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</p><p className="mt-1 text-2xl font-extrabold text-slate-900">{value}</p></CardContent></Card>; }
function ExpiryBadge({ item }: { item: DocumentAssignment }) {
  if (!item.document_expires_on) return null;
  const d = new Date(`${item.document_expires_on}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
  const s = item.expiry_status;
  if (s === 'expired') return <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold bg-red-50 text-red-700"><CalendarClock className="h-3.5 w-3.5" />Expired — re-upload required</span>;
  if (s === 'expiring_today') return <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold bg-orange-50 text-orange-700"><CalendarClock className="h-3.5 w-3.5" />Expires today</span>;
  if (s === 'expiring_tomorrow') return <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold bg-orange-50 text-orange-700"><CalendarClock className="h-3.5 w-3.5" />Expires tomorrow</span>;
  if (s === 'expiring_in_2_days') return <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold bg-amber-50 text-amber-700"><CalendarClock className="h-3.5 w-3.5" />Expires in 2 days</span>;
  if (s === 'expiring_soon') return <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold bg-yellow-50 text-yellow-700"><CalendarClock className="h-3.5 w-3.5" />Expires {d}</span>;
  return <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold bg-slate-100 text-slate-500"><CalendarClock className="h-3.5 w-3.5" />Valid until {d}</span>;
}
function DocumentCard({ item, isSecure, onView, onUpload, onDownload, onPrint, onToggleSecure, isUploading, isDownloading, isPrinting }: { item: DocumentAssignment; isSecure?: boolean; onView: () => void; onUpload: () => void; onDownload?: () => void; onPrint?: () => void; onToggleSecure?: () => void; isUploading?: boolean; isDownloading?: boolean; isPrinting?: boolean }) { const status = assignmentStatus(item); const action = status === 'rejected' || status === 'expired' ? 'Re-upload document' : status === 'submitted' ? 'Replace document' : 'Upload document'; const isApproved = status === 'approved'; const isActioning = isDownloading || isPrinting; return <Card className={`h-full rounded-2xl bg-white shadow-xs ${statusBorder[status]}`}><CardContent className="flex h-full flex-col p-5"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><h2 className="font-bold text-slate-900">{item.document_name}</h2><p className="mt-1 text-sm text-slate-500">{item.instructions}</p></div><span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${statusStyle[status]}`}>{statusLabel[status]}</span></div><div className="mt-4 border-y border-slate-100 py-3 text-sm text-slate-600"><p>Due date: <span className="font-semibold">{date(item.due_date)}</span></p>{item.submitted_at ? <p className="mt-1 text-xs text-slate-500">Submitted {date(item.submitted_at)} · Version {item.version_count}</p> : <p className="mt-1 text-xs text-slate-400">Not submitted yet</p>}{item.document_expires_on && <div className="mt-2"><ExpiryBadge item={item} /></div>}</div><StatusMessage item={item} status={status} /><div className="mt-auto flex flex-wrap gap-2 pt-5">{onToggleSecure && <button type="button" onClick={onToggleSecure} className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold rounded cursor-pointer transition-colors order-5 ${isSecure ? 'bg-amber-100 text-amber-700 hover:bg-amber-200' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}><ShieldCheck className="h-3 w-3" />{isSecure ? 'Confidential' : 'Not Confidential'}</button>}{!isApproved && <Button disabled={isUploading} onClick={onUpload} className="order-1 rounded-xl bg-gradient-to-br from-[#0F2D52] to-[#1E4B83] text-white hover:text-white [&_svg]:text-white disabled:opacity-50"><Upload className="mr-2 h-4 w-4" />{action}</Button>}{item.latest_submission_id && <Button disabled={isUploading || isActioning} variant="outline" onClick={onView} className="order-2 rounded-xl disabled:opacity-50"><Eye className="mr-2 h-4 w-4" />View details</Button>}{isApproved && item.latest_submission_id && <><Button disabled={isActioning} variant="outline" onClick={onDownload} className="order-3 rounded-xl disabled:opacity-50">{isDownloading ? <span className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-[#0F2D52] border-t-transparent inline-block" /> : <Download className="mr-2 h-4 w-4" />}Download</Button><Button disabled={isActioning} variant="outline" onClick={onPrint} className="order-4 rounded-xl disabled:opacity-50">{isPrinting ? <span className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-[#0F2D52] border-t-transparent inline-block" /> : <Printer className="mr-2 h-4 w-4" />}Print</Button></>}</div></CardContent></Card>; }
function StatusMessage({ item, status }: { item: DocumentAssignment; status: Status }) { const message = status === 'rejected' ? <><b>Re-upload instruction:</b> {item.rejection_reason}</> : status === 'approved' ? <><b>Review complete:</b> This document has been approved by the school.</> : status === 'submitted' ? <><b>Under review:</b> Your document was submitted and is waiting for school review.</> : status === 'overdue' ? <><b>Action needed:</b> This document is overdue. Upload it as soon as possible.</> : <><b>Upload guidance:</b> PDF, JPG, or PNG files up to 10 MB are accepted.</>; return <div className={`mt-4 min-h-[76px] rounded-xl p-3 text-sm ${statusStyle[status]}`}>{message}</div>; }
function DocumentDetails({ item, history, onClose, onUpload }: { item: DocumentAssignment | null; history: Array<{event_type:string;actor_name?:string;reason?:string;created_at:string}>; onClose: () => void; onUpload: () => void }) { const [url, setUrl] = useState(''); useEffect(() => { if (!item?.latest_submission_id) { setUrl(''); return; } void documentFileUrl(item.latest_submission_id).then(result => setUrl(result.url)).catch(() => setUrl('')); }, [item?.latest_submission_id]); const status = item ? assignmentStatus(item) : 'pending'; return <Dialog open={Boolean(item)} onOpenChange={open => !open && onClose()}><DialogContent className="max-w-3xl"><DialogHeader><DialogTitle>{item?.document_name}</DialogTitle></DialogHeader>{item && <div className="space-y-4"><div className="min-h-56 overflow-hidden rounded-xl border border-slate-200 bg-slate-50">{url ? item.latest_content_type?.startsWith('image/') ? <img src={url} alt={item.latest_file_name || item.document_name} className="max-h-[55vh] w-full object-contain" /> : <iframe src={url} title={item.document_name} className="h-[55vh] w-full" /> : <div className="flex min-h-56 flex-col items-center justify-center text-slate-500">{item.latest_content_type?.startsWith('image/') ? <FileImage className="mb-3 h-11 w-11" /> : <FileText className="mb-3 h-11 w-11" />}<p>{item.latest_file_name}</p><p className="text-xs">{fileSize(item.latest_file_size_bytes)}</p></div>}</div><div><p className="mb-2 text-sm font-bold text-slate-800">Document history</p><div className="space-y-3">{history.map(entry => <div key={entry.id || `${entry.event_type}-${entry.created_at}`} className="flex gap-3 text-sm"><span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-blue-500" /><div><p className="font-semibold text-slate-700">{entry.event_type.replace(/_/g, ' ')}</p><p className="text-xs text-slate-500">{entry.actor_name || 'School'} · {date(entry.created_at)}</p>{entry.reason && <p className="mt-1 text-xs text-slate-600">{entry.reason}</p>}</div></div>)}</div></div>{status !== 'approved' && <Button onClick={onUpload} className="w-full rounded-xl bg-[#0F2D52] text-white hover:text-white [&_svg]:text-white"><Upload className="mr-2 h-4 w-4" />{status === 'rejected' ? 'Upload corrected document' : 'Replace document'}</Button>}</div>}</DialogContent></Dialog>; }
