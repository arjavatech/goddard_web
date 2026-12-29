import React, { useState, useRef, useEffect, type ChangeEvent } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../ui/dialog';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { AsyncButton } from '../ui/async-button';
import { ValidatedEmailInput } from '../ui/validated-email-input';
import { PhoneInput, validatePhoneNumber } from '../ui/phone-input';
import { Mail, ChevronDown, ChevronUp, UserPlus } from 'lucide-react';
import { validateEmail } from '../../lib/emailValidation';
import { UserAvatar } from '../ui/UserAvatar';

interface InviteParentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onInvite: (profileFile?: File) => Promise<void>;
  parentFirstName: string;
  setParentFirstName: (value: string) => void;
  parentLastName: string;
  setParentLastName: (value: string) => void;
  parentEmail: string;
  setParentEmail: (value: string) => void;
  parentPhoneNumber: string;
  setParentPhoneNumber: (value: string) => void;
  parentAddress: string;
  setParentAddress: (value: string) => void;
  primaryRelationType: string;
  setPrimaryRelationType: (value: string) => void;
  secondaryParentFirstName: string;
  setSecondaryParentFirstName: (value: string) => void;
  secondaryParentLastName: string;
  setSecondaryParentLastName: (value: string) => void;
  secondaryParentEmail: string;
  setSecondaryParentEmail: (value: string) => void;
  secondaryParentPhoneNumber: string;
  setSecondaryParentPhoneNumber: (value: string) => void;
  secondaryRelationType: string;
  setSecondaryRelationType: (value: string) => void;
  childFirstName: string;
  setChildFirstName: (value: string) => void;
  childLastName: string;
  setChildLastName: (value: string) => void;
  childDob: string;
  setChildDob: (value: string) => void;
  childGender: string;
  setChildGender: (value: string) => void;
  childClassroom: string;
  setChildClassroom: (value: string) => void;
  classrooms: { id: string; name: string }[];
  inviteFormErrors: { [key: string]: string };
  setInviteFormErrors: (errors: { [key: string]: string } | ((prev: { [key: string]: string }) => { [key: string]: string })) => void;
  isDialogClosing: boolean;
  onInviteSuccess?: () => void;
}

export function InviteParentModal({
  isOpen,
  onClose,
  onInvite,
  parentFirstName,
  setParentFirstName,
  parentLastName,
  setParentLastName,
  parentEmail,
  setParentEmail,
  parentPhoneNumber,
  setParentPhoneNumber,
  parentAddress,
  setParentAddress,
  primaryRelationType,
  setPrimaryRelationType,
  secondaryParentFirstName,
  setSecondaryParentFirstName,
  secondaryParentLastName,
  setSecondaryParentLastName,
  secondaryParentEmail,
  setSecondaryParentEmail,
  secondaryParentPhoneNumber,
  setSecondaryParentPhoneNumber,
  secondaryRelationType,
  setSecondaryRelationType,
  childFirstName,
  setChildFirstName,
  childLastName,
  setChildLastName,
  childDob,
  setChildDob,
  childGender,
  setChildGender,
  childClassroom,
  setChildClassroom,
  classrooms,
  inviteFormErrors,
  setInviteFormErrors,
  isDialogClosing
}: InviteParentModalProps) {
  const [showSecondaryParent, setShowSecondaryParent] = React.useState(false);
  const [profileFile, setProfileFile] = useState<File | null>(null);
  const [profilePreviewUrl, setProfilePreviewUrl] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  useEffect(() => () => { if (profilePreviewUrl) URL.revokeObjectURL(profilePreviewUrl); }, [profilePreviewUrl]);

  const handleInviteClick = async () => {
    await onInvite(profileFile ?? undefined);
    setProfileFile(null);
    if (profilePreviewUrl) URL.revokeObjectURL(profilePreviewUrl);
    setProfilePreviewUrl(null);
  };

  // Auto-expand if there are pre-existing values or errors in secondary parent fields
  React.useEffect(() => {
    if (isOpen) {
      const hasData = !!(
        (secondaryParentFirstName && secondaryParentFirstName.trim()) ||
        (secondaryParentLastName && secondaryParentLastName.trim()) ||
        (secondaryParentEmail && secondaryParentEmail.trim()) ||
        (secondaryParentPhoneNumber && secondaryParentPhoneNumber.trim()) ||
        inviteFormErrors.secondaryParentFirstName ||
        inviteFormErrors.secondaryParentLastName ||
        inviteFormErrors.secondaryParentEmail
      );
      if (hasData) {
        setShowSecondaryParent(true);
      } else {
        setShowSecondaryParent(false);
      }
    }
  }, [isOpen, secondaryParentFirstName, secondaryParentLastName, secondaryParentEmail, secondaryParentPhoneNumber, inviteFormErrors]);

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="w-[95vw] max-w-4xl max-h-[90vh] overflow-y-auto no-scrollbar rounded-2xl shadow-lg" preventClose>
        <DialogHeader>
          <DialogTitle className="text-lg font-bold text-slate-900">Invite New Parent</DialogTitle>
        </DialogHeader>
        <div className="space-y-5 py-3">
          {/* Profile photo */}
          <div className="flex flex-col items-center gap-1">
            <div className="w-16 h-16 rounded-full overflow-hidden cursor-pointer" onClick={() => photoInputRef.current?.click()}>
              {profilePreviewUrl
                ? <img src={profilePreviewUrl} className="w-full h-full object-cover" />
                : <UserAvatar name={`${parentFirstName} ${parentLastName}`} profilePicUrl={null} size="xl" />}
            </div>
            <button type="button" className="text-sm font-medium text-emerald-600 hover:text-emerald-700" onClick={() => photoInputRef.current?.click()}>
              {profileFile ? 'Change photo' : 'Add photo (optional)'}
            </button>
            <input ref={photoInputRef} type="file" accept="image/*" className="hidden" onChange={(e: ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; if (!f) return; setProfileFile(f); if (profilePreviewUrl) URL.revokeObjectURL(profilePreviewUrl); setProfilePreviewUrl(URL.createObjectURL(f)); }} />
          </div>
          {/* Primary Parent */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 border-b border-slate-100 pb-2">Primary Parent Information</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-sm font-medium mb-1.5">First Name</label>
                <Input
                  value={parentFirstName}
                  onChange={e => setParentFirstName(e.target.value.replace(/[^a-zA-Z\s]/g, ''))}
                  placeholder="Enter first name"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1.5">Last Name</label>
                <Input
                  value={parentLastName}
                  onChange={e => setParentLastName(e.target.value.replace(/[^a-zA-Z\s]/g, ''))}
                  placeholder="Enter last name"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1.5">Relation Type</label>
                <Select value={primaryRelationType} onValueChange={setPrimaryRelationType}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select relation" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="father">Father</SelectItem>
                    <SelectItem value="mother">Mother</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <ValidatedEmailInput
                value={parentEmail}
                onChange={setParentEmail}
                errors={inviteFormErrors}
                errorKey="parentEmail"
                setErrors={setInviteFormErrors}
                isDialogClosing={isDialogClosing}
              />
              <div>
                <label className="block text-sm font-medium mb-1.5">Phone Number (Optional)</label>
                <PhoneInput
                  value={parentPhoneNumber}
                  onChange={val => {
                    setParentPhoneNumber(val);
                    if (inviteFormErrors.parentPhoneNumber) setInviteFormErrors(prev => ({ ...prev, parentPhoneNumber: '' }));
                  }}
                  onBlur={() => {
                    if (!validatePhoneNumber(parentPhoneNumber)) {
                      setInviteFormErrors(prev => ({ ...prev, parentPhoneNumber: 'Please enter a valid phone number' }));
                    }
                  }}
                  error={!!inviteFormErrors.parentPhoneNumber}
                />
                {inviteFormErrors.parentPhoneNumber && <p className="text-xs text-red-600 mt-1">{inviteFormErrors.parentPhoneNumber}</p>}
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5">Address <span className="font-normal text-muted-foreground">(Optional)</span></label>
              <Input
                value={parentAddress}
                onChange={e => setParentAddress(e.target.value)}
                placeholder="Enter address"
              />
            </div>
          </div>

          {/* Secondary Parent — collapsible */}
          <SecondaryParentSection
            secondaryParentFirstName={secondaryParentFirstName}
            setSecondaryParentFirstName={setSecondaryParentFirstName}
            secondaryParentLastName={secondaryParentLastName}
            setSecondaryParentLastName={setSecondaryParentLastName}
            secondaryParentEmail={secondaryParentEmail}
            setSecondaryParentEmail={setSecondaryParentEmail}
            secondaryParentPhoneNumber={secondaryParentPhoneNumber}
            setSecondaryParentPhoneNumber={setSecondaryParentPhoneNumber}
            secondaryRelationType={secondaryRelationType}
            setSecondaryRelationType={setSecondaryRelationType}
            inviteFormErrors={inviteFormErrors}
            setInviteFormErrors={setInviteFormErrors}
            isDialogClosing={isDialogClosing}
          />

          {/* Child Information */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 border-b border-slate-100 pb-2">Child Information</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium mb-1.5">First Name</label>
                <Input
                  value={childFirstName}
                  onChange={e => {
                    setChildFirstName(e.target.value.replace(/[^a-zA-Z\s]/g, ''));
                    if (inviteFormErrors.childFirstName) setInviteFormErrors(prev => ({ ...prev, childFirstName: '' }));
                  }}
                  onBlur={() => { if (!childFirstName.trim()) setInviteFormErrors(prev => ({ ...prev, childFirstName: 'Child first name is required' })); }}
                  placeholder="Enter first name"
                  className={inviteFormErrors.childFirstName ? 'border-red-500' : ''}
                />
                {inviteFormErrors.childFirstName && <p className="text-xs text-red-600 mt-1">{inviteFormErrors.childFirstName}</p>}
              </div>
              <div>
                <label className="block text-sm font-medium mb-1.5">Last Name</label>
                <Input
                  value={childLastName}
                  onChange={e => {
                    setChildLastName(e.target.value.replace(/[^a-zA-Z\s]/g, ''));
                    if (inviteFormErrors.childLastName) setInviteFormErrors(prev => ({ ...prev, childLastName: '' }));
                  }}
                  onBlur={() => { if (!childLastName.trim()) setInviteFormErrors(prev => ({ ...prev, childLastName: 'Child last name is required' })); }}
                  placeholder="Enter last name"
                  className={inviteFormErrors.childLastName ? 'border-red-500' : ''}
                />
                {inviteFormErrors.childLastName && <p className="text-xs text-red-600 mt-1">{inviteFormErrors.childLastName}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-sm font-medium mb-1.5">Date of Birth <span className="font-normal text-muted-foreground">(Optional)</span></label>
                <Input
                  type="date"
                  value={childDob}
                  onChange={e => {
                    setChildDob(e.target.value);
                    if (inviteFormErrors.childDob) setInviteFormErrors(prev => ({ ...prev, childDob: '' }));
                  }}
                  className={inviteFormErrors.childDob ? 'border-red-500' : ''}
                  max={new Date().toISOString().split('T')[0]}
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1.5">Gender</label>
                <Select value={childGender} onValueChange={v => { setChildGender(v); if (inviteFormErrors.childGender) setInviteFormErrors(prev => ({ ...prev, childGender: '' })); }}>
                  <SelectTrigger className={inviteFormErrors.childGender ? 'border-red-500' : ''}>
                    <SelectValue placeholder="Select gender" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="male">Male</SelectItem>
                    <SelectItem value="female">Female</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
                {inviteFormErrors.childGender && <p className="text-xs text-red-600 mt-1">{inviteFormErrors.childGender}</p>}
              </div>
              <div>
                <label className="block text-sm font-medium mb-1.5">Classroom</label>
                <Select value={childClassroom} onValueChange={v => { setChildClassroom(v); if (inviteFormErrors.childClassroom) setInviteFormErrors(prev => ({ ...prev, childClassroom: '' })); }}>
                  <SelectTrigger className={inviteFormErrors.childClassroom ? 'border-red-500' : ''}>
                    <SelectValue placeholder="Select a classroom" />
                  </SelectTrigger>
                  <SelectContent>
                    {classrooms.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
                {inviteFormErrors.childClassroom && <p className="text-xs text-red-600 mt-1">{inviteFormErrors.childClassroom}</p>}
              </div>
            </div>
          </div>
        </div>

        <DialogFooter className="flex-col-reverse sm:flex-row gap-2 sm:gap-3 pt-2">
          <Button
            variant="outline"
            onClick={onClose}
            className="w-full sm:w-auto h-9 sm:h-10 text-sm rounded-xl bg-white text-[#0F2D52] border border-[#0F2D52] transition-all duration-200"
          >
            Cancel
          </Button>
          <AsyncButton
            onClick={handleInviteClick}
            className="w-full sm:w-auto h-9 sm:h-10 text-sm rounded-xl bg-[#0F2D52] hover:bg-[#163e6b] text-white transition-all duration-200"
            disabled={(() => {
              // Ensure there are no active validation errors displayed
              if (Object.values(inviteFormErrors).some(err => err !== '')) return true;

              // Validate ONLY the genuinely required primary parent fields and formats
              const isPrimaryParentValid = 
                parentFirstName.trim() !== '' && 
                parentLastName.trim() !== '' && 
                parentEmail.trim() !== '' && 
                !validateEmail(parentEmail) && // Must be a valid email
                validatePhoneNumber(parentPhoneNumber); // Ensures format is valid if entered

              // Validate ONLY the genuinely required child fields
              const isChildValid = 
                childFirstName.trim() !== '' && 
                childLastName.trim() !== '' && 
                childGender !== '' && 
                childClassroom !== '';

              // The button must NOT depend on the Secondary Parent section because it is optional.
              // Any secondary parent validation issues will be caught by validateInviteForm() upon submission.
              return !isPrimaryParentValid || !isChildValid;
            })()}
          >
            <Mail className="h-4 w-4 mr-2" />
            Send Invitation
          </AsyncButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface SecondaryParentSectionProps {
  secondaryParentFirstName: string;
  setSecondaryParentFirstName: (v: string) => void;
  secondaryParentLastName: string;
  setSecondaryParentLastName: (v: string) => void;
  secondaryParentEmail: string;
  setSecondaryParentEmail: (v: string) => void;
  secondaryParentPhoneNumber: string;
  setSecondaryParentPhoneNumber: (v: string) => void;
  secondaryRelationType: string;
  setSecondaryRelationType: (v: string) => void;
  inviteFormErrors: { [key: string]: string };
  setInviteFormErrors: (errors: { [key: string]: string } | ((prev: { [key: string]: string }) => { [key: string]: string })) => void;
  isDialogClosing: boolean;
}

function SecondaryParentSection({
  secondaryParentFirstName, setSecondaryParentFirstName,
  secondaryParentLastName, setSecondaryParentLastName,
  secondaryParentEmail, setSecondaryParentEmail,
  secondaryParentPhoneNumber, setSecondaryParentPhoneNumber,
  secondaryRelationType, setSecondaryRelationType,
  inviteFormErrors, setInviteFormErrors, isDialogClosing,
}: SecondaryParentSectionProps) {
  const [isOpen, setIsOpen] = useState(false);

  const handleToggle = () => {
    if (isOpen) {
      // Collapse — clear all secondary fields and errors
      setSecondaryParentFirstName('');
      setSecondaryParentLastName('');
      setSecondaryParentEmail('');
      setSecondaryParentPhoneNumber('');
      setSecondaryRelationType('');
      setInviteFormErrors(prev => ({
        ...prev,
        secondaryParentFirstName: '',
        secondaryParentLastName: '',
        secondaryParentEmail: '',
      }));
    }
    setIsOpen(prev => !prev);
  };

  return (
    <div className="border border-slate-200 rounded-xl overflow-hidden">
      {/* Dropdown trigger */}
      <button
        type="button"
        onClick={handleToggle}
        className="w-full flex items-center justify-between px-4 py-3 bg-slate-50 hover:bg-slate-100 transition-colors"
      >
        <div className="flex items-center gap-2">
          <UserPlus className="w-4 h-4 text-slate-400" />
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Secondary Parent
          </span>
          <span className="text-xs text-slate-400 font-normal">(Optional)</span>
        </div>
        {isOpen ? (
          <ChevronUp className="w-4 h-4 text-slate-400" />
        ) : (
          <ChevronDown className="w-4 h-4 text-slate-400" />
        )}
      </button>

      {/* Collapsible content */}
      {isOpen && (
        <div className="px-4 pb-4 pt-3 space-y-3 bg-white">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-sm font-medium mb-1.5">First Name</label>
              <Input
                value={secondaryParentFirstName}
                onChange={e => {
                  const val = e.target.value.replace(/[^a-zA-Z\s]/g, '');
                  setSecondaryParentFirstName(val);
                  if (inviteFormErrors.secondaryParentFirstName)
                    setInviteFormErrors(prev => ({ ...prev, secondaryParentFirstName: '' }));
                  if (!val.trim() && !secondaryParentLastName.trim() && !secondaryParentPhoneNumber.trim())
                    setInviteFormErrors(prev => ({ ...prev, secondaryParentEmail: '' }));
                }}
                placeholder="Enter first name"
                className={inviteFormErrors.secondaryParentFirstName ? 'border-red-500' : ''}
              />
              {inviteFormErrors.secondaryParentFirstName && (
                <p className="text-xs text-red-600 mt-1">{inviteFormErrors.secondaryParentFirstName}</p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5">Last Name</label>
              <Input
                value={secondaryParentLastName}
                onChange={e => {
                  const val = e.target.value.replace(/[^a-zA-Z\s]/g, '');
                  setSecondaryParentLastName(val);
                  if (inviteFormErrors.secondaryParentLastName)
                    setInviteFormErrors(prev => ({ ...prev, secondaryParentLastName: '' }));
                  if (!val.trim() && !secondaryParentFirstName.trim() && !secondaryParentPhoneNumber.trim())
                    setInviteFormErrors(prev => ({ ...prev, secondaryParentEmail: '' }));
                }}
                placeholder="Enter last name"
                className={inviteFormErrors.secondaryParentLastName ? 'border-red-500' : ''}
              />
              {inviteFormErrors.secondaryParentLastName && (
                <p className="text-xs text-red-600 mt-1">{inviteFormErrors.secondaryParentLastName}</p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5">Relation Type</label>
              <Select value={secondaryRelationType} onValueChange={setSecondaryRelationType}>
                <SelectTrigger>
                  <SelectValue placeholder="Select relation" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="father">Father</SelectItem>
                  <SelectItem value="mother">Mother</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <ValidatedEmailInput
              value={secondaryParentEmail}
              onChange={setSecondaryParentEmail}
              errors={inviteFormErrors}
              errorKey="secondaryParentEmail"
              setErrors={setInviteFormErrors}
              isDialogClosing={isDialogClosing}
              required={false}
              skipRequiredCheck={() =>
                !(secondaryParentFirstName.trim() || secondaryParentLastName.trim() || secondaryParentPhoneNumber.trim())
              }
            />
            <div>
              <label className="block text-sm font-medium mb-1.5">Phone Number (Optional)</label>
              <PhoneInput
                value={secondaryParentPhoneNumber}
                onChange={val => {
                  setSecondaryParentPhoneNumber(val);
                  if (!val.trim() && !secondaryParentFirstName.trim() && !secondaryParentLastName.trim())
                    setInviteFormErrors(prev => ({ ...prev, secondaryParentEmail: '' }));
                  if (inviteFormErrors.secondaryParentPhoneNumber)
                    setInviteFormErrors(prev => ({ ...prev, secondaryParentPhoneNumber: '' }));
                }}
                onBlur={() => {
                  if (!validatePhoneNumber(secondaryParentPhoneNumber)) {
                    setInviteFormErrors(prev => ({ ...prev, secondaryParentPhoneNumber: 'Please enter a valid phone number' }));
                  }
                }}
                error={!!inviteFormErrors.secondaryParentPhoneNumber}
              />
              {inviteFormErrors.secondaryParentPhoneNumber && <p className="text-xs text-red-600 mt-1">{inviteFormErrors.secondaryParentPhoneNumber}</p>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
