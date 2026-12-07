"use client";

import {
  ArrowRight,
  BarChart3,
  Bell,
  CalendarCheck,
  Clock,
  Coins,
  ExternalLink,
  FileSpreadsheet,
  Gamepad2,
  LogOut,
  MonitorPlay,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Server,
  ShieldCheck,
  Trophy,
  User,
  Utensils,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { useEffect, useRef, useState } from "react";
import { PadDockLogo } from "@/components/brand/logo";
import { cn } from "@/lib/utils";
import type { StaffShellData } from "@/server/services/staff-shell.service";

interface StaffShellProps {
  mode: "OPERATOR" | "ADMIN";
  user: {
    name: string;
    email?: string | null;
    role: "OPERATOR" | "ADMIN";
  };
  data: StaffShellData;
  children: React.ReactNode;
}

const OPERATOR_NAV = [
  { href: "/operator", label: "Control Board", shortLabel: "Board", icon: MonitorPlay, exact: true },
  {
    href: "/operator/bookings",
    label: "Reservasi Hari Ini",
    shortLabel: "Reservasi",
    icon: CalendarCheck,
    exact: false,
  },
  {
    href: "/operator/tournaments",
    label: "Meja Skor Turnamen",
    shortLabel: "Turnamen",
    icon: Trophy,
    exact: false,
  },
  { href: "/operator/shift", label: "Shift Kasir", shortLabel: "Shift", icon: Clock, exact: false },
] as const;

const ADMIN_NAV = [
  { href: "/admin", label: "Analytics", shortLabel: "Analytics", icon: BarChart3, exact: true },
  {
    href: "/admin/units",
    label: "Unit & Maintenance",
    shortLabel: "Unit",
    icon: Server,
    exact: false,
  },
  {
    href: "/admin/games",
    label: "Katalog Game",
    shortLabel: "Game",
    icon: Gamepad2,
    exact: false,
  },
  {
    href: "/admin/pricing",
    label: "Tarif & Paket",
    shortLabel: "Tarif",
    icon: Coins,
    exact: false,
  },
  {
    href: "/admin/fnb",
    label: "Menu F&B",
    shortLabel: "F&B",
    icon: Utensils,
    exact: false,
  },
  {
    href: "/admin/tournaments",
    label: "Turnamen",
    shortLabel: "Turnamen",
    icon: Trophy,
    exact: false,
  },
  {
    href: "/admin/reports",
    label: "Laporan & Audit",
    shortLabel: "Laporan",
    icon: FileSpreadsheet,
    exact: false,
  },
] as const;

const ADMIN_MOBILE_PRIMARY = ["/admin", "/admin/units", "/admin/tournaments", "/admin/reports"];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "ST";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0]}${parts[parts.length - 1]![0]}`.toUpperCase();
}

function useWibTime(): string {
  const [timeText, setTimeText] = useState<string>("");

  useEffect(() => {
    const format = () =>
      new Intl.DateTimeFormat("id-ID", {
        timeZone: "Asia/Jakarta",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      })
        .format(new Date())
        .replace(".", ":");

    setTimeText(format());
    const id = setInterval(() => setTimeText(format()), 15_000);
    return () => clearInterval(id);
  }, []);

  return timeText;
}

function LiveWibClock({ compact = false }: { compact?: boolean }) {
  const timeText = useWibTime();
  if (!timeText) return null;

  if (compact) {
    return (
      <span className="font-mono text-xs text-[#D1D5DB] tabular-nums shrink-0">
        {timeText} WIB
      </span>
    );
  }

  return (
    <span className="hidden md:inline-flex items-center h-9 px-3 border border-[#262A36] bg-[#12141A] font-mono text-xs text-[#D1D5DB] tabular-nums">
      {timeText} WIB
    </span>
  );
}

export function StaffShell({ mode, user, data, children }: StaffShellProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [mobileAccountOpen, setMobileAccountOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem("paddock-staff-sidebar-collapsed") === "1") {
        setCollapsed(true);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("paddock-staff-sidebar-collapsed", next ? "1" : "0");
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }

  const notifRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onPointerDown(e: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) {
        setMobileAccountOpen(false);
      }
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMobileMoreOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setNotifOpen(false);
        setMobileAccountOpen(false);
        setMobileMoreOpen(false);
      }
    }
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const navItems = mode === "OPERATOR" ? OPERATOR_NAV : ADMIN_NAV;

  function isActive(href: string, exact: boolean) {
    return exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
  }

  function getBadgeCount(href: string): number {
    if (href === "/operator") return data.badges.pendingFnbCount;
    if (href === "/operator/tournaments") return data.badges.readyMatchCount;
    if (href === "/admin/units") return data.badges.maintenanceCount;
    if (href === "/admin/tournaments") return data.badges.ongoingTournamentCount;
    return 0;
  }

  const activeNav = navItems.find((item) => isActive(item.href, item.exact)) ?? navItems[0]!;
  const alertCount = data.alerts.length;
  const initials = getInitials(user.name);
  const roleLabel = user.role === "ADMIN" ? "Owner / Admin" : "Operator Kasir";

  return (
    <div className="h-screen overflow-hidden flex bg-[#090A0D] print:h-auto print:overflow-visible">
      {/* Desktop Sidebar (Collapsible w-60 <-> w-16, Hidden on mobile portrait -> Bottom Bar) */}
      <aside
        className={cn(
          "hidden md:flex h-screen shrink-0 bg-[#0E1015] border-r border-[#262A36] flex-col print:hidden",
          collapsed ? "w-16" : "w-60",
        )}
      >
        <div
          className={cn(
            "h-16 shrink-0 border-b border-[#262A36] flex items-center",
            collapsed ? "justify-center px-2" : "justify-between px-4 gap-2",
          )}
        >
          {!collapsed && (
            <Link href={mode === "OPERATOR" ? "/operator" : "/admin"} className="inline-flex">
              <PadDockLogo size={24} />
            </Link>
          )}
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label={collapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
            title={collapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
            className="h-8 w-8 border border-[#262A36] bg-[#12141A] text-[#9CA3AF] hover:border-[#F5B800] hover:text-[#F5B800] inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-3 space-y-0.5" aria-label="Menu staff">
          {navItems.map(({ href, label, icon: Icon, exact }) => {
            const active = isActive(href, exact);
            const badge = getBadgeCount(href);

            return (
              <Link
                key={href}
                href={href}
                title={collapsed ? label : undefined}
                className={cn(
                  "relative h-11 flex items-center text-[13px] font-medium transition-colors border-l-2",
                  collapsed ? "justify-center px-2" : "justify-between px-4 gap-2",
                  active
                    ? "text-[#F3F4F6] bg-[#191C24] border-l-[#F5B800]"
                    : "text-[#9CA3AF] hover:bg-[#12141A] hover:text-[#F3F4F6] border-l-transparent",
                )}
              >
                <span className={cn("flex items-center min-w-0", collapsed ? "" : "gap-3")}>
                  <Icon
                    className={cn("h-4 w-4 shrink-0", active ? "text-[#F5B800]" : "")}
                    aria-hidden="true"
                  />
                  {!collapsed && <span className="truncate">{label}</span>}
                </span>

                {badge > 0 &&
                  (collapsed ? (
                    <span className="absolute top-1.5 right-2 min-w-[16px] h-4 px-1 bg-[#F5B800] text-[#090A0D] font-mono text-[9px] font-bold inline-flex items-center justify-center leading-none">
                      {badge > 9 ? "9+" : badge}
                    </span>
                  ) : (
                    <span className="min-w-[20px] h-5 px-1.5 bg-[#F5B800] text-[#090A0D] font-mono text-[10px] font-bold inline-flex items-center justify-center tabular-nums shrink-0">
                      {badge > 9 ? "9+" : badge}
                    </span>
                  ))}
              </Link>
            );
          })}
        </nav>

        {/* Sidebar Footer: Tinggi seragam (h-12) + full-bleed hover identik dengan item menu utama */}
        <div className="border-t border-[#1F232E] divide-y divide-[#1F232E]">
          {user.role === "ADMIN" && (
            <Link
              href={mode === "OPERATOR" ? "/admin" : "/operator"}
              title={mode === "OPERATOR" ? "Ke Panel Admin" : "Ke Meja Kasir"}
              className={cn(
                "w-full h-12 flex items-center border-l-2 border-l-transparent font-display text-xs font-bold uppercase tracking-[0.05em] text-[#F5B800] hover:bg-[#12141A] transition-colors",
                collapsed ? "justify-center px-2" : "justify-between px-4 gap-2",
              )}
            >
              <span className="inline-flex items-center gap-3 min-w-0">
                {mode === "OPERATOR" ? (
                  <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <MonitorPlay className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                {!collapsed && (
                  <span className="truncate">
                    {mode === "OPERATOR" ? "Panel Admin" : "Meja Kasir"}
                  </span>
                )}
              </span>
              {!collapsed && <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
            </Link>
          )}

          <Link
            href="/"
            title="Lihat Situs Publik"
            className={cn(
              "w-full h-12 flex items-center border-l-2 border-l-transparent font-display text-xs font-semibold uppercase tracking-[0.05em] text-[#9CA3AF] hover:bg-[#12141A] hover:text-[#F3F4F6] transition-colors",
              collapsed ? "justify-center px-2" : "justify-between px-4 gap-2",
            )}
          >
            <span className="inline-flex items-center gap-3 min-w-0">
              <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
              {!collapsed && <span className="truncate">Situs Publik</span>}
            </span>
            {!collapsed && <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
          </Link>

          <div
            className={cn(
              "h-12 flex items-center",
              collapsed ? "justify-center px-2" : "px-4",
            )}
          >
            {collapsed ? (
              <div
                title={`${user.name} (${roleLabel})`}
                className="h-8 w-8 bg-[#191C24] flex items-center justify-center font-mono text-xs font-bold text-[#F5B800]"
              >
                {initials}
              </div>
            ) : (
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="h-8 w-8 shrink-0 bg-[#191C24] flex items-center justify-center font-mono text-xs font-bold text-[#F5B800]">
                  {initials}
                </div>
                <div className="min-w-0 leading-tight">
                  <p className="text-xs font-semibold text-[#F3F4F6] truncate">{user.name}</p>
                  <p className="font-display text-xs font-semibold uppercase tracking-[0.04em] text-[#9CA3AF] truncate mt-0.5">
                    {roleLabel}
                  </p>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => signOut({ callbackUrl: "/login" })}
            title="Keluar"
            className={cn(
              "w-full h-12 border-l-2 border-l-transparent hover:bg-[#12141A] text-[#9CA3AF] hover:text-[#F87171] inline-flex items-center gap-3 font-display text-xs font-bold uppercase tracking-[0.06em] transition-colors cursor-pointer",
              collapsed ? "justify-center px-2" : "px-4",
            )}
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            {!collapsed && <span>Keluar</span>}
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden print:h-auto print:overflow-visible">
        {/* Top Header Bar (Berguna & Informatif — Tanpa Teks Statis Useless) */}
        <header className="h-16 shrink-0 bg-[#0E1015] border-b border-[#262A36] px-4 md:px-6 flex items-center justify-between gap-3 print:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href={mode === "OPERATOR" ? "/operator" : "/admin"}
              className="md:hidden inline-flex shrink-0"
            >
              <PadDockLogo size={22} />
            </Link>

            <div className="hidden md:flex items-center gap-3 min-w-0">
              <span className="font-display text-sm font-bold uppercase tracking-[0.04em] text-[#F3F4F6] truncate">
                {activeNav.label}
              </span>
            </div>
          </div>

          {/* Right Utilities: Status Shift/Arena + Live Clock + Staff Notifications + Mobile Account */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden md:flex items-center">
              {mode === "OPERATOR" ? (
                <Link
                  href="/operator/shift"
                  className="inline-flex items-center gap-2 h-9 px-3 border border-[#262A36] bg-[#12141A] hover:border-[#3A4052] text-xs transition-colors"
                >
                  <span
                    className={cn(
                      "font-display font-bold uppercase tracking-[0.05em]",
                      data.shift.isOpen ? "text-[#38B764]" : "text-[#F43F5E]",
                    )}
                  >
                    {data.shift.isOpen ? "Shift Aktif" : "Shift Tutup"}
                  </span>
                  {data.shift.isOpen && data.shift.operatorName && (
                    <span className="text-[#D1D5DB]">{data.shift.operatorName}</span>
                  )}
                </Link>
              ) : (
                <Link
                  href="/admin/units"
                  className="inline-flex items-center gap-1.5 h-9 px-3 border border-[#262A36] bg-[#12141A] text-xs text-[#D1D5DB] hover:border-[#3A4052] transition-colors"
                >
                  <span className="font-mono text-[#F5B800] font-bold tabular-nums">
                    {data.arena.activeSessions}/{data.arena.totalUnits}
                  </span>
                  <span className="text-[#9CA3AF]">Unit Aktif</span>
                </Link>
              )}
            </div>

            <LiveWibClock />

            {/* Staff Notifications Bell */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-expanded={notifOpen}
                aria-label="Notifikasi operasional"
                className={cn(
                  "relative h-9 w-9 border bg-[#12141A] inline-flex items-center justify-center transition-colors cursor-pointer",
                  notifOpen
                    ? "border-[#F5B800] text-[#F5B800]"
                    : "border-[#262A36] text-[#D1D5DB] hover:border-[#3A4052] hover:text-[#F3F4F6]",
                )}
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
                {alertCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-[#F5B800] text-[#090A0D] font-mono text-[10px] font-bold flex items-center justify-center leading-none">
                    {alertCount > 9 ? "9+" : alertCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div
                  role="menu"
                  className="fixed sm:absolute right-4 sm:right-0 top-16 sm:top-full mt-2 w-[calc(100vw-2rem)] sm:w-80 max-h-[75dvh] overflow-y-auto z-50 bg-[#12141A] border border-[#262A36] ring-4 ring-[#090A0D]/80 divide-y divide-[#1F232E]"
                >
                  <div className="px-4 py-3 flex items-center justify-between">
                    <span className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                      Notifikasi Operasional ({alertCount})
                    </span>
                  </div>

                  {data.alerts.length === 0 ? (
                    <div className="px-4 py-6 text-center text-xs text-[#9CA3AF]">
                      Semua operasional berjalan normal. Tidak ada peringatan aktif.
                    </div>
                  ) : (
                    data.alerts.map((a) => (
                      <Link
                        key={a.id}
                        href={a.href}
                        onClick={() => setNotifOpen(false)}
                        className="block px-3.5 py-3 hover:bg-[#191C24] transition-colors space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p
                            className={cn(
                              "font-display text-xs font-bold uppercase tracking-[0.03em] truncate",
                              a.severity === "critical"
                                ? "text-[#F87171]"
                                : a.severity === "warning"
                                  ? "text-[#F5B800]"
                                  : a.severity === "tournament"
                                    ? "text-[#C4B5FD]"
                                    : "text-[#F3F4F6]",
                            )}
                          >
                            {a.title}
                          </p>
                          <ArrowRight
                            className="h-3.5 w-3.5 text-[#9CA3AF] shrink-0"
                            aria-hidden="true"
                          />
                        </div>
                        <p className="text-xs text-[#9CA3AF] leading-relaxed">{a.description}</p>
                      </Link>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Mobile Account & Logout Dropdown */}
            <div ref={accountRef} className="relative md:hidden">
              <button
                type="button"
                onClick={() => setMobileAccountOpen((v) => !v)}
                aria-expanded={mobileAccountOpen}
                aria-label="Menu akun staff"
                className={cn(
                  "h-9 w-9 border bg-[#12141A] inline-flex items-center justify-center transition-colors cursor-pointer",
                  mobileAccountOpen
                    ? "border-[#F5B800] text-[#F5B800]"
                    : "border-[#262A36] text-[#F5B800]",
                )}
              >
                <User className="h-4 w-4" aria-hidden="true" />
              </button>

              {mobileAccountOpen && (
                <div
                  role="menu"
                  className="fixed right-4 top-16 mt-2 w-56 z-50 bg-[#12141A] border border-[#262A36] ring-4 ring-[#090A0D]/80 divide-y divide-[#262A36]"
                >
                  <div className="px-3.5 py-2.5 bg-[#0E1015]">
                    <p className="font-display text-xs font-bold uppercase text-[#F3F4F6] truncate">
                      {user.name}
                    </p>
                    <p className="font-mono text-[11px] text-[#9CA3AF]">{roleLabel}</p>
                  </div>
                  <div className="py-1">
                    {user.role === "ADMIN" && (
                      <Link
                        href={mode === "OPERATOR" ? "/admin" : "/operator"}
                        onClick={() => setMobileAccountOpen(false)}
                        className="flex items-center gap-2.5 px-3.5 py-2.5 font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#F5B800] hover:bg-[#191C24]"
                      >
                        {mode === "OPERATOR" ? (
                          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <MonitorPlay className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{mode === "OPERATOR" ? "Ke Panel Admin" : "Ke Meja Kasir"}</span>
                      </Link>
                    )}
                    <Link
                      href="/"
                      onClick={() => setMobileAccountOpen(false)}
                      className="flex items-center gap-2.5 px-3.5 py-2.5 font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#D1D5DB] hover:bg-[#191C24]"
                    >
                      <ExternalLink className="h-3.5 w-3.5 text-[#9CA3AF]" aria-hidden="true" />
                      <span>Situs Publik</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileAccountOpen(false);
                        signOut({ callbackUrl: "/login" });
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2.5 font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#F87171] hover:bg-[#191C24] cursor-pointer text-left"
                    >
                      <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Keluar</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Mobile Status Bar: Shift Aktif / Unit Aktif + Jam WIB (rapi di 360px tanpa menjejalkan header utama) */}
        <div className="md:hidden h-9 shrink-0 bg-[#090A0D] border-b border-[#1F232E] px-4 flex items-center justify-between gap-3 text-xs print:hidden">
          {mode === "OPERATOR" ? (
            <Link href="/operator/shift" className="inline-flex items-center gap-2 min-w-0">
              <span
                className={cn(
                  "font-display font-bold uppercase tracking-[0.05em] shrink-0",
                  data.shift.isOpen ? "text-[#38B764]" : "text-[#F43F5E]",
                )}
              >
                {data.shift.isOpen ? "Shift Aktif" : "Shift Tutup"}
              </span>
              {data.shift.isOpen && data.shift.operatorName && (
                <span className="text-[#D1D5DB] truncate">{data.shift.operatorName}</span>
              )}
            </Link>
          ) : (
            <Link
              href="/admin/units"
              className="inline-flex items-center gap-1.5 min-w-0 text-[#D1D5DB]"
            >
              <span className="font-mono text-[#F5B800] font-bold tabular-nums">
                {data.arena.activeSessions}/{data.arena.totalUnits}
              </span>
              <span className="text-[#9CA3AF] truncate">Unit Aktif</span>
            </Link>
          )}
          <LiveWibClock compact />
        </div>

        {/* Scrollable Content (pb-20 di mobile agar tidak tertutup Bottom Bar) */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6 pb-20 md:pb-6 print:overflow-visible print:p-0">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (Konsisten dengan CustomerMobileNav) */}
      {mode === "OPERATOR" ? (
        <nav
          aria-label="Navigasi bawah operator"
          className="md:hidden fixed bottom-0 inset-x-0 z-40 h-16 bg-[#0E1015] border-t border-[#262A36] grid grid-cols-4 print:hidden"
        >
          {OPERATOR_NAV.map(({ href, shortLabel, icon: Icon, exact }) => {
            const active = isActive(href, exact);
            const badge = getBadgeCount(href);
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  "relative flex flex-col items-center justify-center gap-1 min-h-[44px] font-display text-[10px] font-semibold uppercase tracking-[0.04em] transition-colors",
                  active ? "text-[#F5B800]" : "text-[#9CA3AF] hover:text-[#F3F4F6]",
                )}
              >
                <span className="relative">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {badge > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[14px] h-3.5 px-1 bg-[#F5B800] text-[#090A0D] font-mono text-[9px] font-bold flex items-center justify-center leading-none">
                      {badge > 9 ? "9+" : badge}
                    </span>
                  )}
                </span>
                <span className="truncate max-w-full px-1">{shortLabel}</span>
              </Link>
            );
          })}
        </nav>
      ) : (
        <nav
          aria-label="Navigasi bawah admin"
          className="md:hidden fixed bottom-0 inset-x-0 z-40 h-16 bg-[#0E1015] border-t border-[#262A36] grid grid-cols-5 print:hidden"
        >
          {ADMIN_NAV.filter((item) => ADMIN_MOBILE_PRIMARY.includes(item.href)).map(
            ({ href, shortLabel, icon: Icon, exact }) => {
              const active = isActive(href, exact);
              const badge = getBadgeCount(href);
              return (
                <Link
                  key={href}
                  href={href}
                  className={cn(
                    "relative flex flex-col items-center justify-center gap-1 min-h-[44px] font-display text-[10px] font-semibold uppercase tracking-[0.04em] transition-colors",
                    active ? "text-[#F5B800]" : "text-[#9CA3AF] hover:text-[#F3F4F6]",
                  )}
                >
                  <span className="relative">
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {badge > 0 && (
                      <span className="absolute -top-1.5 -right-2.5 min-w-[14px] h-3.5 px-1 bg-[#F5B800] text-[#090A0D] font-mono text-[9px] font-bold flex items-center justify-center leading-none">
                        {badge > 9 ? "9+" : badge}
                      </span>
                    )}
                  </span>
                  <span className="truncate max-w-full px-0.5">{shortLabel}</span>
                </Link>
              );
            },
          )}

          {/* Menu Lainnya untuk 3 rute Admin tersisa (Game, Tarif, F&B) */}
          <div ref={moreRef} className="relative flex items-stretch">
            <button
              type="button"
              onClick={() => setMobileMoreOpen((v) => !v)}
              aria-expanded={mobileMoreOpen}
              className={cn(
                "w-full flex flex-col items-center justify-center gap-1 min-h-[44px] font-display text-[10px] font-semibold uppercase tracking-[0.04em] transition-colors cursor-pointer",
                mobileMoreOpen ||
                  ADMIN_NAV.some(
                    (i) => !ADMIN_MOBILE_PRIMARY.includes(i.href) && isActive(i.href, i.exact),
                  )
                  ? "text-[#F5B800]"
                  : "text-[#9CA3AF] hover:text-[#F3F4F6]",
              )}
            >
              <MoreHorizontal className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Lainnya</span>
            </button>

            {mobileMoreOpen && (
              <div
                role="menu"
                className="fixed right-3 bottom-[72px] w-52 z-50 bg-[#12141A] border border-[#262A36] ring-4 ring-[#090A0D]/80 divide-y divide-[#262A36]"
              >
                {ADMIN_NAV.filter((item) => !ADMIN_MOBILE_PRIMARY.includes(item.href)).map(
                  ({ href, label, icon: Icon, exact }) => {
                    const active = isActive(href, exact);
                    return (
                      <Link
                        key={href}
                        href={href}
                        onClick={() => setMobileMoreOpen(false)}
                        className={cn(
                          "flex items-center gap-2.5 px-3.5 py-3 font-display text-xs font-semibold uppercase tracking-[0.05em] transition-colors",
                          active
                            ? "bg-[#191C24] text-[#F5B800]"
                            : "text-[#D1D5DB] hover:bg-[#191C24]",
                        )}
                      >
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{label}</span>
                      </Link>
                    );
                  },
                )}
              </div>
            )}
          </div>
        </nav>
      )}
    </div>
  );
}
