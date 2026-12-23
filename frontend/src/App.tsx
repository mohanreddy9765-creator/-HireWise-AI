import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "framer-motion";
import { AuthProvider } from "@/context/AuthContext";
import { ProtectedRoute } from "@/components/layout/ProtectedRoute";
import { AppLayout } from "@/components/layout/AppLayout";
import { LoginPage } from "@/pages/auth/LoginPage";
import { SignupPage } from "@/pages/auth/SignupPage";
import { DashboardPage } from "@/pages/DashboardPage";
import { JobsPage } from "@/pages/JobsPage";
import { CreateJobPage } from "@/pages/CreateJobPage";
import { JobDetailPage } from "@/pages/JobDetailPage";
import { UploadResumePage } from "@/pages/UploadResumePage";
import { CandidatesPage } from "@/pages/CandidatesPage";
import { CandidateDetailPage } from "@/pages/CandidateDetailPage";
import { RankingsPage } from "@/pages/RankingsPage";
import { ScreeningResultsPage } from "@/pages/ScreeningResultsPage";
import { ScreeningReportPage } from "@/pages/ScreeningReportPage";
import { ComparePage } from "@/pages/ComparePage";
import { HistoryPage } from "@/pages/HistoryPage";
import { SettingsPage } from "@/pages/SettingsPage";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 2,
      retryDelay: 3000,
      refetchOnWindowFocus: false,
    },
  },
});

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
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
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
    </MotionConfig>
  );
}

export default App;
