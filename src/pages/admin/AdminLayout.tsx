import React, { ReactNode, useState, useEffect } from 'react';
import {
  Home, School, FileText, Users, LogOut, GraduationCap, Menu, X,
  Calendar, Phone, Mail, Globe, BookOpen, ChevronDown,
  LayoutDashboard, Download, CheckCircle, Clock, AlertTriangle,
  Eye, ShieldCheck, Settings, UserCog, Shield, ShoppingBag, PieChart, SlidersHorizontal, Link2, BarChart2, ClipboardList, CalendarDays, HardDrive, LayoutList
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
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { HelpCenterContent } from '../../components/HelpCenterContent';
import { SuperAdminGuideContent } from '../../components/SuperAdminGuideContent';
import { cn } from '../../lib/utils';
import { LEGACY_PERMISSION_MAP } from '../../constants/permissions';
import { useImpersonation } from '../../contexts/ImpersonationContext';
import { UserAvatar } from '../../components/ui/UserAvatar';

interface AdminLayoutProps { children: ReactNode; }

export function AdminLayout({ children }: AdminLayoutProps) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [showSuperGuideModal, setShowSuperGuideModal] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(() => {
    try {
      const saved = localStorage.getItem('admin-sidebar-collapsed');
      return saved
        ? new Set(JSON.parse(saved) as string[])
        : new Set(['Student Management', 'Staff Management', 'My Space', 'Time Tracking']);
    } catch {
      return new Set(['Student Management', 'Staff Management', 'My Space', 'Time Tracking']);
    }
  });
  const [collapsedSubSections, setCollapsedSubSections] = useState<Set<string>>(() => {
    try {
      const saved = localStorage.getItem('admin-sidebar-sub-collapsed');
      return saved ? new Set(JSON.parse(saved) as string[]) : new Set<string>();
    } catch {
      return new Set<string>();
    }
  });
  const location = useLocation();
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const { userData, schoolName, schoolSubdomain, schoolPhone, schoolEmail, schoolAddress, schoolWebsiteUrl, isReady, schoolFeatures, adminPermissions } = useUserContext();
  const { studentFormsDue, studentFormsReview, employeeFormsDue, employeeFormsReview, studentDocsDue, studentDocsReview, employeeDocsDue, employeeDocsReview, surveysPending, offerLettersReview, parentSurveysActive, employeeSurveysActive } = useNavCounts();
  const { isImpersonating } = useImpersonation();
  const isSuperAdmin = userData?.role?.toLowerCase() === 'superadmin';
  const hasElevatedAccess = isSuperAdmin;
  const hasPermission = (perm: string) => {
    if (hasElevatedAccess) return true;
    if (adminPermissions.includes(perm)) return true;
    const legacyGrants = LEGACY_PERMISSION_MAP[perm] ?? [];
    return legacyGrants.some(legacy => adminPermissions.includes(legacy));
  };

  const OFFER_PENDING_STATUSES = [
    'pending_offer', 'draft', 'offer_sent', 'viewed',
    'employee_signed', 'offer_accepted', 'offer_rejected',
  ];
  const isAdminOfferPending = schoolFeatures?.offerLetterEnabled === true
    && !!userData?.offerStatus
    && OFFER_PENDING_STATUSES.includes(userData.offerStatus);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      localStorage.clear();
      sessionStorage.setItem('explicit_logout', 'true');
      await signOut();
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

  // Auto-expand the group (and sub-section) that contains the active route
  useEffect(() => {
    for (const group of navGroups) {
      const groupHasActive = group.items.some(item => {
        if (item.path) {
          const norm = item.path.replace(/^\/[^/]+(?=\/admin)/, '');
          return isNavItemActive(norm);
        }
        return item.children?.some(child => {
          const norm = child.path.replace(/^\/[^/]+(?=\/admin)/, '');
          return isNavItemActive(norm);
        }) ?? false;
      });
      if (groupHasActive) {
        setCollapsedGroups(prev => {
          if (!prev.has(group.label)) return prev;
          const next = new Set(prev); next.delete(group.label); return next;
        });
      }
      for (const item of group.items) {
        if (!item.children) continue;
        const hasActiveChild = item.children.some(child => {
          const norm = child.path.replace(/^\/[^/]+(?=\/admin)/, '');
          return isNavItemActive(norm);
        });
        if (hasActiveChild) {
          const subKey = `${group.label}::${item.label}`;
          setCollapsedSubSections(prev => {
            if (!prev.has(subKey)) return prev;
            const next = new Set(prev); next.delete(subKey); return next;
          });
        }
      }
    }
  }, [location.pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  const currentPath = location.pathname.replace(/^\/[^/]+(?=\/admin)/, '');
  const isParentDetailsPage = currentPath.includes('/admin/parents/') && currentPath !== '/admin/parents';
  const isFromStudents = location.state?.fromStudents === true;
  const isEmployeeFormView = currentPath.startsWith('/admin/forms/view') && !!location.state?.isEmployeeForm;

  const isNavItemActive = (normalizedItemPath: string) => {
    if (normalizedItemPath === '/admin') return currentPath === '/admin';
    if (isFromStudents && normalizedItemPath === '/admin/students') return true;
    if (isFromStudents && normalizedItemPath === '/admin/parents') return false;

    if (normalizedItemPath === '/admin/forms') {
      if (isEmployeeFormView) return false;
      return currentPath === '/admin/forms' || (
        currentPath.startsWith('/admin/forms/') &&
        currentPath !== '/admin/forms/due' &&
        currentPath !== '/admin/forms/review' &&
        !isEmployeeFormView
      );
    }

    if (normalizedItemPath === '/admin/staff-forms') {
      if (isEmployeeFormView) return true;
      if (currentPath === '/admin/staff-forms/due') return false;
      return currentPath === '/admin/staff-forms';
    }

    if (normalizedItemPath === '/admin/offer-letters') {
      return currentPath === '/admin/offer-letters';
    }

    if (normalizedItemPath === '/admin/surveys/parents') return currentPath === '/admin/surveys/parents';
    if (normalizedItemPath === '/admin/surveys/staff') return currentPath === '/admin/surveys/staff';

    if (normalizedItemPath === '/admin/documents') {
      return currentPath === '/admin/documents' || (
        currentPath.startsWith('/admin/documents/') &&
        currentPath !== '/admin/documents/due' &&
        currentPath !== '/admin/documents/review' &&
        !currentPath.startsWith('/admin/documents/review/')
      );
    }

    if (normalizedItemPath === '/admin/staff-documents') {
      return currentPath === '/admin/staff-documents' || (
        currentPath.startsWith('/admin/staff-documents/') &&
        currentPath !== '/admin/staff-documents/due' &&
        currentPath !== '/admin/staff-documents/review' &&
        !currentPath.startsWith('/admin/staff-documents/review/')
      );
    }

    return currentPath === normalizedItemPath || currentPath.startsWith(normalizedItemPath + '/');
  };

  const toggleGroup = (label: string) => {
    setCollapsedGroups(prev => {
      const next = new Set(prev);
      next.has(label) ? next.delete(label) : next.add(label);
      try { localStorage.setItem('admin-sidebar-collapsed', JSON.stringify([...next])); } catch { /* ignore */ }
      return next;
    });
  };

  const toggleSubSection = (key: string) => {
    setCollapsedSubSections(prev => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      try { localStorage.setItem('admin-sidebar-sub-collapsed', JSON.stringify([...next])); } catch { /* ignore */ }
      return next;
    });
  };

  const schoolPrefix = `/${schoolSubdomain || 'goddard'}`;

  type NavChild = { icon: React.ReactNode; label: string; path: string; badge?: number };
  type NavItem = { icon: React.ReactNode; label: string; path: string; badge?: number; children?: undefined } | { icon: React.ReactNode; label: string; children: NavChild[]; path?: undefined; badge?: undefined };
  type NavGroup = { label: string; items: NavItem[] };

  // Offer letter gate: redirect admin to offer letter page when their offer is pending
  useEffect(() => {
    if (!isReady) return;
    if (!isAdminOfferPending) return;
    if (currentPath === '/admin/offer-letter' || currentPath.startsWith('/admin/offer-letter/')) return;
    navigate(`${schoolPrefix}/admin/offer-letter`, { replace: true });
  }, [isReady, isAdminOfferPending, currentPath, schoolPrefix, navigate]);

  const offerOnlyNavItems = [
    { icon: <FileText className="w-[18px] h-[18px]" />, label: 'Offer Letter', path: `${schoolPrefix}/admin/offer-letter` },
  ];

  const navGroups: NavGroup[] = [
    // ── Dashboard (no label = no header, never collapsible) ──────────────────
    {
      label: '',
      items: [
        { icon: <Home className="w-[18px] h-[18px]" />, label: 'Dashboard', path: `${schoolPrefix}/admin` },
      ],
    },

    // ── Student Management ──────────────────────────────────────────
    ...(schoolFeatures.parentManagementEnabled && (
      hasPermission('student_students') || hasPermission('student_parents') ||
      hasPermission('student_classrooms') || hasPermission('student_forms') ||
      hasPermission('student_documents') ||
      (schoolFeatures.surveyEnabled && hasPermission('student_surveys')) ||
      (schoolFeatures.conferenceEnabled && hasPermission('student_conferences'))
    ) ? [{
      label: 'Student Management',
      items: [
        ...(hasPermission('student_students') ? [
          { icon: <GraduationCap className="w-[18px] h-[18px]" />, label: 'Students', path: `${schoolPrefix}/admin/students` },
        ] : []),
        ...(hasPermission('student_parents') ? [
          { icon: <Users className="w-[18px] h-[18px]" />, label: 'Parents', path: `${schoolPrefix}/admin/parents` },
        ] : []),
        ...(hasPermission('student_classrooms') ? [
          { icon: <School className="w-[18px] h-[18px]" />, label: 'Classrooms', path: `${schoolPrefix}/admin/classrooms` },
        ] : []),
        ...(hasPermission('student_forms') ? [{
          icon: <FileText className="w-[18px] h-[18px]" />, label: 'Forms',
          children: [
            { icon: <FileText className="w-[16px] h-[16px]" />, label: 'Forms Template', path: `${schoolPrefix}/admin/forms` },
            { icon: <Calendar className="w-[16px] h-[16px]" />, label: 'Due Forms', path: `${schoolPrefix}/admin/forms/due`, badge: studentFormsDue },
            { icon: <FileText className="w-[16px] h-[16px]" />, label: 'Review Forms', path: `${schoolPrefix}/admin/forms/review`, badge: studentFormsReview },
          ],
        }] : []),
        ...(hasPermission('student_documents') ? [{
          icon: <FileText className="w-[18px] h-[18px]" />, label: 'Documents',
          children: [
            { icon: <FileText className="w-[16px] h-[16px]" />, label: 'Documents Template', path: `${schoolPrefix}/admin/documents` },
            { icon: <Calendar className="w-[16px] h-[16px]" />, label: 'Due Documents', path: `${schoolPrefix}/admin/documents/due`, badge: studentDocsDue },
            { icon: <FileText className="w-[16px] h-[16px]" />, label: 'Review Documents', path: `${schoolPrefix}/admin/documents/review`, badge: studentDocsReview },
          ],
        }] : []),
        ...(schoolFeatures.surveyEnabled && hasPermission('student_surveys') ? [
          { icon: <ClipboardList className="w-[18px] h-[18px]" />, label: 'Survey', path: `${schoolPrefix}/admin/surveys/parents`, badge: parentSurveysActive },
        ] : []),
        ...(schoolFeatures.conferenceEnabled && hasPermission('student_conferences') ? [
          { icon: <CalendarDays className="w-[18px] h-[18px]" />, label: 'Conferences', path: `${schoolPrefix}/admin/conferences` },
        ] : []),
      ],
    }] : []),

    // ── Staff Management ─────────────────────────────────────────────────────
    ...((
      hasElevatedAccess ||
      (schoolFeatures.employeeManagementEnabled && (hasPermission('employee_employees') || hasPermission('employee_forms') || hasPermission('employee_documents'))) ||
      (schoolFeatures.vendorManagementEnabled && hasPermission('vendor_vendors')) ||
      hasPermission('staff_admins') ||
      hasPermission('staff_superadmins') ||
      (schoolFeatures.offerLetterEnabled && hasPermission('employee_offer_letters')) ||
      (schoolFeatures.surveyEnabled && hasPermission('employee_surveys')) ||
      (schoolFeatures.expenseManagementEnabled && hasPermission('employee_expenses'))
    ) ? [{
      label: 'Staff Management',
      items: [
        ...(schoolFeatures.employeeManagementEnabled && (hasElevatedAccess || hasPermission('employee_employees')) ? [
          { icon: <Users className="w-[18px] h-[18px]" />, label: 'Teachers', path: `${schoolPrefix}/admin/teachers` },
        ] : []),
        ...(schoolFeatures.vendorManagementEnabled && (hasElevatedAccess || hasPermission('vendor_vendors')) ? [
          { icon: <Users className="w-[18px] h-[18px]" />, label: 'Vendors', path: `${schoolPrefix}/admin/vendors` },
        ] : []),
        ...(hasElevatedAccess || hasPermission('staff_admins') ? [
          { icon: <UserCog className="w-[18px] h-[18px]" />, label: 'Admins', path: `${schoolPrefix}/admin/admin-management` },
        ] : []),
        ...(hasElevatedAccess || hasPermission('staff_superadmins') ? [
          { icon: <Shield className="w-[18px] h-[18px]" />, label: 'Super Admins', path: `${schoolPrefix}/admin/superadmin-management` },
        ] : []),
        ...(schoolFeatures.offerLetterEnabled && hasPermission('employee_offer_letters') ? [{
          icon: <FileText className="w-[18px] h-[18px]" />, label: 'Offer Letter',
          children: [
            { icon: <FileText className="w-[16px] h-[16px]" />, label: 'Offer Letter Template', path: `${schoolPrefix}/admin/offer-letters` },
            { icon: <ClipboardList className="w-[16px] h-[16px]" />, label: 'Offer Letter Flow', path: `${schoolPrefix}/admin/offer-letters/review`, badge: offerLettersReview || undefined },
          ],
        }] : []),
        ...(schoolFeatures.employeeManagementEnabled && hasPermission('employee_forms') ? [{
          icon: <FileText className="w-[18px] h-[18px]" />, label: 'Forms',
          children: [
            { icon: <FileText className="w-[16px] h-[16px]" />, label: 'Forms Template', path: `${schoolPrefix}/admin/staff-forms` },
            { icon: <Calendar className="w-[16px] h-[16px]" />, label: 'Due Forms', path: `${schoolPrefix}/admin/staff-forms/due`, badge: employeeFormsDue },
            { icon: <FileText className="w-[16px] h-[16px]" />, label: 'Review Forms', path: `${schoolPrefix}/admin/staff-forms/review`, badge: employeeFormsReview },
          ],
        }] : []),
        ...(schoolFeatures.employeeManagementEnabled && hasPermission('employee_documents') ? [{
          icon: <FileText className="w-[18px] h-[18px]" />, label: 'Documents',
          children: [
            { icon: <FileText className="w-[16px] h-[16px]" />, label: 'Documents Template', path: `${schoolPrefix}/admin/staff-documents` },
            { icon: <Calendar className="w-[16px] h-[16px]" />, label: 'Due Documents', path: `${schoolPrefix}/admin/staff-documents/due`, badge: employeeDocsDue },
            { icon: <FileText className="w-[16px] h-[16px]" />, label: 'Review Documents', path: `${schoolPrefix}/admin/staff-documents/review`, badge: employeeDocsReview },
          ],
        }] : []),
        ...(schoolFeatures.surveyEnabled && hasPermission('employee_surveys') ? [
          { icon: <ClipboardList className="w-[18px] h-[18px]" />, label: 'Survey', path: `${schoolPrefix}/admin/surveys/staff`, badge: employeeSurveysActive },
        ] : []),
        ...(schoolFeatures.expenseManagementEnabled && hasPermission('employee_expenses') ? [{
          icon: <PieChart className="w-[18px] h-[18px]" />, label: 'Expenses',
          children: [
            { icon: <PieChart className="w-[16px] h-[16px]" />, label: 'Expense Dashboard', path: `${schoolPrefix}/admin/expenses` },
            { icon: <ShoppingBag className="w-[16px] h-[16px]" />, label: 'Requests', path: `${schoolPrefix}/admin/requests` },
          ],
        }] : []),
      ],
    }] : []),

    // ── Time Tracking ────────────────────────────────────────────────────────
    ...(schoolFeatures.taptimeEnabled ? [{
      label: 'Time Tracking',
      items: [
        { icon: <Clock className="w-[18px] h-[18px]" />, label: 'Log', path: `${schoolPrefix}/admin/time-tracking` },
        { icon: <FileText className="w-[18px] h-[18px]" />, label: 'Salary Report', path: `${schoolPrefix}/admin/salary-report` },
        { icon: <BarChart2 className="w-[18px] h-[18px]" />, label: 'Weekly Report', path: `${schoolPrefix}/admin/weekly-report` },
        { icon: <Calendar className="w-[18px] h-[18px]" />, label: 'Report Settings', path: `${schoolPrefix}/admin/report-settings` },
        { icon: <Link2 className="w-[18px] h-[18px]" />, label: 'Integration', path: `${schoolPrefix}/admin/taptime-integration` },
      ],
    }] : []),

    // ── My Space (personal forms, documents, surveys — all roles; offer letter for non-elevated only) ──
    ...((
      schoolFeatures.employeeManagementEnabled ||
      (schoolFeatures.surveyEnabled && (hasPermission('student_surveys') || hasPermission('employee_surveys'))) ||
      (!hasElevatedAccess && schoolFeatures.offerLetterEnabled === true)
    ) ? [{
      label: 'My Space',
      items: [
        ...(schoolFeatures.employeeManagementEnabled ? [
          { icon: <FileText className="w-[18px] h-[18px]" />, label: 'Forms & Documents', path: `${schoolPrefix}/admin/my-space` },
        ] : []),
        ...(schoolFeatures.surveyEnabled && (hasPermission('student_surveys') || hasPermission('employee_surveys')) ? [
          { icon: <ClipboardList className="w-[18px] h-[18px]" />, label: 'My Surveys', path: `${schoolPrefix}/admin/my-surveys`, badge: surveysPending },
        ] : []),
        ...(!hasElevatedAccess && schoolFeatures.offerLetterEnabled === true ? [
          { icon: <FileText className="w-[18px] h-[18px]" />, label: 'My Offer Letter', path: `${schoolPrefix}/admin/offer-letter` },
        ] : []),
      ],
    }] : []),

    // ── Drive ────────────────────────────────────────────────────────────────
    ...(schoolFeatures.driveEnabled ? [{
      label: '',
      items: [
        { icon: <HardDrive className="w-[18px] h-[18px]" />, label: 'Drive', path: `${schoolPrefix}/admin/drive` },
      ],
    }] : []),

    // ── Tasks ─────────────────────────────────────────────────────────────────
    ...(schoolFeatures.taskManagementEnabled ? [{
      label: '',
      items: [
        { icon: <LayoutList className="w-[18px] h-[18px]" />, label: 'Tasks', path: `${schoolPrefix}/admin/tasks` },
      ],
    }] : []),

    // ── Calendar ─────────────────────────────────────────────────────────────
    ...(schoolFeatures.calendarEnabled ? [{
      label: '',
      items: [
        { icon: <CalendarDays className="w-[18px] h-[18px]" />, label: 'Calendar', path: `${schoolPrefix}/admin/calendar` },
      ],
    }] : []),

    // ── External Links ────────────────────────────────────────────────────────
    {
      label: '',
      items: [
        { icon: <Link2 className="w-[18px] h-[18px]" />, label: 'External Links', path: `${schoolPrefix}/admin/external-links` },
      ],
    },

    // ── Settings (shown as plain items, no group header) ─────────────────────
    {
      label: '',
      items: [
        { icon: <SlidersHorizontal className="w-[18px] h-[18px]" />, label: 'Settings', path: `${schoolPrefix}/admin/settings` },
      ],
    },
  ];

  const avatarName = [userData?.firstName, userData?.lastName].filter(Boolean).join(' ') || userData?.email || '';

  if (!isReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loading size="md" message="Loading portal…" />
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
            {isAdminOfferPending ? (
              <div className="space-y-0.5">
                {offerOnlyNavItems.map((item, i) => {
                  const isActive = currentPath === '/admin/offer-letter' || currentPath.startsWith('/admin/offer-letter/');
                  return (
                    <Link key={i} to={item.path} onClick={() => setIsSidebarOpen(false)}
                      className={cn(
                        'relative flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 group',
                        isActive ? 'bg-[#EFF5FB] text-[#0F2D52] shadow-xs' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                      )}
                    >
                      {item.icon}
                      <span className="text-sm font-semibold">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            ) : navGroups.map((group, gi) => {
              const isCollapsible = group.label !== '';
              const isCollapsed = isCollapsible && collapsedGroups.has(group.label);
              return (
                <div key={gi} className={gi > 0 ? 'mt-4' : ''}>
                  {isCollapsible && (
                    <button
                      onClick={() => toggleGroup(group.label)}
                      className="w-full flex items-center justify-between px-3 mb-1 group/hdr"
                    >
                      <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 group-hover/hdr:text-slate-600 transition-colors">
                        {group.label}
                      </span>
                      <ChevronDown className={cn(
                        'h-3 w-3 text-slate-400 transition-transform duration-200 group-hover/hdr:text-slate-600',
                        isCollapsed && '-rotate-90'
                      )} />
                    </button>
                  )}
                  <div className={cn(
                    'space-y-0.5 overflow-hidden transition-all duration-200 ease-in-out',
                    isCollapsed ? 'max-h-0 opacity-0' : 'max-h-[1200px] opacity-100'
                  )}>
                    {group.items.map((item, i) => {
                      if (item.children) {
                        const subKey = `${group.label}::${item.label}`;
                        const isSubCollapsed = collapsedSubSections.has(subKey);
                        const hasActiveChild = item.children.some(child => {
                          const norm = child.path.replace(/^\/[^/]+(?=\/admin)/, '');
                          return isNavItemActive(norm);
                        });
                        const totalBadge = item.children.reduce((sum, child) => sum + (child.badge || 0), 0);
                        return (
                          <div key={i}>
                            <button
                              onClick={() => toggleSubSection(subKey)}
                              className="relative w-full flex items-center gap-2.5 px-3 py-2 rounded-lg group/sub"
                            >
                              {isSubCollapsed && hasActiveChild && (
                                <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 bg-[#1a6fc4] rounded-r-full" />
                              )}
                              <span className={cn('flex-shrink-0', hasActiveChild ? 'text-[#1a6fc4]' : 'text-slate-400 group-hover/sub:text-slate-600')}>{item.icon}</span>
                              <span className={cn('flex-1 text-sm font-medium text-left', hasActiveChild ? 'text-slate-900 font-semibold' : 'text-slate-600 group-hover/sub:text-slate-900')}>{item.label}</span>
                              {totalBadge > 0 && (
                                <span className="flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white leading-none mr-1">
                                  {totalBadge > 99 ? '99+' : totalBadge}
                                </span>
                              )}
                              <ChevronDown className={cn('h-3 w-3 text-slate-400 transition-transform duration-200', isSubCollapsed && '-rotate-90')} />
                            </button>
                            <div className={cn(
                              'ml-3 pl-3 border-l border-slate-200 space-y-0.5 overflow-hidden transition-all duration-200',
                              isSubCollapsed ? 'max-h-0 opacity-0' : 'max-h-96 opacity-100'
                            )}>
                              {item.children.map((child, j) => {
                                const norm = child.path.replace(/^\/[^/]+(?=\/admin)/, '');
                                const isActive = isNavItemActive(norm);
                                return (
                                  <Link key={j} to={child.path} onClick={() => setIsSidebarOpen(false)}

className={cn(
                                      'relative flex items-center gap-2.5 px-3 py-2 rounded-xl transition-all duration-200 group',
                                      isActive ? 'bg-[#EFF5FB] text-[#0F2D52] shadow-xs' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'
                                    )}
                                  >
                                    {isActive && <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 bg-[#1a6fc4] rounded-r-full" />}
                                    <span className={cn('flex-shrink-0', isActive ? 'text-[#1a6fc4]' : 'text-slate-400 group-hover:text-slate-600')}>{child.icon}</span>
                                    <span className={cn('text-sm leading-5', isActive ? 'font-semibold text-slate-900' : 'font-medium group-hover:text-slate-900')}>{child.label}</span>
                                    {!!child.badge && child.badge > 0 && (
                                      <span className="ml-auto flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white leading-none">
                                        {child.badge > 99 ? '99+' : child.badge}
                                      </span>
                                    )}
                                  </Link>
                                );
                              })}
                            </div>
                          </div>
                        );
                      }
                      const normalizedItemPath = item.path!.replace(/^\/[^/]+(?=\/admin)/, '');
                      const isActive = isNavItemActive(normalizedItemPath);
                      return (
                        <Link key={i} to={item.path!} onClick={() => setIsSidebarOpen(false)}
className={cn(
                            'relative flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 group',
                            isActive ? 'bg-[#EFF5FB] text-[#0F2D52] shadow-xs' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                          )}
                        >
                          {isActive && <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-[#1a6fc4] rounded-r-full" />}
                          <span className={cn('flex-shrink-0 transition-colors', isActive ? 'text-[#1a6fc4]' : 'text-slate-400 group-hover:text-slate-700')}>{item.icon}</span>
                          <span className={cn('min-w-0 text-sm leading-5 whitespace-normal break-words', isActive ? 'font-semibold text-slate-900' : 'font-medium text-slate-600 group-hover:text-slate-900')}>{item.label}</span>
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
              );
            })}
          </nav>

          {/* ── Mobile sidebar footer: User + Logout ── */}
          <div className="flex-shrink-0 border-t border-slate-100 px-4 py-3.5">
            <div className="flex items-center gap-3">
              <UserAvatar name={avatarName} profilePicUrl={userData?.profilePicUrl} size="sm" />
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
            {isAdminOfferPending ? (
              <div className="space-y-0.5">
                {offerOnlyNavItems.map((item, i) => {
                  const isActive = currentPath === '/admin/offer-letter' || currentPath.startsWith('/admin/offer-letter/');
                  return (
                    <Link key={i} to={item.path}
                      className={cn(
                        'relative flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-250 ease-in-out group',
                        isActive ? 'bg-white/10 text-white shadow-sm' : 'text-slate-400 hover:text-white hover:bg-white/8'
                      )}
                    >
                      <span className={cn('flex-shrink-0 transition-colors', isActive ? 'text-blue-400' : 'text-slate-500 group-hover:text-slate-200')}>{item.icon}</span>
                      <span className={cn('min-w-0 text-sm leading-5', isActive ? 'font-semibold text-white' : 'font-medium group-hover:text-white')}>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            ) : navGroups.map((group, gi) => {
              const isCollapsible = group.label !== '';
              const isCollapsed = isCollapsible && collapsedGroups.has(group.label);
              return (
                <div key={gi} className={gi > 0 ? 'mt-4' : ''}>
                  {isCollapsible && (
                    <button
                      onClick={() => toggleGroup(group.label)}
                      className="w-full flex items-center justify-between px-3 mb-1 group/hdr"
                    >
                      <span className="text-[10px] font-bold uppercase tracking-widest text-white/30 group-hover/hdr:text-white/50 transition-colors">
                        {group.label}
                      </span>
                      <ChevronDown className={cn(
                        'h-3 w-3 text-white/25 transition-transform duration-200 group-hover/hdr:text-white/50',
                        isCollapsed && '-rotate-90'
                      )} />
                    </button>
                  )}
                  <div className={cn(
                    'space-y-0.5 overflow-hidden transition-all duration-200 ease-in-out',
                    isCollapsed ? 'max-h-0 opacity-0' : 'max-h-[1200px] opacity-100'
                  )}>
                    {group.items.map((item, i) => {
                      if (item.children) {
                        const subKey = `${group.label}::${item.label}`;
                        const isSubCollapsed = collapsedSubSections.has(subKey);
                        const hasActiveChild = item.children.some(child => {
                          const norm = child.path.replace(/^\/[^/]+(?=\/admin)/, '');
                          return isNavItemActive(norm);
                        });
                        const totalBadge = item.children.reduce((sum, child) => sum + (child.badge || 0), 0);
                        return (
                          <div key={i}>
                            <button
                              onClick={() => toggleSubSection(subKey)}
                              className="relative w-full flex items-center gap-2.5 px-3 py-2 rounded-lg group/sub"
                            >
                              {isSubCollapsed && hasActiveChild && (
                                <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 bg-[#1a6fc4] rounded-r-full" />
                              )}
                              <span className={cn('flex-shrink-0', hasActiveChild ? 'text-blue-400' : 'text-slate-500 group-hover/sub:text-slate-300')}>{item.icon}</span>
                              <span className={cn('flex-1 text-sm font-medium text-left', hasActiveChild ? 'text-white font-semibold' : 'text-slate-400 group-hover/sub:text-white')}>{item.label}</span>
                              {totalBadge > 0 && (
                                <span className="flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white leading-none mr-1">
                                  {totalBadge > 99 ? '99+' : totalBadge}
                                </span>
                              )}
                              <ChevronDown className={cn('h-3 w-3 text-slate-500 transition-transform duration-200', isSubCollapsed && '-rotate-90')} />
                            </button>
                            <div className={cn(
                              'ml-3 pl-3 border-l border-white/10 space-y-0.5 overflow-hidden transition-all duration-200',
                              isSubCollapsed ? 'max-h-0 opacity-0' : 'max-h-96 opacity-100'
                            )}>
                              {item.children.map((child, j) => {
                                const norm = child.path.replace(/^\/[^/]+(?=\/admin)/, '');
                                const isActive = isNavItemActive(norm);
                                return (
                                  <Link key={j} to={child.path}
                                    
className={cn(
                                      'relative flex items-center gap-2.5 px-3 py-2 rounded-xl transition-all duration-200 group',
                                      isActive ? 'bg-white/10 text-white shadow-sm' : 'text-slate-400 hover:text-white hover:bg-white/8'
                                    )}
                                  >
                                    {isActive && <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 bg-[#1a6fc4] rounded-r-full" />}
                                    <span className={cn('flex-shrink-0', isActive ? 'text-blue-400' : 'text-slate-500 group-hover:text-slate-200')}>{child.icon}</span>
                                    <span className={cn('text-sm leading-5', isActive ? 'font-semibold text-white' : 'font-medium group-hover:text-white')}>{child.label}</span>
                                    {!!child.badge && child.badge > 0 && (
                                      <span className="ml-auto flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white leading-none">
                                        {child.badge > 99 ? '99+' : child.badge}
                                      </span>
                                    )}
                                  </Link>
                                );
                              })}
                            </div>
                          </div>
                        );
                      }
                      const normalizedItemPath = item.path!.replace(/^\/[^/]+(?=\/admin)/, '');
                      const isActive = isNavItemActive(normalizedItemPath);
                      return (
                        <Link key={i} to={item.path!}
className={cn(
                            'relative flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-250 ease-in-out group',
                            isActive ? 'bg-white/10 text-white shadow-sm' : 'text-slate-400 hover:text-white hover:bg-white/8'
                          )}
                        >
                          {isActive && <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-[#1a6fc4] rounded-r-full" />}
                          <span className={cn('flex-shrink-0 transition-colors', isActive ? 'text-blue-400' : 'text-slate-500 group-hover:text-slate-200')}>{item.icon}</span>
                          <span className={cn('min-w-0 text-sm leading-5 whitespace-normal break-words', isActive ? 'font-semibold text-white' : 'font-medium group-hover:text-white')}>{item.label}</span>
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
              );
            })}
          </nav>

          {/* ── Desktop sidebar footer: User + Logout ── */}
          <div className="flex-shrink-0 border-t border-[#1a3a60] px-4 py-3.5">
            <div className="flex items-center gap-3">
              <UserAvatar name={avatarName} profilePicUrl={userData?.profilePicUrl} size="sm" />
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
                      <UserAvatar name={avatarName} profilePicUrl={userData?.profilePicUrl} size="sm" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-auto min-w-[15rem] p-0 rounded-xl border border-slate-100 shadow-xl bg-white overflow-hidden">
                    <div className="px-4 py-3.5 border-b border-slate-100 bg-slate-50/60">
                      <div className="flex items-center gap-3">
                        <UserAvatar name={avatarName} profilePicUrl={userData?.profilePicUrl} size="md" />
                        <div>
                          <p className="text-sm font-semibold text-slate-900 whitespace-nowrap">{userData?.firstName} {userData?.lastName}</p>
                          <div className="whitespace-nowrap text-xs text-slate-400">{userData?.email}</div>
                          <span className="inline-block mt-1 text-[10px] font-bold uppercase tracking-wider text-[#1a6fc4]">{isSuperAdmin ? 'Super Admin' : 'Admin'}</span>
                        </div>
                      </div>
                    </div>
                    <div className="p-2 space-y-0.5">
                      <DropdownMenuItem onClick={() => navigate(`${schoolPrefix}/admin/profile`)} className="rounded-lg text-sm text-slate-700 hover:bg-slate-50 py-2 cursor-pointer gap-2">
                        <UserCog className="w-4 h-4 text-slate-400" /> Profile
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => navigate('/admin')} className="rounded-lg text-sm text-slate-700 hover:bg-slate-50 py-2 cursor-pointer gap-2">
                        <LayoutDashboard className="w-4 h-4 text-slate-400" /> Dashboard
                      </DropdownMenuItem>
                      {!hasElevatedAccess && (
                        <DropdownMenuItem onClick={() => setShowHelpModal(true)} className="rounded-lg text-sm text-slate-700 hover:bg-slate-50 py-2 cursor-pointer gap-2">
                          <BookOpen className="w-4 h-4 text-slate-400" /> Help Center
                        </DropdownMenuItem>
                      )}
                      {hasElevatedAccess && (
                        <DropdownMenuItem onClick={() => setShowSuperGuideModal(true)} className="rounded-lg text-sm text-slate-700 hover:bg-slate-50 py-2 cursor-pointer gap-2">
                          <ShieldCheck className="w-4 h-4 text-slate-400" /> SuperAdmin Guide
                        </DropdownMenuItem>
                      )}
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
            'flex-1 bg-[#F7F9FC]',
            // The generic `p-*` utility below also sets padding-top.  Make the
            // fixed-header offset important so page content can never render
            // beneath the app bar.
            userData?.role ? (isImpersonating ? '!pt-[6.5rem]' : '!pt-16') : 'pt-0',
            isParentDetailsPage ? 'p-2.5 sm:p-3 md:p-5' : 'p-3 sm:p-4 md:p-6'
          )}>
            {children}
          </main>
        </div>
      </div>

      {/* ── Footer (outside main flex) ── */}
      <footer className="w-full bg-[#0F2D52]">
        {/* Main body */}
        <div className=" mx-auto px-6 sm:px-8 lg:px-12 pt-5 pb-4 lg:ml-60 lg:max-w-none">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-5">

            {/* ── Brand column ── */}
            <div className="lg:col-span-2 space-y-2">
              <img
                src="/gs_logo_lynnwood.png"
                alt="The Goddard School"
                className="h-9 w-auto object-contain brightness-0 invert opacity-90"
              />
              <p className="text-sm text-slate-300/70 leading-relaxed max-w-sm">
                Empowering families through seamless enrollment management — built for The Goddard School's commitment to quality early childhood education.
              </p>
              <div className="flex flex-col gap-1.5">
                {schoolPhone && (
                  <a href={`tel:${schoolPhone}`}
                    className="inline-flex items-center gap-2.5 text-xs text-slate-300/70 hover:text-white transition-colors group w-fit">
                    <span className="w-6 h-6 rounded-lg bg-white/10 flex items-center justify-center group-hover:bg-white/20 transition-colors flex-shrink-0">
                      <Phone className="h-3 w-3 text-slate-300" />
                    </span>
                    <span className="font-medium">{schoolPhone}</span>
                  </a>
                )}
                {schoolEmail && (
                  <a href={`mailto:${schoolEmail}`}
                    className="inline-flex items-center gap-2.5 text-xs text-slate-300/70 hover:text-white transition-colors group w-fit">
                    <span className="w-6 h-6 rounded-lg bg-white/10 flex items-center justify-center group-hover:bg-white/20 transition-colors flex-shrink-0">
                      <Mail className="h-3 w-3 text-slate-300" />
                    </span>
                    <span className="font-medium">{schoolEmail}</span>
                  </a>
                )}
                {schoolAddress && (
                  <span className="inline-flex items-start gap-2.5 text-xs text-slate-300/70 w-fit">
                    <span className="w-6 h-6 rounded-lg bg-white/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Globe className="h-3 w-3 text-slate-300" />
                    </span>
                    <span className="font-medium leading-relaxed">{schoolAddress}</span>
                  </span>
                )}
              </div>
            </div>

            {/* ── Quick Navigation ── */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-widest text-slate-400/80">Quick Links</h4>
              <ul className="space-y-1.5">
                {[
                  { icon: <Home className="h-3.5 w-3.5" />, label: 'Dashboard', path: '/admin' },
                  { icon: <School className="h-3.5 w-3.5" />, label: 'Classrooms', path: '/admin/classrooms' },
                  // { icon: <GraduationCap className="h-3.5 w-3.5" />, label: 'Students', path: '/admin/students' },
                  { icon: <Users className="h-3.5 w-3.5" />, label: 'Parents', path: '/admin/parents' },
                  { icon: <FileText className="h-3.5 w-3.5" />, label: 'Forms', path: '/admin/forms' },
                  // { icon: <Calendar className="h-3.5 w-3.5" />, label: 'Due Forms', path: '/admin/forms/due' },
                ].map(item => (
                  <li key={item.path}>
                    <Link to={item.path}
                      className="flex items-center gap-2.5 text-sm text-slate-300/70 hover:text-white transition-colors group">
                      <span className="text-slate-400 group-hover:text-blue-300 transition-colors flex-shrink-0">{item.icon}</span>
                      <span className="font-medium">{item.label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* ── Resources ── */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-widest text-slate-400/80">Resources</h4>
              <ul className="space-y-1.5">
                {!hasElevatedAccess && (
                  <>
                    <li>
                      <button onClick={() => setShowHelpModal(true)}
                        className="flex items-center gap-2.5 text-sm text-slate-300/70 hover:text-white transition-colors group w-full text-left">
                        <BookOpen className="h-3.5 w-3.5 text-slate-400 group-hover:text-blue-300 transition-colors flex-shrink-0" />
                        <span className="font-medium">Help Center</span>
                      </button>
                    </li>
                    <li>
                      <button onClick={() => setShowGuideModal(true)}
                        className="flex items-center gap-2.5 text-sm text-slate-300/70 hover:text-white transition-colors group w-full text-left">
                        <BookOpen className="h-3.5 w-3.5 text-slate-400 group-hover:text-blue-300 transition-colors flex-shrink-0" />
                        <span className="font-medium">Admin Guide</span>
                      </button>
                    </li>
                  </>
                )}
                {hasElevatedAccess && (
                  <li>
                    <button onClick={() => setShowSuperGuideModal(true)}
                      className="flex items-center gap-2.5 text-sm text-slate-300/70 hover:text-white transition-colors group w-full text-left">
                      <ShieldCheck className="h-3.5 w-3.5 text-slate-400 group-hover:text-blue-300 transition-colors flex-shrink-0" />
                      <span className="font-medium">SuperAdmin Guide</span>
                    </button>
                  </li>
                )}
                <li>
                  <a href={schoolWebsiteUrl} target="_blank" rel="noopener noreferrer"
                    className="flex items-center gap-2.5 text-sm text-slate-300/70 hover:text-white transition-colors group">
                    <Globe className="h-3.5 w-3.5 text-slate-400 group-hover:text-blue-300 transition-colors flex-shrink-0" />
                    <span className="font-medium">{schoolName || 'The Goddard School'}</span>
                  </a>
                </li>
              </ul>
            </div>
          </div>

          {/* ── Bottom bar ── */}
          <div className="border-t border-white/10 mt-2">
            <div className=" mx-auto px-6 sm:px-8 lg:px-12 py-2.5 flex flex-col sm:flex-row items-center justify-between gap-3 lg:ml-60 lg:max-w-none">
              <p className="text-xs text-slate-400 text-center sm:text-left">
                © {new Date().getFullYear()} {schoolName || 'The Goddard School'}. All rights reserved.
              </p>
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-widest">
                  {isSuperAdmin ? 'SuperAdmin Portal' : 'Admin Portal'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </footer>

      {/* ── Modals ── */}
      <Dialog open={showSuperGuideModal} onOpenChange={setShowSuperGuideModal}>
        <DialogContent className="w-[95vw] max-w-3xl max-h-[85vh] overflow-y-auto rounded-2xl no-scrollbar">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-amber-500" /> SuperAdmin Guide</DialogTitle>
            <DialogDescription>SuperAdmin-exclusive features, roles, and responsibilities</DialogDescription>
          </DialogHeader>
          <SuperAdminGuideContent />
        </DialogContent>
      </Dialog>

      <Dialog open={showHelpModal} onOpenChange={setShowHelpModal}>
        <DialogContent className="w-[95vw] max-w-xl max-h-[85vh] overflow-y-auto rounded-2xl no-scrollbar">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><BookOpen className="h-5 w-5 text-blue-600" /> Help Center</DialogTitle>
            <DialogDescription>Find answers to common admin questions</DialogDescription>
          </DialogHeader>
          <HelpCenterContent role="admin" onClose={() => setShowHelpModal(false)} />
        </DialogContent>
      </Dialog>

      <Dialog open={showGuideModal} onOpenChange={setShowGuideModal}>
        <DialogContent className="w-[95vw] max-w-3xl max-h-[85vh] overflow-y-auto rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><BookOpen className="h-5 w-5 text-blue-600" /> Admin Guide</DialogTitle>
            <DialogDescription>Everything you need to manage your school portal</DialogDescription>
          </DialogHeader>
          <AdminGuideContent />
        </DialogContent>
      </Dialog>

      <Dialog open={showLogoutModal} onOpenChange={setShowLogoutModal}>
        <DialogContent className="w-[95vw] max-w-sm rounded-2xl" preventClose>
          <DialogHeader>
            <DialogTitle>Sign out?</DialogTitle>
            <DialogDescription>You'll need to sign in again to access the admin portal.</DialogDescription>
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

// ── Inline guide data ─────────────────────────────────────────────────────────
const guideSections = [
  { id: 'dashboard', icon: <Home className="h-4 w-4 text-blue-600" />, title: 'Dashboard', description: 'High-level overview of your school.', steps: ['View totals for students, classrooms, and forms.', 'Monitor class-wise enrollment progress.', 'Use quick-action cards to navigate instantly.'] },
  { id: 'students', icon: <GraduationCap className="h-4 w-4 text-blue-600" />, title: 'Student Management', description: 'Manage students, forms, and classroom assignments.', steps: ['Search and filter by name, classroom, status, or year.', 'Use the ⋯ menu to Manage Forms, Transfer Class, or Download All Forms.', 'Checkbox-select multiple students for bulk transfers.', 'Toggle Active / Archived status from the status pill.'] },
  { id: 'classrooms', icon: <School className="h-4 w-4 text-blue-600" />, title: 'Classroom Management', description: 'Create and manage classrooms.', steps: ['Create a new classroom using "Add Classroom".', 'Click a classroom to view its students and forms.', 'Assign form templates so all students receive them automatically.'] },
  { id: 'forms', icon: <FileText className="h-4 w-4 text-blue-600" />, title: 'Forms Management', description: 'Create and assign form templates.', steps: ['Add a template with a name, Fillout ID, and optional due date.', 'Assign to the whole school or a specific classroom.', 'Edit or delete templates from the forms list.'] },
  { id: 'due-forms', icon: <Calendar className="h-4 w-4 text-blue-600" />, title: 'Due Forms Tracking', description: 'Monitor form completion and send reminders.', steps: ['Filter by Pending, Pending Approval, Overdue, or Completed.', 'Use Remind to email a parent for a specific form.', 'Bulk Remind sends to all Pending or Overdue at once.', 'Export the view as CSV or PDF.'] },
  { id: 'parents', icon: <Users className="h-4 w-4 text-blue-600" />, title: 'Parent Management', description: 'Invite and manage parent accounts.', steps: ['Invite with "Invite Parent" — sends a signup email.', 'Click a name to view full profile and form statuses.', 'Resend confirmation emails from the actions menu.'] },
  { id: 'downloads', icon: <Download className="h-4 w-4 text-blue-600" />, title: 'Downloading Forms', description: 'Download individual or all forms.', steps: ['Single form: Student Management → ⋯ → download icon.', 'All forms: Student Management → ⋯ → "Download All Forms" (ZIP).'] },
];

const statusGuide = [
  { icon: <CheckCircle className="h-4 w-4 text-emerald-600" />, label: 'Approved', desc: 'Reviewed and approved by admin.' },
  { icon: <Clock className="h-4 w-4 text-blue-600" />, label: 'Pending Approval', desc: 'Parent submitted, awaiting review.' },
  { icon: <Clock className="h-4 w-4 text-amber-500" />, label: 'Pending', desc: 'Assigned but not started by parent.' },
  { icon: <AlertTriangle className="h-4 w-4 text-red-500" />, label: 'Overdue', desc: 'Not completed past due date.' },
  { icon: <Eye className="h-4 w-4 text-slate-400" />, label: 'Draft', desc: 'Started but not submitted.' },
];

function AdminGuideContent() {
  const { schoolPhone, schoolEmail } = useUserContext();
  return (
    <div className="space-y-4 py-1">
      {/* Quick nav */}
      <div className="flex flex-wrap gap-1.5">
        {guideSections.map(s => (
          <a key={s.id} href={`#guide-${s.id}`}
            className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full bg-blue-50 text-blue-700 hover:bg-blue-100 transition-colors font-medium">
            {s.icon}<span>{s.title.split(' ')[0]}</span>
          </a>
        ))}
      </div>

      {/* Status legend */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><Settings className="h-4 w-4 text-blue-600" />Form Status Reference</CardTitle></CardHeader>
        <CardContent className="pt-0">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {statusGuide.map(s => (
              <div key={s.label} className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                <span className="mt-0.5 flex-shrink-0">{s.icon}</span>
                <div><p className="text-xs font-semibold text-slate-800">{s.label}</p><p className="text-xs text-slate-500">{s.desc}</p></div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Sections */}
      {guideSections.map(section => (
        <Card key={section.id} id={`guide-${section.id}`} className="scroll-mt-4">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">{section.icon}{section.title}</CardTitle>
            <p className="text-xs text-slate-500">{section.description}</p>
          </CardHeader>
          <CardContent className="pt-0">
            <ul className="space-y-2">
              {section.steps.map((step, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <span className="flex-shrink-0 w-5 h-5 rounded-full bg-blue-50 text-blue-700 text-xs font-bold flex items-center justify-center mt-0.5">{i + 1}</span>
                  <span className="text-xs text-slate-700">{step}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ))}

      {(schoolEmail || schoolPhone) && (
        <div className="flex items-start gap-3 p-4 rounded-xl bg-blue-50 border border-blue-100">
          <Mail className="h-4 w-4 text-blue-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-semibold text-slate-800">Need more help?</p>
            <p className="text-xs text-slate-500 mt-0.5">
              {schoolEmail && <><a href={`mailto:${schoolEmail}`} className="text-blue-600 hover:underline">{schoolEmail}</a>{' '}</>}
              {schoolPhone && <>or <a href={`tel:${schoolPhone}`} className="text-blue-600 hover:underline">{schoolPhone}</a></>}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
