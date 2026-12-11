import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { impersonateUser } from '../services/api/auth';
import { IMPERSONATION_TOKEN_KEY } from '../services/auth/session';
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

  const readMeta = (): ImpersonationMeta | null => {
    try {
      const raw = sessionStorage.getItem(IMPERSONATION_META_KEY);
      return raw ? (JSON.parse(raw) as ImpersonationMeta) : null;
    } catch {
      return null;
    }
  };

  const [meta, setMeta] = useState<ImpersonationMeta | null>(() => readMeta());
  const [isLoading, setIsLoading] = useState(false);

  // Sync state from sessionStorage on page refresh
  useEffect(() => {
    const stored = readMeta();
    if (stored) setMeta(stored);
  }, []);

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

      await refreshUserData();
      // Set meta AFTER refresh so banner only appears on the target screen, not the current one
      setMeta(newMeta);

      const roleLower = role.toLowerCase();
      if (roleLower === 'parent') {
        navigate(`/${targetSchoolSubdomain}/dashboard`);
      } else if (roleLower === 'teacher' || roleLower === 'employee') {
        navigate(`/${targetSchoolSubdomain}/employee/dashboard`);
      } else if (roleLower === 'vendor') {
        navigate(`/${targetSchoolSubdomain}/vendor/dashboard`);
      } else {
        navigate(`/${targetSchoolSubdomain}/admin`);
      }
    } finally {
      setIsLoading(false);
    }
  }, [refreshUserData, navigate, schoolSubdomain]);

  const exitImpersonation = useCallback(() => {
    const returnPath = meta?.saReturnPath ?? '/superadmin-arjava';
    setIsLoading(true);
    sessionStorage.removeItem(IMPERSONATION_TOKEN_KEY);
    sessionStorage.removeItem(IMPERSONATION_META_KEY);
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
