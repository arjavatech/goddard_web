import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { impersonateUser } from '../services/api/auth';
import { IMPERSONATION_TOKEN_KEY, IMPERSONATION_TAPTIME_EMP_KEY, clearImpersonationTapTimeEmpId, IMPERSONATION_TAPTIME_TOKEN_KEY, clearImpersonationTapTimeToken } from '../services/auth/session';
import { useUserContext } from './UserContext';

const IMPERSONATION_META_KEY = 'sa_impersonation_meta';

interface ImpersonationMeta {
  targetName: string;
  targetRole: string;
  targetSchoolSubdomain: string;
  saReturnPath: string;
}

interface ImpersonationContextValue {
  isImpersonating: boolean;
  isLoading: boolean;
  targetName: string;
  targetRole: string;
  targetSchoolSubdomain: string;
  startImpersonation: (userId: string, displayName: string, role: string, schoolSubdomain: string) => Promise<void>;
  exitImpersonation: () => void;
}

const ImpersonationContext = createContext<ImpersonationContextValue | undefined>(undefined);

export function ImpersonationProvider({ children }: { children: React.ReactNode }) {
  const { refreshUserData, schoolSubdomain } = useUserContext();
  const navigate = useNavigate();
  const location = useLocation();

  const readMeta = (): ImpersonationMeta | null => {
    try {
      const raw = sessionStorage.getItem(IMPERSONATION_META_KEY);
      return raw ? (JSON.parse(raw) as ImpersonationMeta) : null;
    } catch (_e) {
      return null;
    }
  };

  const [meta, setMeta] = useState<ImpersonationMeta | null>(() => readMeta());
  const [isLoading, setIsLoading] = useState(false);
  // Tracks the path we navigated to so we can clear isLoading only after the
  // router has actually arrived there (avoids clearing before navigate fires).
  const pendingTargetPath = useRef<string | null>(null);

  // Sync state from sessionStorage on page refresh
  useEffect(() => {
    const stored = readMeta();
    if (stored) setMeta(stored);
  }, []);

  // Clear isLoading once the router has navigated into the target school's context.
  // We use a prefix check rather than exact-path match because the impersonated user
  // may be immediately redirected (e.g. to an offer-letter page) before reaching the
  // originally requested path, which would otherwise leave isLoading true forever.
  useEffect(() => {
    if (!pendingTargetPath.current) return;
    const targetSchoolPrefix = '/' + pendingTargetPath.current.split('/')[1] + '/';
    if (location.pathname.startsWith(targetSchoolPrefix)) {
      pendingTargetPath.current = null;
      setIsLoading(false);
    }
  }, [location.pathname]);

  const startImpersonation = useCallback(async (
    userId: string,
    displayName: string,
    role: string,
    targetSchoolSubdomain: string,
  ) => {
    // Capture SA's return path BEFORE impersonation changes the user context
    const saReturnPath = schoolSubdomain ? `/${schoolSubdomain}/admin` : '/superadmin-arjava';

    setIsLoading(true);
    try {
      const result = await impersonateUser(userId);
      const newMeta: ImpersonationMeta = {
        targetName: displayName,
        targetRole: role,
        targetSchoolSubdomain,
        saReturnPath,
      };

      sessionStorage.setItem(IMPERSONATION_TOKEN_KEY, result.token);
      sessionStorage.setItem(IMPERSONATION_META_KEY, JSON.stringify(newMeta));
      if (result.taptime_employee_id) {
        sessionStorage.setItem(IMPERSONATION_TAPTIME_EMP_KEY, result.taptime_employee_id);
      } else {
        clearImpersonationTapTimeEmpId();
      }
      if (result.taptime_token) {
        sessionStorage.setItem(IMPERSONATION_TAPTIME_TOKEN_KEY, result.taptime_token);
      } else {
        clearImpersonationTapTimeToken();
      }

      await refreshUserData();
      // Set meta AFTER refresh so banner only appears on the target screen, not the current one
      setMeta(newMeta);

      const roleLower = role.toLowerCase();
      let targetPath: string;
      if (roleLower === 'parent') {
        targetPath = `/${targetSchoolSubdomain}/dashboard`;
      } else if (roleLower === 'teacher') {
        targetPath = `/${targetSchoolSubdomain}/teacher/dashboard`;
      } else if (roleLower === 'vendor') {
        targetPath = `/${targetSchoolSubdomain}/vendor/dashboard`;
      } else {
        targetPath = `/${targetSchoolSubdomain}/admin`;
      }

      // Set the pending path BEFORE navigate so the useEffect can detect arrival.
      // isLoading stays true until the router commits this path — prevents the
      // SubdomainGuard from firing its role-based redirects on the old path.
      pendingTargetPath.current = targetPath;
      navigate(targetPath);
    } catch (err) {
      // On failure clear immediately (navigate was never called).
      pendingTargetPath.current = null;
      setIsLoading(false);
      throw err;
    }
  }, [refreshUserData, navigate, schoolSubdomain]);

  const exitImpersonation = useCallback(() => {
    const returnPath = meta?.saReturnPath ?? '/superadmin-arjava';
    setIsLoading(true);
    sessionStorage.removeItem(IMPERSONATION_TOKEN_KEY);
    sessionStorage.removeItem(IMPERSONATION_META_KEY);
    clearImpersonationTapTimeEmpId();
    clearImpersonationTapTimeToken();
    setMeta(null);
    void refreshUserData().then(() => {
      navigate(returnPath);
    }).finally(() => {
      setIsLoading(false);
    });
  }, [refreshUserData, navigate, meta]);

  const value: ImpersonationContextValue = {
    isImpersonating: meta !== null,
    isLoading,
    targetName: meta?.targetName ?? '',
    targetRole: meta?.targetRole ?? '',
    targetSchoolSubdomain: meta?.targetSchoolSubdomain ?? '',
    startImpersonation,
    exitImpersonation,
  };

  return (
    <ImpersonationContext.Provider value={value}>
      {children}
    </ImpersonationContext.Provider>
  );
}

export function useImpersonation(): ImpersonationContextValue {
  const ctx = useContext(ImpersonationContext);
  if (!ctx) throw new Error('useImpersonation must be used within ImpersonationProvider');
  return ctx;
}
