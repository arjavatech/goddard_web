import { useState, useRef, useEffect, type ChangeEvent } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../ui/dialog';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { PhoneInput, validatePhoneNumber } from '../ui/phone-input';
import { useToast } from '../../contexts/ToastContext';
import { useUserContext } from '../../contexts/UserContext';
import { OfferLetterService, type OfferLetterField } from '../../services/api/offerLetter';
import { PERMISSION_GROUPS } from '../../constants/permissions';
import { UserCircle, Shield } from 'lucide-react';
import { UserAvatar } from '../ui/UserAvatar';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  schoolId: string;
  offerLetterFields: OfferLetterField[];
  onSuccess: () => void;
}

type Role = 'employee' | 'admin';

// Steps: 0=role, 1=info, 2=permissions (admin only), 3=custom fields (if any)
// For employee: 0 → 1 → [3 if custom fields]
// For admin:    0 → 1 → 2 → [3 if custom fields]

export function InviteOfferLetterDialog({ open, onOpenChange, schoolId, offerLetterFields, onSuccess }: Props) {
  const { showToast } = useToast();
  const { schoolFeatures } = useUserContext();

  const [step, setStep] = useState(0);
  const [role, setRole] = useState<Role>('employee');

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [phone, setPhone] = useState('');
  const [phoneCountry, setPhoneCountry] = useState('US');
  const [phoneError, setPhoneError] = useState('');
  const [employeeType, setEmployeeType] = useState('Full Time');
  const [joinedOn, setJoinedOn] = useState('');
  const [address, setAddress] = useState('');
  const [permissions, setPermissions] = useState<string[]>([]);
  const [customFields, setCustomFields] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [profileFile, setProfileFile] = useState<File | null>(null);
  const [profilePreviewUrl, setProfilePreviewUrl] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  useEffect(() => () => { if (profilePreviewUrl) URL.revokeObjectURL(profilePreviewUrl); }, [profilePreviewUrl]);

  const normalize = (s: string) => s.toLowerCase().replace(/[_\-\s]/g, '');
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
  const manualFields = offerLetterFields.filter(f => getAutoFill(f.filloutParam) === null);
  const hasCustomFields = manualFields.length > 0;

  // Determine ordered list of steps for the current role
  const steps = role === 'admin'
    ? [0, 1, 2, ...(hasCustomFields ? [3] : [])]
    : [0, 1, ...(hasCustomFields ? [3] : [])];

  const totalSteps = steps.length;
  const currentStepIndex = steps.indexOf(step);
  const isLastStep = currentStepIndex === totalSteps - 1;

  const infoValid = !!(firstName.trim() && lastName.trim() && email.trim() && !emailError &&
    phone.trim() && validatePhoneNumber(phone) && !!joinedOn);

  const customFieldsValid = manualFields
    .filter(f => f.required)
    .every(f => !!customFields[f.filloutParam]?.trim());

  const canProceed =
    step === 0 ? true :
    step === 1 ? infoValid :
    step === 2 ? true :
    customFieldsValid;

  const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setEmail(e.target.value);
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    setEmailError(e.target.value && !re.test(e.target.value) ? 'Invalid email address' : '');
  };

  const handleNext = () => {
    const nextIndex = currentStepIndex + 1;
    if (nextIndex < totalSteps) {
      setStep(steps[nextIndex]);
    }
  };

  const handleBack = () => {
    const prevIndex = currentStepIndex - 1;
    if (prevIndex >= 0) {
      setStep(steps[prevIndex]);
    }
  };

  const handleRoleChange = (r: Role) => {
    setRole(r);
    setPermissions([]);
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);
    try {
      const autoFields = Object.fromEntries(
        offerLetterFields
          .map(f => [f.filloutParam, getAutoFill(f.filloutParam)])
          .filter(([, v]) => v !== null && (v as string).trim() !== '') as [string, string][]
      );
      const mergedCustomFields = { ...customFields, ...autoFields };
      const result = await OfferLetterService.inviteWithOfferLetter({
        schoolId,
        role,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
        employeeType: role === 'employee' ? employeeType : undefined,
        joinedOn: joinedOn || undefined,
        permissions: role === 'admin' ? permissions : undefined,
        customFields: Object.keys(mergedCustomFields).length > 0 ? mergedCustomFields : undefined,
        profileFile: profileFile ?? undefined,
      });
      const offerSent = result.offerSent;
      showToast('success', offerSent
        ? 'Offer letter invitation sent successfully'
        : 'Person added — set a Form URL to send the offer letter');
      onSuccess();
      handleClose();
    } catch (err: any) {
      showToast('error', err.message || 'Failed to send offer letter invitation');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    setStep(0);
    setRole('employee');
    setFirstName(''); setLastName(''); setEmail(''); setEmailError('');
    setPhone(''); setPhoneCountry('US'); setPhoneError('');
    setEmployeeType('Full Time'); setJoinedOn(''); setAddress('');
    setPermissions([]);
    setCustomFields({});
    setProfileFile(null);
    if (profilePreviewUrl) URL.revokeObjectURL(profilePreviewUrl);
    setProfilePreviewUrl(null);
    onOpenChange(false);
  };

  const stepLabel =
    step === 0 ? 'Role' :
    step === 1 ? 'Personal Info' :
    step === 2 ? 'Permissions' :
    'Offer Letter Fields';

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) handleClose(); }}>
      <DialogContent className="w-[95vw] max-w-lg rounded-2xl shadow-lg border border-slate-100 bg-white p-0 flex flex-col overflow-hidden max-h-[90vh]">
        <div className="flex-1 overflow-y-auto p-6">
          <DialogHeader className="mb-4">
            <DialogTitle className="text-lg font-bold text-slate-900">Invite Offer Letter</DialogTitle>
            <p className="text-xs text-slate-500 font-medium">Create a new employee account with an offer letter invitation.</p>
          </DialogHeader>

          {/* Step indicator */}
          <div className="mb-5">
            <div className="flex gap-1.5 mb-1.5">
              {Array.from({ length: totalSteps }, (_, i) => (
                <div key={i} className={`flex-1 h-1 rounded-full transition-colors ${i <= currentStepIndex ? 'bg-[#0F2D52]' : 'bg-slate-200'}`} />
              ))}
            </div>
            <p className="text-[11px] text-slate-400 font-medium">
              Step {currentStepIndex + 1} of {totalSteps} — {stepLabel}
            </p>
          </div>

          {/* Step 0: Role selection */}
          {step === 0 && (
            <div className="grid gap-3 py-2 grid-cols-2">
              {([
                { r: 'employee' as Role, label: 'Teacher', sub: 'Staff / teacher role', icon: <UserCircle className={`w-8 h-8 ${role === 'employee' ? 'text-[#0F2D52]' : 'text-slate-400'}`} /> },
                { r: 'admin' as Role, label: 'Admin', sub: 'Administrator role', icon: <Shield className={`w-8 h-8 ${role === 'admin' ? 'text-[#0F2D52]' : 'text-slate-400'}`} /> },
              ]).map(({ r, label, sub, icon }) => (
                <button
                  key={r}
                  onClick={() => handleRoleChange(r)}
                  className={`flex flex-col items-center gap-3 p-5 rounded-xl border-2 transition-all duration-150 ${
                    role === r
                      ? 'border-[#0F2D52] bg-[#EFF5FB]'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  {icon}
                  <div className="text-center">
                    <p className={`text-sm font-bold ${role === r ? 'text-[#0F2D52]' : 'text-slate-700'}`}>{label}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">{sub}</p>
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* Step 1: Personal info */}
          {step === 1 && (
            <div className="space-y-4 py-2">
              <div className="flex flex-col items-center gap-1 mb-2">
                <div className="w-16 h-16 rounded-full overflow-hidden cursor-pointer" onClick={() => photoInputRef.current?.click()}>
                  {profilePreviewUrl
                    ? <img src={profilePreviewUrl} className="w-full h-full object-cover" />
                    : <UserAvatar name={`${firstName} ${lastName}`} profilePicUrl={null} size="xl" />}
                </div>
                <button type="button" className="text-sm font-medium text-emerald-600 hover:text-emerald-700" onClick={() => photoInputRef.current?.click()}>
                  {profileFile ? 'Change photo' : 'Add photo (optional)'}
                </button>
                <input ref={photoInputRef} type="file" accept="image/*" className="hidden" onChange={(e: ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; if (!f) return; setProfileFile(f); if (profilePreviewUrl) URL.revokeObjectURL(profilePreviewUrl); setProfilePreviewUrl(URL.createObjectURL(f)); }} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-black mb-1.5">First Name *</label>
                  <Input value={firstName} onChange={e => setFirstName(e.target.value)} placeholder="First" className="w-full h-10 rounded-xl" />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-black mb-1.5">Last Name *</label>
                  <Input value={lastName} onChange={e => setLastName(e.target.value)} placeholder="Last" className="w-full h-10 rounded-xl" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-black mb-1.5">Email *</label>
                <Input type="email" value={email} onChange={handleEmailChange} placeholder="Email address"
                  className={`w-full h-10 rounded-xl ${emailError ? 'border-red-400' : ''}`} />
                {emailError && <p className="text-red-500 text-xs mt-1">{emailError}</p>}
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-black mb-1.5">Phone *</label>
                <PhoneInput
                  value={phone}
                  country={phoneCountry}
                  onCountryChange={setPhoneCountry}
                  onChange={val => { setPhone(val); if (phoneError) setPhoneError(''); }}
                  onBlur={() => {
                    if (!phone.trim()) setPhoneError('Phone number is required');
                    else if (!validatePhoneNumber(phone)) setPhoneError('Please enter a valid phone number');
                  }}
                  error={!!phoneError}
                />
                {phoneError && <p className="text-xs text-red-600 mt-1">{phoneError}</p>}
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-black mb-1.5">Address</label>
                <Input value={address} onChange={e => setAddress(e.target.value)} placeholder="123 Main St" className="w-full h-10 rounded-xl" />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-black mb-1.5">Joined On *</label>
                <Input type="date" value={joinedOn} onChange={e => setJoinedOn(e.target.value)} className="w-full h-10 rounded-xl" />
              </div>
            </div>
          )}

          {/* Step 2: Permissions (admin only) */}
          {step === 2 && (
            <div className="py-2 space-y-3">
              <p className="text-xs text-slate-500">Select the tabs this admin can access. Only features enabled for your school are shown.</p>
              {PERMISSION_GROUPS.map(group => {
                const visiblePerms = group.permissions.filter(p =>
                  p.featureKey === null || !!schoolFeatures[p.featureKey as keyof typeof schoolFeatures]
                );
                const sectionEnabled = group.sectionFeatureKey === null
                  ? visiblePerms.length > 0
                  : !!schoolFeatures[group.sectionFeatureKey as keyof typeof schoolFeatures] && visiblePerms.length > 0;
                if (!sectionEnabled) return null;
                const allChecked = visiblePerms.length > 0 && visiblePerms.every(p => permissions.includes(p.key));
                const someChecked = visiblePerms.some(p => permissions.includes(p.key));
                return (
                  <div key={group.id} className="border border-slate-200 rounded-xl overflow-hidden">
                    <div className="flex items-center justify-between bg-slate-50 px-3 py-2.5 border-b border-slate-200">
                      <span className="text-xs font-bold text-slate-700">{group.label}</span>
                      <label className="flex items-center gap-1.5 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          ref={el => { if (el) el.indeterminate = someChecked && !allChecked; }}
                          checked={allChecked}
                          onChange={e => {
                            const keys = visiblePerms.map(p => p.key);
                            setPermissions(prev => e.target.checked ? [...new Set([...prev, ...keys])] : prev.filter(p => !keys.includes(p)));
                          }}
                          className="h-3.5 w-3.5 rounded border-slate-300 accent-[#0F2D52]"
                        />
                        <span className="text-xs text-slate-500">All</span>
                      </label>
                    </div>
                    <div className="p-3 grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {visiblePerms.map(perm => (
                        <label key={perm.key} className="flex items-center gap-2 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={permissions.includes(perm.key)}
                            onChange={e => setPermissions(prev => e.target.checked ? [...prev, perm.key] : prev.filter(p => p !== perm.key))}
                            className="h-3.5 w-3.5 rounded border-slate-300 accent-[#0F2D52]"
                          />
                          <span className="text-sm text-slate-700">{perm.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Step 3: Custom offer letter fields */}
          {step === 3 && (
            <div className="space-y-3 py-2">
              {manualFields.map(field => (
                <div key={field.id}>
                  <label className="block text-xs font-bold uppercase text-black mb-1.5">
                    {field.label}{field.required && <span className="text-red-500 ml-0.5">*</span>}
                  </label>
                  <Input
                    type={field.type === 'date' ? 'date' : field.type === 'number' ? 'number' : 'text'}
                    value={customFields[field.filloutParam] ?? ''}
                    onChange={e => setCustomFields(prev => ({ ...prev, [field.filloutParam]: e.target.value }))}
                    placeholder={field.type === 'number' ? '0.00' : field.label}
                    className="w-full h-10 rounded-xl"
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        <DialogFooter className="px-6 pb-6 pt-4 border-t border-slate-100 flex flex-col sm:flex-row gap-2 flex-shrink-0">
          {step > 0 ? (
            <Button variant="outline" onClick={handleBack} disabled={isSubmitting} className="w-full sm:w-auto rounded-xl">
              ← Back
            </Button>
          ) : (
            <Button variant="outline" onClick={handleClose} className="w-full sm:w-auto rounded-xl">
              Cancel
            </Button>
          )}
          {isLastStep ? (
            <Button
              onClick={handleSubmit}
              disabled={isSubmitting || !canProceed}
              className="w-full sm:w-auto rounded-xl bg-[#0F2D52] hover:bg-[#1c477c] text-white font-semibold"
            >
              {isSubmitting ? 'Sending…' : 'Send Invite'}
            </Button>
          ) : (
            <Button
              onClick={handleNext}
              disabled={!canProceed}
              className="w-full sm:w-auto rounded-xl bg-[#0F2D52] hover:bg-[#1c477c] text-white font-semibold"
            >
              Next →
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
