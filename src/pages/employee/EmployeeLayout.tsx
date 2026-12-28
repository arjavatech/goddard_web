import React, { ReactNode, useState, useEffect, useRef } from 'react';
import {
  BarChart2, CheckSquare, FileText, Home, LogOut, Menu, X, ShoppingBag, UserCog, Clock, ClipboardList, CalendarDays
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../services/auth/useAuth';
import { useUserContext } from '../../contexts/UserContext';
import { useNavCounts } from '../../contexts/NavCountsContext';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '../../components/ui/dialog';
import { Button } from '../../components/ui/button';
import { AsyncButton } from '../../components/ui/async-button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from '../../components/ui/dropdown-menu';
import { NotificationBell } from '../../components/notifications/NotificationBell';
import { Loading } from '../../components/ui/loading';
import { cn } from '../../lib/utils';
import { useImpersonation } from '../../contexts/ImpersonationContext';
import { Footer } from '../../components/layout/Footer';
import { EmployeeService } from '../../services/api/employee';

interface EmployeeLayoutProps { children: ReactNode; }

const OFFER_PENDING_STATUSES = ['pending_offer', 'draft', 'offer_sent', 'viewed', 'employee_signed', 'offer_accepted', 'offer_rejected'];
const OFFER_TERMINAL_STATUSES = ['rejected'];

export function EmployeeLayout({ children }: EmployeeLayoutProps) {
  const activeNavRef = useRef<HTMLAnchorElement>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [employeeOfferStatus, setEmployeeOfferStatus] = useState<string | null | undefined>(undefined);
  const [isEmployeeActive, setIsEmployeeActive] = useState<boolean | undefined>(undefined);

  const location = useLocation();
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const { userData, schoolName, schoolSubdomain, schoolFeatures, isReady } = useUserContext();
  const { isImpersonating } = useImpersonation();
  const { formsPending, surveysPending } = useNavCounts();

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      localStorage.clear();
      sessionStorage.setItem('explicit_logout', 'true');
      await signOut();
      navigate('/', { replace: true });
    } catch (err) {
      console.error('Logout error:', err);
    } finally {
      setIsLoggingOut(false);
      setShowLogoutModal(false);
    }
  };

  useEffect(() => {
    document.body.style.overflow = isSidebarOpen ? 'hidden' : 'unset';
    return () => { document.body.style.overflow = 'unset'; };
  }, [isSidebarOpen]);

  useEffect(() => {
    activeNavRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [location.pathname]);

  useEffect(() => {
    if (!isReady || !userData?.schoolId) return;
    EmployeeService.fetchCurrentEmployee(userData.schoolId)
      .then(emp => {
        setEmployeeOfferStatus(emp.offerStatus ?? null);
        setIsEmployeeActive(emp.status === 'active');
      })
      .catch(() => {
        setEmployeeOfferStatus(null);
        setIsEmployeeActive(true);
      });
  }, [isReady, userData?.schoolId]);

  const currentPath = location.pathname.replace(/^\/[^/]+(?=\/employee|\/teacher|\/profile)/, '');

  const schoolPrefix = `/${schoolSubdomain || 'goddard'}`;

  const isOfferPending = employeeOfferStatus != null && OFFER_PENDING_STATUSES.includes(employeeOfferStatus) && isEmployeeActive !== true;

  useEffect(() => {
    if (employeeOfferStatus === undefined) return;
    if (!isOfferPending) return;
    if (currentPath === '/teacher/offer-letter') return;
    navigate(`${schoolPrefix}/teacher/offer-letter`, { replace: true });
  }, [employeeOfferStatus, isOfferPending, currentPath, schoolPrefix, navigate]);

  const isNavItemActive = (normalizedItemPath: string) => {
    if (normalizedItemPath === '/teacher/dashboard') return currentPath === '/teacher/dashboard';
    if (normalizedItemPath === '/teacher/requests') return currentPath === '/teacher/requests';
    return currentPath === normalizedItemPath || currentPath.startsWith(normalizedItemPath + '/');
  };

  // Show Offer Letter tab whenever the feature is enabled, regardless of whether an offer letter exists yet
  const hasOfferStatus = schoolFeatures.offerLetterEnabled === true;

  const offerOnlyItems: Array<{ icon: React.ReactNode; label: string; path: string; badge?: number }> = [
    { icon: <FileText className="w-[18px] h-[18px]" />, label: 'Offer Letter', path: `${schoolPrefix}/teacher/offer-letter` },
  ];

  const fullItems = [
    { icon: <Home className="w-[18px] h-[18px]" />, label: 'Dashboard', path: `${schoolPrefix}/teacher/dashboard`, badge: formsPending },
    ...(schoolFeatures.surveyEnabled ? [{ icon: <ClipboardList className="w-[18px] h-[18px]" />, label: 'Surveys', path: `${schoolPrefix}/teacher/surveys`, badge: surveysPending }] : []),
    ...(schoolFeatures.expenseManagementEnabled ? [{ icon: <ShoppingBag className="w-[18px] h-[18px]" />, label: 'Requests', path: `${schoolPrefix}/teacher/requests` }] : []),
    ...(schoolFeatures.taskManagementEnabled ? [{ icon: <CheckSquare className="w-[18px] h-[18px]" />, label: 'My Tasks', path: `${schoolPrefix}/teacher/my-tasks` }] : []),
    ...(schoolFeatures.taptimeEnabled
      ? [
        { icon: <Clock className="w-[18px] h-[18px]" />, label: 'Attendance', path: `${schoolPrefix}/teacher/attendance` },
        { icon: <BarChart2 className="w-[18px] h-[18px]" />, label: 'Weekly Report', path: `${schoolPrefix}/teacher/weekly-report` },
      ]
      : []),
    ...(hasOfferStatus ? [{ icon: <FileText className="w-[18px] h-[18px]" />, label: 'Offer Letter', path: `${schoolPrefix}/teacher/offer-letter` }] : []),
    { icon: <UserCog className="w-[18px] h-[18px]" />, label: 'Profile', path: `${schoolPrefix}/teacher/profile` },
  ];

  const navGroups = [
    {
      label: 'Workspace',
      items: isOfferPending ? offerOnlyItems : fullItems,
    }
  ];

  const initials = userData?.firstName && userData?.lastName
    ? `${userData.firstName[0]}${userData.lastName[0]}`.toUpperCase() : 'EMP';

  if (!isReady || employeeOfferStatus === undefined) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loading size="md" message="Loading portal…" />
      </div>
    );
  }

  // Inactive guard: account deactivated (no offer flow) or terminal offer rejection
  const isDeactivated =
    isEmployeeActive === false &&
    (employeeOfferStatus == null || OFFER_TERMINAL_STATUSES.includes(employeeOfferStatus ?? ''));

  if (isDeactivated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <div className="max-w-sm w-full text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center mx-auto">
            <span className="text-3xl">🔒</span>
          </div>
          <h2 className="text-lg font-bold text-slate-900">Account Deactivated</h2>
          <p className="text-sm text-slate-500">
            {employeeOfferStatus != null
              ? 'This offer has been declined or rejected. Please contact your school administrator.'
              : 'Your account has been deactivated. Please contact your school administrator.'}
          </p>
          <button
            onClick={() => { signOut(); navigate('/'); }}
            className="text-xs text-slate-400 hover:text-slate-600 underline"
          >
            Sign out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F9FC] flex flex-col font-sans">
      {/* Mobile overlay */}
      {isSidebarOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px] z-40 lg:hidden" onClick={() => setIsSidebarOpen(false)} />
      )}

      <div className="flex flex-1 min-h-screen">
        {/* ── Sidebar — sticky, scrolls up with footer ── */}
        {/* Mobile drawer (fixed overlay) */}
        <aside
          style={{ top: 'var(--banner-h, 0px)', height: 'calc(100% - var(--banner-h, 0px))' }}
          className={cn(
            'fixed left-0 w-64 flex flex-col z-50 transition-transform duration-300 ease-in-out lg:hidden',
            'bg-white border-r border-slate-100 shadow-2xl',
            isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
          )}>
          {/* Logo area */}
          <div className="h-16 px-5 flex items-center justify-between border-b border-slate-100 flex-shrink-0">
            <img
              src="/gs_logo_lynnwood.png"
              alt="The Goddard School"
              className="h-9 w-auto object-contain max-w-[150px]"
            />
            <button onClick={() => setIsSidebarOpen(false)} className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-all">
              <X className="w-4 h-4" />
            </button>
          </div>
          <nav className="flex-1 px-3 overflow-y-auto scrollbar-thin pt-4 pb-2">
            {navGroups.map((group, gi) => (
              <div key={gi} className={gi > 0 ? 'mt-5' : ''}>
                <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500/70 px-3 mb-1.5">{group.label}</p>
                <div className="space-y-0.5">
                  {group.items.map((item, i) => {
                    const normalizedItemPath = item.path.replace(/^\/[^/]+(?=\/employee|\/teacher|\/profile)/, '');
                    const isActive = isNavItemActive(normalizedItemPath);
                    return (
                      <Link key={i} to={item.path} onClick={() => setIsSidebarOpen(false)}
                        ref={isActive ? activeNavRef : undefined}
                        className={cn(
                          'relative flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 group',
                          isActive ? 'bg-[#EFF5FB] text-[#0F2D52] shadow-xs' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                        )}
                      >
                        {isActive && <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-[#1a6fc4] rounded-r-full" />}
                        <span className={cn('flex-shrink-0 transition-colors', isActive ? 'text-[#1a6fc4]' : 'text-slate-400 group-hover:text-slate-700')}>{item.icon}</span>
                        <span className={cn('text-sm truncate', isActive ? 'font-semibold text-slate-900' : 'font-medium text-slate-600 group-hover:text-slate-900')}>{item.label}</span>
                        {!!item.badge && item.badge > 0 && (
                          <span className="ml-auto flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white leading-none">
                            {item.badge > 99 ? '99+' : item.badge}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          {/* ── Mobile sidebar footer: User + Logout ── */}
          <div className="flex-shrink-0 border-t border-slate-100 px-4 py-3.5">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#1a6fc4] to-[#0F2D52] text-white flex items-center justify-center font-bold text-xs flex-shrink-0 ring-1 ring-[#0F2D52]/10 shadow-sm">
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold text-slate-900 leading-tight truncate">{userData?.firstName} {userData?.lastName}</p>
              </div>
              <button
                onClick={() => { setIsSidebarOpen(false); setShowLogoutModal(true); }}
                title="Sign out"
                className="flex-shrink-0 p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 transition-all duration-200"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </aside>

        {/* Desktop sidebar — fixed position */}
        <aside style={{ top: 'var(--banner-h, 0px)', height: 'calc(100vh - var(--banner-h, 0px))' }} className="hidden lg:flex flex-col w-60 flex-shrink-0 fixed left-0 bg-[#0F2D52] border-r border-[#1a3a60] z-30">
          {/* Logo area */}
          <div className="h-20 px-5 flex items-center border-b border-[#1a3a60] flex-shrink-0 bg-[#0F2D52]">
            <img
              src="/gs_logo_lynnwood.png"
              alt="The Goddard School"
              className="h-12 w-auto object-contain brightness-0 invert opacity-95 max-w-[170px]"
            />
          </div>
          <nav className="flex-1 px-3 overflow-y-auto scrollbar-thin pt-4">
            {navGroups.map((group, gi) => (
              <div key={gi} className={gi > 0 ? 'mt-4' : ''}>
                <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500/70 px-3 mb-1.5">{group.label}</p>
                <div className="space-y-0.5">
                  {group.items.map((item, i) => {
                    const normalizedItemPath = item.path.replace(/^\/[^/]+(?=\/employee|\/teacher|\/profile)/, '');
                    const isActive = isNavItemActive(normalizedItemPath);
                    return (
                      <Link key={i} to={item.path}
                        ref={isActive ? activeNavRef : undefined}
                        className={cn(
                          'relative flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-250 ease-in-out group',
                          isActive ? 'bg-white/10 text-white shadow-sm' : 'text-slate-400 hover:text-white hover:bg-white/8'
                        )}
                      >
                        {isActive && <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-[#1a6fc4] rounded-r-full" />}
                        <span className={cn('flex-shrink-0 transition-colors', isActive ? 'text-blue-400' : 'text-slate-500 group-hover:text-slate-200')}>{item.icon}</span>
                        <span className={cn('text-sm truncate', isActive ? 'font-semibold text-white' : 'font-medium group-hover:text-white')}>{item.label}</span>
                        {!!item.badge && item.badge > 0 && (
                          <span className="ml-auto flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white leading-none">
                            {item.badge > 99 ? '99+' : item.badge}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          {/* ── Desktop sidebar footer: User + Logout ── */}
          <div className="flex-shrink-0 border-t border-[#1a3a60] px-4 py-3.5">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#1a6fc4] to-[#0F2D52] text-white flex items-center justify-center font-bold text-xs flex-shrink-0 ring-1 ring-white/15 shadow-sm">
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold text-white leading-tight truncate">{userData?.firstName} {userData?.lastName}</p>
              </div>
              <button
                onClick={() => setShowLogoutModal(true)}
                title="Sign out"
                className="flex-shrink-0 p-2 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/15 transition-all duration-200"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </aside>

        {/* ── Main content ── */}
        <div className="flex-1 flex flex-col min-w-0 lg:ml-60">
          {/* Top header */}
          {userData?.role && (
            <header style={{ top: 'var(--banner-h, 0px)' }} className={cn(
              "fixed right-0 left-0 lg:left-60 z-40 h-16 px-2 lg:px-6 flex items-center border-b shadow-[0_1px_3px_rgba(15,23,42,0.06)] transition-colors duration-300",
              isSidebarOpen ? "bg-[#0F2D52] border-[#1a3a60]" : "bg-white border-slate-200"
            )}>
              {/* Left col — hamburger (mobile only), flex-1 to balance right col */}
              <div className="flex-1 flex items-center">
                <button
                  onClick={() => setIsSidebarOpen(true)}
                  className={cn(
                    "lg:hidden p-2 rounded-xl transition-all flex-shrink-0",
                    isSidebarOpen
                      ? "text-slate-200 hover:text-white hover:bg-white/10"
                      : "text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                  )}
                >
                  <Menu className="w-5 h-5" />
                </button>
              </div>

              {/* Center col — school name */}
              <div className="flex-1 flex items-center justify-center">
                <h1 className={cn(
                  "text-sm sm:text-base font-bold tracking-tight leading-none whitespace-nowrap transition-colors duration-300",
                  isSidebarOpen ? "text-white" : "text-slate-900"
                )}>
                  {schoolName || 'The Goddard School'}
                </h1>
              </div>

              {/* Right col — notification + user menu */}
              <div className="flex-1 flex items-center justify-end gap-1.5 sm:gap-2">
                <div className={cn(
                  "transition-colors flex items-center justify-center",
                  isSidebarOpen
                    ? "[&_button]:text-slate-200 hover:[&_button]:bg-white/10 hover:[&_button]:text-white"
                    : ""
                )}>
                  <NotificationBell enabled={!!userData} />
                </div>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button className={cn(
                      "flex items-center gap-2 rounded-xl px-2 py-1.5 border border-transparent transition-all duration-150 focus:outline-none",
                      isSidebarOpen
                        ? "hover:bg-white/10 hover:border-white/10"
                        : "hover:bg-slate-100 hover:border-slate-200"
                    )}>
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#0F2D52] to-[#1a6fc4] text-white flex items-center justify-center font-bold text-sm flex-shrink-0">
                        {initials}
                      </div>
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-auto min-w-[15rem] p-0 rounded-xl border border-slate-100 shadow-xl bg-white overflow-hidden">
                    <div className="px-4 py-3.5 border-b border-slate-100 bg-slate-50/60">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#0F2D52] to-[#1a6fc4] text-white flex items-center justify-center font-bold text-base shadow-sm flex-shrink-0">{initials}</div>
                        <div>
                          <p className="text-sm font-semibold text-slate-900 whitespace-nowrap">{userData?.firstName} {userData?.lastName}</p>
                          <div className="whitespace-nowrap text-xs text-slate-400">{userData?.email}</div>
                          <span className="inline-block mt-1 text-[10px] font-bold uppercase tracking-wider text-[#1a6fc4]">Employee</span>
                        </div>
                      </div>
                    </div>
                    <div className="p-2 space-y-0.5">
                      <DropdownMenuItem onClick={() => navigate(`${schoolPrefix}/teacher/dashboard`)} className="rounded-lg text-sm text-slate-700 hover:bg-slate-50 py-2 cursor-pointer gap-2">
                        <Home className="w-4 h-4 text-slate-400" /> Dashboard
                      </DropdownMenuItem>
                    </div>
                    <DropdownMenuSeparator className="bg-slate-100" />
                    <div className="p-2">
                      <button onClick={() => setShowLogoutModal(true)} className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-red-600 hover:bg-red-50 transition-colors">
                        <LogOut className="w-4 h-4" /> Sign out
                      </button>
                    </div>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </header>
          )}

          {/* Page content */}
          <main className={cn(
            'flex-1 flex flex-col min-w-0 bg-[#F7F9FC]',
            // Keep page content below the fixed app bar; `p-*` also sets top
            // padding and would otherwise cover this offset.
            userData?.role ? (isImpersonating ? '!pt-[6.5rem]' : '!pt-16') : 'pt-0',
            'p-3 sm:p-4 md:p-6'
          )}>
            {children}
          </main>
          <Footer />
        </div>
      </div>

      <Dialog open={showLogoutModal} onOpenChange={setShowLogoutModal}>
        <DialogContent className="w-[95vw] max-w-sm rounded-2xl" preventClose>
          <DialogHeader>
            <DialogTitle>Sign out?</DialogTitle>
            <DialogDescription>You'll need to sign in again to access the portal.</DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button variant="outline" onClick={() => setShowLogoutModal(false)} disabled={isLoggingOut} className="rounded-xl">Cancel</Button>
            <AsyncButton variant="destructive" onClick={handleLogout} className="rounded-xl">Sign out</AsyncButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
