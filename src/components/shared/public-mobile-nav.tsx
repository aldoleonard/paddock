"use client";

import { LogOut, Menu, MonitorPlay, ShieldCheck, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { PadDockLogo } from "@/components/brand/logo";
import { lockBodyScroll } from "@/components/ui/animated-overlay";
import { cn } from "@/lib/utils";

interface PublicMobileNavProps {
  user: {
    role: string;
    homeRoute: string;
    dashboardLabel: string;
  } | null;
}

const PUBLIC_NAV_LINKS = [
  { href: "/", label: "Beranda" },
  { href: "/floor-plan", label: "Denah Unit" },
  { href: "/tournaments", label: "Turnamen" },
  { href: "/packages", label: "Paket Jam" },
];

const CUSTOMER_NAV_LINKS = [
  { href: "/", label: "Beranda" },
  { href: "/dashboard", label: "Dashboard" },
  { href: "/floor-plan", label: "Denah Unit" },
  { href: "/bookings", label: "Booking Saya" },
  { href: "/packages", label: "Paket Jam" },
  { href: "/tournaments", label: "Turnamen" },
];

const EXIT_DURATION_MS = 280;

export function PublicMobileNav({ user }: PublicMobileNavProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);

  // Tutup drawer saat route berubah
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (open) {
      setMounted(true);
      let raf2 = 0;
      const raf1 = window.requestAnimationFrame(() => {
        raf2 = window.requestAnimationFrame(() => setVisible(true));
      });
      return () => {
        window.cancelAnimationFrame(raf1);
        window.cancelAnimationFrame(raf2);
      };
    }

    setVisible(false);
    const timer = window.setTimeout(() => setMounted(false), EXIT_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!mounted) return;
    const unlock = lockBodyScroll();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      unlock();
    };
  }, [mounted]);

  return (
    <div className="xl:hidden flex items-center">
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Buka menu navigasi"
        aria-expanded={open}
        className="h-9 w-9 inline-flex items-center justify-center border border-[#262A36] bg-[#12141A] text-[#F3F4F6] hover:border-[#F5B800] hover:text-[#F5B800] transition-colors cursor-pointer"
      >
        <Menu className="h-4 w-4" aria-hidden="true" />
      </button>

      {mounted &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="fixed inset-0 z-50 xl:hidden flex justify-end">
            <div
              aria-hidden="true"
              onClick={() => setOpen(false)}
              className={cn(
                "fixed inset-0 bg-[#090A0D]/80 transition-opacity duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]",
                visible ? "opacity-100" : "opacity-0 pointer-events-none",
              )}
            />

            <div
              role="dialog"
              aria-modal="true"
              aria-label="Menu navigasi PadDock"
              className={cn(
                "relative z-10 w-[82vw] max-w-xs h-full bg-[#12141A] border-l border-[#262A36] flex flex-col justify-between will-change-transform transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]",
                visible ? "translate-x-0" : "translate-x-full",
              )}
            >
              <div>
                <div className="h-16 px-5 border-b border-[#262A36] bg-[#0E1015] flex items-center justify-between">
                  <PadDockLogo size={22} />
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Tutup menu"
                    className="h-9 w-9 inline-flex items-center justify-center text-[#9CA3AF] hover:text-[#F3F4F6] transition-colors cursor-pointer"
                  >
                    <X className="h-5 w-5" aria-hidden="true" />
                  </button>
                </div>

                <nav className="p-4 flex flex-col divide-y divide-[#1F232E]">
                  {(user?.role === "CUSTOMER"
                    ? CUSTOMER_NAV_LINKS
                    : user?.role === "ADMIN" || user?.role === "OPERATOR"
                      ? PUBLIC_NAV_LINKS.filter((l) => l.href !== "/packages")
                      : PUBLIC_NAV_LINKS
                  ).map(
                    (item) => {
                      const active =
                        item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setOpen(false)}
                          className={cn(
                            "py-4 px-2 font-display text-sm font-bold uppercase tracking-[0.06em] transition-colors",
                            active ? "text-[#F5B800]" : "text-[#F3F4F6] hover:text-[#F5B800]",
                          )}
                        >
                          {item.label}
                        </Link>
                      );
                    },
                  )}
                </nav>
              </div>

              <div className="p-5 border-t border-[#262A36] bg-[#0E1015] space-y-2.5">
                {user ? (
                  <>
                    <Link
                      href={user.homeRoute}
                      onClick={() => setOpen(false)}
                      className="h-10 w-full inline-flex items-center justify-center gap-2 bg-[#F5B800] hover:bg-[#FFD026] text-[#090A0D] font-display text-xs font-bold uppercase tracking-[0.06em] transition-colors"
                    >
                      {user.role === "OPERATOR" ? (
                        <MonitorPlay className="h-4 w-4 shrink-0" aria-hidden="true" />
                      ) : user.role === "ADMIN" ? (
                        <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                      ) : null}
                      <span>{user.dashboardLabel}</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        signOut({ callbackUrl: user.role === "CUSTOMER" ? "/" : "/login" });
                      }}
                      className="h-10 w-full inline-flex items-center justify-center gap-2 border border-[#262A36] bg-[#12141A] text-[#9CA3AF] hover:border-[#F43F5E]/70 hover:bg-[#1B1114] hover:text-[#F87171] font-display text-xs font-semibold uppercase tracking-[0.06em] transition-colors cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Keluar</span>
                    </button>
                  </>
                ) : (
                  <>
                    <Link
                      href="/register"
                      onClick={() => setOpen(false)}
                      className="h-10 w-full inline-flex items-center justify-center bg-[#F5B800] hover:bg-[#FFD026] text-[#090A0D] font-display text-xs font-bold uppercase tracking-[0.06em] transition-colors"
                    >
                      Daftar Gratis
                    </Link>
                    <Link
                      href="/login"
                      onClick={() => setOpen(false)}
                      className="h-10 w-full inline-flex items-center justify-center border border-[#3A4052] text-[#F3F4F6] hover:border-[#F5B800] hover:text-[#F5B800] font-display text-xs font-bold uppercase tracking-[0.06em] transition-colors"
                    >
                      Masuk
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
