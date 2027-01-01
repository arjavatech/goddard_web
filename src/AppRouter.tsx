import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Outlet, useLocation, Navigate } from 'react-router-dom';
import { App } from './App';
import SelectSchool from './SelectSchool';

import { UserProvider, useUserContext } from './contexts/UserContext';
import { AuthProvider } from './services/auth/useAuth';
import { ToastProvider } from './contexts/ToastContext';
import { NotificationsProvider } from './contexts/NotificationsContext';
import { NavCountsProvider } from './contexts/NavCountsContext';
import { AuthErrorBoundary } from './components/AuthErrorBoundary';
import { ImpersonationProvider } from './contexts/ImpersonationContext';
import { ImpersonationBanner } from './components/ImpersonationBanner';
import { Login } from './pages/Login';
import { Signup } from './pages/Signup';
import { SetPassword } from './pages/SetPassword';
import { ForgotPassword } from './pages/ForgotPassword';
import { ResetPassword } from './pages/ResetPassword';
// Admin pages
import { AdminDrive } from './pages/admin/Drive';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { ClassroomManagement } from './pages/admin/ClassroomManagement';
import { ClassroomDetails } from './pages/admin/ClassroomDetails';
import { FormsManagement } from './pages/admin/FormsManagement';
import { ClassroomFormAssignment } from './pages/admin/ClassroomFormAssignment';
import { ParentManagement } from './pages/admin/ParentManagement';
import { ParentDetails } from './pages/admin/ParentDetails';
import { StudentManagement } from './pages/admin/StudentManagement';
import { DueForms } from './pages/admin/StudentDueForms';
import { FormReviewQueue } from './pages/admin/FormReviewQueue';
import { DocumentWorkspace } from './pages/admin/DocumentWorkspace';
import { DocumentRequestAssignments } from './pages/admin/DocumentRequestAssignments';
import { FormAssignmentsDetail } from './pages/admin/FormAssignmentsDetail';
import { DocumentDueWorkspace } from './pages/admin/DocumentDueWorkspace';
import { DocumentExpiryWorkspace } from './pages/admin/DocumentExpiryWorkspace';
import { FormView } from './pages/admin/FormView';
import { HelpCenter } from './pages/admin/HelpCenter';
import { ParentHelpCenter } from './pages/ParentHelpCenter';
import { ParentFormView } from './pages/ParentFormView';
import { CSVUploadPage as AdminCSVUploadPage } from './pages/admin/CSVUploadPage';
import { NotFound } from './pages/NotFound';
import OfferLetterPublicView from './pages/OfferLetterPublicView';
// SuperAdmin pages
import { SuperAdminDashboard } from './pages/superadmin/SuperAdminDashboard';
import { SchoolManagement } from './pages/superadmin/SchoolManagement';
import { UserManagement } from './pages/superadmin/UserManagement';
import { SubscriptionManagement } from './pages/superadmin/SubscriptionManagement';
// Admin Management
import { AdminManagement } from './pages/superadmin/AdminManagement';
import { AdminDetailPage } from './pages/superadmin/AdminDetailPage';
import { SuperAdminManagement } from './pages/superadmin/SuperAdminManagement';
import { ClientManagement } from './pages/superadmin/ClientManagement';
import { CSVUploadPage as SuperAdminCSVUploadPage } from './pages/superadmin/CSVUploadPage';
import ProtectedRoute from './routes/security/ProtectedRoute';
import { SubdomainGuard } from './routes/security/SubdomainGuard';
import { RequestsRouter, SuperAdminOnly, StrictSuperAdminOnly } from './routes/security/ProcurementGuards';
import { SchoolSuperAdminManagement } from './pages/admin/SuperAdminManagement';
import { SuperAdminDetailPage } from './pages/admin/SuperAdminDetailPage';
import { FeatureRoute } from './routes/security/FeatureRoute';
import { PermissionRoute } from './routes/security/PermissionRoute';

// Task pages
import { ProjectsHome } from './pages/admin/tasks/ProjectsHome';
import { ProjectBoard } from './pages/admin/tasks/ProjectBoard';

// Calendar
import { SchoolCalendar } from './pages/admin/SchoolCalendar';

// External Links
import { ExternalLinks } from './pages/admin/ExternalLinks';

// Conference pages
import { AdminConferences } from './pages/admin/Conferences';
import { AdminConferenceDetail } from './pages/admin/ConferenceDetail';
import { ParentConferences } from './pages/parent/Conferences';
import { ParentConferenceDetail } from './pages/parent/ConferenceDetail';

// Survey pages
import { SurveyManagement } from './pages/admin/SurveyManagement';
import { SurveyCreate } from './pages/admin/SurveyCreate';
import { SurveyReport } from './pages/admin/SurveyReport';
import { AdminSurveys } from './pages/admin/AdminSurveys';
import { EmployeeSurveys } from './pages/employee/EmployeeSurveys';
import { ParentSurveys } from './pages/surveys/ParentSurveys';
import { SurveyRespond } from './pages/surveys/SurveyRespond';
import { SurveyResponseView } from './pages/surveys/SurveyResponseView';
// Employee pages
import { EmployeeManagement } from './pages/employee/EmployeeManagement';
import { EmployeeDetails } from './pages/employee/EmployeeDetails';
import { EmployeeFormsManagement } from './pages/employee/EmployeeFormsManagement';
import { EmployeeDueForms } from './pages/employee/EmployeeDueForms';
import { EmployeeDashboard } from './pages/employee/EmployeeDashboard';
import { EmployeeFormView } from './pages/employee/EmployeeFormView';
import { EmployeeRequests } from './pages/employee/EmployeeRequests';
import { AttendanceReports } from './pages/employee/AttendanceReports';
import { OfferLetterPage } from './pages/employee/OfferLetterPage';
import { OfferLetterFormView } from './pages/employee/OfferLetterFormView';
import { AdminMySpace } from './pages/admin/AdminMySpace';
import { OfferLetterManagement } from './pages/admin/OfferLetterManagement';
import { OfferLetterReview } from './pages/admin/OfferLetterReview';
import { OfferLetterReviewDetail } from './pages/admin/OfferLetterReviewDetail';
import { AdminOfferLetterPage } from './pages/admin/AdminOfferLetterPage';
import { ProfilePage } from './pages/ProfilePage';
import { MyDocuments } from './pages/MyDocuments';

// SuperAdmin Requests & Expense analytics pages
import { SuperAdminRequests } from './pages/superadmin/SuperAdminRequests';
import { SuperAdminExpenses } from './pages/superadmin/SuperAdminExpenses';
import { Settings } from './pages/admin/Settings';
import { TimeTracking } from './pages/admin/TimeTracking';
import { ReportSettings } from './pages/admin/ReportSettings';
import { SalaryReport } from './pages/admin/SalaryReport';
import { WeeklyReport } from './pages/admin/WeeklyReport';
import { EmployeeWeeklyReport } from './pages/employee/EmployeeWeeklyReport';
import { EmployeeMyTasks } from './pages/employee/EmployeeMyTasks';
import { TapTimeIntegration } from './pages/admin/TapTimeIntegration';

import { EmployeeLayout } from './pages/employee/EmployeeLayout';
import { ParentLayout } from './pages/parent/ParentLayout';
import { AdminLayout } from './pages/admin/AdminLayout';
// Vendor pages
import { VendorLayout } from './pages/vendor/VendorLayout';
import { VendorDashboard } from './pages/vendor/VendorDashboard';
import { VendorSurveys } from './pages/vendor/VendorSurveys';
import { VendorFormView } from './pages/vendor/VendorFormView';
import { VendorManagement } from './pages/admin/VendorManagement';
import { VendorDetail } from './pages/admin/VendorDetail';

function EmployeeLayoutRoute() {
  return <EmployeeLayout><Outlet /></EmployeeLayout>;
}

function ParentLayoutRoute() {
  return <ParentLayout><Outlet /></ParentLayout>;
}

function VendorLayoutRoute() {
  return <VendorLayout><Outlet /></VendorLayout>;
}

function AdminLayoutRoute() {
  return <AdminLayout><Outlet /></AdminLayout>;
}

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}

function NavigateToAdmin() {
  const { schoolSubdomain, loading } = useUserContext();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-50">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#0F2D52]"></div>
      </div>
    );
  }

  const targetPath = location.pathname.replace(/^\/admin/, `/${schoolSubdomain || 'goddard'}/admin`);
  return <Navigate to={targetPath} replace state={location.state} />;
}

function RoleHomeRedirect() {
  const { userData, schoolSubdomain, isReady } = useUserContext();

  if (!isReady || !userData) {
    return <div className="flex min-h-screen items-center justify-center bg-slate-50"><div className="h-8 w-8 animate-spin rounded-full border-b-2 border-[#0F2D52]" /></div>;
  }

  const role = userData.role.toLowerCase();
  const home = role === 'admin' || role === 'superadmin'
    ? `/${schoolSubdomain || 'goddard'}/admin`
    : role === 'employee' || role === 'teacher'
      ? `/${schoolSubdomain || 'goddard'}/teacher/dashboard`
      : role === 'vendor'
        ? `/${schoolSubdomain || 'goddard'}/vendor/dashboard`
        : `/${schoolSubdomain || 'goddard'}/dashboard`;
  return <Navigate to={home} replace />;
}

export function AppRouter() {
  return <AuthErrorBoundary>
    <AuthProvider>
      <UserProvider>
        <ToastProvider>
          <NotificationsProvider>
            <NavCountsProvider>
            <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
              <ImpersonationProvider>
              <ImpersonationBanner />
              <ScrollToTop />
              <Routes>
                <Route path="/" element={<Login />} />
                <Route path="/dashboard" element={<ProtectedRoute>
                  <RoleHomeRedirect />
                </ProtectedRoute>} />
                <Route element={<SubdomainGuard />}>
                  <Route path="/:schoolSlug/dashboard" element={<App />} />
                  <Route path="/:schoolSlug/dashboard/form/:formId" element={<FeatureRoute feature="parentManagementEnabled"><ParentFormView /></FeatureRoute>} />
                  <Route path="/:schoolSlug/dashboard/surveys" element={<FeatureRoute feature="surveyEnabled"><ParentSurveys /></FeatureRoute>} />
                  <Route path="/:schoolSlug/dashboard/conferences" element={<FeatureRoute feature="conferenceEnabled"><ParentConferences /></FeatureRoute>} />
                  <Route path="/:schoolSlug/dashboard/conferences/:id" element={<FeatureRoute feature="conferenceEnabled"><ParentConferenceDetail /></FeatureRoute>} />
                  <Route element={<ParentLayoutRoute />}>
                    <Route path="/:schoolSlug/dashboard/calendar" element={<FeatureRoute feature="calendarEnabled"><SchoolCalendar readOnly /></FeatureRoute>} />
                  </Route>
                  {/* Employee pages — shared sidebar layout */}
                  <Route element={<EmployeeLayoutRoute />}>
                    <Route path="/:schoolSlug/teacher/dashboard" element={<FeatureRoute feature="employeeManagementEnabled"><EmployeeDashboard /></FeatureRoute>} />
                    <Route path="/:schoolSlug/teacher/requests" element={<FeatureRoute feature="expenseManagementEnabled"><EmployeeRequests /></FeatureRoute>} />
                    <Route path="/:schoolSlug/teacher/surveys" element={<FeatureRoute feature="surveyEnabled"><EmployeeSurveys /></FeatureRoute>} />
                    <Route path="/:schoolSlug/teacher/attendance" element={<FeatureRoute feature="taptimeEnabled"><AttendanceReports /></FeatureRoute>} />
                    <Route path="/:schoolSlug/teacher/weekly-report" element={<FeatureRoute feature="taptimeEnabled"><EmployeeWeeklyReport /></FeatureRoute>} />
                    <Route path="/:schoolSlug/teacher/offer-letter" element={<FeatureRoute feature="offerLetterEnabled"><OfferLetterPage /></FeatureRoute>} />
                    <Route path="/:schoolSlug/teacher/documents" element={<FeatureRoute feature="employeeManagementEnabled"><MyDocuments audience="employee" noLayout /></FeatureRoute>} />
                    <Route path="/:schoolSlug/teacher/my-tasks" element={<FeatureRoute feature="taskManagementEnabled"><EmployeeMyTasks /></FeatureRoute>} />
                    <Route path="/:schoolSlug/teacher/my-tasks/:projectId" element={<FeatureRoute feature="taskManagementEnabled"><ProjectBoard /></FeatureRoute>} />
                    <Route path="/:schoolSlug/teacher/external-links" element={<ExternalLinks />} />
                    <Route path="/:schoolSlug/teacher/calendar" element={<FeatureRoute feature="calendarEnabled"><SchoolCalendar readOnly /></FeatureRoute>} />
                    <Route path="/:schoolSlug/teacher/profile" element={<ProfilePage noLayout />} />
                    <Route path="/:schoolSlug/teacher/surveys/:surveyId/respond" element={<SurveyRespond noLayout />} />
                    <Route path="/:schoolSlug/teacher/surveys/:surveyId/my-response" element={<SurveyResponseView noLayout />} />
                  </Route>
                  {/* Full-screen views — own layout */}
                  <Route path="/:schoolSlug/teacher/form/:formId" element={<FeatureRoute feature="employeeManagementEnabled"><EmployeeFormView /></FeatureRoute>} />
                  <Route path="/:schoolSlug/teacher/offer-letter/view" element={<FeatureRoute feature="offerLetterEnabled"><OfferLetterFormView /></FeatureRoute>} />
                  {/* Vendor portal pages — shared sidebar layout */}
                  <Route element={<VendorLayoutRoute />}>
                    <Route path="/:schoolSlug/vendor/dashboard" element={<FeatureRoute feature="vendorManagementEnabled"><VendorDashboard /></FeatureRoute>} />
                    <Route path="/:schoolSlug/vendor/surveys" element={<FeatureRoute feature="surveyEnabled"><VendorSurveys /></FeatureRoute>} />
                    <Route path="/:schoolSlug/vendor/surveys/:surveyId/respond" element={<FeatureRoute feature="surveyEnabled"><SurveyRespond noLayout /></FeatureRoute>} />
                    <Route path="/:schoolSlug/vendor/surveys/:surveyId/my-response" element={<FeatureRoute feature="surveyEnabled"><SurveyResponseView noLayout /></FeatureRoute>} />
                    <Route path="/:schoolSlug/vendor/profile" element={<ProfilePage noLayout />} />
                    <Route path="/:schoolSlug/vendor/my-tasks" element={<FeatureRoute feature="taskManagementEnabled"><EmployeeMyTasks /></FeatureRoute>} />
                    <Route path="/:schoolSlug/vendor/my-tasks/:projectId" element={<FeatureRoute feature="taskManagementEnabled"><ProjectBoard /></FeatureRoute>} />
                    <Route path="/:schoolSlug/vendor/calendar" element={<FeatureRoute feature="calendarEnabled"><SchoolCalendar readOnly /></FeatureRoute>} />
                  </Route>
                  {/* Vendor full-screen views — own layout */}
                  <Route path="/:schoolSlug/vendor/form/:formId" element={<FeatureRoute feature="vendorManagementEnabled"><VendorFormView /></FeatureRoute>} />
                  {/* Survey respond/view — inside SubdomainGuard for SPA navigation; anonymous access handled by SubdomainGuard */}
                  <Route path="/:schoolSlug/surveys/:surveyId/respond" element={<SurveyRespond />} />
                  <Route path="/:schoolSlug/surveys/:surveyId/my-response" element={<SurveyResponseView />} />
                </Route>
                <Route path="/teacher/dashboard" element={<Navigate to="/" replace />} />
                {/* Profile routes */}
                <Route path="/:schoolSlug/profile" element={<ProfilePage />} />
                <Route path="/help" element={<ProtectedRoute>
                  <ParentHelpCenter />
                </ProtectedRoute>} />
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/set-password" element={<SetPassword />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />

            {/* Fallback Admin Routes (redirecting to school-scoped paths) */}
            <Route element={<ProtectedRoute>
                  <Outlet />
                </ProtectedRoute>}>
                  <Route path="/admin" element={<NavigateToAdmin />} />
                  <Route path="/admin/*" element={<NavigateToAdmin />} />
                </Route>

                {/* School-Scoped Admin Routes */}
                <Route element={<SubdomainGuard />}>
                  <Route element={<AdminLayoutRoute />}>
                    <Route path="/:schoolSlug/admin" element={<AdminDashboard />} />
                    <Route path="/:schoolSlug/admin/classrooms" element={<FeatureRoute feature="parentManagementEnabled"><PermissionRoute permission="student_classrooms"><ClassroomManagement /></PermissionRoute></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/classrooms/:classroomId" element={<FeatureRoute feature="parentManagementEnabled"><PermissionRoute permission="student_classrooms"><ClassroomDetails /></PermissionRoute></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/forms" element={<FeatureRoute feature="parentManagementEnabled"><PermissionRoute permission="student_forms"><FormsManagement /></PermissionRoute></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/forms/due" element={<FeatureRoute feature="parentManagementEnabled"><PermissionRoute permission="student_forms"><DueForms /></PermissionRoute></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/forms/review" element={<FeatureRoute feature="parentManagementEnabled"><PermissionRoute permission="student_forms"><FormReviewQueue kind="student" /></PermissionRoute></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/documents" element={<FeatureRoute feature="parentManagementEnabled"><PermissionRoute permission="student_documents"><DocumentWorkspace audience="student" mode="manage" /></PermissionRoute></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/documents/due" element={<FeatureRoute feature="parentManagementEnabled"><PermissionRoute permission="student_documents"><DocumentDueWorkspace audience="student" /></PermissionRoute></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/documents/expiry" element={<FeatureRoute feature="parentManagementEnabled"><PermissionRoute permission="student_documents"><DocumentExpiryWorkspace audience="student" /></PermissionRoute></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/documents/review" element={<FeatureRoute feature="parentManagementEnabled"><PermissionRoute permission="student_documents"><DocumentWorkspace audience="student" mode="review" /></PermissionRoute></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/documents/review/:documentId" element={<FeatureRoute feature="parentManagementEnabled"><PermissionRoute permission="student_documents"><DocumentWorkspace audience="student" mode="review" /></PermissionRoute></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/documents/:requestId" element={<FeatureRoute feature="parentManagementEnabled"><PermissionRoute permission="student_documents"><DocumentRequestAssignments audience="student" /></PermissionRoute></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/forms/view/:formId" element={<FeatureRoute feature="parentManagementEnabled"><PermissionRoute permission="student_forms"><FormView /></PermissionRoute></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/form-assignments" element={<FeatureRoute feature="parentManagementEnabled"><PermissionRoute permission="student_forms"><ClassroomFormAssignment /></PermissionRoute></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/parents" element={<FeatureRoute feature="parentManagementEnabled"><PermissionRoute permission="student_parents"><ParentManagement /></PermissionRoute></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/parents/:parentId" element={<FeatureRoute feature="parentManagementEnabled"><PermissionRoute permission="student_parents"><ParentDetails /></PermissionRoute></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/students" element={<FeatureRoute feature="parentManagementEnabled"><PermissionRoute permission="student_students"><StudentManagement /></PermissionRoute></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/teachers" element={<FeatureRoute feature="employeeManagementEnabled"><PermissionRoute permission="employee_employees"><EmployeeManagement /></PermissionRoute></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/time-tracking" element={<FeatureRoute feature="taptimeEnabled"><PermissionRoute permission="taptime_log"><TimeTracking /></PermissionRoute></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/salary-report" element={<FeatureRoute feature="taptimeEnabled"><PermissionRoute permission="taptime_salary_report"><SalaryReport /></PermissionRoute></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/weekly-report" element={<FeatureRoute feature="taptimeEnabled"><PermissionRoute permission="taptime_weekly_report"><WeeklyReport /></PermissionRoute></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/report-settings" element={<FeatureRoute feature="taptimeEnabled"><PermissionRoute permission="taptime_report_settings"><ReportSettings /></PermissionRoute></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/taptime-integration" element={<FeatureRoute feature="taptimeEnabled"><PermissionRoute permission="taptime_integration"><TapTimeIntegration /></PermissionRoute></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/teachers/:teacherId" element={<FeatureRoute feature="employeeManagementEnabled"><PermissionRoute permission="employee_employees"><EmployeeDetails /></PermissionRoute></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/staff-forms" element={<FeatureRoute feature="employeeManagementEnabled"><PermissionRoute permission="employee_forms"><EmployeeFormsManagement /></PermissionRoute></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/staff-forms/due" element={<FeatureRoute feature="employeeManagementEnabled"><PermissionRoute permission="employee_forms"><EmployeeDueForms /></PermissionRoute></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/staff-forms/review" element={<FeatureRoute feature="employeeManagementEnabled"><PermissionRoute permission="employee_forms"><FormReviewQueue kind="teacher" /></PermissionRoute></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/staff-forms/view/:formId" element={<FeatureRoute feature="employeeManagementEnabled"><PermissionRoute permission="employee_forms"><FormView /></PermissionRoute></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/forms/:formId" element={<FeatureRoute feature="parentManagementEnabled"><PermissionRoute permission="student_forms"><FormAssignmentsDetail audience="student" /></PermissionRoute></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/staff-forms/:formId" element={<FeatureRoute feature="employeeManagementEnabled"><PermissionRoute permission="employee_forms"><FormAssignmentsDetail audience="employee" /></PermissionRoute></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/staff-documents" element={<FeatureRoute feature="employeeManagementEnabled"><PermissionRoute permission="employee_documents"><DocumentWorkspace audience="employee" mode="manage" /></PermissionRoute></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/staff-documents/due" element={<FeatureRoute feature="employeeManagementEnabled"><PermissionRoute permission="employee_documents"><DocumentDueWorkspace audience="employee" /></PermissionRoute></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/staff-documents/expiry" element={<FeatureRoute feature="employeeManagementEnabled"><PermissionRoute permission="employee_documents"><DocumentExpiryWorkspace audience="employee" /></PermissionRoute></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/staff-documents/review" element={<FeatureRoute feature="employeeManagementEnabled"><PermissionRoute permission="employee_documents"><DocumentWorkspace audience="employee" mode="review" /></PermissionRoute></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/staff-documents/review/:documentId" element={<FeatureRoute feature="employeeManagementEnabled"><PermissionRoute permission="employee_documents"><DocumentWorkspace audience="employee" mode="review" /></PermissionRoute></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/staff-documents/:requestId" element={<FeatureRoute feature="employeeManagementEnabled"><PermissionRoute permission="employee_documents"><DocumentRequestAssignments audience="employee" /></PermissionRoute></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/offer-letters" element={<FeatureRoute feature="offerLetterEnabled"><PermissionRoute permission="employee_offer_letters"><OfferLetterManagement /></PermissionRoute></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/offer-letters/review" element={<FeatureRoute feature="offerLetterEnabled"><PermissionRoute permission="employee_offer_letters"><OfferLetterReview /></PermissionRoute></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/offer-letters/review/:offerId" element={<FeatureRoute feature="offerLetterEnabled"><PermissionRoute permission="employee_offer_letters"><OfferLetterReviewDetail /></PermissionRoute></FeatureRoute>} />
                    {/* Admin vendor management */}
                    <Route path="/:schoolSlug/admin/vendors" element={<FeatureRoute feature="vendorManagementEnabled"><PermissionRoute permission="vendor_vendors"><VendorManagement /></PermissionRoute></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/vendors/:vendorId" element={<FeatureRoute feature="vendorManagementEnabled"><PermissionRoute permission="vendor_vendors"><VendorDetail /></PermissionRoute></FeatureRoute>} />
                    {/* Admin own offer letter (first-login gate) */}
                    <Route path="/:schoolSlug/admin/offer-letter" element={<FeatureRoute feature="offerLetterEnabled"><AdminOfferLetterPage /></FeatureRoute>} />
                    {/* Admin self-service: unified forms & documents */}
                    <Route path="/:schoolSlug/admin/my-space" element={<FeatureRoute feature="employeeManagementEnabled"><AdminMySpace /></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/admin-management" element={<PermissionRoute permission="staff_admins"><AdminManagement /></PermissionRoute>} />
                    <Route path="/:schoolSlug/admin/admin-management/:adminId" element={<PermissionRoute permission="staff_admins"><AdminDetailPage /></PermissionRoute>} />
                    <Route path="/:schoolSlug/admin/superadmin-management" element={<PermissionRoute permission="staff_superadmins"><SchoolSuperAdminManagement /></PermissionRoute>} />
                    <Route path="/:schoolSlug/admin/superadmin-management/:superAdminId" element={<PermissionRoute permission="staff_superadmins"><SuperAdminDetailPage /></PermissionRoute>} />
                    <Route path="/:schoolSlug/admin/super-admin-management" element={<SuperAdminManagement />} />
                    <Route path="/:schoolSlug/admin/users" element={<UserManagement />} />
                    <Route path="/:schoolSlug/admin/csv-upload" element={<AdminCSVUploadPage />} />
                    <Route path="/:schoolSlug/admin/requests" element={<FeatureRoute feature="expenseManagementEnabled"><PermissionRoute permission="employee_expenses"><RequestsRouter /></PermissionRoute></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/surveys/parents" element={<FeatureRoute feature="surveyEnabled"><PermissionRoute permission="student_surveys"><SurveyManagement audienceGroup="parent" /></PermissionRoute></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/surveys/staff" element={<FeatureRoute feature="surveyEnabled"><PermissionRoute permission="employee_surveys"><SurveyManagement audienceGroup="employee" /></PermissionRoute></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/surveys/create" element={<FeatureRoute feature="surveyEnabled"><PermissionRoute permissions={['student_surveys', 'employee_surveys']}><SurveyCreate /></PermissionRoute></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/my-surveys" element={<FeatureRoute feature="surveyEnabled"><PermissionRoute permissions={['student_surveys', 'employee_surveys']}><AdminSurveys /></PermissionRoute></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/surveys/:surveyId" element={<FeatureRoute feature="surveyEnabled"><PermissionRoute permissions={['student_surveys', 'employee_surveys']}><SurveyReport /></PermissionRoute></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/conferences" element={<FeatureRoute feature="conferenceEnabled"><PermissionRoute permission="student_conferences"><AdminConferences /></PermissionRoute></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/conferences/:id" element={<FeatureRoute feature="conferenceEnabled"><PermissionRoute permission="student_conferences"><AdminConferenceDetail /></PermissionRoute></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/drive" element={<FeatureRoute feature="driveEnabled"><AdminDrive /></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/tasks" element={<FeatureRoute feature="taskManagementEnabled"><ProjectsHome /></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/tasks/:projectId" element={<FeatureRoute feature="taskManagementEnabled"><ProjectBoard /></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/calendar" element={<FeatureRoute feature="calendarEnabled"><SchoolCalendar /></FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/external-links" element={<ExternalLinks />} />
                    <Route path="/:schoolSlug/admin/settings" element={<Settings />} />
                    <Route path="/:schoolSlug/admin/expenses" element={<FeatureRoute feature="expenseManagementEnabled">
                      <PermissionRoute permission="employee_expenses"><SuperAdminExpenses /></PermissionRoute>
                    </FeatureRoute>} />
                    <Route path="/:schoolSlug/admin/help" element={<HelpCenter />} />
                    <Route path="/:schoolSlug/admin/profile" element={<ProfilePage noLayout />} />
                    <Route path="/:schoolSlug/admin/surveys/:surveyId/respond" element={<SurveyRespond noLayout />} />
                    <Route path="/:schoolSlug/admin/surveys/:surveyId/my-response" element={<SurveyResponseView noLayout />} />
                    <Route path="/:schoolSlug/admin/my-form/:formId" element={<FeatureRoute feature="employeeManagementEnabled"><EmployeeFormView /></FeatureRoute>} />
                  </Route>
                  {/* Full-screen views — own layout, must be outside AdminLayoutRoute */}
                  <Route path="/:schoolSlug/admin/offer-letter/view" element={<FeatureRoute feature="offerLetterEnabled"><OfferLetterFormView /></FeatureRoute>} />
                </Route>

                {/* SuperAdmin Routes */}
                <Route element={<ProtectedRoute>
                  <Outlet />
                </ProtectedRoute>}>
                  <Route path="/superadmin-arjava" element={<SuperAdminDashboard />} />
                  <Route path="/superadmin-arjava/schools" element={<SchoolManagement />} />
                  <Route path="/superadmin-arjava/clients" element={<ClientManagement />} />
                  <Route path="/superadmin-arjava/csv-upload" element={<SuperAdminCSVUploadPage />} />
                  <Route path="/superadmin-arjava/subscription" element={<SubscriptionManagement />} />
                  <Route path="/superadmin-arjava/requests" element={<SuperAdminRequests />} />
                  <Route path="/superadmin-arjava/expenses" element={<SuperAdminExpenses />} />
                  <Route path="/superadmin-arjava/settings" element={<Settings />} />
                </Route>

                {/* Public offer letter redirect — marks viewed then redirects to Fillout */}
                <Route path="/offer-letter/view/:offerId" element={<OfferLetterPublicView />} />

                {/* 404 Catch-all */}
                <Route path="*" element={<NotFound />} />

              </Routes>
              </ImpersonationProvider>
            </BrowserRouter>
            </NavCountsProvider>
          </NotificationsProvider>
        </ToastProvider>
      </UserProvider>
    </AuthProvider>
  </AuthErrorBoundary>;
}
