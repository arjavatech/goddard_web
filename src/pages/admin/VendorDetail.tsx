import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ChevronLeft, Eye, Download, PhoneCall, MapPin, Tag, Calendar, RefreshCw } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { AvatarInitials } from '../../components/ui/avatar-initials';
import { DataTable } from '../../components/ui/data-table';
import { VendorService, type Vendor, type VendorFormAssignment } from '../../services/api/vendor';
import { useUserContext } from '../../contexts/UserContext';
import { useImpersonation } from '../../contexts/ImpersonationContext';

function getVendorStatusLabel(v: { status: string; isVerified?: boolean }): string {
  if (v.status === 'active' && !v.isVerified) return 'Pending';
  return v.status === 'active' ? 'Active' : 'Inactive';
}

function getVendorStatusVariant(v: { status: string; isVerified?: boolean }): 'success' | 'warning' | 'destructive' | 'secondary' {
  if (v.status === 'active' && v.isVerified) return 'success';
  if (v.status === 'active' && !v.isVerified) return 'warning';
  return 'secondary';
}

function getFormStatusBadge(status?: string) {
  switch (status?.toLowerCase()) {
    case 'approved': return <Badge variant="success" className="text-[10px] px-2 py-0.5">Approved</Badge>;
    case 'submitted':
    case 'pending_review': return <Badge variant="warning" className="text-[10px] px-2 py-0.5">Submitted</Badge>;
    case 'rejected': return <Badge variant="destructive" className="text-[10px] px-2 py-0.5">Rejected</Badge>;
    case 'manually_uploaded': return <Badge variant="info" className="text-[10px] px-2 py-0.5">Uploaded</Badge>;
    default: return <Badge variant="secondary" className="text-[10px] px-2 py-0.5">Pending</Badge>;
  }
}

function formatDate(dateStr?: string | null): string {
  if (!dateStr) return '—';
  try {
    return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return '—';
  }
}

export function VendorDetail() {
  const { vendorId } = useParams<{ vendorId: string }>();
  const navigate = useNavigate();
  const { userData, schoolSubdomain } = useUserContext();
  const { startImpersonation, isLoading: isImpersonationLoading } = useImpersonation();

  const [vendor, setVendor] = useState<Vendor | null>(null);
  const [forms, setForms] = useState<VendorFormAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const schoolId = userData?.schoolId ?? '';
  const isSuperAdmin = userData?.role?.toLowerCase() === 'superadmin';

  useEffect(() => {
    if (!vendorId || !schoolId) return;
    setLoading(true);
    Promise.all([
      VendorService.fetchVendorDetails(vendorId, schoolId),
      VendorService.fetchVendorFormAssignments(vendorId),
    ])
      .then(([v, f]) => {
        if (!v) { setNotFound(true); return; }
        setVendor(v);
        setForms(f);
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [vendorId, schoolId]);

  const backPath = `/${schoolSubdomain}/admin/vendors`;

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#0F2D52]" />
          <p className="text-sm text-slate-500 font-medium">Loading vendor…</p>
        </div>
      </div>
    );
  }

  if (notFound || !vendor) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="text-center">
          <p className="text-slate-700 font-semibold mb-2">Vendor not found</p>
          <Button variant="outline" size="sm" onClick={() => navigate(backPath)}>
            <ChevronLeft className="w-4 h-4 mr-1" /> Back to Vendors
          </Button>
        </div>
      </div>
    );
  }

  const initials = `${vendor.firstName?.[0] || ''}${vendor.lastName?.[0] || ''}`.toUpperCase();
  const statusLabel = getVendorStatusLabel(vendor);
  const statusVariant = getVendorStatusVariant(vendor);

  const infoCards = [
    { icon: <PhoneCall className="w-4 h-4 text-[#0F2D52]" />, label: 'Phone', value: vendor.phone || '—' },
    { icon: <MapPin className="w-4 h-4 text-[#0F2D52]" />, label: 'Address', value: vendor.address || '—' },
    { icon: <Tag className="w-4 h-4 text-[#0F2D52]" />, label: 'Vendor Type', value: vendor.vendorType || '—' },
    { icon: <Calendar className="w-4 h-4 text-[#0F2D52]" />, label: 'Joined On', value: formatDate(vendor.joinedOn) },
  ];

  const formRows = forms.map(f => (
    <tr key={f.id} className="border-b border-slate-50 hover:bg-slate-50/60 transition-colors">
      <td className="py-3 px-4">
        <span className="text-sm font-semibold text-slate-800">{f.formName || '—'}</span>
      </td>
      <td className="py-3 px-4">{getFormStatusBadge(f.status)}</td>
      <td className="py-3 px-4 text-xs text-slate-500">{formatDate(f.assignedOn)}</td>
      <td className="py-3 px-4 text-xs text-slate-500">{formatDate(f.dueDate)}</td>
      <td className="py-3 px-4">
        {f.recentPdfLink && (
          <a href={f.recentPdfLink} target="_blank" rel="noopener noreferrer">
            <Button variant="ghost" size="icon" className="h-7 w-7 rounded-lg text-slate-400 hover:text-[#0F2D52]">
              <Download className="w-3.5 h-3.5" />
            </Button>
          </a>
        )}
      </td>
    </tr>
  ));

  return (
    <div className="max-w-5xl mx-auto w-full px-4 py-6 space-y-6">

      {/* Header card */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="h-24 bg-gradient-to-br from-[#0F2D52] via-[#1a4a8a] to-[#1a6fc4] relative">
          <div className="absolute -top-6 -right-6 w-32 h-32 rounded-full bg-white/5" />
          <div className="absolute top-4 right-16 w-16 h-16 rounded-full bg-white/5" />
        </div>
        <div className="px-6 pb-6 pt-0">
          <div className="flex items-end justify-between -mt-10 mb-4">
            <AvatarInitials
              initials={initials}
              className="bg-[#01478d] text-white font-bold w-16 h-16 text-xl rounded-full ring-4 ring-white shadow-md"
            />
            <div className="flex items-center gap-2 pb-1">
              {isSuperAdmin && vendor.isVerified && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={isImpersonationLoading}
                  onClick={() => void startImpersonation(vendor.userId, `${vendor.firstName} ${vendor.lastName}`, 'vendor', schoolSubdomain ?? 'goddard')}
                  className="h-8 px-3 text-xs font-semibold text-amber-700 border-amber-200 hover:bg-amber-50 gap-1.5"
                >
                  {isImpersonationLoading ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Eye className="h-3.5 w-3.5" />}
                  View As Vendor
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate(backPath)}
                className="h-8 px-3 text-xs font-semibold text-slate-500 gap-1"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Back to Vendors
              </Button>
            </div>
          </div>

          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                {vendor.firstName} {vendor.lastName}
              </h1>
              <p className="text-sm text-slate-500 mt-0.5">{vendor.email}</p>
            </div>
            <Badge variant={statusVariant} className="mt-1 shrink-0">{statusLabel}</Badge>
          </div>
        </div>
      </div>

      {/* Info cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {infoCards.map(card => (
          <div key={card.label} className="bg-white rounded-xl border border-slate-100 shadow-sm p-4">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-7 h-7 rounded-lg bg-[#EFF5FB] flex items-center justify-center shrink-0">
                {card.icon}
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{card.label}</span>
            </div>
            <p className="text-sm font-semibold text-slate-800 truncate" title={card.value}>{card.value}</p>
          </div>
        ))}
      </div>

      {/* Assigned forms */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <h2 className="text-sm font-bold text-slate-800">Assigned Forms</h2>
          <p className="text-xs text-slate-400 mt-0.5">{forms.length} form{forms.length !== 1 ? 's' : ''} assigned</p>
        </div>
        <DataTable
          loading={false}
          emptyMessage="No forms assigned yet."
          columns={[
            { header: 'Form Name', className: 'w-auto min-w-[200px]' },
            { header: 'Status', className: 'w-32' },
            { header: 'Assigned', className: 'w-32' },
            { header: 'Due Date', className: 'w-32' },
            { header: '', className: 'w-14' },
          ]}
          rows={formRows}
        />
      </div>
    </div>
  );
}
