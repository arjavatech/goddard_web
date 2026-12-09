import { useEffect } from 'react';
import { Eye, Loader2, LogOut } from 'lucide-react';
import { useImpersonation } from '../contexts/ImpersonationContext';

export function ImpersonationBanner() {
  const { isImpersonating, isLoading, targetName, targetRole, targetSchoolSubdomain, exitImpersonation } = useImpersonation();

  useEffect(() => {
    const root = document.documentElement;
    if (isImpersonating) {
      root.style.setProperty('--banner-h', '2.5rem');
    } else {
      root.style.removeProperty('--banner-h');
    }
    return () => { root.style.removeProperty('--banner-h'); };
  }, [isImpersonating]);

  if (isLoading) {
    return (
      <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm">
        <div className="flex flex-col items-center gap-4 rounded-2xl bg-white px-12 py-10 shadow-2xl ring-1 ring-slate-100">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-amber-50 ring-4 ring-amber-100">
            <Loader2 className="h-7 w-7 animate-spin text-amber-500" />
          </div>
          <div className="text-center">
            <p className="text-sm font-semibold text-slate-800">Switching view…</p>
            <p className="mt-1 text-xs text-slate-400">Setting up your session</p>
          </div>
        </div>
      </div>
    );
  }

  if (!isImpersonating) return null;

  const roleLabel = targetRole.charAt(0).toUpperCase() + targetRole.slice(1).toLowerCase();

  return (
    <div className="fixed top-0 left-0 right-0 z-[9999] flex h-10 items-center justify-between gap-4 bg-amber-500 px-4 text-sm font-medium text-amber-950 shadow-md">
      <div className="flex items-center gap-2">
        <Eye className="h-4 w-4 shrink-0" />
        <span>
          Viewing as <strong>{targetName}</strong> ({roleLabel})
          {targetSchoolSubdomain && targetSchoolSubdomain !== 'goddard' && (
            <span className="ml-1 opacity-75">· {targetSchoolSubdomain}</span>
          )}
        </span>
      </div>
      <button
        onClick={exitImpersonation}
        className="flex items-center gap-1.5 rounded-lg bg-amber-700 px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-amber-800"
      >
        <LogOut className="h-3.5 w-3.5" />
        Exit
      </button>
    </div>
  );
}
