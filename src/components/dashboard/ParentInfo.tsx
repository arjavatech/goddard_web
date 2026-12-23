import React from 'react';
import { Card, CardContent } from '../ui/card';
import { User, Mail, Phone, MapPin, Users, UserPlus } from 'lucide-react';

interface ParentInfoProps {
  parentData: {
    firstName?: string;
    lastName?: string;
    email: string;
    parentType?: string;
    phoneNumber?: string | null;
    address?: string | null;
    relationType?: string | null;
    additional_first_name?: string;
    additional_last_name?: string;
    additional_email?: string;
    otherParent?: {
      firstName?: string;
      lastName?: string;
      email?: string;
      parentType?: string;
    } | null;
  } | null;
}

function getInitials(name: string) {
  return name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
}

function DetailItem({ icon, value }: { icon: React.ReactNode; value: string }) {
  return (
    <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
      <span className="text-slate-400 flex-shrink-0">{icon}</span>
      <span className="truncate">{value}</span>
    </div>
  );
}

export function ParentInfo({ parentData }: ParentInfoProps) {
  if (!parentData) return null;

  const primaryName = `${parentData.firstName || ''} ${parentData.lastName || ''}`.trim() || 'Parent';
  const primaryInitials = getInitials(primaryName);

  const additionalName = parentData.additional_first_name
    ? `${parentData.additional_first_name || ''} ${parentData.additional_last_name || ''}`.trim()
    : null;
  const additionalInitials = additionalName ? getInitials(additionalName) : '';

  const hasExtra = !!(parentData.phoneNumber || parentData.address || parentData.relationType);
  const hasSecondary = !!(additionalName && parentData.additional_email);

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

          {/* Primary parent — avatar + name + email */}
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-[#003c77] text-white flex items-center justify-center font-bold text-sm flex-shrink-0">
              {primaryInitials || <User className="w-4 h-4" />}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-800">{primaryName}</p>
              <div className="flex items-center gap-1 mt-0.5">
                <Mail className="w-3 h-3 text-slate-400 flex-shrink-0" />
                <a href={`mailto:${parentData.email}`} className="text-[11px] text-slate-500 hover:text-[#1a6fc4] truncate transition-colors">
                  {parentData.email}
                </a>
              </div>
            </div>
          </div>

          {/* Vertical divider */}
          {hasExtra && <div className="hidden sm:block w-px h-8 bg-slate-100 flex-shrink-0" />}

          {/* Detail fields */}
          {hasExtra && (
            <div className="flex flex-wrap gap-x-4 gap-y-1 items-center">
              {parentData.relationType && (
                <DetailItem
                  icon={<Users className="w-3 h-3" />}
                  value={parentData.relationType.charAt(0) + parentData.relationType.slice(1).toLowerCase()}
                />
              )}
              {parentData.phoneNumber && (
                <DetailItem icon={<Phone className="w-3 h-3" />} value={parentData.phoneNumber} />
              )}
              {parentData.address && (
                <DetailItem icon={<MapPin className="w-3 h-3" />} value={parentData.address} />
              )}
            </div>
          )}

          {/* Secondary parent — push to right */}
          {hasSecondary && (
            <>
              <div className="hidden sm:block w-px h-8 bg-slate-100 flex-shrink-0 sm:ml-auto" />
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center font-bold text-sm flex-shrink-0">
                  {additionalInitials || <UserPlus className="w-4 h-4" />}
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-0.5">Secondary</p>
                  <p className="text-xs font-semibold text-slate-800">{additionalName}</p>
                  <div className="flex items-center gap-1 mt-0.5">
                    <Mail className="w-3 h-3 text-slate-400 flex-shrink-0" />
                    <a href={`mailto:${parentData.additional_email}`} className="text-[11px] text-slate-500 hover:text-[#1a6fc4] truncate transition-colors">
                      {parentData.additional_email}
                    </a>
                  </div>
                </div>
              </div>
            </>
          )}

        </div>
      </CardContent>
    </Card>
  );
}
