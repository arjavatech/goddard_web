import { createPortal } from 'react-dom';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent } from '../../components/ui/card';
import { FileText, Clock, CheckCircle, User, Download, Printer, Eye, LayoutGrid, List, HelpCircle, Search, Upload, CalendarClock, FileImage, CheckCircle2, XCircle, Mail, Phone, Calendar, ShieldCheck } from 'lucide-react';
import { Input } from '../../components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../components/ui/select';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../../components/ui/tabs';
import { EmployeeService, type EmployeeFormAssignment, updateEmployeeFormAssignmentSecureSelf } from '../../services/api/employee';
import { RequestService } from '../../services/api/requests';
import { useUserContext } from '../../contexts/UserContext';
import { useAuth } from '../../services/auth/useAuth';
import { useNavCounts } from '../../contexts/NavCountsContext';
import { StatusBadge } from '../../components/dashboard/StatusBadge';
import { normalizeFormStatus, type NormalizedFormStatus } from '../../lib/formStatus';
import { useNavigate, useLocation } from 'react-router-dom';
import { Button } from '../../components/ui/button';
import { cn } from '../../lib/utils';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../components/ui/dialog';
import { EmployeeGuideContent } from '../../components/EmployeeGuideContent';
import { useToast } from '../../contexts/ToastContext';
import { fetchMyDocumentAssignments, documentUploadIntent, completeDocumentUpload, documentFileUrl, fetchDocumentHistory, updateDocumentAssignmentSecureSelf, type DocumentAssignment } from '../../services/api/documentRequests';
import { PROGRESS, FORMS_PROGRESS_LEGEND, DOCS_PROGRESS_LEGEND } from '../../lib/statusColors';

type EnrichedAssignment = EmployeeFormAssignment & {
  formTitle: string;
  formDescription: string;
  normalizedStatus: NormalizedFormStatus;
};

// ── Document helpers (mirrored from FormsDocuments for visual consistency) ──
type DocStatus = 'pending' | 'submitted' | 'approved' | 'rejected' | 'overdue' | 'expired';
const DOC_STATUS_STYLE: Record<DocStatus, string> = {
  pending: 'bg-amber-50 text-amber-700',
  submitted: 'bg-blue-50 text-blue-700',
  approved: 'bg-emerald-50 text-emerald-700',
  rejected: 'bg-red-100 text-red-800',
  overdue: 'bg-rose-50 text-rose-700',
  expired: 'bg-rose-50 text-rose-700',
};
const DOC_STATUS_BORDER: Record<DocStatus, string> = {
  pending: 'border-amber-200',
  submitted: 'border-blue-200',
  approved: 'border-emerald-200',
  rejected: 'border-red-700',
  overdue: 'border-rose-300',
  expired: 'border-rose-300',
};
const DOC_STATUS_LABEL: Record<DocStatus, string> = {
  pending: 'Upload required',
  submitted: 'Submitted',
  approved: 'Approved',
  rejected: 'Re-upload required',
  overdue: 'Overdue · upload required',
  expired: 'Expired · re-upload required',
};
const docEffectiveStatus = (doc: DocumentAssignment): DocStatus => {
  if (doc.expiry_status === 'expired') return 'expired';
  if (doc.derived_status === 'overdue') return 'overdue';
  return doc.status as DocStatus;
};
const fmtDate = (v?: string | null) =>
  v ? new Intl.DateTimeFormat('en-US', { month: 'short', day: '2-digit', year: 'numeric' }).format(new Date(v)) : '—';

function DocExpiryBadge({ doc }: { doc: DocumentAssignment }) {
  if (!doc.document_expires_on) return null;
  const d = fmtDate(doc.document_expires_on);
  const s = doc.expiry_status;
  if (s === 'expired') return <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold bg-red-50 text-red-700"><CalendarClock className="h-3.5 w-3.5" />Expired — re-upload required</span>;
  if (s === 'expiring_today') return <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold bg-orange-50 text-orange-700"><CalendarClock className="h-3.5 w-3.5" />Expires today</span>;
  if (s === 'expiring_tomorrow') return <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold bg-orange-50 text-orange-700"><CalendarClock className="h-3.5 w-3.5" />Expires tomorrow</span>;
  if (s === 'expiring_in_2_days') return <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold bg-amber-50 text-amber-700"><CalendarClock className="h-3.5 w-3.5" />Expires in 2 days</span>;
  if (s === 'expiring_soon') return <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold bg-yellow-50 text-yellow-700"><CalendarClock className="h-3.5 w-3.5" />Expires {d}</span>;
  return <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold bg-slate-100 text-slate-500"><CalendarClock className="h-3.5 w-3.5" />Valid until {d}</span>;
}

function CompactDocCard({ doc, onClick, onView, onUpload, onDownload, onPrint, isDownloading, isPrinting, onToggleSecure }: {
  doc: DocumentAssignment;
  onClick: () => void;
  onView?: () => void;
  onUpload?: () => void;
  onDownload?: () => void;
  onPrint?: () => void;
  isDownloading?: boolean;
  isPrinting?: boolean;
  onToggleSecure?: () => void;
}) {
  const status = docEffectiveStatus(doc);
  return (
    <div
      onClick={onClick}
      className={`flex flex-col rounded-xl border bg-white hover:bg-slate-50 cursor-pointer transition-colors ${DOC_STATUS_BORDER[status]}`}
    >
      <div className="flex items-center gap-3 p-3 min-h-[76px]">
        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-slate-500 to-slate-700 flex items-center justify-center flex-shrink-0">
          <FileText className="h-3.5 w-3.5 text-white" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-sm text-slate-900 truncate leading-tight">{doc.document_name}</p>
          <p className="text-xs text-slate-400 mt-0.5">Due: {fmtDate(doc.due_date)}</p>
          {doc.submitted_at && <p className="text-xs text-slate-400">Submitted: {fmtDate(doc.submitted_at)} · v{doc.version_count}</p>}
        </div>
        <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${DOC_STATUS_STYLE[status]}`}>
            {DOC_STATUS_LABEL[status]}
          </span>
          <div className="flex gap-1" onClick={e => e.stopPropagation()}>
            <Button variant="outline" size="icon" className="h-6 w-6 rounded-lg text-slate-400 border-slate-200 hover:text-[#0F2D52] hover:border-[#0F2D52]" onClick={() => onView?.()} title="View details">
              <Eye className="h-3 w-3" />
            </Button>
            {status === 'approved' && doc.latest_submission_id ? (
              <>
                <Button variant="outline" size="icon" disabled={isDownloading || isPrinting} className="h-6 w-6 rounded-lg text-slate-400 border-slate-200 hover:text-[#0F2D52] hover:border-[#0F2D52] disabled:opacity-50" onClick={() => onDownload?.()} title="Download">
                  {isDownloading ? <span className="h-3 w-3 animate-spin rounded-full border-2 border-[#0F2D52] border-t-transparent" /> : <Download className="h-3 w-3" />}
                </Button>
                <Button variant="outline" size="icon" disabled={isDownloading || isPrinting} className="h-6 w-6 rounded-lg text-slate-400 border-slate-200 hover:text-[#0F2D52] hover:border-[#0F2D52] disabled:opacity-50" onClick={() => onPrint?.()} title="Print">
                  {isPrinting ? <span className="h-3 w-3 animate-spin rounded-full border-2 border-[#0F2D52] border-t-transparent" /> : <Printer className="h-3 w-3" />}
                </Button>
              </>
            ) : (
              <Button variant="outline" size="icon" className="h-6 w-6 rounded-lg text-slate-400 border-slate-200 hover:text-[#0F2D52] hover:border-[#0F2D52]" onClick={() => onUpload?.()} title="Upload document">
                <Upload className="h-3 w-3" />
              </Button>
            )}
          </div>
        </div>
      </div>
      {(doc.document_expires_on || onToggleSecure) && (
        <div className="flex items-center justify-between px-3 pb-3 gap-2">
          <div className="flex-1">
            {doc.document_expires_on && <DocExpiryBadge doc={doc} />}
          </div>
          {onToggleSecure && (
            <button type="button" onClick={e => { e.stopPropagation(); onToggleSecure(); }}
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold rounded cursor-pointer transition-colors ${doc.is_secure ? 'bg-amber-100 text-amber-700 hover:bg-amber-200' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}>
              <ShieldCheck className="h-3 w-3" />{doc.is_secure ? 'Secure' : 'Not Secure'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function DocDetailsModal({ doc, history, isHistoryLoading, onClose, onUpload, isUploading }: {
  doc: DocumentAssignment | null;
  history: Array<{id?: string; event_type: string; actor_name?: string; reason?: string; created_at: string}>;
  isHistoryLoading: boolean;
  onClose: () => void;
  onUpload: (doc: DocumentAssignment) => void;
  isUploading: boolean;
}) {
  const [url, setUrl] = useState('');
  const [isModalDownloading, setIsModalDownloading] = useState(false);
  const [isModalPrinting, setIsModalPrinting] = useState(false);
  useEffect(() => {
    if (!doc?.latest_submission_id) { setUrl(''); return; }
    void documentFileUrl(doc.latest_submission_id).then(r => setUrl(r.url)).catch(() => setUrl(''));
  }, [doc?.latest_submission_id]);
  const status = doc ? docEffectiveStatus(doc) : 'pending';
  return (
    <Dialog open={Boolean(doc)} onOpenChange={open => !open && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{doc?.document_name}</DialogTitle>
        </DialogHeader>
        {doc && (
          <div className="space-y-4">
            {doc.instructions && (
              <p className="text-sm text-slate-500">{doc.instructions}</p>
            )}
            <div className={`rounded-xl p-3 text-sm ${DOC_STATUS_STYLE[status]}`}>
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="font-bold">{DOC_STATUS_LABEL[status]}</span>
                <span className="text-xs">Due: {fmtDate(doc.due_date)}</span>
              </div>
              {doc.submitted_at && <p className="mt-1 text-xs opacity-80">Submitted {fmtDate(doc.submitted_at)} · Version {doc.version_count}</p>}
              <p className="mt-1.5 text-xs opacity-90">
                {status === 'rejected' && <><b>Re-upload instruction:</b> {doc.rejection_reason || 'Please re-upload the document.'}</>}
                {status === 'approved' && <><b>Review complete:</b> This document has been approved by the school.</>}
                {status === 'submitted' && <><b>Under review:</b> Your document was submitted and is waiting for school review.</>}
                {status === 'overdue' && <><b>Action needed:</b> This document is overdue. Upload it as soon as possible.</>}
                {status === 'pending' && <><b>Upload guidance:</b> PDF, JPG, or PNG files up to 10 MB are accepted.</>}
              </p>
            </div>
            {doc.document_expires_on && <DocExpiryBadge doc={doc} />}
            <div className="min-h-48 overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
              {url ? (
                doc.latest_content_type?.startsWith('image/') ?
                  <img src={url} alt={doc.latest_file_name || doc.document_name} className="max-h-[50vh] w-full object-contain" /> :
                  <iframe src={url} title={doc.document_name} className="h-[50vh] w-full" />
              ) : (
                <div className="flex min-h-48 flex-col items-center justify-center text-slate-400 gap-2">
                  {doc.latest_content_type?.startsWith('image/') ? <FileImage className="h-10 w-10" /> : <FileText className="h-10 w-10" />}
                  <p className="text-sm">{doc.latest_file_name || (doc.latest_submission_id ? 'Loading preview…' : 'No file submitted yet')}</p>
                </div>
              )}
            </div>
            {url && status !== 'rejected' && (
              <div className="flex gap-2">
                <Button variant="outline" disabled={isModalDownloading || isModalPrinting}
                  onClick={async () => {
                    setIsModalDownloading(true);
                    try {
                      const { url: dlUrl } = await documentFileUrl(doc.latest_submission_id!, true);
                      const a = document.createElement('a');
                      a.href = dlUrl;
                      document.body.appendChild(a); a.click(); document.body.removeChild(a);
                    } finally { setIsModalDownloading(false); }
                  }} className="flex-1 rounded-xl text-xs font-semibold">
                  {isModalDownloading
                    ? <><span className="mr-2 h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent inline-block" />Downloading…</>
                    : <><Download className="mr-2 h-3.5 w-3.5" />Download</>}
                </Button>
                <Button variant="outline" disabled={isModalDownloading || isModalPrinting}
                  onClick={() => {
                    setIsModalPrinting(true);
                    const pid = `pf-${Date.now()}`;
                    const iframe = document.createElement('iframe');
                    iframe.id = pid;
                    iframe.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;z-index:9999;border:none;visibility:hidden;';
                    document.body.appendChild(iframe);
                    const style = document.createElement('style');
                    style.id = `${pid}-s`;
                    style.textContent = `@media print{body>*:not(#${pid}){display:none !important}#${pid}{display:block !important;visibility:visible !important;position:fixed;top:0;left:0;width:100%;height:100%}}`;
                    document.head.appendChild(style);
                    const cleanup = () => { document.getElementById(pid)?.remove(); document.getElementById(`${pid}-s`)?.remove(); setIsModalPrinting(false); };
                    iframe.onload = () => { setTimeout(() => { window.print(); setTimeout(cleanup, 1000); }, 500); };
                    iframe.src = url;
                    setTimeout(cleanup, 20000);
                  }} className="flex-1 rounded-xl text-xs font-semibold">
                  {isModalPrinting
                    ? <><span className="mr-2 h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent inline-block" />Printing…</>
                    : <><Printer className="mr-2 h-3.5 w-3.5" />Print</>}
                </Button>
              </div>
            )}
            {(isHistoryLoading || history.length > 0) && (
              <div>
                <p className="mb-2 text-sm font-bold text-slate-800">Document history</p>
                {isHistoryLoading ? (
                  <div className="space-y-3">
                    {[1, 2].map(i => (
                      <div key={i} className="flex gap-3">
                        <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-slate-200 animate-pulse" />
                        <div className="flex-1 space-y-1.5">
                          <div className="h-3 w-32 rounded bg-slate-200 animate-pulse" />
                          <div className="h-2.5 w-20 rounded bg-slate-100 animate-pulse" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {history.map(entry => (
                      <div key={entry.id || `${entry.event_type}-${entry.created_at}`} className="flex gap-3 text-sm">
                        <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-blue-500" />
                        <div>
                          <p className="font-semibold text-slate-700">{entry.event_type.replace(/_/g, ' ')}</p>
                          <p className="text-xs text-slate-500">{entry.actor_name || 'School'} · {fmtDate(entry.created_at)}</p>
                          {entry.reason && <p className="mt-1 text-xs text-slate-600">{entry.reason}</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
            {status !== 'approved' && (
              <Button disabled={isUploading} onClick={() => onUpload(doc)}
                className="w-full rounded-xl bg-gradient-to-br from-[#0F2D52] to-[#1E4B83] text-white hover:text-white [&_svg]:text-white disabled:opacity-50">
                <Upload className="mr-2 h-4 w-4" />
                {isUploading ? 'Uploading…' : status === 'rejected' ? 'Upload corrected document' : status === 'submitted' ? 'Replace document' : 'Upload document'}
              </Button>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function DetailItem({ icon, value }: { icon: ReactNode; value: string }) {
  return (
    <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
      <span className="text-slate-400 flex-shrink-0">{icon}</span>
      <span className="truncate">{value}</span>
    </div>
  );
}

function EmployeeAccountInfo({ employee, userData }: {
  employee: import('../../services/api/employee').Employee | null;
  userData: any;
}) {
  const name = `${userData?.firstName || ''} ${userData?.lastName || ''}`.trim() || userData?.email || 'Teacher';
  const initials = ((userData?.firstName?.[0] || '') + (userData?.lastName?.[0] || '')).toUpperCase();
  const phone = employee?.phone;
  const salaryDate = employee?.salaryDate;
  const hasDetails = !!(phone || salaryDate);

  return (
    <Card className="rounded-2xl border border-slate-100 shadow-sm overflow-hidden bg-white">
      <div className="bg-gradient-to-r from-[#0F2D52] to-[#1a6fc4] px-4 py-3 flex items-center gap-2">
        <div className="w-6 h-6 rounded-md bg-white/15 flex items-center justify-center flex-shrink-0">
          <User className="w-3.5 h-3.5 text-white" />
        </div>
        <span className="text-[11px] font-bold uppercase tracking-widest text-white/90">Account Information</span>
      </div>
      <CardContent className="pt-4 pb-4">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          {/* Avatar + name + email */}
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-[#003c77] text-white flex items-center justify-center font-bold text-sm flex-shrink-0">
              {initials || <User className="w-4 h-4" />}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-800">{name}</p>
              {userData?.email && (
                <div className="flex items-center gap-1 mt-0.5">
                  <Mail className="w-3 h-3 text-slate-400 flex-shrink-0" />
                  <a href={`mailto:${userData.email}`} className="text-[11px] text-slate-500 hover:text-[#1a6fc4] truncate transition-colors">
                    {userData.email}
                  </a>
                </div>
              )}
            </div>
          </div>
          {hasDetails && <div className="hidden sm:block w-px h-8 bg-slate-100 flex-shrink-0" />}
          {hasDetails && (
            <div className="flex flex-wrap gap-x-4 gap-y-1 items-center">
              {phone && <DetailItem icon={<Phone className="w-3 h-3" />} value={phone} />}
              {salaryDate && <DetailItem icon={<Calendar className="w-3 h-3" />} value={`Salary: ${salaryDate}`} />}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export function EmployeeDashboard() {
  const { userData, schoolSubdomain } = useUserContext();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { showToast } = useToast();
  const { setFormsNeedingRevision } = useNavCounts();

  // Forms state
  const [assignments, setAssignments] = useState<EnrichedAssignment[]>([]);
  const [employee, setEmployee] = useState<import('../../services/api/employee').Employee | null>(null);
  const [, setPendingRequestsCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'card' | 'table'>('card');
  const [showGuide, setShowGuide] = useState(false);
  const [userOverride, setUserOverride] = useState(false);
  const [docViewMode, setDocViewMode] = useState<'card' | 'table'>('card');
  const [docUserOverride, setDocUserOverride] = useState(false);
  const [loadingAction, setLoadingAction] = useState<{ id: string; action: 'download' | 'print' } | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [yearFilter, setYearFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'assignedOn' | 'dueDate' | 'title'>('assignedOn');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Section tab
  const [sectionTab, setSectionTab] = useState<'forms' | 'documents'>('forms');

  // Document state
  const [docs, setDocs] = useState<DocumentAssignment[]>([]);
  const [docsLoading, setDocsLoading] = useState(false);
  const [docsSearch, setDocsSearch] = useState('');
  const [docsStatusFilter, setDocsStatusFilter] = useState('all');
  const [docSelected, setDocSelected] = useState<DocumentAssignment | null>(null);
  const [docHistory, setDocHistory] = useState<Array<{id?: string; event_type: string; actor_name?: string; reason?: string; created_at: string}>>([]);
  const [docHistoryLoading, setDocHistoryLoading] = useState(false);
  const [docUploading, setDocUploading] = useState<DocumentAssignment | null>(null);
  const [docIsUploading, setDocIsUploading] = useState(false);
  const [docUploadError, setDocUploadError] = useState('');
  const [docUploadSuccess, setDocUploadSuccess] = useState('');
  const [docPendingFile, setDocPendingFile] = useState<File | null>(null);
  const [docIssuedOn, setDocIssuedOn] = useState('');
  const [docIssueDateOpen, setDocIssueDateOpen] = useState(false);
  const docFileInputRef = useRef<HTMLInputElement>(null);
  const [docActionLoading, setDocActionLoading] = useState<{ docId: string; action: 'download' | 'print' } | null>(null);
  const [pendingDocSecure, setPendingDocSecure] = useState<DocumentAssignment | null>(null);
  const [isDocSecureLoading, setIsDocSecureLoading] = useState(false);
  const handleConfirmDocSecure = async () => {
    if (!pendingDocSecure || !userData?.schoolId) return;
    const newVal = !pendingDocSecure.is_secure;
    setIsDocSecureLoading(true);
    try {
      await updateDocumentAssignmentSecureSelf(pendingDocSecure.id, userData.schoolId, newVal);
      const data = await fetchMyDocumentAssignments({ school_id: userData.schoolId, audience: 'employee', page: 1, limit: 100 });
      setDocs(data.items);
    } catch { /* ignore */ } finally {
      setIsDocSecureLoading(false);
      setPendingDocSecure(null);
    }
  };
  const [pendingFormSecure, setPendingFormSecure] = useState<EnrichedAssignment | null>(null);
  const [isFormSecureLoading, setIsFormSecureLoading] = useState(false);
  const handleConfirmFormSecure = async () => {
    if (!pendingFormSecure || !userData?.schoolId || !employee) return;
    const newVal = !pendingFormSecure.isSecure;
    setIsFormSecureLoading(true);
    try {
      await updateEmployeeFormAssignmentSecureSelf(pendingFormSecure.id, userData.schoolId, newVal);
      const rawAssignments = await EmployeeService.fetchEmployeeFormAssignments(employee.id);
      setAssignments(rawAssignments.map(a => ({
        ...a,
        formTitle: a.formName || 'Employee Form',
        formDescription: a.dueDate ? `Due: ${a.dueDate}` : 'Required documentation',
        normalizedStatus: normalizeFormStatus(a.status),
      })));
    } catch { /* ignore */ } finally {
      setIsFormSecureLoading(false);
      setPendingFormSecure(null);
    }
  };

  const handleViewModeChange = (mode: 'card' | 'table') => {
    setViewMode(mode);
    setUserOverride(true);
    localStorage.setItem('empDashFormsViewMode', mode);
  };

  const handleDocViewModeChange = (mode: 'card' | 'table') => {
    setDocViewMode(mode);
    setDocUserOverride(true);
    localStorage.setItem('empDashDocsViewMode', mode);
  };

  // Auto-switch view mode on resize, unless user overrode
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const handler = (e: MediaQueryListEvent | MediaQueryList) => {
      if (!userOverride) setViewMode(e.matches ? 'card' : 'table');
    };
    handler(mq);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [userOverride]);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const handler = (e: MediaQueryListEvent | MediaQueryList) => {
      if (!docUserOverride) setDocViewMode(e.matches ? 'card' : 'table');
    };
    handler(mq);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [docUserOverride]);

  // Toast on return from form submission
  useEffect(() => {
    if ((location.state as any)?.formCompleted) {
      showToast('success', 'Form submitted successfully');
      window.history.replaceState({}, '');
    }
  }, [location.state]);

  // Load forms
  useEffect(() => {
    let isMounted = true;
    (async () => {
      try {
        if (!userData?.schoolId) return;
        setLoading(true);
        const emp = await EmployeeService.fetchCurrentEmployee(userData.schoolId);
        if (!isMounted) return;
        setEmployee(emp);
        const empId = emp.userId || user?.id || userData.email || '';
        const [rawAssignments, allRequests] = await Promise.all([
          EmployeeService.fetchEmployeeFormAssignments(emp.id),
          RequestService.fetchRequests(userData.schoolId, 'employee', empId).catch(() => [] as import('../../services/api/requests').Request[]),
        ]);
        if (!isMounted) return;
        setPendingRequestsCount(allRequests.filter(r => r.status === 'Pending').length);
        const enriched = rawAssignments.map(assignment => ({
          ...assignment,
          formTitle: assignment.formName || 'Employee Form',
          formDescription: assignment.dueDate ? `Due: ${assignment.dueDate}` : 'Required documentation',
          normalizedStatus: normalizeFormStatus(assignment.status),
        }));
        setAssignments(enriched);
        setFormsNeedingRevision(enriched.filter(a => a.normalizedStatus === 'Needs Revision').length);
      } catch (err) {
        if (isMounted) setError("We couldn't load your dashboard details right now. Please try again shortly.");
      } finally {
        if (isMounted) setLoading(false);
      }
    })();
    return () => { isMounted = false; };
  }, [userData?.schoolId, location.key, setFormsNeedingRevision]);

  // Load documents
  useEffect(() => {
    let isMounted = true;
    (async () => {
      setDocsLoading(true);
      try {
        const data = await fetchMyDocumentAssignments({ school_id: userData?.schoolId ?? undefined, audience: 'employee', page: 1, limit: 100 });
        if (isMounted) setDocs(data.items);
      } catch { /* ignore */ }
      finally { if (isMounted) setDocsLoading(false); }
    })();
    return () => { isMounted = false; };
  }, [userData?.schoolId]);

  const totalForms = assignments.length;
  const completedForms = assignments.filter(a => a.normalizedStatus === 'Approved' || a.normalizedStatus === 'Submitted').length;
  const pendingForms = assignments.filter(a => a.normalizedStatus !== 'Approved' && a.normalizedStatus !== 'Submitted').length;
  const progress = totalForms > 0 ? Math.round((completedForms / totalForms) * 100) : 0;

  const docsApproved = docs.filter(d => docEffectiveStatus(d) === 'approved').length;
  const docsPendingCount = docs.filter(d => { const s = docEffectiveStatus(d); return s === 'pending' || s === 'overdue' || s === 'expired' || s === 'rejected'; }).length;
  const docsProgress = docs.length > 0 ? Math.round((docsApproved / docs.length) * 100) : 0;

  // Segmented bar percentages — forms
  const _ft = totalForms || 1;
  const formApprovedPct = (assignments.filter(a => a.normalizedStatus === 'Approved').length / _ft) * 100;
  const formInReviewPct = (assignments.filter(a => a.normalizedStatus === 'Submitted' || a.normalizedStatus === 'In Progress').length / _ft) * 100;
  const formNeedsRevisionPct = (assignments.filter(a => a.normalizedStatus === 'Needs Revision').length / _ft) * 100;
  const formDraftPct = (assignments.filter(a => a.normalizedStatus === 'Draft').length / _ft) * 100;

  // Segmented bar percentages — docs
  const _dt = docs.length || 1;
  const docApprovedPct = (docs.filter(d => docEffectiveStatus(d) === 'approved').length / _dt) * 100;
  const docSubmittedPct = (docs.filter(d => docEffectiveStatus(d) === 'submitted').length / _dt) * 100;
  const docPendingPct = (docs.filter(d => docEffectiveStatus(d) === 'pending').length / _dt) * 100;
  const docNeedsAttentionPct = (docs.filter(d => { const s = docEffectiveStatus(d); return s === 'overdue' || s === 'expired' || s === 'rejected'; }).length / _dt) * 100;

  const handleOpenForm = (assignment: EnrichedAssignment) => {
    navigate(`/${schoolSubdomain}/teacher/form/${assignment.id}`, {
      state: { assignment, assignments, completedCount: completedForms, totalForms }
    });
  };

  const handleDownload = async (a: EnrichedAssignment) => {
    if (!a.recentPdfLink) return;
    setLoadingAction({ id: a.id, action: 'download' });
    try {
      const res = await fetch(a.recentPdfLink);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const el = document.createElement('a');
      el.href = url; el.download = `${a.approvedFormName || a.formTitle}.pdf`;
      document.body.appendChild(el); el.click(); el.remove();
      URL.revokeObjectURL(url);
    } finally { setLoadingAction(null); }
  };

  const handlePrint = async (a: EnrichedAssignment) => {
    if (!a.recentPdfLink) return;
    setLoadingAction({ id: a.id, action: 'print' });
    try {
      const res = await fetch(a.recentPdfLink);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const w = window.open(url);
      w?.addEventListener('load', () => { w.print(); URL.revokeObjectURL(url); });
    } finally { setLoadingAction(null); }
  };

  const availableYears = useMemo(() => {
    const s = new Set<string>();
    assignments.forEach(a => { const y = a.assignedOn?.slice(0, 4); if (y) s.add(y); });
    return Array.from(s).sort((a, b) => b.localeCompare(a));
  }, [assignments]);

  const displayedAssignments = useMemo(() => {
    let items = [...assignments];
    if (search) items = items.filter(a => a.formTitle.toLowerCase().includes(search.toLowerCase()));
    if (statusFilter !== 'all') items = items.filter(a => a.normalizedStatus === statusFilter);
    if (yearFilter !== 'all') items = items.filter(a => a.assignedOn?.slice(0, 4) === yearFilter);
    items.sort((a, b) => {
      const va = sortBy === 'title' ? a.formTitle : sortBy === 'dueDate' ? (a.dueDate || '') : (a.assignedOn || '');
      const vb = sortBy === 'title' ? b.formTitle : sortBy === 'dueDate' ? (b.dueDate || '') : (b.assignedOn || '');
      return sortOrder === 'asc' ? va.localeCompare(vb) : vb.localeCompare(va);
    });
    return items;
  }, [assignments, search, statusFilter, yearFilter, sortBy, sortOrder]);

  const displayedDocs = useMemo(() => {
    let items = [...docs];
    if (docsSearch) items = items.filter(d => d.document_name.toLowerCase().includes(docsSearch.toLowerCase()));
    if (docsStatusFilter !== 'all') items = items.filter(d => docEffectiveStatus(d) === docsStatusFilter);
    return items;
  }, [docs, docsSearch, docsStatusFilter]);

  // Document handlers
  const openDocDetails = async (doc: DocumentAssignment) => {
    setDocHistory([]);
    setDocHistoryLoading(true);
    setDocSelected(doc);
    try { setDocHistory(await fetchDocumentHistory(doc.id)); } catch { setDocHistory([]); } finally { setDocHistoryLoading(false); }
  };
  const startDocUpload = (doc: DocumentAssignment) => {
    setDocUploading(doc);
    setDocUploadError('');
    window.setTimeout(() => docFileInputRef.current?.click(), 0);
  };
  const uploadDoc = async (file: File, documentIssuedOn?: string) => {
    if (!docUploading || docIsUploading) return;
    if (!['application/pdf', 'image/jpeg', 'image/png'].includes(file.type) || file.size > 10 * 1024 * 1024) {
      setDocUploadError('Choose a PDF, JPG/JPEG, or PNG no larger than 10 MB.');
      return;
    }
    setDocIsUploading(true);
    setDocUploadError('');
    setDocUploadSuccess('');
    try {
      const intent = await documentUploadIntent(docUploading.id, file);
      const res = await fetch(intent.upload_url, { method: 'PUT', headers: { 'Content-Type': file.type }, body: file });
      if (!res.ok) throw new Error('Upload failed');
      await completeDocumentUpload(docUploading.id, {
        storage_key: intent.storage_key,
        file_name: file.name,
        content_type: file.type,
        file_size_bytes: file.size,
        ...(documentIssuedOn ? { document_issued_on: documentIssuedOn } : {}),
      });
      setDocUploading(null);
      setDocPendingFile(null);
      setDocUploadSuccess('Document uploaded successfully.');
      setTimeout(() => setDocUploadSuccess(''), 5000);
      setDocSelected(null);
      const data = await fetchMyDocumentAssignments({ school_id: userData?.schoolId ?? undefined, audience: 'employee', page: 1, limit: 100 });
      setDocs(data.items);
    } catch (err) {
      setDocUploadError(err instanceof Error ? err.message : 'Upload failed. Please try again.');
      setTimeout(() => setDocUploadError(''), 3000);
    } finally {
      setDocIsUploading(false);
    }
  };
  const handleDocCardDownload = async (doc: DocumentAssignment) => {
    if (!doc.latest_submission_id) return;
    setDocActionLoading({ docId: doc.id, action: 'download' });
    try {
      const { url: dlUrl } = await documentFileUrl(doc.latest_submission_id, true);
      const a = document.createElement('a');
      a.href = dlUrl;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
    } catch { /* ignore */ } finally { setDocActionLoading(null); }
  };
  const handleDocCardPrint = async (doc: DocumentAssignment) => {
    if (!doc.latest_submission_id) return;
    setDocActionLoading({ docId: doc.id, action: 'print' });
    try {
      const { url } = await documentFileUrl(doc.latest_submission_id);
      const pw = window.open(url, '_blank');
      if (pw) pw.addEventListener('load', () => setTimeout(() => pw.print(), 500));
    } catch { /* ignore */ } finally { setDocActionLoading(null); }
  };

  return (
    <>
      <div className="w-full px-2 sm:px-3 lg:px-4 py-0 pb-8">
        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="py-16 text-center text-muted-foreground text-sm flex items-center justify-center min-h-screen">
            <div className="animate-pulse">
              <div className="animate-spin rounded-full border-b-2 border-[#0F2D52] mx-auto mb-3 h-8 w-8"></div>
              <p className="text-slate-500 text-sm font-semibold">Loading employee dashboard...</p>
            </div>
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="space-y-4"
          >
            {/* Account Information — full width */}
            <div className="mt-16 animate-fade-in-up" style={{ animationDelay: '0.04s' }}>
              <EmployeeAccountInfo employee={employee} userData={userData} />
            </div>

            {/* Progress row: Form Completion (left) + Document Status (right) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
              {/* Form Completion Progress */}
              <div className="animate-fade-in-up" style={{ animationDelay: '0.08s' }}>
                <Card className="border-slate-100 shadow-sm rounded-2xl overflow-hidden bg-white h-full">
                  <CardContent className="p-5 sm:p-6">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h2 className="text-base sm:text-lg font-bold text-slate-900">Form Completion Progress</h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {completedForms} of {totalForms} assigned forms completed
                        </p>
                      </div>
                      <div className="relative w-16 h-16 flex-shrink-0">
                        <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                          <circle cx="50" cy="50" r="42" className="text-slate-100 stroke-current" strokeWidth="10" fill="none" />
                          <circle
                            cx="50" cy="50" r="42"
                            className="text-[#0F2D52] stroke-current transition-all duration-1000 ease-out"
                            strokeWidth="10" fill="none"
                            strokeDasharray="264"
                            strokeDashoffset={264 - (264 * progress) / 100}
                            strokeLinecap="round"
                          />
                        </svg>
                        <div className="absolute inset-0 flex items-center justify-center">
                          <span className="text-sm font-extrabold text-[#0F2D52]">{progress}%</span>
                        </div>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-3 mt-2">
                      {[
                        { label: 'Total', value: totalForms, color: 'bg-slate-50 text-slate-700', icon: FileText },
                        { label: 'Completed', value: completedForms, color: 'bg-emerald-50 text-emerald-700', icon: CheckCircle },
                        { label: 'Pending', value: pendingForms, color: 'bg-amber-50 text-amber-700', icon: Clock },
                      ].map(({ label, value, color, icon: Icon }) => (
                        <div key={label} className={`rounded-xl p-3 ${color} flex flex-col items-center gap-1`}>
                          <Icon className="w-4 h-4 opacity-70" />
                          <span className="text-xl font-extrabold leading-none">{value}</span>
                          <span className="text-[10px] font-bold uppercase tracking-wider opacity-70">{label}</span>
                        </div>
                      ))}
                    </div>
                    <div className="mt-4">
                      <div className="flex justify-between text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                        <span>Overall Progress</span>
                        <span>{progress}%</span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden flex">
                        {formApprovedPct > 0 && <div className="h-full transition-all duration-500 ease-out" style={{ width: `${formApprovedPct}%`, background: PROGRESS.APPROVED }} />}
                        {formInReviewPct > 0 && <div className="h-full transition-all duration-500 ease-out" style={{ width: `${formInReviewPct}%`, background: PROGRESS.ACTION }} />}
                        {formNeedsRevisionPct > 0 && <div className="h-full transition-all duration-500 ease-out" style={{ width: `${formNeedsRevisionPct}%`, background: PROGRESS.URGENT }} />}
                        {formDraftPct > 0 && <div className="h-full transition-all duration-500 ease-out" style={{ width: `${formDraftPct}%`, background: PROGRESS.DRAFT }} />}
                      </div>
                      <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2">
                        {FORMS_PROGRESS_LEGEND.map(({ hex, label }) => (
                          <div key={label} className="flex items-center gap-1">
                            <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: hex }} />
                            <span className="text-[10px] text-slate-400">{label}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Document Status */}
              <div className="animate-fade-in-up" style={{ animationDelay: '0.12s' }}>
                <Card className="border-slate-100 shadow-sm rounded-2xl overflow-hidden bg-white h-full">
                  <CardContent className="p-5 sm:p-6">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h2 className="text-base sm:text-lg font-bold text-slate-900">Document Status</h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {docsLoading ? 'Loading…' : `${docsApproved} of ${docs.length} documents approved`}
                        </p>
                      </div>
                      <div className="relative w-16 h-16 flex-shrink-0">
                        <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                          <circle cx="50" cy="50" r="42" className="text-slate-100 stroke-current" strokeWidth="10" fill="none" />
                          <circle
                            cx="50" cy="50" r="42"
                            className="text-[#0F2D52] stroke-current transition-all duration-1000 ease-out"
                            strokeWidth="10" fill="none"
                            strokeDasharray="264"
                            strokeDashoffset={264 - (264 * docsProgress) / 100}
                            strokeLinecap="round"
                          />
                        </svg>
                        <div className="absolute inset-0 flex items-center justify-center">
                          <span className="text-sm font-extrabold text-[#0F2D52]">{docsProgress}%</span>
                        </div>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-3 mt-2">
                      {[
                        { label: 'Total', value: docs.length, color: 'bg-slate-50 text-slate-700', icon: FileText },
                        { label: 'Approved', value: docsApproved, color: 'bg-emerald-50 text-emerald-700', icon: CheckCircle },
                        { label: 'Pending', value: docsPendingCount, color: 'bg-amber-50 text-amber-700', icon: Clock },
                      ].map(({ label, value, color, icon: Icon }) => (
                        <div key={label} className={`rounded-xl p-3 ${color} flex flex-col items-center gap-1`}>
                          <Icon className="w-4 h-4 opacity-70" />
                          <span className="text-xl font-extrabold leading-none">{value}</span>
                          <span className="text-[10px] font-bold uppercase tracking-wider opacity-70">{label}</span>
                        </div>
                      ))}
                    </div>
                    <div className="mt-4">
                      <div className="flex justify-between text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                        <span>Overall Progress</span>
                        <span>{docsProgress}%</span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden flex">
                        {docApprovedPct > 0 && <div className="h-full transition-all duration-500 ease-out" style={{ width: `${docApprovedPct}%`, background: PROGRESS.APPROVED }} />}
                        {docSubmittedPct > 0 && <div className="h-full transition-all duration-500 ease-out" style={{ width: `${docSubmittedPct}%`, background: PROGRESS.REVIEW }} />}
                        {docPendingPct > 0 && <div className="h-full transition-all duration-500 ease-out" style={{ width: `${docPendingPct}%`, background: PROGRESS.URGENT }} />}
                        {docNeedsAttentionPct > 0 && <div className="h-full transition-all duration-500 ease-out" style={{ width: `${docNeedsAttentionPct}%`, background: PROGRESS.CRITICAL }} />}
                      </div>
                      <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2">
                        {DOCS_PROGRESS_LEGEND.map(({ hex, label }) => (
                          <div key={label} className="flex items-center gap-1">
                            <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: hex }} />
                            <span className="text-[10px] text-slate-400">{label}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>

            {/* Forms & Documents — unified tabbed card */}
            <div className="animate-fade-in-up" style={{ animationDelay: '0.22s' }}>
              <div className="rounded-2xl border border-slate-100 bg-white shadow-sm overflow-hidden">
                {/* Gradient header */}
                <div className="bg-gradient-to-r from-[#0F2D52] to-[#1a6fc4] px-4 sm:px-5 py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-white/15 flex items-center justify-center flex-shrink-0">
                      <FileText className="w-3.5 h-3.5 text-white" />
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-widest text-white/70">Employee</p>
                      <h2 className="text-sm font-bold text-white leading-tight">Forms & Documents</h2>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {sectionTab === 'forms' && totalForms > 0 && (
                      <span className="text-[10px] font-bold text-white/80 bg-white/10 px-2 py-0.5 rounded-full border border-white/10">
                        {totalForms} form{totalForms !== 1 ? 's' : ''}
                      </span>
                    )}
                    {sectionTab === 'documents' && docs.length > 0 && (
                      <span className="text-[10px] font-bold text-white/80 bg-white/10 px-2 py-0.5 rounded-full border border-white/10">
                        {docs.length} doc{docs.length !== 1 ? 's' : ''}
                      </span>
                    )}
                    {sectionTab === 'forms' && (
                      <div className="flex items-center gap-0.5 bg-white/10 p-0.5 rounded-lg border border-white/10">
                        <button
                          type="button"
                          onClick={() => handleViewModeChange('table')}
                          className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold transition-all ${viewMode === 'table' ? 'bg-white text-[#0F2D52] shadow-sm' : 'text-white/70 hover:text-white'}`}
                        >
                          <List className="h-3 w-3" />
                          <span className="hidden sm:inline">Table</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleViewModeChange('card')}
                          className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold transition-all ${viewMode === 'card' ? 'bg-white text-[#0F2D52] shadow-sm' : 'text-white/70 hover:text-white'}`}
                        >
                          <LayoutGrid className="h-3 w-3" />
                          <span className="hidden sm:inline">Card</span>
                        </button>
                      </div>
                    )}
                    {sectionTab === 'documents' && (
                      <div className="flex items-center gap-0.5 bg-white/10 p-0.5 rounded-lg border border-white/10">
                        <button
                          type="button"
                          onClick={() => handleDocViewModeChange('table')}
                          className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold transition-all ${docViewMode === 'table' ? 'bg-white text-[#0F2D52] shadow-sm' : 'text-white/70 hover:text-white'}`}
                        >
                          <List className="h-3 w-3" />
                          <span className="hidden sm:inline">Table</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDocViewModeChange('card')}
                          className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold transition-all ${docViewMode === 'card' ? 'bg-white text-[#0F2D52] shadow-sm' : 'text-white/70 hover:text-white'}`}
                        >
                          <LayoutGrid className="h-3 w-3" />
                          <span className="hidden sm:inline">Card</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Forms | Documents sub-tabs */}
                <Tabs value={sectionTab} onValueChange={v => setSectionTab(v as 'forms' | 'documents')}>
                  <div className="px-4 sm:px-5 pt-3 pb-0 border-b border-slate-100">
                    <TabsList className="bg-slate-50 rounded-xl border border-slate-100 h-9 p-0.5 gap-0.5">
                      <TabsTrigger value="forms" className="rounded-lg text-xs font-semibold data-[state=active]:bg-white data-[state=active]:text-[#0F2D52] data-[state=active]:shadow-sm text-slate-500 h-8 px-3 gap-1.5">
                        Forms
                        <span className="text-[10px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded-full data-[state=active]:bg-[#0F2D52]/10 data-[state=active]:text-[#0F2D52]">{displayedAssignments.length}</span>
                      </TabsTrigger>
                      <TabsTrigger value="documents" className="rounded-lg text-xs font-semibold data-[state=active]:bg-white data-[state=active]:text-[#0F2D52] data-[state=active]:shadow-sm text-slate-500 h-8 px-3 gap-1.5">
                        Documents
                        <span className="text-[10px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded-full data-[state=active]:bg-[#0F2D52]/10 data-[state=active]:text-[#0F2D52]">{displayedDocs.length}</span>
                      </TabsTrigger>
                    </TabsList>
                  </div>

                  {/* ── Forms tab ── */}
                  <TabsContent value="forms" className="mt-0 p-4 sm:p-5 space-y-3">
                    {/* Toolbar */}
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative flex-1 min-w-[140px] max-w-[220px]">
                        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                        <Input placeholder="Search forms…" value={search} onChange={e => setSearch(e.target.value)} className="h-8 pl-8 text-xs rounded-lg border-slate-200" />
                      </div>
                      <Select value={statusFilter} onValueChange={setStatusFilter}>
                        <SelectTrigger className="h-8 w-auto min-w-[120px] text-xs border-slate-200 focus:ring-[#0F2D52]/30"><SelectValue placeholder="All Status" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All Status</SelectItem>
                          <SelectItem value="Approved">Approved</SelectItem>
                          <SelectItem value="Submitted">Submitted</SelectItem>
                          <SelectItem value="In Progress">In Progress</SelectItem>
                          <SelectItem value="Needs Revision">Needs Revision</SelectItem>
                          <SelectItem value="Draft">Draft</SelectItem>
                        </SelectContent>
                      </Select>
                      {availableYears.length > 0 && (
                        <Select value={yearFilter} onValueChange={setYearFilter}>
                          <SelectTrigger className="h-8 w-auto min-w-[110px] text-xs border-slate-200 focus:ring-[#0F2D52]/30"><SelectValue placeholder="All Years" /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all">All Years</SelectItem>
                            {availableYears.map(y => <SelectItem key={y} value={y}>{y}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      )}
                      <Select value={`${sortBy}:${sortOrder}`} onValueChange={v => { const [b, o] = v.split(':'); setSortBy(b as 'assignedOn' | 'dueDate' | 'title'); setSortOrder(o as 'asc' | 'desc'); }}>
                        <SelectTrigger className="h-8 w-auto min-w-[130px] text-xs border-slate-200 focus:ring-[#0F2D52]/30"><SelectValue placeholder="Sort" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="assignedOn:desc">Newest first</SelectItem>
                          <SelectItem value="assignedOn:asc">Oldest first</SelectItem>
                          <SelectItem value="dueDate:asc">Due soonest</SelectItem>
                          <SelectItem value="title:asc">Name A→Z</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {displayedAssignments.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-200 bg-white p-8 sm:p-12 text-center shadow-sm">
                        <div className="w-14 h-14 bg-slate-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
                          <FileText className="w-7 h-7 text-slate-300" />
                        </div>
                        <div className="text-base font-bold text-slate-900 mb-1">{search || statusFilter !== 'all' || yearFilter !== 'all' ? 'No forms match your filters' : 'No forms assigned'}</div>
                        <div className="text-sm text-slate-500">{search || statusFilter !== 'all' || yearFilter !== 'all' ? 'Try adjusting your filters.' : "You're all caught up!"}</div>
                      </div>
                    ) : viewMode === 'table' ? (
                      <div className="rounded-2xl border border-slate-100 bg-white overflow-x-auto shadow-sm">
                        <table className="w-full min-w-[320px] text-xs">
                          <thead>
                            <tr className="border-b border-slate-100 bg-slate-50/60">
                              <th className="text-left px-3 py-2.5 font-bold text-slate-500 uppercase tracking-wider text-[10px] w-[45%]">Form</th>
                              <th className="text-left px-3 py-2.5 font-bold text-slate-500 uppercase tracking-wider text-[10px] hidden sm:table-cell">Assigned</th>
                              <th className="text-left px-3 py-2.5 font-bold text-slate-500 uppercase tracking-wider text-[10px] hidden sm:table-cell">Due</th>
                              <th className="text-left px-3 py-2.5 font-bold text-slate-500 uppercase tracking-wider text-[10px]">Status</th>
                              <th className="text-left px-3 py-2.5 font-bold text-slate-500 uppercase tracking-wider text-[10px] hidden sm:table-cell">Secure</th>
                              <th className="text-right px-3 py-2.5 font-bold text-slate-500 uppercase tracking-wider text-[10px] w-[80px]"></th>
                            </tr>
                          </thead>
                          <tbody>
                            {displayedAssignments.map((assignment) => {
                              const ns = assignment.normalizedStatus;
                              const isApproved = ns === 'Approved';
                              const isLoadingThis = loadingAction?.id === assignment.id;
                              return (
                                <tr
                                  key={assignment.id}
                                  className="border-b border-slate-50 last:border-0 hover:bg-slate-50/60 cursor-pointer transition-colors"
                                  onClick={() => handleOpenForm(assignment)}
                                >
                                  <td className="px-3 py-2.5">
                                    <div className="flex items-center gap-2">
                                      <div className="w-6 h-6 rounded-md bg-gradient-to-br from-[#0F2D52] to-[#1E4B83] flex items-center justify-center flex-shrink-0">
                                        <FileText className="h-3 w-3 text-white" />
                                      </div>
                                      <span className="font-semibold text-slate-900 text-[11px] sm:text-xs line-clamp-2 leading-tight">{assignment.formTitle}</span>
                                    </div>
                                  </td>
                                  <td className="px-3 py-2.5 text-slate-500 text-[11px] hidden sm:table-cell whitespace-nowrap">
                                    {assignment.assignedOn ? new Date(assignment.assignedOn).toLocaleDateString() : '—'}
                                  </td>
                                  <td className="px-3 py-2.5 text-slate-500 text-[11px] hidden sm:table-cell whitespace-nowrap">
                                    {assignment.dueDate || '—'}
                                  </td>
                                  <td className="px-3 py-2.5">
                                    <StatusBadge status={ns} className="text-[10px] px-1.5 py-0.5 gap-0.5 mt-0" />
                                  </td>
                                  <td className="px-3 py-2.5 hidden sm:table-cell">
                                    <button type="button" onClick={e => { e.stopPropagation(); setPendingFormSecure(assignment); }} className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold rounded cursor-pointer transition-colors ${assignment.isSecure ? 'bg-amber-100 text-amber-700 hover:bg-amber-200' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}><ShieldCheck className="h-3 w-3" />{assignment.isSecure ? 'Secure' : 'Not Secure'}</button>
                                  </td>
                                  <td className="px-3 py-2.5">
                                    <div className="flex gap-0.5 justify-end" onClick={e => e.stopPropagation()}>
                                      {!isApproved && (
                                        <Button variant="ghost" size="icon" className="h-6 w-6 rounded-md text-slate-400 hover:text-[#0F2D52]" onClick={() => handleOpenForm(assignment)} title="Open Form">
                                          <Eye className="h-3 w-3" />
                                        </Button>
                                      )}
                                      {isApproved && assignment.recentPdfLink && (
                                        <>
                                          <Button variant="ghost" size="icon" className="h-6 w-6 rounded-md text-slate-400 hover:text-[#0F2D52]" disabled={isLoadingThis} onClick={() => handleDownload(assignment)} title="Download PDF">
                                            {isLoadingThis && loadingAction?.action === 'download' ? <span className="animate-spin h-3 w-3 border-2 border-[#0F2D52] border-t-transparent rounded-full" /> : <Download className="h-3 w-3" />}
                                          </Button>
                                          <Button variant="ghost" size="icon" className="h-6 w-6 rounded-md text-slate-400 hover:text-[#0F2D52]" disabled={isLoadingThis} onClick={() => handlePrint(assignment)} title="Print">
                                            {isLoadingThis && loadingAction?.action === 'print' ? <span className="animate-spin h-3 w-3 border-2 border-[#0F2D52] border-t-transparent rounded-full" /> : <Printer className="h-3 w-3" />}
                                          </Button>
                                        </>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                        {displayedAssignments.map((assignment, idx) => {
                          const ns = assignment.normalizedStatus;
                          const isApproved = ns === 'Approved';
                          const isLoadingThis = loadingAction?.id === assignment.id;
                          return (
                            <motion.div
                              key={assignment.id}
                              initial={{ opacity: 0, y: 8 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ duration: 0.25, delay: idx * 0.04 }}
                            >
                              <div
                                className={cn(
                                  "rounded-2xl border border-slate-100 bg-white flex flex-col hover:border-slate-200 hover:-translate-y-[2px] hover:shadow-md transition-all duration-200 cursor-pointer"
                                )}
                                onClick={() => handleOpenForm(assignment)}
                              >
                                <div className="p-4 flex items-start gap-3 flex-1">
                                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#0F2D52] to-[#1E4B83] flex items-center justify-center flex-shrink-0">
                                    <FileText className="h-4 w-4 text-white" />
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <p className="text-sm font-bold text-slate-900 leading-snug line-clamp-2">{assignment.formTitle}</p>
                                    <div className="mt-1.5 flex flex-wrap gap-2 items-center">
                                      <StatusBadge status={ns} />
                                    </div>
                                  </div>
                                </div>
                                <div className="mx-4 border-t border-slate-50" />
                                <div className="px-4 py-3 flex items-center justify-between gap-2">
                                  <div className="min-w-0">
                                    <p className="text-[11px] text-slate-400 font-medium truncate">
                                      Assigned: {assignment.assignedOn ? new Date(assignment.assignedOn).toLocaleDateString() : '—'}
                                    </p>
                                    {assignment.dueDate && (
                                      <p className="text-[11px] text-slate-400 font-medium truncate">Due: {assignment.dueDate}</p>
                                    )}
                                  </div>
                                  <div className="flex gap-1 flex-shrink-0" onClick={e => e.stopPropagation()}>
                                    {isApproved && assignment.recentPdfLink && (
                                      <>
                                        <Button
                                          variant="outline"
                                          size="icon"
                                          className="h-7 w-7 rounded-lg text-[#0F2D52] border-[#0F2D52]/30 hover:bg-[#0F2D52] hover:border-[#0F2D52] hover:text-white transition-all duration-200"
                                          onClick={() => handleDownload(assignment)}
                                          disabled={isLoadingThis}
                                          title="Download PDF"
                                        >
                                          {isLoadingThis && loadingAction?.action === 'download' ? <span className="animate-spin h-3.5 w-3.5 border-2 border-[#0F2D52] border-t-transparent rounded-full" /> : <Download className="h-3.5 w-3.5" />}
                                        </Button>
                                        <Button
                                          variant="outline"
                                          size="icon"
                                          className="h-7 w-7 rounded-lg text-[#0F2D52] border-[#0F2D52]/30 hover:bg-[#0F2D52] hover:border-[#0F2D52] hover:text-white transition-all duration-200"
                                          onClick={() => handlePrint(assignment)}
                                          disabled={isLoadingThis}
                                          title="Print PDF"
                                        >
                                          {isLoadingThis && loadingAction?.action === 'print' ? <span className="animate-spin h-3.5 w-3.5 border-2 border-[#0F2D52] border-t-transparent rounded-full" /> : <Printer className="h-3.5 w-3.5" />}
                                        </Button>
                                      </>
                                    )}
                                    {!isApproved && (
                                      <Button
                                        variant="outline"
                                        size="icon"
                                        className="h-7 w-7 rounded-lg text-[#0F2D52] border-[#0F2D52]/30 hover:bg-[#0F2D52] hover:border-[#0F2D52] hover:text-white transition-all duration-200"
                                        onClick={() => handleOpenForm(assignment)}
                                        title="Open Form"
                                      >
                                        <Eye className="h-3.5 w-3.5" />
                                      </Button>
                                    )}
                                  </div>
                                </div>
                                <div className="px-4 pb-3 flex items-center" onClick={e => e.stopPropagation()}>
                                  <button type="button" onClick={e => { e.stopPropagation(); setPendingFormSecure(assignment); }} className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold rounded cursor-pointer transition-colors ${assignment.isSecure ? 'bg-amber-100 text-amber-700 hover:bg-amber-200' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}><ShieldCheck className="h-3 w-3" />{assignment.isSecure ? 'Secure' : 'Not Secure'}</button>
                                </div>
                              </div>
                            </motion.div>
                          );
                        })}
                      </div>
                    )}
                  </TabsContent>

                  {/* ── Documents tab ── */}
                  <TabsContent value="documents" className="mt-0 p-4 sm:p-5 space-y-3">
                    {/* Toolbar */}
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative flex-1 min-w-[140px] max-w-[220px]">
                        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                        <Input placeholder="Search documents…" value={docsSearch} onChange={e => setDocsSearch(e.target.value)} className="h-8 pl-8 text-xs rounded-lg border-slate-200 focus-visible:ring-[#0F2D52]/30" />
                      </div>
                      <Select value={docsStatusFilter} onValueChange={setDocsStatusFilter}>
                        <SelectTrigger className="h-8 w-auto min-w-[130px] text-xs border-slate-200 focus:ring-[#0F2D52]/30">
                          <SelectValue placeholder="All Status" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All Status</SelectItem>
                          <SelectItem value="approved">Approved</SelectItem>
                          <SelectItem value="submitted">Submitted</SelectItem>
                          <SelectItem value="pending">Upload Required</SelectItem>
                          <SelectItem value="rejected">Re-upload Required</SelectItem>
                          <SelectItem value="overdue">Overdue</SelectItem>
                          <SelectItem value="expired">Expired</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Docs content */}
                    {docsLoading ? (
                      <div className="py-8 text-center text-slate-400 text-sm">
                        <div className="animate-spin h-6 w-6 border-2 border-[#0F2D52] border-t-transparent rounded-full mx-auto mb-2" />
                        Loading documents…
                      </div>
                    ) : displayedDocs.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-200 bg-white p-8 text-sm text-slate-500 text-center">
                        {docsSearch || docsStatusFilter !== 'all' ? 'No documents match your filters.' : 'No documents assigned yet.'}
                      </div>
                    ) : docViewMode === 'table' ? (
                      <div className="rounded-2xl border border-slate-100 bg-white overflow-x-auto shadow-sm">
                        <table className="w-full min-w-[320px] text-xs">
                          <thead>
                            <tr className="border-b border-slate-100 bg-slate-50/60">
                              <th className="text-left px-3 py-2.5 font-bold text-slate-500 uppercase tracking-wider text-[10px] w-[45%]">Document</th>
                              <th className="text-left px-3 py-2.5 font-bold text-slate-500 uppercase tracking-wider text-[10px] hidden sm:table-cell">Due</th>
                              <th className="text-left px-3 py-2.5 font-bold text-slate-500 uppercase tracking-wider text-[10px]">Status</th>
                              <th className="text-left px-3 py-2.5 font-bold text-slate-500 uppercase tracking-wider text-[10px] hidden sm:table-cell">Secure</th>
                              <th className="text-right px-3 py-2.5 font-bold text-slate-500 uppercase tracking-wider text-[10px] w-[80px]"></th>
                            </tr>
                          </thead>
                          <tbody>
                            {displayedDocs.map(doc => {
                              const st = docEffectiveStatus(doc);
                              const isApproved = st === 'approved' && !!doc.latest_submission_id;
                              return (
                                <tr key={doc.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/60 cursor-pointer transition-colors" onClick={() => void openDocDetails(doc)}>
                                  <td className="px-3 py-2.5">
                                    <div className="flex items-center gap-2">
                                      <div className="w-6 h-6 rounded-md bg-gradient-to-br from-slate-500 to-slate-700 flex items-center justify-center flex-shrink-0">
                                        <FileText className="h-3 w-3 text-white" />
                                      </div>
                                      <span className="font-semibold text-slate-900 text-[11px] sm:text-xs line-clamp-2 leading-tight">{doc.document_name}</span>
                                    </div>
                                  </td>
                                  <td className="px-3 py-2.5 text-slate-500 text-[11px] hidden sm:table-cell whitespace-nowrap">{doc.due_date || '—'}</td>
                                  <td className="px-3 py-2.5">
                                    <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${DOC_STATUS_STYLE[st]}`}>{DOC_STATUS_LABEL[st]}</span>
                                  </td>
                                  <td className="px-3 py-2.5 hidden sm:table-cell">
                                    <button type="button" onClick={e => { e.stopPropagation(); setPendingDocSecure(doc); }}
                                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold rounded cursor-pointer transition-colors ${doc.is_secure ? 'bg-amber-100 text-amber-700 hover:bg-amber-200' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}>
                                      <ShieldCheck className="h-3 w-3" />{doc.is_secure ? 'Secure' : 'Not Secure'}
                                    </button>
                                  </td>
                                  <td className="px-3 py-2.5">
                                    <div className="flex gap-0.5 justify-end" onClick={e => e.stopPropagation()}>
                                      <Button variant="ghost" size="icon" className="h-6 w-6 rounded-md text-slate-400 hover:text-[#0F2D52]" onClick={() => void openDocDetails(doc)} title="View"><Eye className="h-3 w-3" /></Button>
                                      {isApproved ? (
                                        <>
                                          <Button variant="ghost" size="icon" className="h-6 w-6 rounded-md text-slate-400 hover:text-[#0F2D52]" disabled={docActionLoading?.docId === doc.id} onClick={() => void handleDocCardDownload(doc)} title="Download">
                                            {docActionLoading?.docId === doc.id && docActionLoading.action === 'download' ? <span className="animate-spin h-3 w-3 border-2 border-[#0F2D52] border-t-transparent rounded-full" /> : <Download className="h-3 w-3" />}
                                          </Button>
                                          <Button variant="ghost" size="icon" className="h-6 w-6 rounded-md text-slate-400 hover:text-[#0F2D52]" disabled={docActionLoading?.docId === doc.id} onClick={() => void handleDocCardPrint(doc)} title="Print">
                                            {docActionLoading?.docId === doc.id && docActionLoading.action === 'print' ? <span className="animate-spin h-3 w-3 border-2 border-[#0F2D52] border-t-transparent rounded-full" /> : <Printer className="h-3 w-3" />}
                                          </Button>
                                        </>
                                      ) : (
                                        <Button variant="ghost" size="icon" className="h-6 w-6 rounded-md text-slate-400 hover:text-[#0F2D52]" onClick={() => startDocUpload(doc)} title="Upload"><Upload className="h-3 w-3" /></Button>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {displayedDocs.map(doc => (
                          <CompactDocCard
                            key={doc.id}
                            doc={doc}
                            onClick={() => void openDocDetails(doc)}
                            onView={() => void openDocDetails(doc)}
                            onUpload={() => startDocUpload(doc)}
                            onDownload={() => void handleDocCardDownload(doc)}
                            onPrint={() => void handleDocCardPrint(doc)}
                            isDownloading={docActionLoading?.docId === doc.id && docActionLoading?.action === 'download'}
                            isPrinting={docActionLoading?.docId === doc.id && docActionLoading?.action === 'print'}
                            onToggleSecure={() => setPendingDocSecure(doc)}
                          />
                        ))}
                      </div>
                    )}
                  </TabsContent>
                </Tabs>
              </div>

              {/* Document modals */}
              <DocDetailsModal
                doc={docSelected}
                history={docHistory}
                isHistoryLoading={docHistoryLoading}
                onClose={() => setDocSelected(null)}
                onUpload={doc => { setDocSelected(null); startDocUpload(doc); }}
                isUploading={docIsUploading}
              />
              {pendingDocSecure !== null && createPortal(
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => { if (!isDocSecureLoading) setPendingDocSecure(null); }}>
                  <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4" onClick={e => e.stopPropagation()}>
                    <h2 className="text-base font-extrabold text-slate-900">
                      {pendingDocSecure.is_secure ? 'Remove Secure Flag' : 'Mark as Secure'}
                    </h2>
                    <p className="text-sm text-slate-600">
                      {pendingDocSecure.is_secure
                        ? <>This will remove the confidential flag from <span className="font-semibold">{pendingDocSecure.document_name}</span>.</>
                        : <>This will mark <span className="font-semibold">{pendingDocSecure.document_name}</span> as confidential.</>}
                    </p>
                    <div className="flex gap-3 justify-end">
                      <Button variant="outline" size="sm" className="rounded-xl" onClick={() => setPendingDocSecure(null)} disabled={isDocSecureLoading}>Cancel</Button>
                      <Button size="sm" className={`rounded-xl text-white ${!pendingDocSecure.is_secure ? 'bg-amber-600 hover:bg-amber-700' : 'bg-slate-600 hover:bg-slate-700'}`} onClick={() => void handleConfirmDocSecure()} disabled={isDocSecureLoading}>
                        {isDocSecureLoading ? 'Saving...' : !pendingDocSecure.is_secure ? 'Mark Secure' : 'Remove Secure'}
                      </Button>
                    </div>
                  </div>
                </div>,
                document.body
              )}
              {pendingFormSecure !== null && createPortal(
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => { if (!isFormSecureLoading) setPendingFormSecure(null); }}>
                  <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4" onClick={e => e.stopPropagation()}>
                    <h2 className="text-base font-extrabold text-slate-900">
                      {pendingFormSecure.isSecure ? 'Remove Secure Flag' : 'Mark as Secure'}
                    </h2>
                    <p className="text-sm text-slate-600">
                      {pendingFormSecure.isSecure
                        ? <>This will remove the confidential flag from <span className="font-semibold">{pendingFormSecure.formTitle}</span>.</>
                        : <>This will mark <span className="font-semibold">{pendingFormSecure.formTitle}</span> as confidential.</>}
                    </p>
                    <div className="flex gap-3 justify-end">
                      <Button variant="outline" size="sm" className="rounded-xl" onClick={() => setPendingFormSecure(null)} disabled={isFormSecureLoading}>Cancel</Button>
                      <Button size="sm" className={`rounded-xl text-white ${!pendingFormSecure.isSecure ? 'bg-amber-600 hover:bg-amber-700' : 'bg-slate-600 hover:bg-slate-700'}`} onClick={() => void handleConfirmFormSecure()} disabled={isFormSecureLoading}>
                        {isFormSecureLoading ? 'Saving...' : !pendingFormSecure.isSecure ? 'Mark Secure' : 'Remove Secure'}
                      </Button>
                    </div>
                  </div>
                </div>,
                document.body
              )}

              {/* Hidden file input for doc upload */}
              <input ref={docFileInputRef} type="file" accept="application/pdf,image/jpeg,image/png" className="hidden"
                onChange={e => {
                  const file = e.target.files?.[0]; e.currentTarget.value = '';
                  if (!file || !docUploading) return;
                  if (docUploading.validity_period_value) { setDocPendingFile(file); setDocIssuedOn(''); setDocIssueDateOpen(true); }
                  else void uploadDoc(file);
                }} />

              {/* Issue date dialog */}
              <Dialog open={docIssueDateOpen} onOpenChange={open => { if (!open && !docIsUploading) { setDocIssueDateOpen(false); setDocPendingFile(null); } }}>
                <DialogContent>
                  <DialogHeader><DialogTitle>When was this document issued?</DialogTitle></DialogHeader>
                  <div className="space-y-4">
                    <p className="text-sm text-slate-600">Enter the date shown on the document (e.g. issue date, certificate date, or start date).</p>
                    <div>
                      <label className="mb-1 block text-sm font-semibold">Issue date <span className="text-red-500">*</span></label>
                      <input type="date" max={new Date().toISOString().split('T')[0]} value={docIssuedOn} onChange={e => setDocIssuedOn(e.target.value)} className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm" disabled={docIsUploading} />
                      {docIssuedOn && docUploading?.validity_period_value && (() => {
                        const d = new Date(`${docIssuedOn}T00:00:00`);
                        const unit = docUploading.validity_period_unit || 'months';
                        if (unit === 'days') d.setDate(d.getDate() + docUploading.validity_period_value);
                        else if (unit === 'years') d.setFullYear(d.getFullYear() + docUploading.validity_period_value);
                        else d.setMonth(d.getMonth() + docUploading.validity_period_value);
                        return <p className="mt-1 text-xs text-slate-500">This document will expire on {d.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })}.</p>;
                      })()}
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button variant="outline" disabled={docIsUploading} onClick={() => { setDocIssueDateOpen(false); setDocPendingFile(null); }}>Cancel</Button>
                      <Button disabled={!docIssuedOn || !docPendingFile || docIsUploading} onClick={() => { setDocIssueDateOpen(false); void uploadDoc(docPendingFile!, docIssuedOn); }} className="bg-[#0F2D52] text-white disabled:opacity-50">
                        <Upload className="mr-2 h-4 w-4" />{docIsUploading ? 'Uploading…' : 'Upload document'}
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>

              {/* Upload feedback toasts */}
              {docUploadError && <div className="fixed top-14 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-rose-600 px-4 py-3 text-sm font-medium text-white shadow-lg flex items-center gap-2"><XCircle className="h-4 w-4" />{docUploadError}</div>}
              {docUploadSuccess && <div className="fixed top-24 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-medium text-white shadow-lg flex items-center gap-2"><CheckCircle2 className="h-4 w-4" />{docUploadSuccess}</div>}
            </div>
          </motion.div>
        )}
      </div>

      <Dialog open={showGuide} onOpenChange={setShowGuide}>
        <DialogContent className="w-[95vw] max-w-lg rounded-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <HelpCircle className="h-4 w-4 text-amazon-teal" />
              Teacher Guide
            </DialogTitle>
          </DialogHeader>
          <EmployeeGuideContent />
        </DialogContent>
      </Dialog>
    </>
  );
}
