import { useState, useEffect } from 'react';
import { useParams, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Edit, Trash2, RefreshCw, Eye, Mail, Phone, MoreHorizontal, Shield, FileText, ShieldCheck } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { Input } from '../../components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../../components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../../components/ui/dropdown-menu';
import { AvatarInitials } from '../../components/ui/avatar-initials';
import { useUserContext } from '../../contexts/UserContext';
import { useToast } from '../../contexts/ToastContext';
import { useImpersonation } from '../../contexts/ImpersonationContext';
import { fetchOwners, updateOwner, deleteOwner, resendOwnerInvite, type OwnerUser } from '../../services/api/owner';
import { EmployeeService, type EmployeeFormAssignment } from '../../services/api/employee';
import { normalizeFormStatus } from '../../lib/formStatus';

export function OwnerDetailPage() {
  const { ownerId } = useParams<{ schoolSlug: string; ownerId: string }>();
  const { state } = useLocation() as { state: { owner?: OwnerUser } | null };
  const navigate = useNavigate();
  const { userData, schoolSubdomain } = useUserContext();
  const { showToast } = useToast();
  const { startImpersonation, isLoading: isImpersonationLoading } = useImpersonation();

  const [owner, setOwner] = useState<OwnerUser | null>(state?.owner ?? null);
  const [isLoading, setIsLoading] = useState(!state?.owner);
  const [forms, setForms] = useState<EmployeeFormAssignment[]>([]);
  const [formsLoading, setFormsLoading] = useState(false);

  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [resending, setResending] = useState(false);

  const schoolId = userData?.schoolData?.id || '';
  const isSuperAdmin = userData?.role?.toLowerCase() === 'superadmin';
  const isOwnerRole = userData?.role?.toLowerCase() === 'owner';
  const hasElevatedAccess = isSuperAdmin || isOwnerRole;

  useEffect(() => {
    if (owner || !ownerId || !schoolId) return;
    setIsLoading(true);
    fetchOwners(schoolId)
      .then(result => {
        const found = result.owners.find(o => o.id === ownerId);
        setOwner(found ?? null);
      })
      .catch(() => showToast('error', 'Failed to load owner details.'))
      .finally(() => setIsLoading(false));
  }, [ownerId, schoolId]);

  useEffect(() => {
    if (!owner?.id) return;
    setFormsLoading(true);
    EmployeeService.fetchFormAssignmentsByUserId(owner.id)
      .then(setForms)
      .catch(() => {})
      .finally(() => setFormsLoading(false));
  }, [owner?.id]);

  const openEdit = () => {
    if (!owner) return;
    setFirstName(owner.first_name);
    setLastName(owner.last_name);
    setPhone(owner.phone_number || '');
    setIsEditOpen(true);
  };

  const handleUpdate = async () => {
    if (!owner || !firstName.trim() || !lastName.trim()) return;
    setIsSaving(true);
    try {
      await updateOwner(owner.id, firstName.trim(), lastName.trim(), phone.trim() || undefined);
      setOwner(prev => prev ? { ...prev, first_name: firstName.trim(), last_name: lastName.trim(), phone_number: phone.trim() || null } : prev);
      showToast('success', 'Owner updated successfully.');
      setIsEditOpen(false);
    } catch (err: any) {
      showToast('error', err?.message || 'Failed to update owner.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!owner) return;
    setIsSaving(true);
    try {
      await deleteOwner(owner.id);
      showToast('success', 'Owner removed successfully.');
      navigate(`/${schoolSubdomain}/admin/owner-management`);
    } catch (err: any) {
      showToast('error', err?.message || 'Failed to remove owner.');
      setIsSaving(false);
    }
  };

  const handleResend = async () => {
    if (!owner) return;
    setResending(true);
    try {
      await resendOwnerInvite(owner.id);
      showToast('success', 'Invitation email resent.');
    } catch (err: any) {
      showToast('error', err?.message || 'Failed to resend invitation.');
    } finally {
      setResending(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center animate-pulse">
          <div className="animate-spin rounded-full border-b-2 border-[#0F2D52] mx-auto mb-3 h-8 w-8" />
          <p className="text-slate-500 text-sm font-semibold">Loading owner details…</p>
        </div>
      </div>
    );
  }

  if (!owner) {
    return (
      <div className="container mx-auto px-4 py-12 max-w-2xl text-center">
        <Shield className="w-12 h-12 text-slate-300 mx-auto mb-4" />
        <h2 className="text-lg font-bold text-slate-800 mb-2">Owner not found</h2>
        <p className="text-sm text-slate-500 mb-6">This owner may have been removed or does not exist.</p>
        <Button variant="outline" onClick={() => navigate(`/${schoolSubdomain}/admin/owner-management`)} className="rounded-xl">
          Back to Owner Management
        </Button>
      </div>
    );
  }

  const initials = `${owner.first_name?.[0] || ''}${owner.last_name?.[0] || ''}`.toUpperCase();

  return (
    <>
      <div className="container mx-auto px-4 py-6 max-w-3xl space-y-6 mt-16 sm:mt-6 pb-12">
        {/* Back button */}
        <button
          type="button"
          onClick={() => navigate(`/${schoolSubdomain}/admin/owner-management`)}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-[#0F2D52] transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Owner Management
        </button>

        {/* Profile card */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
          {/* Header strip */}
          <div className="h-2 bg-gradient-to-r from-[#0F2D52] to-[#1E4B83]" />

          <div className="p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0 flex-1">
                <AvatarInitials
                  initials={initials}
                  className="bg-[#01478d] text-white font-bold w-14 h-14 rounded-2xl flex-shrink-0 text-lg"
                />
                <div className="min-w-0">
                  <h1 className="text-xl font-extrabold text-slate-900 leading-tight truncate">
                    {owner.first_name} {owner.last_name}
                  </h1>
                  <div className="flex flex-wrap items-center gap-2 mt-1.5">
                    <span className="inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#EFF5FB] text-[#0F2D52] border border-blue-200/50">
                      Owner
                    </span>
                    <Badge
                      variant={owner.is_verified ? 'success' : 'secondary'}
                      className={owner.is_verified
                        ? 'text-[10px] font-bold rounded-full px-2 py-0.5'
                        : 'text-[10px] font-bold rounded-full px-2 py-0.5 bg-amber-100 text-amber-700 border border-amber-200'}
                    >
                      {owner.is_verified ? 'Verified' : 'Pending Verification'}
                    </Badge>
                  </div>
                </div>
              </div>

              {/* Actions */}
              {hasElevatedAccess && (
                <div className="flex items-center gap-2 flex-shrink-0">
                  {owner.is_verified && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={isImpersonationLoading}
                      onClick={() => void startImpersonation(owner.id, `${owner.first_name} ${owner.last_name}`, 'owner', schoolSubdomain ?? 'goddard')}
                      className="h-8 px-3 text-xs font-semibold text-amber-700 border-amber-200 hover:bg-amber-50 hover:text-amber-800 gap-1 rounded-xl"
                    >
                      {isImpersonationLoading ? <RefreshCw className="h-3 w-3 animate-spin" /> : <Eye className="h-3 w-3" />}
                      View as Owner
                    </Button>
                  )}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg text-slate-400 hover:text-slate-600">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="bg-white rounded-xl border border-slate-100 shadow-xl z-50">
                      <DropdownMenuItem className="cursor-pointer font-medium text-xs text-slate-700" onClick={openEdit}>
                        <Edit className="w-4 h-4 mr-2 text-slate-400" /> Edit Owner
                      </DropdownMenuItem>
                      {!owner.is_verified && (
                        <DropdownMenuItem
                          className="cursor-pointer font-medium text-xs text-slate-700"
                          disabled={resending}
                          onClick={() => void handleResend()}
                        >
                          {resending
                            ? <><RefreshCw className="w-4 h-4 mr-2 text-slate-400 animate-spin" /> Resending…</>
                            : <><RefreshCw className="w-4 h-4 mr-2 text-slate-400" /> Resend Invite</>}
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuItem
                        className="cursor-pointer font-medium text-xs text-red-600 focus:text-red-600 focus:bg-red-50"
                        onClick={() => setIsDeleteOpen(true)}
                      >
                        <Trash2 className="w-4 h-4 mr-2" /> Remove Owner
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              )}
            </div>

            {/* Contact info */}
            <div className="mt-5 pt-5 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-slate-50 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <Mail className="w-3.5 h-3.5 text-slate-400" />
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">Email</p>
                  <p className="text-sm font-semibold text-slate-800 break-all">{owner.email}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-slate-50 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">Phone</p>
                  <p className="text-sm font-semibold text-slate-800">
                    {owner.phone_number || <span className="text-slate-400 font-normal">Not provided</span>}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Assigned Forms */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-[#0F2D52]" />
              <h2 className="text-sm font-extrabold text-slate-900">Assigned Forms</h2>
              {!formsLoading && (
                <span className="inline-flex items-center px-2 py-0.5 text-[10px] font-bold rounded-full bg-slate-100 text-slate-600">{forms.length}</span>
              )}
            </div>
          </div>
          {formsLoading ? (
            <div className="py-10 text-center text-sm text-slate-400">Loading forms…</div>
          ) : forms.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-400">No forms assigned to this owner.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-100">
                    <th className="text-left text-xs font-bold text-slate-500 px-4 py-3">Form Name</th>
                    <th className="text-left text-xs font-bold text-slate-500 px-4 py-3">Status</th>
                    <th className="text-left text-xs font-bold text-slate-500 px-4 py-3">Secure</th>
                    <th className="text-left text-xs font-bold text-slate-500 px-4 py-3 whitespace-nowrap">Assigned Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {forms.map(form => {
                    const status = normalizeFormStatus(form.status);
                    return (
                      <tr key={form.id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <FileText className="h-4 w-4 text-[#0F2D52] flex-shrink-0" />
                            <span className="font-semibold text-slate-800 text-sm">{form.formName || '—'}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${status === 'Approved' ? 'bg-emerald-50 text-emerald-700' : status === 'Submitted' || status === 'In Progress' ? 'bg-amber-50 text-amber-700' : status === 'Needs Revision' ? 'bg-rose-50 text-rose-700' : 'bg-slate-100 text-slate-600'}`}>
                            {(status === 'Submitted' || status === 'In Progress') ? 'Pending Approval' : status}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          {form.isSecure
                            ? <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold rounded bg-amber-100 text-amber-700"><ShieldCheck className="h-3 w-3" />Secure</span>
                            : <span className="text-xs text-slate-400">—</span>
                          }
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500 font-medium whitespace-nowrap">
                          {form.assignedOn ? new Date(form.assignedOn).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }) : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Edit dialog */}
      <Dialog open={isEditOpen} onOpenChange={v => { if (!isSaving) setIsEditOpen(v); }}>
        <DialogContent className="w-[95vw] max-w-md rounded-2xl shadow-lg border border-slate-100 bg-white p-6">
          <DialogHeader className="mb-4">
            <div className="w-10 h-10 rounded-xl bg-[#EFF5FB] text-[#0F2D52] flex items-center justify-center mb-3">
              <Edit className="w-5 h-5" />
            </div>
            <DialogTitle className="text-lg font-bold text-slate-900">Edit Owner Details</DialogTitle>
            <p className="text-xs text-slate-500 font-medium">Update the name or contact information for this owner.</p>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4 py-2">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-black mb-1.5">First Name *</label>
              <Input value={firstName} onChange={e => setFirstName(e.target.value)} placeholder="First name" className="w-full h-10 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] transition-all bg-white" />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-black mb-1.5">Last Name *</label>
              <Input value={lastName} onChange={e => setLastName(e.target.value)} placeholder="Last name" className="w-full h-10 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] transition-all bg-white" />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-black mb-1.5">Phone Number</label>
              <Input type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="Enter phone number" className="w-full h-10 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] transition-all bg-white" />
            </div>
          </div>
          <DialogFooter className="mt-6 flex flex-col sm:flex-row gap-2 sm:gap-3">
            <Button variant="outline" onClick={() => setIsEditOpen(false)} disabled={isSaving} className="w-full sm:w-auto h-10 text-sm rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-all font-medium">
              Cancel
            </Button>
            <Button onClick={() => void handleUpdate()} disabled={isSaving || !firstName.trim() || !lastName.trim()} className="w-full sm:w-auto h-10 text-sm rounded-xl bg-[#0F2D52] hover:bg-[#1c477c] text-white transition-all font-semibold disabled:opacity-50">
              {isSaving ? 'Saving…' : 'Save Changes'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <Dialog open={isDeleteOpen} onOpenChange={v => { if (!isSaving) setIsDeleteOpen(v); }}>
        <DialogContent className="w-[95vw] max-w-md rounded-2xl shadow-lg border border-slate-100 bg-white p-6">
          <DialogHeader className="mb-4">
            <div className="w-10 h-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center mb-3">
              <Trash2 className="w-5 h-5" />
            </div>
            <DialogTitle className="text-lg font-bold text-slate-900">Remove Owner</DialogTitle>
            <p className="text-xs text-slate-500 font-medium">Removing this owner will revoke their access immediately.</p>
          </DialogHeader>
          <div className="py-2">
            <p className="text-sm text-slate-600 leading-relaxed font-medium">
              Are you sure you want to remove <strong className="text-slate-900 font-extrabold">{owner.first_name} {owner.last_name}</strong>? This action cannot be undone.
            </p>
          </div>
          <DialogFooter className="mt-6 flex flex-col sm:flex-row gap-2 sm:gap-3">
            <Button variant="outline" onClick={() => setIsDeleteOpen(false)} disabled={isSaving} className="w-full sm:w-auto h-10 text-sm rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-all font-medium">
              Cancel
            </Button>
            <Button variant="destructive" onClick={() => void handleDelete()} disabled={isSaving} className="w-full sm:w-auto h-10 text-sm rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold transition-all">
              {isSaving ? 'Removing…' : 'Remove Owner'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
