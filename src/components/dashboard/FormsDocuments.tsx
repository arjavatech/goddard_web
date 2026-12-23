import { useMemo, useState, useEffect, useRef, MutableRefObject, ReactNode } from 'react';
import { PROGRESS, DOC_STATUS_CONFIG } from '../../lib/statusColors';
import { useNavigate, useParams } from 'react-router-dom';
import { FileText, Download, Printer, Eye, AlertCircle, LayoutGrid, List, Search, ChevronLeft, ChevronRight, CalendarClock, Upload, FileImage, CheckCircle2, XCircle, ShieldCheck } from 'lucide-react';
import { StatusBadge } from './StatusBadge';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { SortDropdown, sortItems, type SortOption } from '../ui/sort-dropdown';
import { PageSizeSelector } from '../ui/page-size-selector';
import { usePageSize } from '../../hooks/usePageSize';
import { useUserContext } from '../../contexts/UserContext';
import { useAuth } from '../../services/auth/useAuth';
import { getFilloutUserContext, appendFilloutUserParams } from '../../services/api/fillout';
import { completeDocumentUpload, documentFileUrl, documentUploadIntent, fetchDocumentHistory, updateDocumentAssignmentSecureSelf, type DocumentAssignment } from '../../services/api/documentRequests';
import { updateStudentFormAssignmentSecureSelf } from '../../services/api/admin';
import { cn } from '../../lib/utils';
import { isFormBuilderUrl } from '../../lib/formBuilderUrl';
interface FormCardProps {
  title: string;
  description: string;
  lastUpdated: string;
  status: 'Approved' | 'Submitted' | 'In Progress' | 'Needs Revision' | 'Draft';
  childName?: string; // Optional - only for child-specific forms
  recentPdfLink?: string | null;
  onView?: () => void;
  onDownload?: () => void;
  onPrint?: () => void;
  disabled?: boolean;
  disabledReason?: string;
  isLoading?: { action: string; formId: string } | null;
  formId?: string;
  assignedAt?: string | null;
  dueDate?: string | null;
  approvedOn?: string | null;
  manualPdfUploadedAt?: string | null;
  secureNode?: ReactNode;
}
function FormCard({
  title,
  description: _description,
  lastUpdated,
  status,
  recentPdfLink,
  onView,
  onDownload,
  onPrint,
  disabled = false,
  disabledReason,
  isLoading,
  formId,
  dueDate,
  approvedOn: _approvedOn,
  manualPdfUploadedAt: _manualPdfUploadedAt,
  secureNode
}: FormCardProps) {
  const isApproved = status === 'Approved';
  const isLoadingThis = isLoading?.formId === formId;

  return (
    <div
      className={cn(
        "rounded-2xl border border-slate-100 bg-white flex flex-col hover:border-slate-200 hover:-translate-y-[2px] hover:shadow-md transition-all duration-200",
        disabled ? "cursor-not-allowed opacity-60 hover:shadow-none hover:translate-y-0" : "cursor-pointer"
      )}
      onClick={() => { if (disabled) return; onView?.(); }}
      title={disabled ? (disabledReason || 'Form is not ready yet') : undefined}
    >
      {/* Card body */}
      <div className="p-4 flex items-start gap-3 flex-1">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#0F2D52] to-[#1E4B83] flex items-center justify-center flex-shrink-0">
          <FileText className="h-4 w-4 text-white" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-slate-900 leading-snug line-clamp-2">{title}</p>
          <div className="mt-1.5 flex flex-wrap gap-2 items-center">
            <StatusBadge status={status} />
          </div>
        </div>
      </div>
      {/* Divider */}
      <div className="mx-4 border-t border-slate-50" />
      {/* Footer */}
      <div className="px-4 py-3 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] text-slate-400 font-medium truncate">Assigned: {lastUpdated}</p>
          {dueDate && (
            <p className="text-[11px] text-slate-400 font-medium truncate">Due: {dueDate}</p>
          )}
        </div>
        <div className="flex gap-1 flex-shrink-0">
          {isApproved && (
            <>
              {recentPdfLink && (
                <>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-7 w-7 rounded-lg text-[#0F2D52] border-[#0F2D52]/30 hover:bg-[#0F2D52] hover:border-[#0F2D52] hover:text-white transition-all duration-200"
                    onClick={(e) => { e.stopPropagation(); if (disabled) return; onDownload?.(); }}
                    disabled={isLoadingThis}
                    title="Download PDF"
                  >
                    {isLoadingThis && isLoading?.action === 'download'
                      ? <span className="animate-spin h-3.5 w-3.5 border-2 border-[#0F2D52] border-t-transparent rounded-full" />
                      : <Download className="h-3.5 w-3.5" />}
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-7 w-7 rounded-lg text-[#0F2D52] border-[#0F2D52]/30 hover:bg-[#0F2D52] hover:border-[#0F2D52] hover:text-white transition-all duration-200"
                    onClick={(e) => { e.stopPropagation(); if (disabled) return; onPrint?.(); }}
                    disabled={isLoadingThis}
                    title="Print PDF"
                  >
                    {isLoadingThis && isLoading?.action === 'print'
                      ? <span className="animate-spin h-3.5 w-3.5 border-2 border-[#0F2D52] border-t-transparent rounded-full" />
                      : <Printer className="h-3.5 w-3.5" />}
                  </Button>
                </>
              )}
            </>
          )}
          {!isApproved && onView && (
            <Button
              variant="outline"
              size="icon"
              className="h-7 w-7 rounded-lg text-[#0F2D52] border-[#0F2D52]/30 hover:bg-[#0F2D52] hover:border-[#0F2D52] hover:text-white transition-all duration-200"
              onClick={(e) => { e.stopPropagation(); if (disabled) return; onView(); }}
              title="View Form"
            >
              <Eye className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>
      {disabled && disabledReason && (
        <div className="px-4 pb-3 text-[11px] text-amber-700 flex items-center gap-1">
          <AlertCircle className="h-3 w-3 flex-shrink-0" />
          <span className="truncate">{disabledReason}</span>
        </div>
      )}
      {secureNode && (
        <div className="px-4 pb-3 flex items-center" onClick={e => e.stopPropagation()}>
          {secureNode}
        </div>
      )}
    </div>
  );
}
interface FormData {
  title: string;
  description: string;
  lastUpdated: string;
  status: 'Approved' | 'Submitted' | 'In Progress' | 'Needs Revision' | 'Draft';
  formId?: string;
  recentPdfLink?: string | null;
  recentEditLink?: string | null;
  filloutFormId?: string | null;
  studentFormAssignmentId?: string | null;
  assignedAt?: string | null;
  dueDate?: string | null;
  fromContinueButton?: boolean;
  approvedOn?: string | null;
  manualPdfUploadedAt?: string | null;
  academicYear?: string | null;
  isSecure?: boolean;
}

interface FormsDocumentsProps {
  childSpecificForms: {
    childId: string;
    childName: string;
    classroomName?: string;
    forms: FormData[];
  }[];
  familyForms: FormData[];
  rawFormData?: any; // Raw parent data to access form URLs
  selectedChildId?: string; // ID of the currently selected child
  selectedChildName?: string; // Name of the currently selected child
  childStatus?: 'active' | 'archive'; // Status of the currently selected child
  onChildSelect?: (childName: string) => void; // Callback when a child tab is clicked
  onViewForm: (form: any) => void; // Callback to view a form
  formToOpen?: any; // Form to automatically open
  onFormOpened?: () => void; // Callback when form is opened
  onFormCompleted?: (forceFullRefresh?: boolean) => void; // Callback when form is completed to trigger refresh
  onFormViewChange?: (isOpen: boolean) => void; // Callback when form view opens/closes
  enrollmentId?: string; // For downloading all forms
  formOpenGuard?: MutableRefObject<boolean>; // Shared ref across instances — first to claim blocks the other
  selectedChildDob?: string; // DOB of the selected child
  selectedChildGender?: string; // Gender of the selected child
  parentEmail?: string; // Parent email
  onPageLoadingChange?: (isLoading: boolean) => void; // Callback to set page-level loading state
  childDocuments?: { childName: string; documents: DocumentAssignment[] }[];
  onDocumentUploaded?: () => void;
}

const FORMS_SORT_OPTIONS: SortOption[] = [
  { label: 'Name A→Z', sortBy: 'title', sortOrder: 'asc' },
  { label: 'Name Z→A', sortBy: 'title', sortOrder: 'desc' },
  { label: 'Assigned Newest', sortBy: 'assignedAt', sortOrder: 'desc' },
  { label: 'Assigned Oldest', sortBy: 'assignedAt', sortOrder: 'asc' },
  { label: 'Due Soonest', sortBy: 'dueDate', sortOrder: 'asc' },
  { label: 'Due Latest', sortBy: 'dueDate', sortOrder: 'desc' },
  { label: 'Status A→Z', sortBy: 'status', sortOrder: 'asc' },
  { label: 'Status Z→A', sortBy: 'status', sortOrder: 'desc' },
];
const FORMS_SORT_LABELS: Record<string, string> = {
  title: 'Name', assignedAt: 'Assigned', dueDate: 'Due', status: 'Status',
};

const DOCS_SORT_OPTIONS: SortOption[] = [
  { label: 'Name A→Z', sortBy: 'document_name', sortOrder: 'asc' },
  { label: 'Name Z→A', sortBy: 'document_name', sortOrder: 'desc' },
  { label: 'Assigned Newest', sortBy: 'submitted_at', sortOrder: 'desc' },
  { label: 'Assigned Oldest', sortBy: 'submitted_at', sortOrder: 'asc' },
  { label: 'Status A→Z', sortBy: 'status', sortOrder: 'asc' },
  { label: 'Status Z→A', sortBy: 'status', sortOrder: 'desc' },
];
const DOCS_SORT_LABELS: Record<string, string> = {
  document_name: 'Name', submitted_at: 'Assigned', status: 'Status',
};

type DocStatus = 'pending' | 'submitted' | 'approved' | 'rejected' | 'overdue' | 'expired';
const DOC_STATUS_STYLE: Record<DocStatus, string> = {
  pending: 'bg-amber-50 text-amber-700',
  submitted: 'bg-blue-50 text-blue-700',
  approved: 'bg-emerald-50 text-emerald-700',
  rejected: 'bg-rose-50 text-rose-700',
  overdue: 'bg-rose-50 text-rose-700',
  expired: 'bg-rose-50 text-rose-700',
};
const DOC_STATUS_BORDER: Record<DocStatus, string> = {
  pending: 'border-amber-200',
  submitted: 'border-blue-200',
  approved: 'border-emerald-200',
  rejected: 'border-rose-200',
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

export function FormsDocuments({
  childSpecificForms,
  familyForms,
  rawFormData,
  selectedChildId,
  childStatus = 'active',
  onChildSelect,
  onViewForm,
  formToOpen,
  onFormOpened,
  enrollmentId,
  formOpenGuard,
  selectedChildDob,
  selectedChildGender,
  parentEmail,
  onPageLoadingChange,
  childDocuments,
  onDocumentUploaded,
}: FormsDocumentsProps) {
  const { userData } = useUserContext();
  const { user } = useAuth();
  const { schoolSlug } = useParams<{ schoolSlug: string }>();
  const navigate = useNavigate();
  const [loadingAction, setLoadingAction] = useState<{ action: string; formId: string } | null>(null);
  const [activeChildTab, setActiveChildTab] = useState<string>(selectedChildId || childSpecificForms[0]?.childId || 'family');
  const previousChildIdRef = useRef<string | undefined>(selectedChildId);
  const [openError, setOpenError] = useState<string | null>(null);
  const isOpeningRef = useRef(false);
  const processedFormToOpenRef = useRef<string | null>(null);
  const [isDownloadingAll, setIsDownloadingAll] = useState(false);
  const [viewMode, setViewMode] = useState<'card' | 'table'>(
    (localStorage.getItem('parentFormsViewMode') as 'card' | 'table') || 'card'
  );
  const handleViewModeChange = (mode: 'card' | 'table') => {
    setViewMode(mode);
    localStorage.setItem('parentFormsViewMode', mode);
  };
  // Section sub-tab (Forms | Documents)
  const [sectionTab, setSectionTab] = useState<'forms' | 'documents'>('forms');
  // Forms tab controls
  const [formsSearch, setFormsSearch] = useState('');
  const [secureOverrides, setSecureOverrides] = useState<Record<string, boolean>>({});
  const [pendingFormSecure, setPendingFormSecure] = useState<{ form: any; assignmentId: string; newVal: boolean } | null>(null);
  const [isFormSecureLoading, setIsFormSecureLoading] = useState(false);
  const [formsStatusFilter, setFormsStatusFilter] = useState('all');
  const [formsSortBy, setFormsSortBy] = useState('assignedAt');
  const [formsSortOrder, setFormsSortOrder] = useState<'asc' | 'desc'>('desc');
  const [formsPage, setFormsPage] = useState(1);
  const [formsPerPage, setFormsPerPage] = usePageSize('parent-forms', 10);
  // Docs tab controls
  const [docsSearch, setDocsSearch] = useState('');
  const [docsStatusFilter, setDocsStatusFilter] = useState('all');
  const [formsYearFilter, setFormsYearFilter] = useState('all');
  const [docsYearFilter, setDocsYearFilter] = useState('all');
  const [docsSortBy, setDocsSortBy] = useState('submitted_at');
  const [docsSortOrder, setDocsSortOrder] = useState<'asc' | 'desc'>('desc');
  const [docsPage, setDocsPage] = useState(1);
  const [docsPerPage, setDocsPerPage] = usePageSize('parent-docs', 10);
  // Document modal + upload state
  const [docSelected, setDocSelected] = useState<DocumentAssignment | null>(null);
  const [docHistory, setDocHistory] = useState<Array<{id?: string; event_type: string; actor_name?: string; reason?: string; created_at: string}>>([]);
  const [docUploading, setDocUploading] = useState<DocumentAssignment | null>(null);
  const [docIsUploading, setDocIsUploading] = useState(false);
  const [docUploadError, setDocUploadError] = useState('');
  const [docUploadSuccess, setDocUploadSuccess] = useState('');
  const [docPendingFile, setDocPendingFile] = useState<File | null>(null);
  const [docIssueDateOpen, setDocIssueDateOpen] = useState(false);
  const [docIssuedOn, setDocIssuedOn] = useState('');
  const docFileInputRef = useRef<HTMLInputElement>(null);
  const [docHistoryLoading, setDocHistoryLoading] = useState(false);
  const [docActionLoading, setDocActionLoading] = useState<{ docId: string; action: 'download' | 'print' } | null>(null);
  const [docSecureOverrides, setDocSecureOverrides] = useState<Record<string, boolean>>({});
  const [pendingDocSecure, setPendingDocSecure] = useState<DocumentAssignment | null>(null);
  const [isDocSecureLoading, setIsDocSecureLoading] = useState(false);
  const handleConfirmDocSecure = async () => {
    if (!pendingDocSecure) return;
    const schoolId = localStorage.getItem('schoolId');
    if (!schoolId) return;
    const newVal = !pendingDocSecure.is_secure;
    setIsDocSecureLoading(true);
    try {
      await updateDocumentAssignmentSecureSelf(pendingDocSecure.id, schoolId, newVal);
      setDocSecureOverrides(prev => ({ ...prev, [pendingDocSecure.id]: newVal }));
    } catch { /* ignore */ } finally {
      setIsDocSecureLoading(false);
      setPendingDocSecure(null);
    }
  };
  const handleDownloadAll = async () => {
    if (!enrollmentId) return;
    setIsDownloadingAll(true);
    try {
      const { downloadAllForms } = await import('../../services/api/admin');
      await downloadAllForms(enrollmentId);
    } catch (err) {
      console.error('Download all forms failed:', err);
    } finally {
      setIsDownloadingAll(false);
    }
  };

  // Sync activeChildTab with selectedChildId only when it actually changes
  useEffect(() => {
    if (selectedChildId && selectedChildId !== previousChildIdRef.current) {
      setActiveChildTab(selectedChildId);
      previousChildIdRef.current = selectedChildId;
      setOpenError(null);
      setFormsPage(1);
      setDocsPage(1);
      setFormsYearFilter('all');
      setDocsYearFilter('all');
    }
  }, [selectedChildId]);

  const extractStudentFormAssignmentId = (value: unknown): string | null => {
    if (typeof value === 'number' && Number.isFinite(value)) return String(value);
    if (typeof value !== 'string') return null;
    const trimmed = value.trim();
    if (!trimmed || trimmed === '#') return null;
    return trimmed;
  };
  const extractStudentFormAssignmentIdFromUrl = (value: unknown): string | null => {
    if (typeof value !== 'string') return null;
    const trimmed = value.trim();
    if (!trimmed || trimmed === '#') return null;
    try {
      const paramsPart = trimmed.includes('?') ? trimmed.split('?')[1] : '';
      if (!paramsPart) return null;
      const urlParams = new URLSearchParams(paramsPart);
      return extractStudentFormAssignmentId(urlParams.get('student_form_assignment_id'));
    } catch {
      return null;
    }
  };
  const coerceStudentFormAssignmentIdForPayload = (value: unknown): { raw: string | null; asNumber: number | null; isValid: boolean } => {
    const raw = extractStudentFormAssignmentId(value);
    if (!raw) return { raw: null, asNumber: null, isValid: false };
    const numeric = /^\d+$/.test(raw) ? Number(raw) : Number.NaN;
    return { raw, asNumber: Number.isFinite(numeric) ? numeric : null, isValid: true };
  };
  // Combine all forms into a single list with proper typing
  const allForms = useMemo(() => {
    return [
      ...familyForms.map((form, index) => ({
        ...form,
        childId: undefined,
        childName: undefined,
        _key: `family-${index}`,
        rawData: null as any
      })),
      ...childSpecificForms.flatMap((child) => {
        // Find the matching child in rawFormData by childId
        const rawChild = rawFormData?.children?.find((c: any) => c.childId === child.childId);
        return child.forms.map((form, formIndex) => {
          // Find the exact matching form in rawData by form_id or form_name
          // console.log('Matching form for:', form.title, 'formId:', form.formId);
          // console.log('Raw child data:', rawChild);
          // console.log('Available raw forms (full):', rawChild?.forms);
          const matchingRawForm = rawChild?.forms?.find((rawForm: any) => {
            return rawForm.formId === form.formId ||
              rawForm.formName === form.title ||
              rawForm.formName === form.description;
          });

          // console.log('Final matching result:', matchingRawForm);
          const rawData = matchingRawForm || null;
          const studentFormAssignmentId =
            extractStudentFormAssignmentId(rawData?.student_form_assignment_id) ||
            extractStudentFormAssignmentId(rawData?.studentFormAssignmentId) ||
            extractStudentFormAssignmentIdFromUrl(rawData?.recent_edit_link) ||
            extractStudentFormAssignmentIdFromUrl(rawData?.fillout_form_id) ||
            extractStudentFormAssignmentIdFromUrl(form.filloutFormId) ||
            extractStudentFormAssignmentIdFromUrl(form.recentEditLink) ||
            null;
          return {
            ...form,
            childId: child.childId,
            childName: child.childName,
            _key: `child-${child.childId}-form-${form.formId || formIndex}`,
            rawData,
            studentFormAssignmentId
          };
        });
      })
    ];
  }, [familyForms, childSpecificForms, rawFormData, selectedChildId]);

  const handleView = async (form: any) => {
    if (isOpeningRef.current) return;
    isOpeningRef.current = true;
    try {
      setOpenError(null);
      // console.log('handleView called with form:', form);
      // console.log('Form ID:', form.formId || form._key);
      // console.log('Child ID form opening:', form.childId);
      // console.log('Selected Child ID:', selectedChildId);
      // console.log('Form data:', form);
      // console.log('Active Tab:', activeTab);
      // Skip validation for forms from Continue button
      if (form.fromContinueButton) {
        // console.log('✓ Form from Continue button - bypassing child ID validation');
      } else {
        // Ensure we're using the correct child's data
        if (form.childId && form.childId !== activeChildTab && form.childId !== selectedChildId) {
          // console.warn('Form child ID does not match selected child ID - blocking form open');
          return;
        }
        // console.log('✓ Child ID validation passed - opening form for correct child');
      }

      let formUrl = '#';

      // Extract all possible URL sources from rawData and form object
      const rawData = form.rawData || {};
      // console.log('Raw data for form:', form);
      const recentEditLink = rawData.recent_edit_link || rawData.recentEditLink || form.recentEditLink;
      const filloutFormId = rawData.fillout_form_id || rawData.filloutFormId || form.filloutFormId;
      const studentFormAssignmentId =
        extractStudentFormAssignmentId(form.studentFormAssignmentId) ||
        extractStudentFormAssignmentId(rawData.student_form_assignment_id) ||
        extractStudentFormAssignmentId(rawData.studentFormAssignmentId) ||
        extractStudentFormAssignmentId(form.student_form_assignment_id) ||
        extractStudentFormAssignmentIdFromUrl(recentEditLink) ||
        extractStudentFormAssignmentIdFromUrl(filloutFormId) ||
        extractStudentFormAssignmentIdFromUrl(form.filloutFormId) ||
        extractStudentFormAssignmentIdFromUrl(form.recentEditLink) ||
        null;
      const idForPayload = coerceStudentFormAssignmentIdForPayload(studentFormAssignmentId);
      // console.log('Form data for URL construction:', {
      //   status: form.status,
      //   recentEditLink,
      //   recentPdfLink,
      //   filloutFormId,
      //   studentFormAssignmentId,
      //   studentFormAssignmentIdNumber: idForPayload.asNumber,
      //   formId,
      //   rawData
      // });

      const isReadOnly = form.status === 'Approved' || form.status === 'Submitted';

      if (isReadOnly) {
        return;
      } else {
        const isFillout = (() => {
          const link = recentEditLink || filloutFormId;
          if (!link) return false;
          if (link.includes('fillout.com')) return true;
          if (isFormBuilderUrl(link)) return true; // Supports every tenant subdomain.
          if (!link.startsWith('http')) return true; // Legacy slugs/IDs are treated as Fillout
          return false;
        })();

        if (isFillout) {
          // Backend validation requires this hidden field; do not open Fillout without it.
          // Exception: if recentEditLink is available, allow opening directly without assignment ID.
          if (!idForPayload.isValid && !(recentEditLink && recentEditLink !== '#' && recentEditLink.trim() !== '')) {
            const debugPayload = {
              formId: form.formId || form._key,
              status: form.status,
              recentEditLink,
              filloutFormId,
              extractedStudentFormAssignmentId: studentFormAssignmentId,
              coerced: idForPayload,
              expectedHiddenFieldKey: 'student_form_assignment_id'
            };
            console.error('[Fillout] BLOCKED: Missing or invalid student_form_assignment_id', debugPayload);
            setOpenError('This form is not ready yet (missing assignment ID). Please refresh and try again. If it still fails, contact support.');
            return;
          }

          // Poll backend for a resume link for any non-completed form (Draft or In Progress).
          // The DB status may still be "incomplete"/"Draft" even when Fillout has partial data,
          // because the webhook that flips it to "in_progress" may not have fired yet.
          let resumeLinkFromApi: string | null = null;
          const isNotCompleted = form.status !== 'Approved' && form.status !== 'Submitted';
          if (isNotCompleted && !recentEditLink && idForPayload.raw) {
            onPageLoadingChange?.(true);
            try {
              const { getFormResumeLink } = await import('../../services/api/admin');
              resumeLinkFromApi = await getFormResumeLink(idForPayload.raw);
            } catch (err) {
              console.error('Failed to fetch resume link:', err);
            }
          }

          const effectiveEditLink = resumeLinkFromApi || recentEditLink;

          // For non-approved forms, prioritize recent_edit_link (or fetched resume link) first
          if (effectiveEditLink && effectiveEditLink !== '#' && effectiveEditLink.trim() !== '') {
            formUrl = effectiveEditLink;
            // Ensure student_form_assignment_id is present even on edit/resume links
            if (idForPayload.raw && !formUrl.includes('student_form_assignment_id')) {
              formUrl += `${formUrl.includes('?') ? '&' : '?'}student_form_assignment_id=${idForPayload.raw}`;
            }
          } else if (filloutFormId && filloutFormId !== '#' && filloutFormId.trim() !== '') {
            // Handle fillout form URL construction
            if (filloutFormId.startsWith('http')) {
              // Already a full URL
              formUrl = filloutFormId;
              // Add student_form_assignment_id if available and not already in URL
              if (idForPayload.raw && !formUrl.includes('student_form_assignment_id')) {
                formUrl += `${formUrl.includes('?') ? '&' : '?'}student_form_assignment_id=${idForPayload.raw}`;
              }
            } else {
              // Construct fillout URL
              const baseUrl = `https://goddard.fillout.com/${filloutFormId}`;
              formUrl = `${baseUrl}?student_form_assignment_id=${idForPayload.raw}`;
            }
          } else if (idForPayload.raw) {
            // Fallback: use the form's fillout_form_id or a default form with student_form_assignment_id
            let defaultFormId = rawData.fillout_form_id || 'parent_handbook';
            // Validate the default form ID - if it's invalid test data, use parent_handbook
            const invalidFormIds = ['wed', 'sdexewsa', 'sdceswd'];
            if (invalidFormIds.includes(defaultFormId.toLowerCase())) {
              defaultFormId = 'parent_handbook';
            }
            // console.log('Default form ID used:', defaultFormId)
            formUrl = `https://goddard.fillout.com/${defaultFormId}?student_form_assignment_id=${idForPayload.raw}`;
          }

          // Attach the Fillout user context (user_id + user_token) so signatures and
          // initials saved on earlier forms can be re-used in this one. Provisioning
          // failures degrade gracefully — the form still opens without re-use.
          if (formUrl && formUrl !== '#') {
            const filloutEmail = (userData?.email || user?.email || '').trim().toLowerCase();
            // Stable identity only: Goddard parentId or the email itself. The auth
            // user id must not be used — before userData loads it would provision a
            // second Fillout user for the same parent (and the dev bypass id is
            // shared by everyone).
            const externalUserId = userData?.parentId || filloutEmail;
            if (!externalUserId) {
              console.warn('[Fillout] Skipping user provisioning — parent identity not loaded yet (no parentId/email)');
            }
            if (externalUserId) {
              const parentName =
                [userData?.firstName, userData?.lastName].filter(Boolean).join(' ') || filloutEmail || 'Goddard Parent';
              try {
                const filloutCtx = await getFilloutUserContext({
                  externalUserId,
                  email: filloutEmail || `${externalUserId}@goddard.parent`,
                  name: parentName,
                });
                formUrl = appendFilloutUserParams(formUrl, filloutCtx);
              } catch (err) {
                console.error('Failed to fetch Fillout user context:', err);
              }
            }
          }
        } else {
          // Non-Fillout form: Use the direct URLs provided by the alternative form service
          formUrl = recentEditLink || filloutFormId || '#';

          // Append assignment ID as standard query parameter if needed
          if (formUrl && formUrl !== '#' && idForPayload.raw && !formUrl.includes('student_form_assignment_id')) {
            formUrl += `${formUrl.includes('?') ? '&' : '?'}student_form_assignment_id=${idForPayload.raw}`;
          }
        }
      }
      // Append child/parent params for all non-readonly form URLs
      if (!isReadOnly && formUrl && formUrl !== '#') {
        const toYMD = (v: string | undefined | null): string | null => {
          if (!v || v === '—') return null;
          if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
          const d = new Date(v);
          return isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
        };
        const prefill: Record<string, string> = {};
        const dob = toYMD(selectedChildDob);
        const parentName = `${userData?.firstName} ${userData?.lastName}`;
        const parentNameTitled = parentName.replace(/\b\w/g, c => c.toUpperCase());
        const parentNameUpper  = parentName.toUpperCase();
        if (form.childName)      prefill['child_name']   = form.childName;
        if (dob)                 prefill['child_dob']    = dob;
        if (selectedChildGender) prefill['child_gender'] = selectedChildGender.charAt(0).toUpperCase() + selectedChildGender.slice(1).toLowerCase();
        if (parentEmail)         prefill['parent_email'] = parentEmail;
        if (parentNameTitled)    prefill['parent_name']  = parentNameTitled;
        if (parentNameUpper)     prefill['print_name']   = parentNameUpper;
        const paramStr = Object.entries(prefill)
          .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
          .join('&');
        if (paramStr) formUrl += `${formUrl.includes('?') ? '&' : '?'}${paramStr}`;
      }
      // console.log('Final form URL:', formUrl);
      // console.log('[Fillout] READY payload (frontend):', {
      //   student_form_assignment_id: idForPayload.asNumber ?? idForPayload.raw,
      //   student_form_assignment_id_raw: idForPayload.raw,
      //   student_form_assignment_id_number: idForPayload.asNumber,
      //   viewUrl: formUrl
      // });

      const tabForms = getFormsForTab(form.childId || activeChildTab);
      const completedCount = tabForms.filter((f: any) =>
        f.status === 'Approved' || f.status === 'Submitted'
      ).length;
      navigate(`/${schoolSlug}/dashboard/form/${encodeURIComponent(form.formId || form._key)}`, {
        state: {
          viewUrl: formUrl,
          title: form.title,
          approvedFormName: form.rawData?.approved_form_name || null,
          status: form.status,
          childName: form.childName,
          returnPath: `/${schoolSlug}/dashboard`,
          siblingForms: tabForms.map((f: any) => ({
            formId: f.formId || f._key,
            title: f.title,
            status: f.status,
            recentPdfLink: f.rawData?.recent_pdf_link || f.rawData?.recentPdfLink || f.recentPdfLink || null,
            recentEditLink: f.rawData?.recent_edit_link || f.rawData?.recentEditLink || f.recentEditLink || null,
            // Keep the complete launch metadata for sidebar/Previous/Next navigation.
            // A draft form may not have a resume link yet, but it can still be
            // opened from its Fillout form id and student assignment id.
            filloutFormId: f.rawData?.fillout_form_id || f.rawData?.filloutFormId || f.filloutFormId || null,
            studentFormAssignmentId: f.studentFormAssignmentId ||
              f.rawData?.student_form_assignment_id || f.rawData?.studentFormAssignmentId || null,
            childName: f.childName || null,
          })),
          completedCount,
          totalForms: tabForms.length,
        }
      });
      // Mark as processed so if formToOpen is set externally with the same form, useEffect skips it
      const formKey = form.fromContinueButton
        ? `continue-${form.formId ?? 'unknown'}`
        : (form.formId ?? null);
      if (formKey) processedFormToOpenRef.current = formKey;
      onViewForm(form);
      onPageLoadingChange?.(false);
    } finally {
      isOpeningRef.current = false;
      onPageLoadingChange?.(false);
    }
  };

  // Auto-open form when formToOpen is set
  useEffect(() => {
    if (!formToOpen) {
      processedFormToOpenRef.current = null;
      return;
    }
    // If another FormsDocuments instance already claimed this formToOpen, skip
    if (formOpenGuard?.current) return;
    const key = formToOpen.fromContinueButton
      ? `continue-${formToOpen.formId ?? 'unknown'}`
      : (formToOpen.formId ?? null);
    if (!key || key === processedFormToOpenRef.current) return;
    // Claim this formToOpen before any async work so the sibling instance skips
    if (formOpenGuard) formOpenGuard.current = true;
    processedFormToOpenRef.current = key;

    // console.log('Auto-opening form:', formToOpen);
    // If it's from Continue button, directly open it
    if (formToOpen.fromContinueButton) {
      handleView(formToOpen);
    } else if (formToOpen.formId) {
      // Find the matching form in allForms by unique formId
      const matchingForm = allForms.find(f => f.formId === formToOpen.formId);
      if (matchingForm) {
        // Only auto-open if it belongs to the selected child
        if (!matchingForm.childId || matchingForm.childId === selectedChildId) {
          handleView(matchingForm);
        } else {
          console.warn('Auto-open blocked: Form belongs to different child');
        }
      }
    }
    if (onFormOpened) {
      onFormOpened();
    }
  }, [formToOpen, allForms, selectedChildId]);
  // Get forms for the selected tab
  const getFormsForTab = (tabValue: string) => {
    if (tabValue === 'all') {
      return allForms;
    } else if (tabValue === 'family') {
      return allForms.filter(form => !form.childId);
    } else {
      // Individual child tab - filter by childId matching the active tab
      return allForms.filter(form => form.childId === tabValue);
    }
  };

  // Forms and docs for the currently selected child
  const formsForSelectedChild = useMemo(() => {
    if (!activeChildTab || activeChildTab === 'family') return allForms.filter(f => !f.childId);
    return allForms.filter(f => f.childId === activeChildTab);
  }, [allForms, activeChildTab]);

  const docsForSelectedChild = useMemo(() => {
    const childEntry = childSpecificForms.find(c => c.childId === activeChildTab);
    if (!childEntry) return [];
    return childDocuments?.find(d => d.childName === childEntry.childName)?.documents ?? [];
  }, [childDocuments, childSpecificForms, activeChildTab]);

  const displayedForms = useMemo(() => {
    let items = [...formsForSelectedChild];
    if (formsSearch) items = items.filter(f => f.title.toLowerCase().includes(formsSearch.toLowerCase()));
    if (formsStatusFilter !== 'all') items = items.filter(f => f.status === formsStatusFilter);
    if (formsYearFilter !== 'all') {
      items = items.filter(f => f.academicYear === formsYearFilter);
    }
    return sortItems(items, formsSortBy, formsSortOrder, (item, key) => (item as any)[key] ?? '');
  }, [formsForSelectedChild, formsSearch, formsStatusFilter, formsSortBy, formsSortOrder, formsYearFilter]);

  const formsTotalPages = Math.max(1, Math.ceil(displayedForms.length / formsPerPage));
  const paginatedForms = displayedForms.slice((formsPage - 1) * formsPerPage, formsPage * formsPerPage);

  const displayedDocs = useMemo(() => {
    let items = [...docsForSelectedChild];
    if (docsSearch) items = items.filter(d => d.document_name.toLowerCase().includes(docsSearch.toLowerCase()));
    if (docsStatusFilter !== 'all') {
      items = items.filter(d => {
        if (docsStatusFilter === 'overdue') return d.derived_status === 'overdue';
        return d.status === docsStatusFilter && d.derived_status !== 'overdue';
      });
    }
    if (docsYearFilter !== 'all') {
      items = items.filter(d => d.form_academic_year === docsYearFilter);
    }
    return sortItems(items, docsSortBy, docsSortOrder, (item, key) => (item as any)[key] ?? '');
  }, [docsForSelectedChild, docsSearch, docsStatusFilter, docsSortBy, docsSortOrder, docsYearFilter]);

  const docsTotalPages = Math.max(1, Math.ceil(displayedDocs.length / docsPerPage));
  const paginatedDocs = displayedDocs.slice((docsPage - 1) * docsPerPage, docsPage * docsPerPage);

  const handleDownload = async (form: any) => {
    const pdfLink = form.rawData?.recent_pdf_link || form.recentPdfLink;
    if (!pdfLink) return;
    setLoadingAction({ action: 'download', formId: form.formId || form._key });
    try {
      const response = await fetch(pdfLink);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${form.rawData?.approved_form_name || form.approved_form_name || form.title.replace(/\s+/g, '_')}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Download failed:', error);
    } finally {
      setLoadingAction(null);
    }
  };

  const handlePrint = async (form: any) => {
    const pdfLink = form.rawData?.recent_pdf_link || form.recentPdfLink;
    if (!pdfLink) return;

    setLoadingAction({ action: 'print', formId: form.formId || form._key });
    try {
      const response = await fetch(pdfLink);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const printWindow = window.open(url, '_blank');
      if (printWindow) {
        printWindow.addEventListener('load', () => {
          setTimeout(() => {
            printWindow.print();
          }, 500);
        });
      }
    } catch (error) {
      console.error('Print failed:', error);
    } finally {
      setLoadingAction(null);
    }
  };

  const openFormSecureModal = (form: any) => {
    const assignmentId = form.studentFormAssignmentId as string | null;
    if (!assignmentId) return;
    const current = secureOverrides[assignmentId] ?? (form.isSecure ?? false);
    setPendingFormSecure({ form, assignmentId, newVal: !current });
  };

  const handleConfirmFormSecure = async () => {
    if (!pendingFormSecure) return;
    const schoolId = localStorage.getItem('schoolId');
    if (!schoolId) return;
    const { assignmentId, newVal } = pendingFormSecure;
    setIsFormSecureLoading(true);
    setSecureOverrides(prev => ({ ...prev, [assignmentId]: newVal }));
    try {
      await updateStudentFormAssignmentSecureSelf(assignmentId, schoolId, newVal);
      setPendingFormSecure(null);
    } catch {
      setSecureOverrides(prev => ({ ...prev, [assignmentId]: !newVal }));
    } finally {
      setIsFormSecureLoading(false);
    }
  };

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
      await completeDocumentUpload(docUploading.id, { storage_key: intent.storage_key, file_name: file.name, content_type: file.type, file_size_bytes: file.size, ...(documentIssuedOn ? { document_issued_on: documentIssuedOn } : {}) });
      setDocUploading(null);
      setDocPendingFile(null);
      setDocUploadSuccess('Document uploaded successfully.');
      setTimeout(() => setDocUploadSuccess(''), 5000);
      onDocumentUploaded?.();
      setDocSelected(null);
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

  // Show archived message if child is archived
  if (childStatus === 'archive') {
    return <div className="px-2 sm:px-0">
      <div className="mb-3 sm:mb-4 md:mb-6">
        <h2 className="text-base sm:text-lg md:text-xl font-semibold text-foreground mb-2 sm:mb-3 md:mb-4">
          Forms & Documents
        </h2>
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 sm:p-4 md:p-8 text-center">
          <AlertCircle className="h-6 w-6 sm:h-8 sm:w-8 md:h-12 md:w-12 mx-auto text-amber-600 mb-2 sm:mb-3 md:mb-4" />
          <h3 className="font-semibold text-amber-900 mb-1 sm:mb-2 text-sm sm:text-base md:text-lg">
            The student is Archived
          </h3>
          <p className="text-xs sm:text-sm text-amber-700">
            Form viewing is disabled for archived students.
          </p>
        </div>
      </div>
    </div>;
  }

  // Forms & Documents with child selector pills
  return (
    <div className="px-2 sm:px-0">
      {/* Child selector pill container */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden mb-4">
        <div className="px-4 py-2.5 bg-[#0F2D52]/5 border-b border-[#0F2D52]/10 flex items-center gap-2">
          <div className="w-1.5 h-1.5 rounded-full bg-[#0F2D52]/40" />
          <span className="text-[11px] font-bold text-[#0F2D52]/70 uppercase tracking-wider">
            {childSpecificForms.length > 1 ? 'Select Student' : 'Student'}
          </span>
        </div>
        <div className="flex flex-wrap gap-2 p-4">
          {familyForms.length > 0 && childSpecificForms.length > 0 && (
            <button
              onClick={() => { setActiveChildTab('family'); if (onChildSelect) onChildSelect('Family'); setFormsPage(1); setDocsPage(1); }}
              className={`flex flex-col items-start gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-all border min-w-[140px] ${activeChildTab === 'family' ? 'bg-[#0F2D52] text-white border-[#0F2D52] shadow-sm' : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50'}`}>
              <span className="text-xs font-extrabold">Family Forms</span>
              <span className={`text-[9px] font-bold ${activeChildTab === 'family' ? 'text-white/60' : 'text-slate-400'}`}>{familyForms.length} form{familyForms.length !== 1 ? 's' : ''}</span>
            </button>
          )}
          {childSpecificForms.map(child => {
            const isActive = activeChildTab === child.childId;
            const forms = child.forms;
            const approvedF = forms.filter(f => f.status === 'Approved').length;
            const pendingF = forms.filter(f => f.status === 'Submitted' || f.status === 'In Progress').length;
            const revisionF = forms.filter(f => f.status === 'Needs Revision').length;
            const fPct = forms.length > 0 ? Math.round((approvedF / forms.length) * 100) : 0;
            const docs = childDocuments?.find(d => d.childName === child.childName)?.documents ?? [];
            const approvedD = docs.filter(d => d.status === 'approved' && d.expiry_status !== 'expired').length;
            const submittedD = docs.filter(d => d.status === 'submitted').length;
            const pendingOnlyD = docs.filter(d => d.status === 'pending' && d.derived_status !== 'overdue').length;
            const rejectedOrUrgentD = docs.filter(d => d.status === 'rejected' || d.derived_status === 'overdue' || d.expiry_status === 'expired').length;
            const dPct = docs.length > 0 ? Math.round((approvedD / docs.length) * 100) : 0;
            const approvedFW = forms.length > 0 ? (approvedF / forms.length) * 100 : 0;
            const pendingFW = forms.length > 0 ? (pendingF / forms.length) * 100 : 0;
            const revisionFW = forms.length > 0 ? (revisionF / forms.length) * 100 : 0;
            const approvedDW = docs.length > 0 ? (approvedD / docs.length) * 100 : 0;
            const submittedDW = docs.length > 0 ? (submittedD / docs.length) * 100 : 0;
            const pendingOnlyDW = docs.length > 0 ? (pendingOnlyD / docs.length) * 100 : 0;
            const rejectedOrUrgentDW = docs.length > 0 ? (rejectedOrUrgentD / docs.length) * 100 : 0;
            return (
              <button key={child.childId}
                onClick={() => { setActiveChildTab(child.childId); setFormsPage(1); setDocsPage(1); if (onChildSelect) onChildSelect(child.childName); }}
                className={`flex flex-col items-start gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-all border min-w-[160px] ${isActive ? 'bg-[#0F2D52] text-white border-[#0F2D52] shadow-sm' : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50'}`}>
                <span className="text-xs font-extrabold">{child.childName}</span>
                <div className="w-full space-y-1">
                  {forms.length > 0 && (
                    <div className="flex items-center gap-1.5">
                      <span className={`text-[9px] font-bold uppercase tracking-wider w-5 flex-shrink-0 ${isActive ? 'text-white/60' : 'text-slate-400'}`}>F</span>
                      <div className={`flex-1 h-1.5 rounded-full overflow-hidden flex ${isActive ? 'bg-white/20' : 'bg-slate-100'}`}>
                        {approvedFW > 0 && <div className="h-full transition-all" style={{ width: `${approvedFW}%`, background: PROGRESS.APPROVED }} />}
                        {pendingFW > 0 && <div className="h-full transition-all" style={{ width: `${pendingFW}%`, background: PROGRESS.ACTION }} />}
                        {revisionFW > 0 && <div className="h-full transition-all" style={{ width: `${revisionFW}%`, background: PROGRESS.CRITICAL }} />}
                      </div>
                      <span className={`text-[9px] font-bold w-7 text-right flex-shrink-0 tabular-nums ${isActive ? 'text-white/80' : fPct === 100 ? 'text-emerald-600' : fPct > 0 ? 'text-amber-600' : 'text-slate-400'}`}>{fPct}%</span>
                    </div>
                  )}
                  {docs.length > 0 && (
                    <div className="flex items-center gap-1.5">
                      <span className={`text-[9px] font-bold uppercase tracking-wider w-5 flex-shrink-0 ${isActive ? 'text-white/60' : 'text-slate-400'}`}>D</span>
                      <div className={`flex-1 h-1.5 rounded-full overflow-hidden flex ${isActive ? 'bg-white/20' : 'bg-slate-100'}`}>
                        {approvedDW > 0 && <div className="h-full transition-all" style={{ width: `${approvedDW}%`, background: PROGRESS.APPROVED }} />}
                        {submittedDW > 0 && <div className="h-full transition-all" style={{ width: `${submittedDW}%`, background: PROGRESS.REVIEW }} />}
                        {pendingOnlyDW > 0 && <div className="h-full transition-all" style={{ width: `${pendingOnlyDW}%`, background: PROGRESS.URGENT }} />}
                        {rejectedOrUrgentDW > 0 && <div className="h-full transition-all" style={{ width: `${rejectedOrUrgentDW}%`, background: PROGRESS.CRITICAL }} />}
                      </div>
                      <span className={`text-[9px] font-bold w-7 text-right flex-shrink-0 tabular-nums ${isActive ? 'text-white/80' : dPct === 100 ? 'text-emerald-600' : dPct > 0 ? 'text-amber-600' : 'text-slate-400'}`}>{dPct}%</span>
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
        <div className="px-4 pb-3 flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="flex items-center gap-1 text-[10px] text-slate-400"><span className="inline-block w-2 h-2 rounded-full" style={{ background: PROGRESS.APPROVED }} />Approved</span>
          <span className="flex items-center gap-1 text-[10px] text-slate-400"><span className="inline-block w-2 h-2 rounded-full" style={{ background: PROGRESS.REVIEW }} />In review</span>
          <span className="flex items-center gap-1 text-[10px] text-slate-400"><span className="inline-block w-2 h-2 rounded-full" style={{ background: PROGRESS.URGENT }} />Upload required</span>
          <span className="flex items-center gap-1 text-[10px] text-slate-400"><span className="inline-block w-2 h-2 rounded-full" style={{ background: PROGRESS.CRITICAL }} />Needs attention</span>
          <span className="flex items-center gap-1 text-[10px] text-slate-300"><span className="inline-block w-2 h-2 rounded-full" style={{ background: PROGRESS.DRAFT }} />Not started</span>
        </div>
      </div>

      {/* Main enrollment card */}
      <div className="rounded-2xl border border-slate-100 bg-white shadow-sm overflow-hidden">
        {/* Gradient header */}
        <div className="bg-gradient-to-r from-[#0F2D52] to-[#1a6fc4] px-4 sm:px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-white/15 flex items-center justify-center flex-shrink-0">
              <FileText className="w-3.5 h-3.5 text-white" />
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-white/70">Enrollment</p>
              <h2 className="text-sm font-bold text-white leading-tight">Forms & Documents</h2>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 flex-shrink-0">
            <div className="flex items-center gap-0.5 bg-white/10 p-0.5 rounded-lg border border-white/10">
              <button type="button" onClick={() => handleViewModeChange('card')} className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold transition-all ${viewMode === 'card' ? 'bg-white text-[#0F2D52] shadow-sm' : 'text-white/70 hover:text-white'}`}>
                <LayoutGrid className="h-3 w-3" />
                <span className="hidden sm:inline">Card</span>
              </button>
              <button type="button" onClick={() => handleViewModeChange('table')} className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold transition-all ${viewMode === 'table' ? 'bg-white text-[#0F2D52] shadow-sm' : 'text-white/70 hover:text-white'}`}>
                <List className="h-3 w-3" />
                <span className="hidden sm:inline">Table</span>
              </button>
            </div>
            {enrollmentId && (
              <Button size="sm" onClick={handleDownloadAll} disabled={isDownloadingAll || !allForms.some(f => f.status === 'Approved')} title={!allForms.some(f => f.status === 'Approved') ? 'No completed forms available' : 'Download all approved forms as ZIP'} className="h-7 px-2.5 text-[11px] gap-1 bg-white text-[#0F2D52] hover:text-[#0F2D52] hover:bg-slate-100 border-0 shadow-sm font-bold flex-1 sm:flex-none justify-center">
                {isDownloadingAll ? <span className="h-3 w-3 animate-spin rounded-full border-2 border-[#0F2D52] border-t-transparent" /> : <Download className="h-3 w-3" />}
                <span>{isDownloadingAll ? 'Downloading…' : 'Download All'}</span>
              </Button>
            )}
          </div>
        </div>

        {openError && (
          <div className="mx-4 sm:mx-5 mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 flex items-start gap-2">
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
            <span>{openError}</span>
          </div>
        )}

        {/* Forms | Documents sub-tabs */}
        <Tabs value={sectionTab} onValueChange={(v) => setSectionTab(v as 'forms' | 'documents')}>
          <div className="px-4 sm:px-5 pt-3 pb-0 border-b border-slate-100">
            <TabsList className="bg-slate-50 rounded-xl border border-slate-100 h-9 p-0.5 gap-0.5">
              <TabsTrigger value="forms" className="rounded-lg text-xs font-semibold data-[state=active]:bg-white data-[state=active]:text-[#0F2D52] data-[state=active]:shadow-sm text-slate-500 h-8 px-3 gap-1.5">
                Forms
                <span className="text-[10px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded-full data-[state=active]:bg-[#0F2D52]/10 data-[state=active]:text-[#0F2D52]">{displayedForms.length}</span>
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
                <Input placeholder="Search forms…" value={formsSearch} onChange={e => { setFormsSearch(e.target.value); setFormsPage(1); }} className="h-8 pl-8 text-xs rounded-lg border-slate-200 focus-visible:ring-[#0F2D52]/30" />
              </div>
              <Select value={formsStatusFilter} onValueChange={v => { setFormsStatusFilter(v); setFormsPage(1); }}>
                <SelectTrigger className="h-8 w-auto min-w-[120px] text-xs border-slate-200 focus:ring-[#0F2D52]/30">
                  <SelectValue placeholder="All Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="Approved">Approved</SelectItem>
                  <SelectItem value="Submitted">Submitted</SelectItem>
                  <SelectItem value="In Progress">In Progress</SelectItem>
                  <SelectItem value="Needs Revision">Needs Revision</SelectItem>
                  <SelectItem value="Draft">Draft</SelectItem>
                </SelectContent>
              </Select>
              {(() => {
                const yearsSet = new Set<string>();
                formsForSelectedChild.forEach(f => { if (f.academicYear) yearsSet.add(f.academicYear); });
                const years = Array.from(yearsSet).sort((a, b) => b.localeCompare(a));
                if (years.length === 0) return null;
                return (
                  <Select value={formsYearFilter} onValueChange={v => { setFormsYearFilter(v); setFormsPage(1); }}>
                    <SelectTrigger className="h-8 w-auto min-w-[120px] text-xs border-slate-200 focus:ring-[#0F2D52]/30">
                      <SelectValue placeholder="All Years" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Years</SelectItem>
                      {years.map(yr => <SelectItem key={yr} value={yr}>{yr}</SelectItem>)}
                    </SelectContent>
                  </Select>
                );
              })()}
              <SortDropdown
                currentSortBy={formsSortBy}
                currentSortOrder={formsSortOrder}
                options={FORMS_SORT_OPTIONS}
                labels={FORMS_SORT_LABELS}
                onSort={(by, order) => { setFormsSortBy(by); setFormsSortOrder(order); setFormsPage(1); }}
              />
              <div className="ml-auto">
                <PageSizeSelector
                  pageSize={formsPerPage}
                  onPageSizeChange={v => { setFormsPerPage(v); setFormsPage(1); }}
                  options={[10, 25, 50]}
                />
              </div>
            </div>

            {/* Forms content */}
            {paginatedForms.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-white p-8 text-sm text-slate-500 text-center">
                {formsSearch || formsStatusFilter !== 'all' ? 'No forms match your filters.' : 'No forms available yet.'}
              </div>
            ) : viewMode === 'table' ? (
              <div className="rounded-xl border border-slate-100 bg-white overflow-x-auto shadow-sm">
                <table className="w-full min-w-[320px] text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/60">
                      <th className="text-left px-3 py-2.5 font-bold text-slate-500 uppercase tracking-wider text-[10px] w-[45%]">Form</th>
                      <th className="text-left px-3 py-2.5 font-bold text-slate-500 uppercase tracking-wider text-[10px] hidden sm:table-cell">Assigned</th>
                      <th className="text-left px-3 py-2.5 font-bold text-slate-500 uppercase tracking-wider text-[10px] hidden sm:table-cell">Due</th>
                      <th className="text-left px-3 py-2.5 font-bold text-slate-500 uppercase tracking-wider text-[10px]">Status</th>
                      <th className="text-right px-3 py-2.5 font-bold text-slate-500 uppercase tracking-wider text-[10px] w-[40px]"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedForms.map(form => {
                      const isApproved = form.status === 'Approved';
                      const isDisabled = form.status !== 'Approved' && !extractStudentFormAssignmentId(form.studentFormAssignmentId);
                      const isLoadingThis = loadingAction?.formId === (form.formId || form._key);
                      return (
                        <tr key={form._key} className={cn('border-b border-slate-50 last:border-0 transition-colors', isDisabled ? 'opacity-60' : 'hover:bg-slate-50/60 cursor-pointer')} onClick={() => { if (isDisabled) return; handleView(form); }}>
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-2">
                              <div className="w-6 h-6 rounded-md bg-gradient-to-br from-[#0F2D52] to-[#1E4B83] flex items-center justify-center flex-shrink-0">
                                <FileText className="h-3 w-3 text-white" />
                              </div>
                              <span className="font-semibold text-slate-900 text-[11px] sm:text-xs line-clamp-2 leading-tight">{form.title}</span>
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-slate-500 text-[11px] hidden sm:table-cell whitespace-nowrap">{form.lastUpdated}</td>
                          <td className="px-3 py-2.5 text-slate-500 text-[11px] hidden sm:table-cell whitespace-nowrap">{form.dueDate || '—'}</td>
                          <td className="px-3 py-2.5"><StatusBadge status={form.status} className="text-[10px] px-1.5 py-0.5 gap-0.5 mt-0" /></td>
                          <td className="px-3 py-2.5">
                            <div className="flex gap-0.5 items-center justify-end flex-wrap" onClick={e => e.stopPropagation()}>
                              {form.studentFormAssignmentId && (() => {
                                const isFormSecure = secureOverrides[form.studentFormAssignmentId] ?? (form.isSecure ?? false);
                                return (
                                  <button type="button" onClick={() => openFormSecureModal(form)} title={isFormSecure ? 'Remove Secure flag' : 'Mark as Secure'} className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold rounded cursor-pointer transition-colors ${isFormSecure ? 'bg-amber-100 text-amber-700 hover:bg-amber-200' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}>
                                    <ShieldCheck className="h-3 w-3" />{isFormSecure ? 'Secure' : 'Not Secure'}
                                  </button>
                                );
                              })()}
                              {!isApproved && (
                                <Button variant="ghost" size="icon" className="h-6 w-6 rounded-md text-slate-400 hover:text-[#0F2D52]" disabled={isDisabled} onClick={() => handleView(form)} title="View">
                                  {isLoadingThis && loadingAction?.action === 'view' ? <span className="animate-spin h-3 w-3 border-2 border-[#0F2D52] border-t-transparent rounded-full" /> : <Eye className="h-3 w-3" />}
                                </Button>
                              )}
                              {isApproved && (form.rawData?.recent_pdf_link || form.recentPdfLink) && (
                                <>
                                  <Button variant="ghost" size="icon" className="h-6 w-6 rounded-md text-slate-400 hover:text-[#0F2D52]" disabled={isLoadingThis} onClick={() => handleDownload(form)} title="Download">
                                    {isLoadingThis && loadingAction?.action === 'download' ? <span className="animate-spin h-3 w-3 border-2 border-[#0F2D52] border-t-transparent rounded-full" /> : <Download className="h-3 w-3" />}
                                  </Button>
                                  <Button variant="ghost" size="icon" className="h-6 w-6 rounded-md text-slate-400 hover:text-[#0F2D52]" disabled={isLoadingThis} onClick={() => handlePrint(form)} title="Print">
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
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">
                {paginatedForms.map(form => {
                  const assignmentId = form.studentFormAssignmentId as string | null;
                  const isFormSecure = assignmentId ? (secureOverrides[assignmentId] ?? (form.isSecure ?? false)) : false;
                  return (
                    <FormCard
                      key={form._key}
                      title={form.title}
                      description={form.description}
                      lastUpdated={form.lastUpdated}
                      status={form.status}
                      childName={form.childName}
                      formId={form.formId || form._key}
                      recentPdfLink={form.rawData?.recent_pdf_link || form.recentPdfLink}
                      assignedAt={form.assignedAt}
                      dueDate={form.dueDate}
                      approvedOn={form.approvedOn || null}
                      manualPdfUploadedAt={form.manualPdfUploadedAt || null}
                      disabled={form.status !== 'Approved' && !extractStudentFormAssignmentId(form.studentFormAssignmentId)}
                      disabledReason={form.status !== 'Approved' && !extractStudentFormAssignmentId(form.studentFormAssignmentId) ? 'Loading form assignment…' : undefined}
                      onView={() => handleView(form)}
                      onDownload={() => handleDownload(form)}
                      onPrint={() => handlePrint(form)}
                      isLoading={loadingAction}
                      secureNode={assignmentId ? (
                        <button type="button" onClick={() => openFormSecureModal(form)} className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold rounded cursor-pointer transition-colors ${isFormSecure ? 'bg-amber-100 text-amber-700 hover:bg-amber-200' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}>
                          <ShieldCheck className="h-3 w-3" />{isFormSecure ? 'Secure' : 'Not Secure'}
                        </button>
                      ) : undefined}
                    />
                  );
                })}
              </div>
            )}

            {/* Forms pagination */}
            {displayedForms.length > 0 && (
              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] text-slate-400">
                  {(formsPage - 1) * formsPerPage + 1}–{Math.min(formsPage * formsPerPage, displayedForms.length)} of {displayedForms.length}
                </span>
                {formsTotalPages > 1 && (
                  <div className="flex items-center gap-1">
                    <button onClick={() => setFormsPage(p => Math.max(1, p - 1))} disabled={formsPage === 1} className="h-7 w-7 flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors">
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                    {Array.from({ length: formsTotalPages }, (_, i) => i + 1).filter(p => p === 1 || p === formsTotalPages || Math.abs(p - formsPage) <= 1).map((p, idx, arr) => (
                      <span key={p}>
                        {idx > 0 && arr[idx - 1] !== p - 1 && <span className="text-slate-300 text-xs px-0.5">…</span>}
                        <button onClick={() => setFormsPage(p)} className={`h-7 w-7 text-xs font-semibold rounded-lg border transition-colors ${p === formsPage ? 'bg-[#0F2D52] text-white border-[#0F2D52]' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}>{p}</button>
                      </span>
                    ))}
                    <button onClick={() => setFormsPage(p => Math.min(formsTotalPages, p + 1))} disabled={formsPage === formsTotalPages} className="h-7 w-7 flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors">
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </TabsContent>

          {/* ── Documents tab ── */}
          <TabsContent value="documents" className="mt-0 p-4 sm:p-5 space-y-3">
            {/* Toolbar */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[140px] max-w-[220px]">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                <Input placeholder="Search documents…" value={docsSearch} onChange={e => { setDocsSearch(e.target.value); setDocsPage(1); }} className="h-8 pl-8 text-xs rounded-lg border-slate-200 focus-visible:ring-[#0F2D52]/30" />
              </div>
              <Select value={docsStatusFilter} onValueChange={v => { setDocsStatusFilter(v); setDocsPage(1); }}>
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
                </SelectContent>
              </Select>
              {(() => {
                const yearsSet = new Set<string>();
                docsForSelectedChild.forEach(d => { if (d.form_academic_year) yearsSet.add(d.form_academic_year); });
                const years = Array.from(yearsSet).sort((a, b) => b.localeCompare(a));
                if (years.length === 0) return null;
                return (
                  <Select value={docsYearFilter} onValueChange={v => { setDocsYearFilter(v); setDocsPage(1); }}>
                    <SelectTrigger className="h-8 w-auto min-w-[120px] text-xs border-slate-200 focus:ring-[#0F2D52]/30">
                      <SelectValue placeholder="All Years" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Years</SelectItem>
                      {years.map(yr => <SelectItem key={yr} value={yr}>{yr}</SelectItem>)}
                    </SelectContent>
                  </Select>
                );
              })()}
              <SortDropdown
                currentSortBy={docsSortBy}
                currentSortOrder={docsSortOrder}
                options={DOCS_SORT_OPTIONS}
                labels={DOCS_SORT_LABELS}
                onSort={(by, order) => { setDocsSortBy(by); setDocsSortOrder(order); setDocsPage(1); }}
              />
              <div className="ml-auto">
                <PageSizeSelector
                  pageSize={docsPerPage}
                  onPageSizeChange={v => { setDocsPerPage(v); setDocsPage(1); }}
                  options={[10, 25, 50]}
                />
              </div>
            </div>

            {/* Docs content */}
            {paginatedDocs.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-white p-8 text-sm text-slate-500 text-center">
                {docsSearch || docsStatusFilter !== 'all' ? 'No documents match your filters.' : 'No documents assigned yet.'}
              </div>
            ) : viewMode === 'card' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {paginatedDocs.map(doc => {
                  const effectiveDoc = { ...doc, is_secure: docSecureOverrides[doc.id] ?? doc.is_secure };
                  return (
                    <CompactDocCard
                      key={doc.id}
                      doc={effectiveDoc}
                      onClick={() => void openDocDetails(doc)}
                      onView={() => void openDocDetails(doc)}
                      onUpload={() => void openDocDetails(doc)}
                      onDownload={() => void handleDocCardDownload(doc)}
                      onPrint={() => void handleDocCardPrint(doc)}
                      isDownloading={docActionLoading?.docId === doc.id && docActionLoading?.action === 'download'}
                      isPrinting={docActionLoading?.docId === doc.id && docActionLoading?.action === 'print'}
                      onToggleSecure={() => setPendingDocSecure(effectiveDoc)}
                    />
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl border border-slate-100 bg-white overflow-x-auto shadow-sm">
                <table className="w-full min-w-[320px] text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/60">
                      <th className="text-left px-3 py-2.5 font-bold text-slate-500 uppercase tracking-wider text-[10px] w-[45%]">Document</th>
                      <th className="text-left px-3 py-2.5 font-bold text-slate-500 uppercase tracking-wider text-[10px] hidden sm:table-cell">Assigned</th>
                      <th className="text-left px-3 py-2.5 font-bold text-slate-500 uppercase tracking-wider text-[10px]">Status</th>
                      <th className="text-left px-3 py-2.5 font-bold text-slate-500 uppercase tracking-wider text-[10px] hidden sm:table-cell">Secure</th>
                      <th className="text-right px-3 py-2.5 font-bold text-slate-500 uppercase tracking-wider text-[10px] w-[80px]"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedDocs.map(doc => {
                      const effectiveDoc = { ...doc, is_secure: docSecureOverrides[doc.id] ?? doc.is_secure };
                      const effectiveStatus = doc.derived_status === 'overdue' ? 'overdue' : doc.status;
                      const sc = DOC_STATUS_CONFIG[effectiveStatus] ?? DOC_STATUS_CONFIG.pending;
                      return (
                        <tr key={doc.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/60 transition-colors cursor-pointer" onClick={() => void openDocDetails(doc)}>
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-2">
                              <div className="w-6 h-6 rounded-md bg-gradient-to-br from-slate-500 to-slate-700 flex items-center justify-center flex-shrink-0">
                                <FileText className="h-3 w-3 text-white" />
                              </div>
                              <span className="font-semibold text-slate-900 text-[11px] sm:text-xs line-clamp-2 leading-tight">{doc.document_name}</span>
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-slate-500 text-[11px] hidden sm:table-cell whitespace-nowrap">
                            {doc.submitted_at ? new Date(doc.submitted_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'}
                          </td>
                          <td className="px-3 py-2.5">
                            <span className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-semibold border ${sc.badge} ${sc.border}`}>
                              {sc.label}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 hidden sm:table-cell">
                            <button type="button" onClick={e => { e.stopPropagation(); setPendingDocSecure(effectiveDoc); }}
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold rounded cursor-pointer transition-colors ${effectiveDoc.is_secure ? 'bg-amber-100 text-amber-700 hover:bg-amber-200' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}>
                              <ShieldCheck className="h-3 w-3" />{effectiveDoc.is_secure ? 'Secure' : 'Not Secure'}
                            </button>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex gap-0.5 justify-end">
                              <Button variant="ghost" size="icon" className="h-6 w-6 rounded-md text-slate-400 hover:text-[#0F2D52]" onClick={(e) => { e.stopPropagation(); void openDocDetails(doc); }} title="View details">
                                <Eye className="h-3 w-3" />
                              </Button>
                              {effectiveStatus === 'approved' && doc.latest_submission_id ? (
                                <>
                                  <Button variant="ghost" size="icon" className="h-6 w-6 rounded-md text-slate-400 hover:text-[#0F2D52]" disabled={docActionLoading?.docId === doc.id} onClick={(e) => { e.stopPropagation(); void handleDocCardDownload(doc); }} title="Download">
                                    {docActionLoading?.docId === doc.id && docActionLoading?.action === 'download' ? <span className="h-3 w-3 animate-spin rounded-full border-2 border-[#0F2D52] border-t-transparent" /> : <Download className="h-3 w-3" />}
                                  </Button>
                                  <Button variant="ghost" size="icon" className="h-6 w-6 rounded-md text-slate-400 hover:text-[#0F2D52]" disabled={docActionLoading?.docId === doc.id} onClick={(e) => { e.stopPropagation(); void handleDocCardPrint(doc); }} title="Print">
                                    {docActionLoading?.docId === doc.id && docActionLoading?.action === 'print' ? <span className="h-3 w-3 animate-spin rounded-full border-2 border-[#0F2D52] border-t-transparent" /> : <Printer className="h-3 w-3" />}
                                  </Button>
                                </>
                              ) : (
                                <Button variant="ghost" size="icon" className="h-6 w-6 rounded-md text-slate-400 hover:text-[#0F2D52]" onClick={(e) => { e.stopPropagation(); void openDocDetails(doc); }} title="Upload document">
                                  <Upload className="h-3 w-3" />
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Docs pagination */}
            {displayedDocs.length > 0 && (
              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] text-slate-400">
                  {(docsPage - 1) * docsPerPage + 1}–{Math.min(docsPage * docsPerPage, displayedDocs.length)} of {displayedDocs.length}
                </span>
                {docsTotalPages > 1 && (
                  <div className="flex items-center gap-1">
                    <button onClick={() => setDocsPage(p => Math.max(1, p - 1))} disabled={docsPage === 1} className="h-7 w-7 flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors">
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                    {Array.from({ length: docsTotalPages }, (_, i) => i + 1).filter(p => p === 1 || p === docsTotalPages || Math.abs(p - docsPage) <= 1).map((p, idx, arr) => (
                      <span key={p}>
                        {idx > 0 && arr[idx - 1] !== p - 1 && <span className="text-slate-300 text-xs px-0.5">…</span>}
                        <button onClick={() => setDocsPage(p)} className={`h-7 w-7 text-xs font-semibold rounded-lg border transition-colors ${p === docsPage ? 'bg-[#0F2D52] text-white border-[#0F2D52]' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}>{p}</button>
                      </span>
                    ))}
                    <button onClick={() => setDocsPage(p => Math.min(docsTotalPages, p + 1))} disabled={docsPage === docsTotalPages} className="h-7 w-7 flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors">
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>

      {/* Form Secure Confirmation Dialog */}
      {pendingFormSecure !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
            <h2 className="text-base font-extrabold text-slate-900">
              {pendingFormSecure.newVal ? 'Mark as Secure' : 'Remove Secure Flag'}
            </h2>
            <p className="text-sm text-slate-600">
              {pendingFormSecure.newVal
                ? <>This will mark <span className="font-semibold">{pendingFormSecure.form.title}</span> as secure.</>
                : <>This will remove the secure flag from <span className="font-semibold">{pendingFormSecure.form.title}</span>.</>}
            </p>
            <div className="flex gap-3 justify-end">
              <Button variant="outline" size="sm" className="rounded-xl" onClick={() => setPendingFormSecure(null)} disabled={isFormSecureLoading}>Cancel</Button>
              <Button size="sm" className={`rounded-xl text-white ${pendingFormSecure.newVal ? 'bg-amber-600 hover:bg-amber-700' : 'bg-slate-600 hover:bg-slate-700'}`} onClick={() => void handleConfirmFormSecure()} disabled={isFormSecureLoading}>
                {isFormSecureLoading ? 'Saving...' : pendingFormSecure.newVal ? 'Mark Secure' : 'Remove Secure'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Document Secure Confirmation Dialog */}
      {pendingDocSecure !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
            <h2 className="text-base font-extrabold text-slate-900">
              {pendingDocSecure.is_secure ? 'Remove Secure Flag' : 'Mark as Secure'}
            </h2>
            <p className="text-sm text-slate-600">
              {pendingDocSecure.is_secure
                ? <>This will remove the secure flag from <span className="font-semibold">{pendingDocSecure.document_name}</span>.</>
                : <>This will mark <span className="font-semibold">{pendingDocSecure.document_name}</span> as secure.</>}
            </p>
            <div className="flex gap-3 justify-end">
              <Button variant="outline" size="sm" className="rounded-xl" onClick={() => setPendingDocSecure(null)} disabled={isDocSecureLoading}>Cancel</Button>
              <Button size="sm" className={`rounded-xl text-white ${!pendingDocSecure.is_secure ? 'bg-amber-600 hover:bg-amber-700' : 'bg-slate-600 hover:bg-slate-700'}`} onClick={() => void handleConfirmDocSecure()} disabled={isDocSecureLoading}>
                {isDocSecureLoading ? 'Saving...' : !pendingDocSecure.is_secure ? 'Mark Secure' : 'Remove Secure'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Hidden file input for doc upload */}
      <input ref={docFileInputRef} type="file" accept="application/pdf,image/jpeg,image/png" className="hidden"
        onChange={e => {
          const file = e.target.files?.[0]; e.currentTarget.value = '';
          if (!file || !docUploading) return;
          if (docUploading.validity_period_value) { setDocPendingFile(file); setDocIssuedOn(''); setDocIssueDateOpen(true); }
          else void uploadDoc(file);
        }} />

      {/* Document details modal */}
      <DocDetailsModal
        doc={docSelected}
        history={docHistory}
        isHistoryLoading={docHistoryLoading}
        onClose={() => setDocSelected(null)}
        onUpload={doc => { setDocSelected(null); startDocUpload(doc); }}
        isUploading={docIsUploading}
      />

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
  );
}
