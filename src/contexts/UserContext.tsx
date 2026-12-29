import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { fetchUserContext, type SchoolFeatures, type UserContext as UserData } from '../services/api/user';
import { useAuth } from '../services/auth/useAuth';
import { clearSession } from '../services/auth/session';

const disabledSchoolFeatures: SchoolFeatures = {
  parentManagementEnabled: false,
  employeeManagementEnabled: false,
  expenseManagementEnabled: false,
  taptimeEnabled: false,
  conferenceEnabled: false,
  surveyEnabled: false,
  driveEnabled: false,
  offerLetterEnabled: false,
  vendorManagementEnabled: false,
  taskManagementEnabled: false,
  calendarEnabled: false,
};

interface UserContextValue {
  userData: UserData | null;
  schoolName: string;
  schoolSubdomain: string;
  schoolPhone: string;
  schoolEmail: string;
  schoolAddress: string;
  schoolWebsiteUrl: string;
  loading: boolean;
  error: string | null;
  refreshUserData: () => Promise<void>;
  seedUserData: (data: UserData) => void;
  isReady: boolean;
  schoolFeatures: SchoolFeatures;
  adminPermissions: string[];
}

const UserContext = createContext<UserContextValue | undefined>(undefined);

function getSchoolSlug(name: string): string {
  if (!name) return 'goddard';
  let cleanName = name.toLowerCase();
  
  if (cleanName.includes('goddard school -')) {
    cleanName = cleanName.split('goddard school -')[1]?.trim() || cleanName;
  } else if (cleanName.includes('goddard schools,')) {
    cleanName = cleanName.split('goddard schools,')[1]?.trim() || cleanName;
  } else if (cleanName.includes('goddard school')) {
    cleanName = cleanName.replace('goddard school', '').trim();
  } else if (cleanName.includes('goddard')) {
    cleanName = cleanName.replace('goddard', '').trim();
  }
  
  return cleanName
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
}

function isTerminalSessionError(error: unknown): boolean {
  const status = (error as { status?: number } | undefined)?.status;
  const message = error instanceof Error ? error.message : String(error ?? '');
  return (status === 401 || status === 403) && /session_not_found|invalid jwt|jwt.*expired/i.test(message);
}

export function UserProvider({ children }: { children: React.ReactNode }) {
  const [userData, setUserData] = useState<UserData | null>(null);
  const [schoolName, setSchoolName] = useState('The Goddard School');
  const [schoolSubdomain, setSchoolSubdomain] = useState('goddard');
  const [schoolPhone, setSchoolPhone] = useState('');
  const [schoolEmail, setSchoolEmail] = useState('');
  const [schoolAddress, setSchoolAddress] = useState('');
  const [schoolWebsiteUrl, setSchoolWebsiteUrl] = useState('https://goddardschool.com');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [profileGeneration, setProfileGeneration] = useState<number | null>(null);
  const [schoolFeatures, setSchoolFeatures] = useState<SchoolFeatures>(disabledSchoolFeatures);
  const activeRequestRef = useRef<{ key: string; promise: Promise<void> } | null>(null);
  const { user, isAuthenticated, authGeneration } = useAuth();

  const resetUserContext = () => {
    activeRequestRef.current = null;
    setUserData(null);
    setSchoolName('The Goddard School');
    setSchoolSubdomain('goddard');
    setSchoolPhone('');
    setSchoolEmail('');
    setSchoolAddress('');
    setSchoolWebsiteUrl('https://goddardschool.com');
    setError(null);
    setLoading(false);
    setIsReady(true);
    setProfileGeneration(null);
    setSchoolFeatures(disabledSchoolFeatures);
  };

  // Apply a fetched profile to context state. Shared by the normal loader and by
  // seedUserData() so a caller that already has /users/me data doesn't re-fetch.
  const applyUserData = (data: UserData) => {
    setUserData(data);
    setSchoolFeatures(data.schoolData?.features ?? disabledSchoolFeatures);
    if (data.schoolData?.name) {
      setSchoolName(data.schoolData.name);
    }
    if (data.schoolData?.subdomain) {
      setSchoolSubdomain(data.schoolData.subdomain);
    } else if (data.schoolData?.name) {
      setSchoolSubdomain(getSchoolSlug(data.schoolData.name));
    }
    if (data.schoolData?.settings?.contact_no) setSchoolPhone(data.schoolData.settings.contact_no);
    if (data.schoolData?.settings?.mail) setSchoolEmail(data.schoolData.settings.mail);
    if (data.schoolData?.settings?.address) setSchoolAddress(data.schoolData.settings.address);
    if (data.schoolData?.settings?.website_url) setSchoolWebsiteUrl(data.schoolData.settings.website_url);
    setProfileGeneration(authGeneration);
  };

  // Populate the context from a profile the caller already fetched (e.g. Login's
  // navigateAfterAuth) — avoids a redundant second /users/me on the destination page.
  const seedUserData = (data: UserData) => {
    // Apply the data first, which sets profileGeneration = authGeneration
    applyUserData(data);
    setError(null);
    setLoading(false);
    setIsReady(true);
    
    // Stamp the ref with the current generation key so that future loadUserData() calls
    // will recognize this request is already satisfied. This must happen AFTER applyUserData()
    // so the key matches the profileGeneration that was just set.
    if (user?.id != null) {
      activeRequestRef.current = { key: `${user.id}:${authGeneration}`, promise: Promise.resolve() };
    } else {
      activeRequestRef.current = null;
    }
  };

  const loadUserData = (force = false, retries = 3, delay = 500): Promise<void> => {
    // Public auth pages don't have a profile to load. A lingering invite/magic-link
    // Supabase session would otherwise trigger a repeated /users/me → 403 retry loop.
    // After a real login, Login.tsx calls refreshUserData() once it has navigated to a
    // real route (this provider lives outside the Router, so it can't react to the
    // route change itself).
    const onAuthPage = typeof window !== 'undefined' &&
      (window.location.pathname === '/login' || window.location.pathname === '/set-password');
    if (onAuthPage) {
      resetUserContext();
      return Promise.resolve();
    }

    if (!isAuthenticated || !user) {
      resetUserContext();
      return Promise.resolve();
    }

    if (sessionStorage.getItem('first_login_reset_pending') === 'true') {
      resetUserContext();
      setLoading(false);
      setIsReady(true);
      return Promise.resolve();
    }

    const requestKey = `${user.id}:${authGeneration}`;
    if (!force && activeRequestRef.current?.key === requestKey) {
      return activeRequestRef.current.promise;
    }

    // If the user already has data loaded, this is a background refresh (e.g. token
    // refresh, BFCache restore). Keep existing state visible — don't flash a spinner.
    const isBackgroundRefresh = !!userData;

    const request = (async () => {
      if (!isBackgroundRefresh) {
        setIsReady(false);
        setLoading(true);
        setProfileGeneration(null);
      }
      setError(null);

      try {
        for (let attempt = 1; attempt <= retries; attempt++) {
          try {
            const data = await fetchUserContext();
            if (activeRequestRef.current?.key !== requestKey) return;

            applyUserData(data);

            return;
          } catch (err) {
            console.warn(`Attempt ${attempt} to fetch user context failed:`, err);
            if (isTerminalSessionError(err)) {
              // A Supabase JWT whose session was revoked/deleted cannot be
              // refreshed by retrying the same request. Remove it locally and
              // send the user through the normal sign-in flow.
              if (activeRequestRef.current?.key === requestKey) {
                setUserData(null);
                setError('Your session has expired. Please sign in again.');
              }
              void clearSession();
              return;
            }
            if (attempt === retries) {
              if (activeRequestRef.current?.key !== requestKey) return;

              console.error('Failed to fetch user context after all retries:', err);
              const errorMessage = err instanceof Error ? err.message : 'Failed to load user data';
              const status = (err as any)?.status;

              if (status === 401 || status === 403) {
                setUserData(null);
              }

              setError(errorMessage);
            } else {
              await new Promise(resolve => setTimeout(resolve, delay));
            }
          }
        }
      } finally {
        if (activeRequestRef.current?.key === requestKey) {
          setLoading(false);
          setIsReady(true);
          activeRequestRef.current = null;
        }
      }
    })();

    activeRequestRef.current = { key: requestKey, promise: request };
    return request;
  };

  useEffect(() => {
    // If seedUserData() already provided data for this generation, don't reload
    if (profileGeneration === authGeneration && userData) {
      return;
    }
    
    // If we have valid userData from seedUserData() and haven't switched users,
    // update profileGeneration to match current authGeneration to prevent visibleUserData
    // from becoming null during OAuth's authGeneration increment.
    if (userData && user?.id && activeRequestRef.current?.key) {
      const refUserId = activeRequestRef.current.key.split(':')[0];
      if (refUserId === user.id && profileGeneration !== authGeneration) {
        // Same user, same session, but generation mismatch (likely OAuth transition).
        // Update profileGeneration to current authGeneration so visibleUserData stays available.
        setProfileGeneration(authGeneration);
        return;
      }
    }

    // Background refresh (tab-switch / token-refresh): data already loaded for this user,
    // so immediately align profileGeneration so visibleUserData stays non-null during the
    // round-trip. loadUserData() below will refresh silently (no isReady=false).
    if (userData && user?.id && profileGeneration !== null && profileGeneration !== authGeneration) {
      setProfileGeneration(authGeneration);
      // Fall through — loadUserData() starts the background fetch
    }

    loadUserData();
  }, [isAuthenticated, user?.id, authGeneration, profileGeneration, userData]);

  const profileIsCurrent = isAuthenticated && profileGeneration === authGeneration;
  const visibleUserData = profileIsCurrent ? userData : null;
  const visibleSchoolName = profileIsCurrent ? schoolName : 'The Goddard School';
  const visibleSchoolSubdomain = profileIsCurrent ? schoolSubdomain : 'goddard';
  const visibleSchoolPhone = profileIsCurrent ? schoolPhone : '';
  const visibleSchoolEmail = profileIsCurrent ? schoolEmail : '';
  const visibleSchoolAddress = profileIsCurrent ? schoolAddress : '';
  const visibleSchoolWebsiteUrl = profileIsCurrent ? schoolWebsiteUrl : 'https://goddardschool.com';

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const contextValue = useMemo(() => ({
    userData: visibleUserData,
    schoolName: visibleSchoolName,
    schoolSubdomain: visibleSchoolSubdomain,
    schoolPhone: visibleSchoolPhone,
    schoolEmail: visibleSchoolEmail,
    schoolAddress: visibleSchoolAddress,
    schoolWebsiteUrl: visibleSchoolWebsiteUrl,
    loading,
    error,
    refreshUserData: () => loadUserData(true),
    seedUserData,
    isReady,
    schoolFeatures,
    adminPermissions: visibleUserData?.adminPermissions ?? [],
  }), [visibleUserData, visibleSchoolName, visibleSchoolSubdomain, visibleSchoolPhone,
       visibleSchoolEmail, visibleSchoolAddress, visibleSchoolWebsiteUrl,
       loading, error, seedUserData, isReady, schoolFeatures]);

  return (
    <UserContext.Provider value={contextValue}>
      {children}
    </UserContext.Provider>
  );
}

export function useUserContext() {
  const context = useContext(UserContext);
  if (context === undefined) {
    throw new Error('useUserContext must be used within a UserProvider');
  }
  return context;
}

export function useUserData() {
  const { userData, loading } = useUserContext();
  return { userData, loading };
}
