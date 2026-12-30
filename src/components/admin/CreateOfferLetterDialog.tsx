import React, { useState, useEffect, useRef, type ChangeEvent } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../ui/dialog';
import { Button } from '../ui/button';
import { AsyncButton } from '../ui/async-button';
import { Input } from '../ui/input';
import { useToast } from '../../contexts/ToastContext';
import { OfferLetterService, type OfferLetter, type OfferLetterField } from '../../services/api/offerLetter';
import { FileEdit, Send, AlertTriangle, ChevronRight, ChevronLeft } from 'lucide-react';
import { UserAvatar } from '../ui/UserAvatar';

const normalize = (s: string) => s.toLowerCase().replace(/[_\-\s]/g, '');

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employeeId: string;
  schoolId: string;
  schoolFormId?: string;
  offerLetterFields?: OfferLetterField[];
  prefill?: {
    firstName?: string;
    lastName?: string;
    email?: string;
    address?: string;
  };
  existingOffer?: OfferLetter | null;
  onSaved?: (offer: OfferLetter) => void;
}

export function CreateOfferLetterDialog({
  open,
  onOpenChange,
  employeeId,
  schoolId,
  schoolFormId,
  offerLetterFields,
  prefill,
  existingOffer,
  onSaved,
}: Props) {
  const { showToast } = useToast();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [customFields, setCustomFields] = useState<Record<string, string>>({});
  const [joinedOn, setJoinedOn] = useState('');

  const [profileFile, setProfileFile] = useState<File | null>(null);
  const [profilePreviewUrl, setProfilePreviewUrl] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);

  const isEditing = !!existingOffer;
  const isResend = isEditing && existingOffer?.status !== 'draft';
  const isApprovedEdit = isEditing && (
    ['approved', 'active', 'employee_signed', 'offer_accepted'].includes(existingOffer?.status ?? '')
  );
  const isEmailPrefilled = !!(prefill?.email);
  const isAddressPrefilled = !!(prefill?.address);

  const getAutoFill = (filloutParam: string): string | null => {
    const p = normalize(filloutParam);
    if (['name', 'fullname', 'employeename'].includes(p)) return `${firstName} ${lastName}`.trim();
    if (['firstname'].includes(p)) return firstName.trim();
    if (['lastname'].includes(p)) return lastName.trim();
    if (['email'].includes(p)) return email.trim();
    if (['phone', 'phonenumber'].includes(p)) return phone.trim();
    if (['address', 'employeeaddress'].includes(p)) return address.trim();
    if (['joiningdate', 'joindate', 'joinedon'].includes(p)) return joinedOn;
    return null;
  };
  const manualFields = (offerLetterFields ?? []).filter(f => getAutoFill(f.filloutParam) === null);
  const hasCustomFields = manualFields.length > 0;
  const hasRequiredDateField = (offerLetterFields ?? []).some(f =>
    f.required && ['joiningdate', 'joindate', 'joinedon'].includes(normalize(f.filloutParam))
  );
  const hasDateField = (offerLetterFields ?? []).some(f =>
    ['joiningdate', 'joindate', 'joinedon'].includes(normalize(f.filloutParam))
  );

  useEffect(() => () => { if (profilePreviewUrl?.startsWith('blob:')) URL.revokeObjectURL(profilePreviewUrl); }, [profilePreviewUrl]);

  useEffect(() => {
    if (!open) {
      setStep(1);
      setProfileFile(null);
      setProfilePreviewUrl(null);
      return;
    }
    const dateFieldParam = (offerLetterFields ?? []).find(f => {
      const p = f.filloutParam.toLowerCase().replace(/[_\-\s]/g, '');
      return ['joiningdate', 'joindate', 'joinedon'].includes(p);
    })?.filloutParam;
    if (existingOffer) {
      setFirstName(existingOffer.firstName);
      setLastName(existingOffer.lastName);
      setEmail(existingOffer.email);
      setPhone(existingOffer.phone ?? '');
      setCustomFields(existingOffer.customFields ?? {});
      setJoinedOn(dateFieldParam ? String(existingOffer.customFields?.[dateFieldParam] ?? '') : '');
      setProfilePreviewUrl(existingOffer.profilePicUrl ?? null);
      setProfileFile(null);
    } else {
      setFirstName(prefill?.firstName ?? '');
      setLastName(prefill?.lastName ?? '');
      setEmail(prefill?.email ?? '');
      setPhone('');
      setAddress(prefill?.address ?? '');
      setCustomFields({});
      setJoinedOn('');
    }
  }, [open, existingOffer, prefill]);

  const basicFieldsValid = firstName.trim() && lastName.trim() && email.trim();

  const requiredCustomFieldsFilled = manualFields
    .filter(f => f.required)
    .every(f => !!customFields[f.filloutParam]?.trim())
    && (!hasRequiredDateField || !!joinedOn.trim());

  const isFormValid = !!basicFieldsValid && requiredCustomFieldsFilled;

  async function saveOrUpdate() {
    const nonEmptyCustomFields = Object.fromEntries(
      Object.entries(customFields).filter(([, v]) => v.trim() !== '')
    );
    const autoFields = Object.fromEntries(
      (offerLetterFields ?? [])
        .map(f => [f.filloutParam, getAutoFill(f.filloutParam)])
        .filter(([, v]) => v !== null && (v as string).trim() !== '') as [string, string][]
    );
    const mergedCustomFields = { ...nonEmptyCustomFields, ...autoFields };
    const req = {
      schoolId,
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: email.trim(),
      phone: phone.trim() || undefined,
      customFields: Object.keys(mergedCustomFields).length > 0 ? mergedCustomFields : undefined,
    };
    if (isEditing) {
      return OfferLetterService.updateOfferLetter(employeeId, schoolId, req, profileFile);
    }
    return OfferLetterService.createOfferLetter(employeeId, req);
  }

  const handleSaveDraft = async () => {
    if (!basicFieldsValid) return;
    setIsSavingDraft(true);
    try {
      const offer = await saveOrUpdate();
      showToast('success', 'Offer letter saved as draft');
      onSaved?.(offer);
      onOpenChange(false);
    } catch (err: any) {
      showToast('error', err.message || 'Failed to save offer letter');
    } finally {
      setIsSavingDraft(false);
    }
  };

  const handleSendOffer = async () => {
    if (!isFormValid) return;
    if (!schoolFormId) {
      showToast('error', 'No offer letter form configured. Set it in Employee Forms settings.');
      return;
    }
    setIsSending(true);
    try {
      const draft = await saveOrUpdate();
      if (isResend) {
        await OfferLetterService.resendOfferLetter(draft.employeeId, schoolId);
        showToast('success', isApprovedEdit
          ? 'Offer letter updated — employee has been notified to re-sign'
          : 'New offer letter sent — employee has been notified');
      } else {
        const sent = await OfferLetterService.sendOfferLetter(draft.employeeId, schoolId);
        showToast('success', `Offer letter sent to ${sent.email}`);
      }
      onSaved?.(draft);
      onOpenChange(false);
    } catch (err: any) {
      showToast('error', err.message || 'Failed to send offer letter');
    } finally {
      setIsSending(false);
    }
  };

  const stepSubtitle =
    (isEditing && step === 1) ? 'Step 1 of 2: Basic Details' :
    (isEditing && step === 2 && hasCustomFields) ? 'Step 2 of 2: Job Details & Confirm' :
    (isEditing && step === 2) ? 'Step 2 of 2: Confirm' :
    (!isEditing && hasCustomFields && step === 1) ? 'Step 1 of 2: Basic Info' :
    (!isEditing && hasCustomFields && step === 2) ? 'Step 2 of 2: School-Specific Fields' :
    null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] max-w-lg max-h-[90vh] flex flex-col rounded-2xl shadow-lg border border-slate-100 bg-white p-0 overflow-hidden">

        {/* Header */}
        <div className="bg-gradient-to-r from-[#0F2D52] to-[#1E4B83] px-6 py-4 rounded-t-2xl flex items-center gap-3 shrink-0">
          <div className="w-8 h-8 bg-white/15 rounded-lg flex items-center justify-center shrink-0">
            <FileEdit className="w-4 h-4 text-white" />
          </div>
          <DialogHeader className="p-0 flex-1">
            <DialogTitle className="text-base font-bold text-white">
              {isEditing ? 'Edit Offer Letter' : 'Create Offer Letter'}
            </DialogTitle>
            {stepSubtitle && (
              <p className="text-xs text-white/70 mt-0.5">{stepSubtitle}</p>
            )}
          </DialogHeader>
        </div>

        {/* ── EDIT MODE: Step 1 — Basic fields ── */}
        {isEditing && step === 1 && (
          <div className="px-6 py-5 space-y-4 flex-1 overflow-y-auto min-h-0">
            {/* Photo picker */}
            <div className="flex flex-col items-center gap-1">
              <div className="w-16 h-16 rounded-full overflow-hidden cursor-pointer" onClick={() => photoInputRef.current?.click()}>
                {profilePreviewUrl
                  ? <img src={profilePreviewUrl} className="w-full h-full object-cover" alt="Profile" />
                  : <UserAvatar name={`${firstName} ${lastName}`} profilePicUrl={null} size="xl" />}
              </div>
              <button type="button" className="text-sm font-medium text-[#0F2D52] hover:text-[#163e6b]" onClick={() => photoInputRef.current?.click()}>
                {profileFile ? 'Change photo' : profilePreviewUrl ? 'Edit photo' : 'Add photo (optional)'}
              </button>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e: ChangeEvent<HTMLInputElement>) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  setProfileFile(f);
                  if (profilePreviewUrl?.startsWith('blob:')) URL.revokeObjectURL(profilePreviewUrl);
                  setProfilePreviewUrl(URL.createObjectURL(f));
                }}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1.5">First Name <span className="text-red-500">*</span></label>
                <Input value={firstName} onChange={e => setFirstName(e.target.value)} placeholder="First" className="h-10 rounded-xl" />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1.5">Last Name <span className="text-red-500">*</span></label>
                <Input value={lastName} onChange={e => setLastName(e.target.value)} placeholder="Last" className="h-10 rounded-xl" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-700 mb-1.5">
                Email <span className="text-red-500">*</span>
                <span className="normal-case font-normal text-slate-400 ml-1">(Cannot edit)</span>
              </label>
              <Input type="email" value={email} disabled className="h-10 rounded-xl bg-slate-50 text-slate-400 cursor-not-allowed" />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-700 mb-1.5">Phone</label>
              <Input value={phone} onChange={e => setPhone(e.target.value)} placeholder="+1 (555) 000-0000" className="h-10 rounded-xl" />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-700 mb-1.5">Address</label>
              <Input value={address} onChange={e => setAddress(e.target.value)} placeholder="123 Main St" className="h-10 rounded-xl" />
            </div>

            {hasDateField && (
              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1.5">
                  Joined On{hasRequiredDateField && <span className="text-red-500 ml-0.5">*</span>}
                </label>
                <Input type="date" value={joinedOn} onChange={e => setJoinedOn(e.target.value)} className="h-10 rounded-xl" />
              </div>
            )}
          </div>
        )}

        {/* ── EDIT MODE: Step 2 — Custom fields + confirm ── */}
        {isEditing && step === 2 && (
          <div className="px-6 py-5 space-y-4 overflow-y-auto flex-1 min-h-0">
            {/* Warning for approved/signed offers */}
            {isApprovedEdit && (
              <div className="flex items-start gap-2 px-3 py-2.5 bg-red-50 border border-red-200 rounded-xl">
                <AlertTriangle className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />
                <p className="text-xs text-red-700">
                  This offer is already approved. Saving will reset it — the employee must re-sign with the updated details.
                </p>
              </div>
            )}

            {hasCustomFields ? (
              <div className="space-y-3">
                <p className="text-xs font-bold uppercase text-slate-500">School-Specific Fields</p>
                {manualFields.map(field => (
                  <div key={field.id}>
                    <label className="block text-xs font-bold uppercase text-slate-700 mb-1.5">
                      {field.label}{field.required && <span className="text-red-500 ml-0.5">*</span>}
                    </label>
                    <Input
                      type={field.type === 'date' ? 'date' : field.type === 'number' ? 'number' : 'text'}
                      min={field.type === 'number' ? 0 : undefined}
                      value={customFields[field.filloutParam] ?? ''}
                      onChange={e => setCustomFields(prev => ({ ...prev, [field.filloutParam]: e.target.value }))}
                      placeholder={field.type === 'number' ? '0.00' : field.label}
                      className="h-10 rounded-xl"
                    />
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500 py-2 text-center">All details carried over from Step 1.</p>
            )}

            {/* Offer form info */}
            {schoolFormId ? (
              <div className="flex items-center gap-2 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl">
                <span className="text-xs text-slate-500 font-medium shrink-0">Offer form:</span>
                <span className="text-xs font-mono text-slate-700 truncate">{schoolFormId}</span>
              </div>
            ) : (
              <div className="flex items-start gap-2 px-3 py-2.5 bg-amber-50 border border-amber-200 rounded-xl">
                <AlertTriangle className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
                <p className="text-xs text-amber-700">
                  No offer letter form configured. Sending requires a form ID — set it in <strong>Employee Forms</strong> settings.
                </p>
              </div>
            )}
          </div>
        )}

        {/* ── CREATE MODE: Step 1 — Basic Info ── */}
        {!isEditing && step === 1 && (
          <div className="px-6 py-5 space-y-4 overflow-y-auto flex-1 min-h-0">
            {schoolFormId ? (
              <div className="flex items-center gap-2 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl">
                <span className="text-xs text-slate-500 font-medium">Offer form:</span>
                <span className="text-xs font-mono text-slate-700 truncate">{schoolFormId}</span>
              </div>
            ) : (
              <div className="flex items-start gap-2 px-3 py-2.5 bg-amber-50 border border-amber-200 rounded-xl">
                <AlertTriangle className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
                <p className="text-xs text-amber-700">
                  No offer letter form configured. You can save a draft, but sending requires a form ID — set it in <strong>Employee Forms</strong> settings.
                </p>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1.5">First Name <span className="text-red-500">*</span></label>
                <Input value={firstName} onChange={e => setFirstName(e.target.value)} placeholder="First" className="h-10 rounded-xl" />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1.5">Last Name <span className="text-red-500">*</span></label>
                <Input value={lastName} onChange={e => setLastName(e.target.value)} placeholder="Last" className="h-10 rounded-xl" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-700 mb-1.5">
                Email <span className="text-red-500">*</span>
                {isEmailPrefilled && <span className="normal-case font-normal text-slate-400 ml-1">(Cannot edit)</span>}
              </label>
              <Input
                type="email"
                value={email}
                disabled={isEmailPrefilled}
                onChange={isEmailPrefilled ? undefined : e => setEmail(e.target.value)}
                placeholder="employee@example.com"
                className={`h-10 rounded-xl ${isEmailPrefilled ? 'bg-slate-50 text-slate-400 cursor-not-allowed' : ''}`}
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-700 mb-1.5">Phone</label>
              <Input value={phone} onChange={e => setPhone(e.target.value)} placeholder="+1 (555) 000-0000" className="h-10 rounded-xl" />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-700 mb-1.5">
                Address
                {isAddressPrefilled && <span className="normal-case font-normal text-slate-400 ml-1">(Cannot edit)</span>}
              </label>
              <Input
                value={address}
                disabled={isAddressPrefilled}
                onChange={isAddressPrefilled ? undefined : e => setAddress(e.target.value)}
                placeholder="123 Main St"
                className={`h-10 rounded-xl ${isAddressPrefilled ? 'bg-slate-50 text-slate-400 cursor-not-allowed' : ''}`}
              />
            </div>

            {hasDateField && (
              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1.5">
                  Joined On{hasRequiredDateField && <span className="text-red-500 ml-0.5">*</span>}
                </label>
                <Input type="date" value={joinedOn} onChange={e => setJoinedOn(e.target.value)} className="h-10 rounded-xl" />
              </div>
            )}

          </div>
        )}

        {/* ── CREATE MODE: Step 2 — School-Specific Fields ── */}
        {!isEditing && step === 2 && (
          <div className="px-6 py-5 space-y-4 overflow-y-auto flex-1 min-h-0">
            <div className="space-y-3">
              <p className="text-xs font-bold uppercase text-slate-500">School-Specific Fields</p>
              {manualFields.map(field => (
                <div key={field.id}>
                  <label className="block text-xs font-bold uppercase text-slate-700 mb-1.5">
                    {field.label}{field.required && <span className="text-red-500 ml-0.5">*</span>}
                  </label>
                  <Input
                    type={field.type === 'date' ? 'date' : field.type === 'number' ? 'number' : 'text'}
                    min={field.type === 'number' ? 0 : undefined}
                    value={customFields[field.filloutParam] ?? ''}
                    onChange={e => setCustomFields(prev => ({ ...prev, [field.filloutParam]: e.target.value }))}
                    placeholder={field.type === 'number' ? '0.00' : field.label}
                    className="h-10 rounded-xl"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── FOOTERS ── */}

        {/* Edit step 1 */}
        {isEditing && step === 1 && (
          <DialogFooter className="px-6 pb-5 pt-4 border-t border-slate-100 flex flex-row items-center justify-between gap-2 shrink-0">
            <Button variant="outline" onClick={() => onOpenChange(false)} className="rounded-xl">
              Cancel
            </Button>
            <Button
              onClick={() => setStep(2)}
              disabled={!basicFieldsValid}
              className="rounded-xl bg-[#0F2D52] hover:bg-[#1c477c] text-white gap-2"
            >
              {hasCustomFields ? 'Next: Job Details' : 'Review & Send'}
              <ChevronRight className="w-4 h-4" />
            </Button>
          </DialogFooter>
        )}

        {/* Edit step 2 */}
        {isEditing && step === 2 && (
          <DialogFooter className="px-6 pb-5 pt-4 border-t border-slate-100 flex flex-row items-center justify-between gap-2 shrink-0">
            <Button variant="outline" onClick={() => setStep(1)} disabled={isSending} className="rounded-xl gap-1">
              <ChevronLeft className="w-4 h-4" />
              Back
            </Button>
            <AsyncButton
              onClick={handleSendOffer}
              disabled={!isFormValid || !schoolFormId || isSending}
              className={`rounded-xl text-white gap-2 ${isApprovedEdit ? 'bg-red-600 hover:bg-red-700' : 'bg-[#0F2D52] hover:bg-[#1c477c]'}`}
            >
              <Send className="w-4 h-4" />
              {isApprovedEdit ? 'Confirm & Re-send for Signing' : 'Confirm & Re-send'}
            </AsyncButton>
          </DialogFooter>
        )}

        {/* Create step 1 — has custom fields: show Next button */}
        {!isEditing && step === 1 && hasCustomFields && (
          <DialogFooter className="px-6 pb-5 pt-4 border-t border-slate-100 flex flex-row items-center justify-between gap-2 shrink-0">
            <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSavingDraft || isSending} className="rounded-xl">
              Cancel
            </Button>
            <Button
              onClick={() => setStep(2)}
              disabled={!basicFieldsValid}
              className="rounded-xl bg-[#0F2D52] hover:bg-[#1c477c] text-white gap-2"
            >
              Next: School Fields
              <ChevronRight className="w-4 h-4" />
            </Button>
          </DialogFooter>
        )}

        {/* Create step 1 — no custom fields: show Save Draft + Send directly */}
        {!isEditing && step === 1 && !hasCustomFields && (
          <DialogFooter className="px-6 pb-5 pt-4 border-t border-slate-100 flex flex-row items-center justify-between gap-2 shrink-0">
            <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSavingDraft || isSending} className="rounded-xl">
              Cancel
            </Button>
            <div className="flex gap-2">
              <Button variant="outline" onClick={handleSaveDraft} disabled={!basicFieldsValid || isSavingDraft || isSending} className="rounded-xl">
                {isSavingDraft ? 'Saving…' : 'Save Draft'}
              </Button>
              <AsyncButton
                onClick={handleSendOffer}
                disabled={!isFormValid || !schoolFormId || isSending || isSavingDraft}
                className="rounded-xl bg-[#0F2D52] hover:bg-[#1c477c] text-white gap-2"
              >
                <Send className="w-4 h-4" />
                Send Offer Letter
              </AsyncButton>
            </div>
          </DialogFooter>
        )}

        {/* Create step 2 — Back + Save Draft + Send */}
        {!isEditing && step === 2 && (
          <DialogFooter className="px-6 pb-5 pt-4 border-t border-slate-100 flex flex-row items-center justify-between gap-2 shrink-0">
            <Button variant="outline" onClick={() => setStep(1)} disabled={isSavingDraft || isSending} className="rounded-xl gap-1">
              <ChevronLeft className="w-4 h-4" />
              Back
            </Button>
            <div className="flex gap-2">
              <Button variant="outline" onClick={handleSaveDraft} disabled={!basicFieldsValid || isSavingDraft || isSending} className="rounded-xl">
                {isSavingDraft ? 'Saving…' : 'Save Draft'}
              </Button>
              <AsyncButton
                onClick={handleSendOffer}
                disabled={!isFormValid || !schoolFormId || isSending || isSavingDraft}
                className="rounded-xl bg-[#0F2D52] hover:bg-[#1c477c] text-white gap-2"
              >
                <Send className="w-4 h-4" />
                Send Offer Letter
              </AsyncButton>
            </div>
          </DialogFooter>
        )}

      </DialogContent>
    </Dialog>
  );
}
