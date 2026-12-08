/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
import React, { Suspense, lazy } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import AppShell from "./components/layout/AppShell";
import { Watermark } from "./components/Watermark";
import {
  AcceptInvitePage,
  ForgotPasswordPage,
  LoginPage,
  ResetPasswordPage,
  SignupPage,
} from "./pages/AuthPages";
import { LandingPage, NotFoundPage, PrivacyPage, TermsPage } from "./pages/PublicPages";

const OnboardingPage = lazy(() => import("./pages/OnboardingPage"));
const DashboardPage = lazy(() => import("./pages/DashboardPage"));
const AppointmentsPage = lazy(() => import("./pages/AppointmentsPage"));
const InboxPage = lazy(() => import("./pages/InboxPage"));
const ReceptionistPage = lazy(() => import("./pages/ReceptionistPage"));
const PublicChatPage = lazy(() => import("./pages/PublicChatPage"));
const AnalyticsPage = lazy(() => import("./pages/AnalyticsPage"));
const SettingsPage = lazy(() => import("./pages/SettingsPage"));
const CustomersPage = lazy(() =>
  import("./pages/CustomersPage").then((m) => ({ default: m.CustomersPage }))
);
const CustomerDetailPage = lazy(() =>
  import("./pages/CustomersPage").then((m) => ({ default: m.CustomerDetailPage }))
);
const ServicesPage = lazy(() =>
  import("./pages/ServicesAndTeamPage").then((m) => ({ default: m.ServicesPage }))
);
const TeamPage = lazy(() =>
  import("./pages/ServicesAndTeamPage").then((m) => ({ default: m.TeamPage }))
);
const CallsPage = lazy(() =>
  import("./pages/CallsPage").then((m) => ({ default: m.CallsPage }))
);
const CallDetailPage = lazy(() =>
  import("./pages/CallsPage").then((m) => ({ default: m.CallDetailPage }))
);
const RemindersPage = lazy(() =>
  import("./pages/RemindersAndActivityPage").then((m) => ({ default: m.RemindersPage }))
);
const ActivityLogPage = lazy(() =>
  import("./pages/RemindersAndActivityPage").then((m) => ({ default: m.ActivityLogPage }))
);
const AdminLayout = lazy(() =>
  import("./pages/AdminPages").then((m) => ({ default: m.AdminLayout }))
);
const AdminOverviewPage = lazy(() =>
  import("./pages/AdminPages").then((m) => ({ default: m.AdminOverviewPage }))
);
const AdminOrgsPage = lazy(() =>
  import("./pages/AdminPages").then((m) => ({ default: m.AdminOrgsPage }))
);
const AdminOrgDetailPage = lazy(() =>
  import("./pages/AdminPages").then((m) => ({ default: m.AdminOrgDetailPage }))
);
const AdminUsersPage = lazy(() =>
  import("./pages/AdminPages").then((m) => ({ default: m.AdminUsersPage }))
);
const AdminSystemPage = lazy(() =>
  import("./pages/AdminPages").then((m) => ({ default: m.AdminSystemPage }))
);

function PageLoader() {
  return (
    <div className="min-h-[40vh] flex items-center justify-center text-sm text-[var(--ink-2)]">
      Loading...
    </div>
  );
}

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { loading, authenticated } = useAuth();
  const location = useLocation();

  if (loading) return <PageLoader />;
  if (!authenticated) {
    return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />;
  }
  return <>{children}</>;
}

function RequireAdmin({ children }: { children: React.ReactNode }) {
  const { loading, authenticated, user } = useAuth();
  if (loading) return <PageLoader />;
  if (!authenticated) return <Navigate to="/login" replace />;
  if (!user?.isPlatformAdmin) return <Navigate to="/app" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light" switchable>
        <AuthProvider>
          <TooltipProvider>
            <Toaster position="top-right" />
            <BrowserRouter>
              <Suspense fallback={<PageLoader />}>
                <Routes>
                  {/* Public */}
                  <Route path="/" element={<LandingPage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/signup" element={<SignupPage />} />
                  <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                  <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
                  <Route path="/invite/:token" element={<AcceptInvitePage />} />
                  <Route path="/chat/:orgSlug" element={<PublicChatPage />} />
                  <Route path="/privacy" element={<PrivacyPage />} />
                  <Route path="/terms" element={<TermsPage />} />
                  <Route path="/404" element={<NotFoundPage />} />

                  {/* Authenticated App */}
                  <Route
                    path="/app"
                    element={
                      <RequireAuth>
                        <AppShell />
                      </RequireAuth>
                    }
                  >
                    <Route index element={<DashboardPage />} />
                    <Route path="onboarding" element={<OnboardingPage />} />
                    <Route path="inbox" element={<InboxPage />} />
                    <Route path="inbox/:id" element={<InboxPage />} />
                    <Route path="calls" element={<CallsPage />} />
                    <Route path="calls/:id" element={<CallDetailPage />} />
                    <Route path="appointments" element={<AppointmentsPage />} />
                    <Route path="customers" element={<CustomersPage />} />
                    <Route path="customers/:id" element={<CustomerDetailPage />} />
                    <Route path="services" element={<ServicesPage />} />
                    <Route path="team" element={<TeamPage />} />
                    <Route path="receptionist" element={<ReceptionistPage />} />
                    <Route path="reminders" element={<RemindersPage />} />
                    <Route path="analytics" element={<AnalyticsPage />} />
                    <Route path="activity" element={<ActivityLogPage />} />
                    <Route path="settings" element={<Navigate to="/app/settings/business" replace />} />
                    <Route path="settings/:tab" element={<SettingsPage />} />
                  </Route>

                  {/* Platform Admin */}
                  <Route
                    path="/admin"
                    element={
                      <RequireAdmin>
                        <AdminLayout />
                      </RequireAdmin>
                    }
                  >
                    <Route index element={<AdminOverviewPage />} />
                    <Route path="organizations" element={<AdminOrgsPage />} />
                    <Route path="organizations/:id" element={<AdminOrgDetailPage />} />
                    <Route path="users" element={<AdminUsersPage />} />
                    <Route path="system" element={<AdminSystemPage />} />
                  </Route>

                  <Route path="*" element={<NotFoundPage />} />
                </Routes>
              </Suspense>
            </BrowserRouter>
            <Watermark />
          </TooltipProvider>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
