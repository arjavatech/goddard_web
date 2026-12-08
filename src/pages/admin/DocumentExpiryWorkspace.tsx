import { useEffect, useMemo, useState } from 'react';
import { CheckSquare, Mail, RefreshCw, Search } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Input } from '../../components/ui/input';
import { useToast } from '../../contexts/ToastContext';
import { useUserContext } from '../../contexts/UserContext';
import { fetchExpiringAssignments, sendDocumentExpiryReminders, type DocumentAssignment, type ExpiringAssignmentsResponse } from '../../services/api/documentRequests';

type Audience = 'student' | 'employee';
const fmtDate = (v: string) => new Date(`${v}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });

const SECTION_CONFIG = [
  { key: 'expired' as const, label: 'Expired', icon: '🔴', cls: 'text-red-700 bg-red-50 border-red-100' },
  { key: 'expiring_today' as const, label: 'Expiring Today', icon: '🟠', cls: 'text-orange-700 bg-orange-50 border-orange-100' },
  { key: 'expiring_tomorrow' as const, label: 'Expiring Tomorrow', icon: '🟠', cls: 'text-orange-700 bg-orange-50 border-orange-100' },
  { key: 'expiring_in_2_days' as const, label: 'Expiring in 2 Days', icon: '🟡', cls: 'text-amber-700 bg-amber-50 border-amber-100' },
  { key: 'expiring_soon' as const, label: 'Expiring Soon', icon: '🟡', cls: 'text-yellow-700 bg-yellow-50 border-yellow-100' },
] as const;

type SectionKey = typeof SECTION_CONFIG[number]['key'];

export function DocumentExpiryWorkspace({ audience }: { audience: Audience }) {
  const { userData } = useUserContext();
  const { showToast } = useToast();
  const schoolId = userData?.schoolId;
  const audienceLabel = audience === 'student' ? 'Student' : 'Employee';

  const [data, setData] = useState<ExpiringAssignmentsResponse>({ expired: [], expiring_today: [], expiring_tomorrow: [], expiring_in_2_days: [], expiring_soon: [] });
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState<Set<string>>(new Set());
  const [sectionSending, setSectionSending] = useState<Set<SectionKey>>(new Set());
  const [search, setSearch] = useState('');

  const load = async () => {
    if (!schoolId) return;
    setLoading(true);
    try {
      const result = await fetchExpiringAssignments(schoolId, audience);
      setData(result);
    } catch {
      showToast('error', 'Unable to load expiring documents');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, [schoolId, audience]);

  const filter = (items: DocumentAssignment[]) => {
    if (!search.trim()) return items;
    const q = search.toLowerCase();
    return items.filter(item =>
      item.subject_name.toLowerCase().includes(q) ||
      item.document_name.toLowerCase().includes(q) ||
      (item.parent_name ?? '').toLowerCase().includes(q) ||
      (item.employee_email ?? '').toLowerCase().includes(q)
    );
  };

  const send = async (ids: string[], sectionKey?: SectionKey) => {
    if (!schoolId || !ids.length) return;
    if (sectionKey) setSectionSending(prev => new Set([...prev, sectionKey]));
    else setSending(prev => new Set([...prev, ...ids]));
    try {
      const result = await sendDocumentExpiryReminders(schoolId, ids);
      showToast(result.total_failed ? 'error' : 'success', result.total_failed ? `${result.message}. Failed: ${result.failed_emails.join(', ')}` : result.message);
    } catch {
      showToast('error', 'Unable to send expiry reminder emails');
    } finally {
      if (sectionKey) setSectionSending(prev => { const next = new Set(prev); next.delete(sectionKey); return next; });
      else setSending(prev => { const next = new Set(prev); ids.forEach(id => next.delete(id)); return next; });
    }
  };

  const urgentCount = useMemo(() =>
    data.expired.length + data.expiring_today.length + data.expiring_tomorrow.length,
  [data]);

  return (
    <main className="container mx-auto space-y-6 px-2 pb-12 pt-0 sm:px-4 sm:pt-12">
      <section className="mt-16 flex flex-col gap-4 rounded-2xl border border-slate-100 bg-white p-6 shadow-xs sm:mt-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-slate-950 sm:text-2xl">{audienceLabel} Document Expiry</h1>
          <p className="mt-1 text-sm font-medium text-slate-500">Track documents that are expired or expiring soon and send renewal reminders.</p>
        </div>
        <Button variant="outline" onClick={() => void load()} disabled={loading} className="rounded-xl">
          <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Refresh
        </Button>
      </section>

      <section className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        <Metric label="Expired" value={data.expired.length} alert />
        <Metric label="Expiring today" value={data.expiring_today.length} alert />
        <Metric label="Expiring tomorrow" value={data.expiring_tomorrow.length} />
        <Metric label="Expiring in 2 days" value={data.expiring_in_2_days.length} />
        <Metric label="Expiring soon" value={data.expiring_soon.length} />
      </section>

      {!loading && urgentCount === 0 && Object.values(data).every(a => a.length === 0) && (
        <Empty label="No documents with expiry tracking are expired or expiring soon." />
      )}

      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <Input value={search} onChange={e => { setSearch(e.target.value); }} className="h-10 w-full rounded-xl pl-9" placeholder={audience === 'student' ? 'Search students, parents, or documents...' : 'Search employees or documents...'} />
      </div>

      {SECTION_CONFIG.map(section => {
        const items = filter(data[section.key]);
        if (!loading && items.length === 0) return null;
        const isSectionSending = sectionSending.has(section.key);
        return (
          <Card key={section.key} className="overflow-hidden rounded-2xl border-slate-100 bg-white shadow-sm">
            <CardHeader className="border-b border-slate-100 bg-slate-50/50">
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-base">
                  <span>{section.icon}</span>
                  <span>{section.label}</span>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${section.cls}`}>{items.length}</span>
                </CardTitle>
                {items.length > 0 && (
                  <Button
                    size="sm"
                    disabled={isSectionSending}
                    onClick={() => void send(items.map(i => i.id), section.key)}
                    className="rounded-xl bg-gradient-to-br from-[#0F2D52] to-[#1E4B83] text-white hover:text-white"
                  >
                    <Mail className="mr-2 h-3.5 w-3.5" />{isSectionSending ? 'Sending...' : `Remind All (${items.length})`}
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {loading ? (
                <Empty label="Loading..." />
              ) : items.length === 0 ? (
                <Empty label={`No ${section.label.toLowerCase()} documents.`} />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-left text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="p-4">{audience === 'student' ? 'Student / Parent' : 'Employee'}</th>
                        <th className="p-4">Document</th>
                        <th className="p-4">Expires on</th>
                        <th className="p-4">Audience</th>
                        <th className="p-4" />
                      </tr>
                    </thead>
                    <tbody>
                      {items.map(item => (
                        <tr key={item.id} className="border-t border-slate-100">
                          <td className="p-4">
                            <p className="font-bold text-slate-800">{item.subject_name}</p>
                            <p className="text-xs text-slate-500">
                              {audience === 'student'
                                ? `${item.parent_name ?? '—'} · ${item.parent_email ?? ''}`
                                : item.employee_email}
                            </p>
                          </td>
                          <td className="p-4 font-semibold text-slate-700">{item.document_name}</td>
                          <td className="p-4 whitespace-nowrap text-slate-600">
                            {item.document_expires_on ? fmtDate(item.document_expires_on) : '—'}
                          </td>
                          <td className="p-4">
                            <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${audience === 'student' ? 'bg-[#EFF5FB] text-[#0F2D52]' : 'bg-purple-50 text-purple-700'}`}>
                              {item.assignee_type === 'admin' ? 'Admin' : audienceLabel}
                            </span>
                          </td>
                          <td className="p-4 text-right">
                            <Button
                              size="sm"
                              onClick={() => void send([item.id])}
                              disabled={sending.has(item.id) || isSectionSending}
                              className="rounded-xl bg-gradient-to-br from-[#0F2D52] to-[#1E4B83] text-white hover:text-white"
                            >
                              <Mail className="mr-1.5 h-3.5 w-3.5" />
                              {sending.has(item.id) ? 'Sending...' : 'Remind'}
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}
    </main>
  );
}

function Metric({ label, value, alert = false }: { label: string; value: number; alert?: boolean }) {
  return (
    <Card className="rounded-2xl border-slate-100 shadow-xs">
      <CardContent className="p-5">
        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
        <p className={`mt-1 text-2xl font-extrabold ${alert && value > 0 ? 'text-rose-600' : 'text-slate-900'}`}>{value}</p>
      </CardContent>
    </Card>
  );
}

function Empty({ label }: { label: string }) {
  return (
    <div className="py-16 text-center text-sm font-medium text-slate-500">
      <CheckSquare className="mx-auto mb-3 h-8 w-8 text-slate-300" />{label}
    </div>
  );
}
