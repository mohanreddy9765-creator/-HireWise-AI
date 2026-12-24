import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "framer-motion";
import { AuthProvider } from "@/context/AuthContext";
import { ProtectedRoute } from "@/components/layout/ProtectedRoute";
import { AppLayout } from "@/components/layout/AppLayout";

const LoginPage = lazy(() => import("@/pages/auth/LoginPage").then((m) => ({ default: m.LoginPage })));
const SignupPage = lazy(() => import("@/pages/auth/SignupPage").then((m) => ({ default: m.SignupPage })));
const DashboardPage = lazy(() => import("@/pages/DashboardPage").then((m) => ({ default: m.DashboardPage })));
const JobsPage = lazy(() => import("@/pages/JobsPage").then((m) => ({ default: m.JobsPage })));
const CreateJobPage = lazy(() => import("@/pages/CreateJobPage").then((m) => ({ default: m.CreateJobPage })));
const JobDetailPage = lazy(() => import("@/pages/JobDetailPage").then((m) => ({ default: m.JobDetailPage })));
const UploadResumePage = lazy(() => import("@/pages/UploadResumePage").then((m) => ({ default: m.UploadResumePage })));
const CandidatesPage = lazy(() => import("@/pages/CandidatesPage").then((m) => ({ default: m.CandidatesPage })));
const CandidateDetailPage = lazy(() => import("@/pages/CandidateDetailPage").then((m) => ({ default: m.CandidateDetailPage })));
const RankingsPage = lazy(() => import("@/pages/RankingsPage").then((m) => ({ default: m.RankingsPage })));
const ScreeningResultsPage = lazy(() => import("@/pages/ScreeningResultsPage").then((m) => ({ default: m.ScreeningResultsPage })));
const ScreeningReportPage = lazy(() => import("@/pages/ScreeningReportPage").then((m) => ({ default: m.ScreeningReportPage })));
const ComparePage = lazy(() => import("@/pages/ComparePage").then((m) => ({ default: m.ComparePage })));
const HistoryPage = lazy(() => import("@/pages/HistoryPage").then((m) => ({ default: m.HistoryPage })));
const SettingsPage = lazy(() => import("@/pages/SettingsPage").then((m) => ({ default: m.SettingsPage })));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 10 * 60_000,
      retry: 2,
      retryDelay: 3000,
      refetchOnWindowFocus: false,
    },
  },
});

function RouteFallback() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center text-sm text-slate-500">
      Loading...
    </div>
  );
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <BrowserRouter>
            <Suspense fallback={<RouteFallback />}>
              <Routes>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/signup" element={<SignupPage />} />

                <Route element={<ProtectedRoute />}>
                  <Route element={<AppLayout />}>
                    <Route path="/dashboard" element={<DashboardPage />} />
                    <Route path="/jobs" element={<JobsPage />} />
                    <Route path="/jobs/new" element={<CreateJobPage />} />
                    <Route path="/jobs/:id" element={<JobDetailPage />} />
                    <Route path="/jobs/:id/rankings" element={<RankingsPage />} />
                    <Route path="/upload" element={<Navigate to="/candidates/upload" replace />} />
                    <Route path="/candidates" element={<CandidatesPage />} />
                    <Route path="/candidates/upload" element={<UploadResumePage />} />
                    <Route path="/candidates/:id" element={<CandidateDetailPage />} />
                    <Route path="/screenings" element={<ScreeningResultsPage />} />
                    <Route path="/screenings/:id" element={<ScreeningReportPage />} />
                    <Route path="/compare" element={<ComparePage />} />
                    <Route path="/history" element={<HistoryPage />} />
                    <Route path="/settings" element={<SettingsPage />} />
                  </Route>
                </Route>

                <Route path="*" element={<Navigate to="/dashboard" replace />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </AuthProvider>
      </QueryClientProvider>
    </MotionConfig>
  );
}

export default App;
