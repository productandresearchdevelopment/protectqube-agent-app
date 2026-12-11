"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "motion/react";
import {
  Home,
  Cpu,
  Radio,
  Video,
  Activity,
  BarChart2,
  BarChart3,
  Menu,
  X,
  PanelLeft,
  Sun,
  Moon,
  LogOut,
  ChevronUp,
  SlidersHorizontal,
  Sparkles,
  Search,
  FileText,
} from "lucide-react";
import { useTheme } from "next-themes";
import { useAuthUser } from "@/hooks/useAuthUser";
import { getToken, removeToken } from "@/utils/common";
import { toast } from "sonner";
import { AIPreventiveLogo } from "@/components/ui/AIPreventiveLogo";
import { NotificationBell } from "@/components/layout/NotificationBell";

interface AppLayoutProps {
  title?: string;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
}

export const AppLayout: React.FC<AppLayoutProps> = ({
  title,
  headerRight,
  children,
}) => {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const { user, isPrivileged, haveRoute } = useAuthUser();

  const [mounted, setMounted] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const [reportOpen, setReportOpen] = useState(true);
  const [predictiveOpen, setPredictiveOpen] = useState(true);
  const [menuQuery, setMenuQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);

  const canSeePredictive =
    haveRoute("/predictive") ||
    haveRoute("/predictive/system-health") ||
    haveRoute("/predictive/cellular") ||
    haveRoute("/predictive/dvr-recording");

  const canSeeReports =
    haveRoute("/reports") ||
    haveRoute("/reports/cellular") ||
    haveRoute("/reports/dvr") ||
    haveRoute("/reports/health") ||
    haveRoute("/reports/sla");

  useEffect(() => {
    setMounted(true);
    if (!getToken()) {
      router.push("/auth/login");
    }
  }, [router, pathname]);

  // Route Guard enforcement
  useEffect(() => {
    if (mounted && user && !isPrivileged && user.permissions) {
      if (pathname.startsWith("/auth") || pathname === "/forbidden") return;
      const isAllowed = haveRoute(pathname);
      if (!isAllowed) {
        router.replace("/forbidden");
      }
    }
  }, [mounted, user, pathname, isPrivileged, router, haveRoute]);

  useEffect(() => {
    if (pathname.startsWith("/reports")) {
      setReportOpen(true);
    }
    if (pathname.startsWith("/predictive")) {
      setPredictiveOpen(true);
    }
    setMobileOpen(false);
  }, [pathname]);

  // Cmd/Ctrl + K quick focus sidebar menu search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (desktopCollapsed) setDesktopCollapsed(false);
        setTimeout(() => searchInputRef.current?.focus(), 60);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [desktopCollapsed]);

  const handleLogout = () => {
    removeToken();
    toast.info("Anda telah logout.");
    router.push("/auth/login");
  };

  const q = menuQuery.trim().toLowerCase();
  const matchesQuery = (label: string) => !q || label.toLowerCase().includes(q);

  const primaryItems = [
    {
      label: "Overview",
      href: "/",
      icon: Home,
      allowed: haveRoute("/"),
      active: pathname === "/",
    },
    {
      label: "System Health",
      href: "/system-health",
      icon: Cpu,
      allowed: haveRoute("/system-health"),
      active: pathname === "/system-health",
    },
    {
      label: "Cellular",
      href: "/cellular",
      icon: Radio,
      allowed: haveRoute("/cellular"),
      active: pathname === "/cellular" || pathname === "/cellular-connectivity",
    },
    {
      label: "DVR & Recording",
      href: "/dvr-recording",
      icon: Video,
      allowed: haveRoute("/dvr-recording"),
      active: pathname === "/dvr-recording",
    },
    {
      label: "Analytics",
      href: "/analytics",
      icon: BarChart3,
      allowed: haveRoute("/analytics"),
      active: pathname.startsWith("/analytics"),
    },
  ].filter((item) => item.allowed && matchesQuery(item.label));

  const predictiveItems = [
    {
      label: "System Health",
      href: "/predictive/system-health",
      icon: Cpu,
      allowed: haveRoute("/predictive/system-health"),
      active: pathname === "/predictive/system-health",
    },
    {
      label: "Cellular",
      href: "/predictive/cellular",
      icon: Radio,
      allowed: haveRoute("/predictive/cellular"),
      active: pathname === "/predictive/cellular",
    },
    {
      label: "DVR & Recording",
      href: "/predictive/dvr-recording",
      icon: Video,
      allowed: haveRoute("/predictive/dvr-recording"),
      active: pathname === "/predictive/dvr-recording",
    },
  ].filter((item) => item.allowed && matchesQuery(`predictive ${item.label}`));

  const reportItems = [
    {
      label: "Report Cellular",
      href: "/reports/cellular",
      icon: Radio,
      allowed: haveRoute("/reports/cellular"),
      active: pathname === "/reports/cellular",
    },
    {
      label: "Report DVR",
      href: "/reports/dvr",
      icon: Video,
      allowed: haveRoute("/reports/dvr"),
      active: pathname === "/reports/dvr",
    },
    {
      label: "Report Health",
      href: "/reports/health",
      icon: Activity,
      allowed: haveRoute("/reports/health"),
      active: pathname === "/reports/health",
    },
    {
      label: "Report SLA",
      href: "/reports/sla",
      icon: BarChart2,
      allowed: haveRoute("/reports/sla"),
      active: pathname === "/reports/sla",
    },
  ].filter((item) => item.allowed && matchesQuery(item.label));

  const showConfig = haveRoute("/configuration") && matchesQuery("Configuration");

  const renderNavItem = (
    item: {
      label: string;
      href: string;
      icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
      active: boolean;
    },
    isCollapsed: boolean,
  ) => {
    const Icon = item.icon;
    return (
      <Link
        key={item.href}
        href={item.href}
        title={isCollapsed ? item.label : undefined}
        className={`group flex items-center ${
          isCollapsed ? "justify-center px-2 py-2" : "gap-2.5 px-2.5 py-2"
        } rounded-lg text-[13px] transition-colors ${
          item.active
            ? "bg-[#ff7a59]/10 dark:bg-[#ff7a59]/15 text-[#d94e28] dark:text-[#ff8f73] font-semibold"
            : "text-slate-600 dark:text-slate-300 font-medium hover:bg-slate-100/70 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-white"
        }`}
      >
        <Icon
          strokeWidth={item.active ? 2 : 1.75}
          className={`size-[18px] shrink-0 transition-colors ${
            item.active
              ? "text-[#ff7a59] dark:text-[#ff7a59]"
              : "text-slate-500 dark:text-slate-400 group-hover:text-slate-800 dark:group-hover:text-slate-200"
          }`}
        />
        {!isCollapsed && <span className="truncate">{item.label}</span>}
      </Link>
    );
  };

  const navContent = (isCollapsed: boolean) => (
    <div className="flex flex-col h-full justify-between select-none">
      <div className="flex flex-col min-h-0 flex-1">
        {/* Brand Header (Clean Temelio / Linear style) */}
        <div
          className={`px-3.5 pt-3.5 pb-2.5 flex items-center shrink-0 ${
            isCollapsed ? "justify-center" : "justify-between gap-2"
          }`}
        >
          <Link
            href="/"
            className="flex items-center gap-2.5 min-w-0 group"
            title="ProtectQube AIOPS"
          >
            <AIPreventiveLogo className="size-8 shrink-0 transition-transform group-hover:scale-[1.04]" />
            {!isCollapsed && (
              <span className="text-[17px] font-bold tracking-tight text-slate-900 dark:text-white truncate leading-tight">
                Protect<span className="text-[#ff7a59]">Q</span>ube AIOPS
              </span>
            )}
          </Link>

          <button
            onClick={() => setMobileOpen(false)}
            className="md:hidden text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close menu"
          >
            <X className="size-4.5" strokeWidth={1.75} />
          </button>
        </div>

        {/* Quick Search Bar */}
        {!isCollapsed && (
          <div className="px-3 pb-2.5">
            <div className="relative flex items-center">
              <Search
                strokeWidth={1.75}
                className="size-3.5 text-slate-400 dark:text-slate-500 absolute left-2.5 pointer-events-none"
              />
              <input
                ref={searchInputRef}
                type="text"
                value={menuQuery}
                onChange={(e) => setMenuQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setMenuQuery("");
                    searchInputRef.current?.blur();
                  }
                }}
                placeholder="Search..."
                className="w-full h-8 pl-8 pr-7 text-xs rounded-lg bg-slate-50/90 dark:bg-slate-900/70 border border-slate-200/90 dark:border-slate-800 text-slate-800 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#ff7a59]/60 dark:focus:border-[#ff7a59]/50 focus:bg-white dark:focus:bg-slate-900 transition-colors"
              />
              {menuQuery && (
                <button
                  type="button"
                  onClick={() => setMenuQuery("")}
                  className="absolute right-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  aria-label="Clear menu search"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Scrollable Navigation */}
        <nav
          className={`flex-1 overflow-y-auto px-2.5 pb-3 ${
            isCollapsed ? "space-y-1.5 pt-1" : "space-y-0.5"
          }`}
        >
          {/* Flat Primary Items (Overview, System Health, Cellular, DVR & Recording, Analytics) */}
          {primaryItems.map((item) => renderNavItem(item, isCollapsed))}

          {/* Collapsible Section: Predictive */}
          {canSeePredictive && predictiveItems.length > 0 && (
            <div className={isCollapsed ? "pt-2 border-t border-slate-200/70 dark:border-slate-800/70 mt-2" : "pt-3.5"}>
              {!isCollapsed ? (
                <button
                  type="button"
                  onClick={() => setPredictiveOpen((prev) => !prev)}
                  className="w-full flex items-center justify-between px-2.5 pb-1.5 text-[11px] font-semibold text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 transition-colors cursor-pointer"
                >
                  <span>Predictive</span>
                  <ChevronUp
                    strokeWidth={1.75}
                    className={`size-3.5 transition-transform duration-200 ${
                      predictiveOpen || q ? "" : "rotate-180"
                    }`}
                  />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setDesktopCollapsed(false);
                    setPredictiveOpen(true);
                  }}
                  title="Predictive"
                  className={`w-full flex items-center justify-center px-2 py-2 rounded-lg transition-colors cursor-pointer ${
                    pathname.startsWith("/predictive")
                      ? "bg-[#ff7a59]/10 dark:bg-[#ff7a59]/15 text-[#ff7a59]"
                      : "text-slate-500 dark:text-slate-400 hover:bg-slate-100/70 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  <Sparkles className="size-[18px]" strokeWidth={1.75} />
                </button>
              )}

              <AnimatePresence initial={false}>
                {!isCollapsed && (predictiveOpen || Boolean(q)) && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.18, ease: "easeInOut" }}
                    className="overflow-hidden space-y-0.5"
                  >
                    {predictiveItems.map((item) => renderNavItem(item, false))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* Collapsible Section: Reports */}
          {canSeeReports && reportItems.length > 0 && (
            <div className={isCollapsed ? "pt-1" : "pt-3.5"}>
              {!isCollapsed ? (
                <button
                  type="button"
                  onClick={() => setReportOpen((prev) => !prev)}
                  className="w-full flex items-center justify-between px-2.5 pb-1.5 text-[11px] font-semibold text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 transition-colors cursor-pointer"
                >
                  <span>Reports</span>
                  <ChevronUp
                    strokeWidth={1.75}
                    className={`size-3.5 transition-transform duration-200 ${
                      reportOpen || q ? "" : "rotate-180"
                    }`}
                  />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setDesktopCollapsed(false);
                    setReportOpen(true);
                  }}
                  title="Reports"
                  className={`w-full flex items-center justify-center px-2 py-2 rounded-lg transition-colors cursor-pointer ${
                    pathname.startsWith("/reports")
                      ? "bg-[#ff7a59]/10 dark:bg-[#ff7a59]/15 text-[#ff7a59]"
                      : "text-slate-500 dark:text-slate-400 hover:bg-slate-100/70 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  <FileText className="size-[18px]" strokeWidth={1.75} />
                </button>
              )}

              <AnimatePresence initial={false}>
                {!isCollapsed && (reportOpen || Boolean(q)) && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.18, ease: "easeInOut" }}
                    className="overflow-hidden space-y-0.5"
                  >
                    {reportItems.map((item) => renderNavItem(item, false))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* Bottom Flat Item: Configuration */}
          {showConfig && (
            <div className={isCollapsed ? "pt-2 border-t border-slate-200/70 dark:border-slate-800/70 mt-2" : "pt-3.5"}>
              {!isCollapsed && (
                <div className="px-2.5 pb-1.5 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                  System
                </div>
              )}
              {renderNavItem(
                {
                  label: "Configuration",
                  href: "/configuration",
                  icon: SlidersHorizontal,
                  active: pathname.startsWith("/configuration"),
                },
                isCollapsed,
              )}
            </div>
          )}
        </nav>
      </div>

      {/* Clean Profile Footer */}
      <div className="border-t border-slate-200/80 dark:border-slate-800/80 p-2.5 bg-white dark:bg-[#0a0f1d] shrink-0">
        <div
          className={`flex items-center ${
            isCollapsed ? "justify-center flex-col gap-2" : "justify-between gap-2"
          } px-1 py-0.5 rounded-lg`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200">
              {user?.name ? user.name.charAt(0).toUpperCase() : "A"}
            </span>
            {!isCollapsed && (
              <div className="min-w-0 flex-1">
                <span className="block truncate text-xs font-semibold text-slate-900 dark:text-white leading-tight">
                  {user?.name || "Administrator"}
                </span>
                <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400 leading-tight mt-0.5">
                  {user?.email || user?.role_name || "Super Admin"}
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title="Switch theme (Dark / Light)"
              aria-label="Toggle theme"
            >
              {mounted && theme === "dark" ? (
                <Sun className="size-4 text-amber-400" strokeWidth={1.75} />
              ) : (
                <Moon className="size-4" strokeWidth={1.75} />
              )}
            </button>

            <button
              onClick={handleLogout}
              className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
              title="Log out"
              aria-label="Log out"
            >
              <LogOut className="size-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f6f8fb] dark:bg-[#0c101d] flex text-slate-800 dark:text-slate-100 transition-colors">
      <aside
        className={`hidden md:flex ${
          desktopCollapsed ? "w-[68px]" : "w-60"
        } shrink-0 bg-white dark:bg-[#0a0f1d] min-h-screen text-slate-700 dark:text-slate-200 border-r border-slate-200/80 dark:border-slate-800/80 flex-col sticky top-0 h-screen overflow-hidden transition-all duration-300 ease-in-out`}
      >
        {navContent(desktopCollapsed)}
      </aside>

      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 md:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            />

            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              className="relative w-64 max-w-[82vw] bg-white dark:bg-[#0a0f1d] h-full text-slate-700 dark:text-slate-200 shadow-2xl z-10 flex flex-col border-r border-slate-200/80 dark:border-slate-800/80"
            >
              {navContent(false)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <main className="flex-1 min-w-0 min-h-screen flex flex-col overflow-x-clip">
        <div className="h-16 px-4 md:px-6 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="md:hidden text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 p-1.5 rounded-lg transition-colors cursor-pointer"
              aria-label="Open mobile menu"
            >
              <Menu className="size-4.5" strokeWidth={1.75} />
            </button>

            <button
              onClick={() => setDesktopCollapsed((prev) => !prev)}
              className="hidden md:flex items-center justify-center p-1.5 rounded-lg border border-transparent hover:border-slate-200/80 dark:hover:border-slate-800 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-white dark:hover:bg-slate-900 transition-colors cursor-pointer"
              title={desktopCollapsed ? "Expand sidebar" : "Minimize sidebar"}
              aria-label="Toggle sidebar collapse"
            >
              <PanelLeft className="size-4.5" strokeWidth={1.75} />
            </button>

            {title && (
              <h1 className="text-base sm:text-[17px] font-bold text-slate-900 dark:text-white tracking-tight">
                {title}
              </h1>
            )}
          </div>

          <div className="flex items-center gap-2 sm:ml-auto">
            <NotificationBell />
            {headerRight}
          </div>
        </div>

        <div className="flex-1 min-w-0 px-4 md:px-6 pb-6">
          {children}
        </div>
      </main>
    </div>
  );
};
