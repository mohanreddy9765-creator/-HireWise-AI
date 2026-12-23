import { useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  Briefcase,
  FileCheck2,
  GitCompare,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  PlusCircle,
  Settings,
  Sparkles,
  Upload,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { backdropVariants, MOTION_EASE, pageVariants } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const navItems = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/jobs", label: "Jobs Management", icon: Briefcase },
  { to: "/jobs/new", label: "Create Job", icon: PlusCircle },
  { to: "/candidates", label: "Candidates", icon: Users },
  { to: "/upload", label: "Resume Upload", icon: Upload },
  { to: "/screenings", label: "Screening Results", icon: FileCheck2 },
  { to: "/compare", label: "Candidate Comparison", icon: GitCompare },
  { to: "/history", label: "Screening History", icon: History },
  { to: "/settings", label: "Settings", icon: Settings },
];

export function AppLayout() {
  const { user, isPreviewMode, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSignOut = async () => {
    await signOut();
    navigate("/login");
  };

  const renderNavContent = (isMobile: boolean) => (
    <div className="flex h-full flex-col bg-white">
      <div className="flex h-16 items-center justify-between border-b px-6">
        <div className="flex items-center gap-2.5">
          <motion.div
            whileHover={{ rotate: 6, scale: 1.05 }}
            transition={{ duration: 0.2, ease: MOTION_EASE }}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-purple-600 text-white shadow-sm"
          >
            <Sparkles className="h-5 w-5" />
          </motion.div>
          <div>
            <div className="text-base font-bold tracking-tight text-slate-900">HireWise AI</div>
            <div className="text-[11px] font-medium text-purple-600">Intelligent Recruitment</div>
          </div>
        </div>
        {isMobile && (
          <button
            type="button"
            aria-label="Close navigation menu"
            className="rounded-md p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            onClick={() => setMobileOpen(false)}
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-4">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/jobs"}
              onClick={() => {
                if (isMobile) setMobileOpen(false);
              }}
              className={({ isActive }) =>
                cn(
                  "group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-150 ease-out",
                  isActive
                    ? "bg-gradient-to-r from-blue-50 to-purple-50 text-blue-700 ring-1 ring-blue-100/80 shadow-xs"
                    : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={cn(
                      "absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-gradient-to-b from-blue-600 to-purple-600 transition-all duration-150",
                      isActive ? "opacity-100 scale-y-100" : "opacity-0 scale-y-50"
                    )}
                  />
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0 transition-colors duration-150",
                      isActive ? "text-blue-600" : "text-slate-500 group-hover:text-slate-800"
                    )}
                  />
                  <span>{item.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t p-4">
        <div
          className="mb-3 truncate px-2 text-xs text-slate-500"
          title={user?.email || "UI Preview Mode"}
        >
          {isPreviewMode ? (
            <span className="font-medium text-purple-700">UI Preview Mode</span>
          ) : (
            <>
              Signed in as <span className="font-medium text-slate-800">{user?.email}</span>
            </>
          )}
        </div>
        <Button variant="outline" size="sm" className="w-full justify-start gap-2" onClick={handleSignOut}>
          <LogOut className="h-4 w-4" />
          {isPreviewMode ? "Exit Preview" : "Sign Out"}
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-slate-200/80 bg-white lg:block">
        {renderNavContent(false)}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            <motion.div
              variants={backdropVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.26, ease: MOTION_EASE }}
              className="relative z-50 w-64 border-r bg-white shadow-xl"
            >
              {renderNavContent(true)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <div className="flex flex-1 flex-col lg:ml-64">
        {/* Mobile topbar */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b bg-white/90 px-4 backdrop-blur lg:hidden">
          <button
            type="button"
            aria-label="Open navigation menu"
            className="rounded-md p-1.5 text-slate-600 transition-colors hover:bg-slate-100"
            onClick={() => setMobileOpen(true)}
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="text-sm font-semibold text-slate-900">HireWise AI</span>
          <div className="w-8" />
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl">
            <motion.div
              key={location.pathname}
              variants={pageVariants}
              initial="initial"
              animate="animate"
            >
              <Outlet />
            </motion.div>
          </div>
        </main>
      </div>
    </div>
  );
}
