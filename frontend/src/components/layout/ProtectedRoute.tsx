import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";

export function ProtectedRoute() {
  const { user, loading, isPreviewMode } = useAuth();

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50">
        <div className="text-sm font-medium text-slate-600">Loading HireWise AI...</div>
      </div>
    );
  }

  if (!user && !isPreviewMode) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}
