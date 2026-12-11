import React, { useEffect, useState } from 'react';
import { FileText, Home } from 'lucide-react';
import { Card, CardContent } from '../../components/ui/card';
import { useUserContext } from '../../contexts/UserContext';
import { VendorService, type VendorFormAssignment } from '../../services/api/vendor';
import { normalizeFormStatus } from '../../lib/formStatus';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '../../components/ui/button';

export function VendorDashboard() {
  const { userData } = useUserContext();
  const { schoolSlug } = useParams<{ schoolSlug: string }>();
  const navigate = useNavigate();
  const vendorId = userData?.vendorId ?? '';
  const [assignments, setAssignments] = useState<VendorFormAssignment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!vendorId) return;
    VendorService.fetchVendorFormAssignments(vendorId)
      .then(data => setAssignments(data))
      .catch(() => setAssignments([]))
      .finally(() => setLoading(false));
  }, [vendorId]);

  const pendingForms = assignments.filter(a => {
    const ns = normalizeFormStatus(a.status);
    return ns !== 'Approved';
  });

  return (
    <div className="container mx-auto px-2 sm:px-4 space-y-6 pb-12 mt-16 sm:mt-14">
      <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-xs">
        <h1 className="text-xl sm:text-2xl font-extrabold text-slate-950 tracking-tight">Welcome, {userData?.firstName}</h1>
        <p className="text-xs sm:text-sm text-slate-400 font-semibold mt-0.5">Your vendor portal overview</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card className="rounded-2xl border border-slate-100 shadow-xs bg-white">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Total Forms</p>
                <p className="text-2xl font-extrabold text-slate-900">{loading ? '—' : assignments.length}</p>
              </div>
              <div className="p-2.5 bg-[#EFF5FB] rounded-xl">
                <FileText className="h-4 w-4 text-[#0F2D52]" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border border-slate-100 shadow-xs bg-white">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Pending Forms</p>
                <p className="text-2xl font-extrabold text-slate-900">{loading ? '—' : pendingForms.length}</p>
              </div>
              <div className="p-2.5 bg-amber-50 rounded-xl">
                <FileText className="h-4 w-4 text-amber-600" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {!loading && pendingForms.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-xs p-5">
          <h2 className="text-sm font-bold text-slate-900 mb-3">Pending Forms</h2>
          <div className="space-y-2">
            {pendingForms.slice(0, 5).map(form => (
              <div key={form.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-xl">
                <div>
                  <p className="text-sm font-semibold text-slate-800">{form.formName || 'Vendor Form'}</p>
                  {form.dueDate && <p className="text-xs text-slate-400 mt-0.5">Due: {form.dueDate}</p>}
                </div>
                {form.filloutFormId && (
                  <Button
                    size="sm"
                    className="bg-[#0F2D52] text-white hover:bg-[#1c477c] rounded-xl text-xs h-8 px-3"
                    onClick={() => navigate(`/${schoolSlug}/vendor/form/${form.id}`, {
                      state: {
                        assignment: { ...form, formTitle: form.formName || 'Vendor Form', formDescription: '', normalizedStatus: normalizeFormStatus(form.status) },
                      }
                    })}
                  >
                    Open Form
                  </Button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {!loading && pendingForms.length === 0 && (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-xs p-8 text-center">
          <div className="w-12 h-12 rounded-full bg-emerald-50 flex items-center justify-center mx-auto mb-3">
            <Home className="w-6 h-6 text-emerald-500" />
          </div>
          <p className="text-sm font-semibold text-slate-700">All caught up!</p>
          <p className="text-xs text-slate-400 mt-1">No pending forms at this time.</p>
        </div>
      )}
    </div>
  );
}
