import { useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion, type Variants } from "framer-motion";
import {
  Briefcase,
  FileCheck2,
  GitCompare,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { AmbientBackground } from "@/components/motion/AmbientBackground";
import { backdropVariants, modalVariants, MOTION_EASE, pageVariants } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const navItems = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/jobs", label: "Jobs Management", icon: Briefcase },
  { to: "/candidates", label: "Candidates", icon: Users },
  { to: "/screenings", label: "Screening Results", icon: FileCheck2 },
  { to: "/compare", label: "Candidate Comparison", icon: GitCompare },
  { to: "/history", label: "Screening History", icon: History },
  { to: "/settings", label: "Settings", icon: Settings },
];

const navListVariants: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.045, delayChildren: 0.04 } },
};

const navItemVariants: Variants = {
  hidden: { opacity: 0, x: -14 },
  show: { opacity: 1, x: 0, transition: { duration: 0.28, ease: MOTION_EASE } },
  hover: { x: 4 },
  tap: { scale: 0.97 },
};

const iconVariants: Variants = {
  hover: {
    rotate: -10,
    scale: 1.16,
    transition: { type: "spring", stiffness: 420, damping: 18 },
  },
  tap: { scale: 0.86 },
};

const labelVariants: Variants = {
  hover: { x: 3, transition: { duration: 0.18, ease: MOTION_EASE } },
};

const pillTransition = { type: "spring" as const, stiffness: 390, damping: 31 };

function SidebarNavItem({
  item,
  layoutKey,
  isMobile,
  reduced,
  onNavigate,
}: {
  item: (typeof navItems)[number];
  layoutKey: string;
  isMobile: boolean;
  reduced: boolean | null;
  onNavigate: () => void;
}) {
  const [clickPulse, setClickPulse] = useState(0);
  const Icon = item.icon;

  return (
    <motion.div
      variants={navItemVariants}
      whileHover={reduced ? undefined : "hover"}
      whileTap={reduced ? undefined : "tap"}
      transition={{ type: "spring", stiffness: 420, damping: 28 }}
    >
      <NavLink
        to={item.to}
        end={item.to === "/jobs"}
        onClick={() => {
          setClickPulse((count) => count + 1);
          onNavigate();
        }}
        className={({ isActive }) =>
          cn(
            "group relative flex items-center gap-3 overflow-hidden rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-150",
            isActive ? "text-blue-700" : "text-slate-600 hover:text-slate-900"
          )
        }
      >
        {({ isActive }) => (
          <>
            {isActive && (
              <motion.span
                layoutId={`nav-pill-${layoutKey}`}
                transition={pillTransition}
                className="absolute inset-0 rounded-lg bg-gradient-to-r from-blue-50 to-purple-50 ring-1 ring-blue-100/80 shadow-xs"
              />
            )}
            <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center">
              {isActive && (
                <motion.span
                  layoutId={`nav-bar-${layoutKey}`}
                  transition={pillTransition}
                  className="h-5 w-1 rounded-r-full bg-gradient-to-b from-blue-600 to-purple-600"
                />
              )}
            </span>

            {clickPulse > 0 && !reduced && (
              <span className="pointer-events-none absolute inset-y-0 left-0 flex w-14 items-center overflow-hidden rounded-lg">
                <motion.span
                  key={clickPulse}
                  initial={{ opacity: 0.55, scale: 0.2 }}
                  animate={{ opacity: 0, scale: 2.6 }}
                  transition={{ duration: 0.42, ease: "easeOut" }}
                  className="ml-4 h-10 w-10 shrink-0 rounded-full bg-blue-400/40"
                />
              </span>
            )}

            <motion.span
              variants={iconVariants}
              className={cn(
                "relative z-10 inline-flex shrink-0",
                isActive ? "text-blue-600" : "text-slate-500 group-hover:text-slate-800"
              )}
            >
              <Icon className="h-4 w-4" />
            </motion.span>
            <motion.span variants={labelVariants} className="relative z-10">
              {item.label}
            </motion.span>
          </>
        )}
      </NavLink>
    </motion.div>
  );
}

export function AppLayout() {
  const { user, isPreviewMode, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [confirmSignOutOpen, setConfirmSignOutOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const prefersReduced = useReducedMotion();

  const handleConfirmSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      setConfirmSignOutOpen(false);
      navigate("/login");
    } finally {
      setSigningOut(false);
    }
  };

  const renderNavContent = (isMobile: boolean) => (
    <div className="flex h-full flex-col bg-white/90 backdrop-blur-xl">
      <div className="flex h-16 items-center justify-between border-b px-6">
        <div className="flex items-center gap-2.5">
          <motion.div
            whileHover={prefersReduced ? undefined : { rotate: 6, scale: 1.05 }}
            animate={
              prefersReduced
                ? undefined
                : {
                    boxShadow: [
                      "0 0 0 0 rgba(99,102,241,0)",
                      "0 0 18px 3px rgba(139,92,246,0.35)",
                      "0 0 0 0 rgba(99,102,241,0)",
                    ],
                  }
            }
            transition={{
              rotate: { duration: 0.2, ease: MOTION_EASE },
              scale: { duration: 0.2, ease: MOTION_EASE },
              boxShadow: { duration: 3.6, repeat: Infinity, ease: "easeInOut" },
            }}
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
          <motion.button
            type="button"
            aria-label="Close navigation menu"
            whileHover={prefersReduced ? undefined : { scale: 1.08, rotate: 90 }}
            whileTap={prefersReduced ? undefined : { scale: 0.9 }}
            className="rounded-md p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            onClick={() => setMobileOpen(false)}
          >
            <X className="h-5 w-5" />
          </motion.button>
        )}
      </div>

      <motion.nav
        variants={navListVariants}
        initial="hidden"
        animate="show"
        className="flex-1 space-y-1 overflow-y-auto p-4"
      >
        {navItems.map((item) => (
          <SidebarNavItem
            key={item.to}
            item={item}
            layoutKey={isMobile ? "mobile" : "desktop"}
            isMobile={isMobile}
            reduced={prefersReduced}
            onNavigate={() => {
              if (isMobile) setMobileOpen(false);
            }}
          />
        ))}
      </motion.nav>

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
        <motion.div
          whileHover={prefersReduced ? undefined : { x: 3 }}
          whileTap={prefersReduced ? undefined : { scale: 0.97 }}
          transition={{ type: "spring", stiffness: 420, damping: 28 }}
        >
          <Button
            variant="outline"
            size="sm"
            className="w-full justify-start gap-2"
            onClick={() => setConfirmSignOutOpen(true)}
          >
            <LogOut className="h-4 w-4" />
            {isPreviewMode ? "Exit Preview" : "Sign Out"}
          </Button>
        </motion.div>
      </div>
    </div>
  );

  return (
    <div className="relative isolate flex min-h-screen bg-slate-50">
      <AmbientBackground />

      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-slate-200/80 lg:block">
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
              transition={{ type: "spring", stiffness: 360, damping: 34 }}
              className="relative z-50 w-64 border-r bg-white/95 shadow-xl backdrop-blur-xl"
            >
              {renderNavContent(true)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <div className="relative z-10 flex flex-1 flex-col lg:ml-64">
        {/* Mobile topbar */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b bg-white/85 px-4 backdrop-blur lg:hidden">
          <motion.button
            type="button"
            aria-label="Open navigation menu"
            whileHover={prefersReduced ? undefined : { scale: 1.08 }}
            whileTap={prefersReduced ? undefined : { scale: 0.9 }}
            className="rounded-md p-1.5 text-slate-600 transition-colors hover:bg-slate-100"
            onClick={() => setMobileOpen(true)}
          >
            <Menu className="h-5 w-5" />
          </motion.button>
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

      {/* Sign Out Confirmation Modal */}
      <AnimatePresence>
        {confirmSignOutOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              variants={backdropVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
              onClick={() => !signingOut && setConfirmSignOutOpen(false)}
            />
            <motion.div
              variants={modalVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              role="dialog"
              aria-modal="true"
              aria-labelledby="signout-dialog-title"
              className="relative z-10 w-full max-w-sm rounded-xl border bg-white p-6 shadow-xl"
            >
              <h3 id="signout-dialog-title" className="text-lg font-semibold text-slate-900">
                {isPreviewMode ? "Exit Preview Mode?" : "Sign out of HireWise AI?"}
              </h3>
              <p className="mt-2 text-sm text-slate-600">
                {isPreviewMode
                  ? "You will return to the login screen."
                  : "You will need to sign in again to access your recruitment workspace."}
              </p>
              <div className="mt-5 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setConfirmSignOutOpen(false)}
                  disabled={signingOut}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  onClick={handleConfirmSignOut}
                  disabled={signingOut}
                  className="gap-1.5"
                >
                  <LogOut className="h-4 w-4" />
                  {signingOut ? "Signing out..." : isPreviewMode ? "Exit Preview" : "Sign Out"}
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
