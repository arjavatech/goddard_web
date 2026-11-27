import type { ReactNode } from 'react';
import { useUserContext } from '../../contexts/UserContext';
import { LEGACY_PERMISSION_MAP } from '../../constants/permissions';

export function PermissionRoute({
  permission,
  permissions,
  children,
}: {
  permission?: string;
  permissions?: string[];
  children: ReactNode;
}) {
  const { adminPermissions, userData, isReady } = useUserContext();
  if (!isReady) return null;
  const hasElevatedAccess = userData?.role?.toLowerCase() === 'superadmin' || userData?.role?.toLowerCase() === 'owner';
  if (hasElevatedAccess) return <>{children}</>;

  const checkPerm = (perm: string): boolean => {
    if (adminPermissions.includes(perm)) return true;
    const legacyGrants = LEGACY_PERMISSION_MAP[perm] ?? [];
    return legacyGrants.some(legacy => adminPermissions.includes(legacy));
  };

  const permsToCheck = permissions ?? (permission ? [permission] : []);
  if (permsToCheck.some(p => checkPerm(p))) return <>{children}</>;

  return (
    <main className="grid min-h-screen place-items-center bg-slate-50 p-6">
      <section className="max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
        <h1 className="text-xl font-bold text-slate-900">Access Restricted</h1>
        <p className="mt-2 text-sm text-slate-600">
          You don't have permission to access this feature. Contact your Super Admin to request access.
        </p>
      </section>
    </main>
  );
}
