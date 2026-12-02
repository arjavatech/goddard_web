import React, { useEffect, useState } from 'react';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../../components/ui/dialog';
import { useToast } from '../../contexts/ToastContext';
import { useUserContext } from '../../contexts/UserContext';
import { OfferLetterService, type OfferLetterField } from '../../services/api/offerLetter';
import { Settings, AlertCircle, Edit, Trash2, Pencil } from 'lucide-react';

export function OfferLetterManagement() {
  const { showToast } = useToast();
  const { userData } = useUserContext();
  const schoolId = userData?.schoolId ?? '';
  const offerLetterEnabled = userData?.schoolData?.features?.offerLetterEnabled ?? false;

  const [confirmedFormId, setConfirmedFormId] = useState(userData?.schoolData?.offerLetterFilloutFormId ?? '');
  const [isSavingFormId, setIsSavingFormId] = useState(false);
  const [editFormIdOpen, setEditFormIdOpen] = useState(false);
  const [editFormIdValue, setEditFormIdValue] = useState('');
  const initialFields: OfferLetterField[] = ((userData?.schoolData?.settings as any)?.offer_letter_fields) ?? [];
  const [offerLetterFields, setOfferLetterFields] = useState<OfferLetterField[]>(initialFields);
  const [isSavingFields, setIsSavingFields] = useState(false);
  const [newField, setNewField] = useState<Partial<OfferLetterField>>({ type: 'text', required: false });
  const [editingFieldParam, setEditingFieldParam] = useState<string | null>(null);
  const [deleteFieldConfirm, setDeleteFieldConfirm] = useState<OfferLetterField | null>(null);
  const [isDeletingField, setIsDeletingField] = useState(false);
  const [clearFormIdConfirm, setClearFormIdConfirm] = useState(false);
  const [isClearingFormId, setIsClearingFormId] = useState(false);

  useEffect(() => {
    setConfirmedFormId(userData?.schoolData?.offerLetterFilloutFormId ?? '');
    setOfferLetterFields(((userData?.schoolData?.settings as any)?.offer_letter_fields) ?? []);
  }, [userData?.schoolData?.offerLetterFilloutFormId, userData?.schoolData?.settings]);

  const handleSaveFormId = async () => {
    if (!schoolId || !editFormIdValue.trim()) return;
    setIsSavingFormId(true);
    try {
      await OfferLetterService.updateOfferLetterConfig(schoolId, editFormIdValue.trim());
      setConfirmedFormId(editFormIdValue.trim());
      setEditFormIdOpen(false);
      showToast('success', 'Offer letter form URL saved');
    } catch (err: any) {
      showToast('error', err.message || 'Failed to save form ID');
    } finally {
      setIsSavingFormId(false);
    }
  };

  const handleAddField = () => {
    if (!newField.label?.trim() || !newField.filloutParam?.trim()) return;
    const field: OfferLetterField = {
      id: newField.filloutParam!.replace(/[^a-zA-Z0-9]/g, '_').toLowerCase(),
      label: newField.label!.trim(),
      type: newField.type ?? 'text',
      filloutParam: newField.filloutParam!.trim(),
      required: newField.required ?? false,
    };
    if (editingFieldParam) {
      setOfferLetterFields(prev => prev.map(f => f.filloutParam === editingFieldParam ? field : f));
      setEditingFieldParam(null);
    } else {
      setOfferLetterFields(prev => [...prev, field]);
    }
    setNewField({ type: 'text', required: false });
  };

  const handleClearFormId = async () => {
    if (!schoolId) return;
    setIsClearingFormId(true);
    try {
      await OfferLetterService.updateOfferLetterConfig(schoolId, '');
      setConfirmedFormId('');
      setClearFormIdConfirm(false);
      showToast('success', 'Form ID removed');
    } catch (err: any) {
      showToast('error', err.message || 'Failed to remove form ID');
    } finally {
      setIsClearingFormId(false);
    }
  };

  const handleEditField = (field: OfferLetterField) => {
    setNewField({ label: field.label, type: field.type, filloutParam: field.filloutParam, required: field.required });
    setEditingFieldParam(field.filloutParam);
  };

  const handleConfirmDeleteField = async () => {
    if (!deleteFieldConfirm || !schoolId) return;
    setIsDeletingField(true);
    try {
      const updated = offerLetterFields.filter(f => f.filloutParam !== deleteFieldConfirm.filloutParam);
      await OfferLetterService.updateOfferLetterConfig(schoolId, undefined, updated);
      setOfferLetterFields(updated);
      showToast('success', 'Field removed');
      setDeleteFieldConfirm(null);
    } catch (err: any) {
      showToast('error', err.message || 'Failed to remove field');
    } finally {
      setIsDeletingField(false);
    }
  };

  const handleSaveFields = async () => {
    if (!schoolId) return;
    setIsSavingFields(true);
    try {
      await OfferLetterService.updateOfferLetterConfig(schoolId, undefined, offerLetterFields);
      showToast('success', 'Custom fields saved');
    } catch (err: any) {
      showToast('error', err.message || 'Failed to save custom fields');
    } finally {
      setIsSavingFields(false);
    }
  };

  if (!offerLetterEnabled) {
    return (
      <div className="flex items-center justify-center min-h-[400px] mt-16 sm:mt-10">
        <p className="text-slate-500 text-sm">Offer Letter feature is not enabled for this school.</p>
      </div>
    );
  }

  return (
    <>
      <div className="container mx-auto px-2 sm:px-4 py-0 sm:pt-12 space-y-6 pb-12">

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between my-5 gap-4 mt-16 sm:mt-4 bg-white p-6 rounded-2xl border border-slate-100 shadow-xs">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-950 tracking-tight">Offer Letter Settings</h1>
            <p className="text-xs sm:text-sm text-slate-400 font-semibold mt-0.5">Configure the Fillout form URL and custom fields for this school</p>
          </div>
        </div>

        {/* Configuration card */}
        <div className="bg-white border border-slate-100 rounded-2xl shadow-xs p-5">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-7 h-7 bg-[#EFF5FB] rounded-lg flex items-center justify-center">
              <Settings className="w-3.5 h-3.5 text-[#0F2D52]" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Offer Letter Settings</h2>
              <p className="text-xs text-slate-400">Configure the Fillout form URL and custom fields for this school</p>
            </div>
          </div>

          {/* Form ID */}
          <p className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Fillout Form URL</p>
          {!confirmedFormId ? (
            <div className="mb-5 flex items-start gap-3 px-3 py-3 bg-amber-50 border border-amber-200 rounded-xl">
              <AlertCircle className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-xs text-amber-700">No form configured — offer letters cannot be sent until this is set.</p>
              </div>
              <Button
                onClick={() => { setEditFormIdValue(''); setEditFormIdOpen(true); }}
                className="h-7 rounded-lg bg-[#0F2D52] hover:bg-[#1c477c] text-white text-xs px-3 shrink-0"
              >
                Set Form URL
              </Button>
            </div>
          ) : (
            <div className="mb-5 flex items-center gap-2 px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl">
              <span className="font-mono text-xs text-slate-700 flex-1 truncate" title={confirmedFormId}>
                {confirmedFormId}
              </span>
              <Button variant="outline" onClick={() => { setEditFormIdValue(confirmedFormId); setEditFormIdOpen(true); }}
                className="h-7 rounded-lg text-xs px-3 shrink-0 gap-1.5">
                <Edit className="w-3 h-3" /> Edit
              </Button>
              <Button variant="outline" onClick={() => setClearFormIdConfirm(true)}
                className="h-7 rounded-lg text-xs px-3 shrink-0 text-red-600 border-red-200 hover:bg-red-50 gap-1.5">
                <Trash2 className="w-3 h-3" /> Delete
              </Button>
            </div>
          )}

          {/* Custom Fields */}
          <div className="border-t border-slate-100 pt-4">
            <div className="flex items-center justify-between mb-3">
              <div>
                <p className="text-xs font-bold text-slate-900">Custom Fields</p>
                <p className="text-xs text-slate-400">School-specific fields added to every offer letter</p>
              </div>
              {offerLetterFields.length > 0 && (
                <Button onClick={handleSaveFields} disabled={isSavingFields}
                  className="h-7 rounded-lg bg-[#0F2D52] hover:bg-[#1c477c] text-white text-xs px-3 shrink-0">
                  {isSavingFields ? 'Saving…' : 'Save Fields'}
                </Button>
              )}
            </div>

            {offerLetterFields.length > 0 && (
              <div className="mb-3 rounded-xl border border-slate-100 overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="px-3 py-2 text-left font-semibold text-slate-600">Label</th>
                      <th className="px-3 py-2 text-left font-semibold text-slate-600">Type</th>
                      <th className="px-3 py-2 text-left font-semibold text-slate-600">Fillout Param</th>
                      <th className="px-3 py-2 text-center font-semibold text-slate-600">Required</th>
                      <th className="px-2 py-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {offerLetterFields.map(field => (
                      <tr key={field.filloutParam} className={`border-t border-slate-50 ${editingFieldParam === field.filloutParam ? 'bg-blue-50/50' : ''}`}>
                        <td className="px-3 py-2 text-slate-800">{field.label}</td>
                        <td className="px-3 py-2 text-slate-500 capitalize">{field.type}</td>
                        <td className="px-3 py-2 font-mono text-slate-600">{field.filloutParam}</td>
                        <td className="px-3 py-2 text-center">{field.required ? '✓' : '—'}</td>
                        <td className="px-2 py-2">
                          <div className="flex items-center gap-1.5">
                            <button onClick={() => handleEditField(field)}
                              className="text-slate-300 hover:text-blue-500 transition-colors" title="Edit">
                              <Pencil className="w-3 h-3" />
                            </button>
                            <button onClick={() => setDeleteFieldConfirm(field)}
                              className="text-slate-300 hover:text-red-400 transition-colors" title="Delete">
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="grid grid-cols-12 gap-2 items-end">
              <div className="col-span-4">
                <label className="block text-xs text-slate-500 mb-1">Label</label>
                <Input value={newField.label ?? ''} onChange={e => setNewField(p => ({ ...p, label: e.target.value }))}
                  placeholder="e.g. Base Hourly Wage" className="h-8 rounded-lg text-xs" />
              </div>
              <div className="col-span-2">
                <label className="block text-xs text-slate-500 mb-1">Type</label>
                <select value={newField.type ?? 'text'}
                  onChange={e => setNewField(p => ({ ...p, type: e.target.value as OfferLetterField['type'] }))}
                  className="w-full h-8 rounded-lg border border-slate-200 px-2 text-xs bg-white focus:outline-none focus:ring-1 focus:ring-[#0F2D52]/20">
                  <option value="text">Text</option>
                  <option value="number">Number</option>
                  <option value="date">Date</option>
                </select>
              </div>
              <div className="col-span-3">
                <label className="block text-xs text-slate-500 mb-1">Fillout Param</label>
                <Input value={newField.filloutParam ?? ''} onChange={e => setNewField(p => ({ ...p, filloutParam: e.target.value }))}
                  placeholder="e.g. baseHourlyWage" className="h-8 rounded-lg font-mono text-xs" />
              </div>
              <div className="col-span-1 flex items-center justify-center pb-0.5">
                <label className="flex flex-col items-center gap-1 cursor-pointer">
                  <span className="text-xs text-slate-500">Req.</span>
                  <input type="checkbox" checked={newField.required ?? false}
                    onChange={e => setNewField(p => ({ ...p, required: e.target.checked }))}
                    className="accent-[#0F2D52]" />
                </label>
              </div>
              <div className="col-span-2 flex flex-col gap-1">
                <Button onClick={handleAddField} disabled={!newField.label?.trim() || !newField.filloutParam?.trim()}
                  className={`w-full h-8 rounded-lg text-xs ${editingFieldParam ? 'bg-[#0F2D52] hover:bg-[#1c477c] text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'}`}>
                  {editingFieldParam ? 'Update' : '+ Add'}
                </Button>
                {editingFieldParam && (
                  <button onClick={() => { setEditingFieldParam(null); setNewField({ type: 'text', required: false }); }}
                    className="text-xs text-slate-400 hover:text-slate-600 text-center">
                    Cancel
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Edit / Set Form URL dialog */}
      <Dialog open={editFormIdOpen} onOpenChange={v => { if (!v) setEditFormIdOpen(false); }}>
        <DialogContent className="w-[95vw] max-w-md rounded-2xl bg-white p-6">
          <DialogHeader className="mb-4">
            <DialogTitle className="text-base font-bold text-slate-900">
              {confirmedFormId ? 'Edit Fillout Form URL' : 'Set Fillout Form URL'}
            </DialogTitle>
            <p className="text-xs text-slate-500 mt-1">
              Enter the full Fillout form URL used for offer letters at this school.
            </p>
          </DialogHeader>
          <div className="mb-4">
            <label className="block text-xs font-bold uppercase text-slate-700 mb-1.5">Form URL</label>
            <Input
              value={editFormIdValue}
              onChange={e => setEditFormIdValue(e.target.value)}
              placeholder="https://template-1.form-builder-atj.pages.dev/..."
              className="h-10 rounded-xl font-mono text-sm"
              autoFocus
              onKeyDown={e => { if (e.key === 'Enter') handleSaveFormId(); }}
            />
          </div>
          <DialogFooter className="flex flex-col sm:flex-row gap-2">
            <Button variant="outline" onClick={() => setEditFormIdOpen(false)} disabled={isSavingFormId} className="rounded-xl">Cancel</Button>
            <Button onClick={handleSaveFormId} disabled={isSavingFormId || !editFormIdValue.trim()}
              className="rounded-xl bg-[#0F2D52] hover:bg-[#1c477c] text-white">
              {isSavingFormId ? 'Saving…' : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Clear form ID confirmation */}
      <Dialog open={clearFormIdConfirm} onOpenChange={v => { if (!v) setClearFormIdConfirm(false); }}>
        <DialogContent className="w-[95vw] max-w-sm rounded-2xl bg-white p-6">
          <DialogHeader className="mb-4">
            <DialogTitle className="text-base font-bold text-slate-900">Remove Fillout Form URL</DialogTitle>
            <p className="text-xs text-slate-500 mt-1">
              This will remove the configured Fillout Form URL. Offer letters cannot be sent until a new URL is set.
            </p>
          </DialogHeader>
          <DialogFooter className="flex flex-col sm:flex-row gap-2">
            <Button variant="outline" onClick={() => setClearFormIdConfirm(false)} disabled={isClearingFormId} className="rounded-xl">Cancel</Button>
            <Button onClick={handleClearFormId} disabled={isClearingFormId}
              className="rounded-xl bg-red-600 hover:bg-red-700 text-white">
              {isClearingFormId ? 'Removing…' : 'Remove'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete custom field confirmation */}
      <Dialog open={!!deleteFieldConfirm} onOpenChange={v => { if (!v) setDeleteFieldConfirm(null); }}>
        <DialogContent className="w-[95vw] max-w-sm rounded-2xl bg-white p-6">
          <DialogHeader className="mb-4">
            <DialogTitle className="text-base font-bold text-slate-900">Remove Custom Field</DialogTitle>
            <p className="text-xs text-slate-500 mt-1">
              Remove <strong>{deleteFieldConfirm?.label}</strong> (<span className="font-mono">{deleteFieldConfirm?.filloutParam}</span>)? This will also save the updated field list immediately.
            </p>
          </DialogHeader>
          <DialogFooter className="flex flex-col sm:flex-row gap-2">
            <Button variant="outline" onClick={() => setDeleteFieldConfirm(null)} disabled={isDeletingField} className="rounded-xl">Cancel</Button>
            <Button onClick={handleConfirmDeleteField} disabled={isDeletingField}
              className="rounded-xl bg-red-600 hover:bg-red-700 text-white">
              {isDeletingField ? 'Removing…' : 'Remove'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
