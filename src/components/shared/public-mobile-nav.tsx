"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { PadDockLogo } from "@/components/brand/logo";
import { LogoutButton } from "@/components/shared/logout-button";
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

export function PublicMobileNav({ user }: PublicMobileNavProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);

  // Close drawer on route change
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (open) {
      setMounted(true);
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      const raf = window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => setVisible(true));
      });
      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Escape") setOpen(false);
      };
      window.addEventListener("keydown", onKeyDown);
      return () => {
        window.cancelAnimationFrame(raf);
        window.removeEventListener("keydown", onKeyDown);
        document.body.style.overflow = prevOverflow;
      };
    }

    setVisible(false);
    const timer = window.setTimeout(() => setMounted(false), 260);
    return () => window.clearTimeout(timer);
  }, [open]);

  return (
    <div className="md:hidden flex items-center">
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Buka menu navigasi"
        aria-expanded={open}
        className="h-10 w-10 inline-flex items-center justify-center border border-[#262A36] bg-[#12141A] text-[#F3F4F6] hover:border-[#F5B800] hover:text-[#F5B800] transition-colors cursor-pointer"
      >
        <Menu className="h-5 w-5" />
      </button>

      {mounted &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="fixed inset-0 z-50 md:hidden flex justify-end">
            <div
              aria-hidden="true"
              onClick={() => setOpen(false)}
              style={{
                transition: "opacity 240ms cubic-bezier(0.32, 0.72, 0, 1)",
              }}
              className={cn(
                "fixed inset-0 bg-[#090A0D]/80",
                visible ? "opacity-100" : "opacity-0 pointer-events-none",
              )}
            />

            <div
              role="dialog"
              aria-modal="true"
              aria-label="Menu navigasi PadDock"
              style={{
                transition: "transform 240ms cubic-bezier(0.32, 0.72, 0, 1)",
              }}
              className={cn(
                "relative z-10 w-[82vw] max-w-xs h-full bg-[#12141A] border-l border-[#262A36] flex flex-col justify-between transform-gpu",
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
                    className="h-9 w-9 inline-flex items-center justify-center text-[#9CA3AF] hover:text-[#F3F4F6] cursor-pointer"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <nav className="p-4 flex flex-col divide-y divide-[#1F232E]">
                  {(user?.role === "CUSTOMER" ? CUSTOMER_NAV_LINKS : PUBLIC_NAV_LINKS).map(
                    (item) => {
                      const active =
                        item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setOpen(false)}
                          className={cn(
                            "py-4 px-2 font-display text-base font-bold uppercase tracking-[0.06em] transition-colors",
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
                      className="h-11 w-full inline-flex items-center justify-center bg-[#F5B800] text-[#090A0D] font-display text-sm font-bold uppercase tracking-[0.06em]"
                    >
                      {user.dashboardLabel}
                    </Link>
                    <div className="flex justify-center pt-1">
                      <LogoutButton />
                    </div>
                  </>
                ) : (
                  <>
                    <Link
                      href="/register"
                      onClick={() => setOpen(false)}
                      className="h-11 w-full inline-flex items-center justify-center bg-[#F5B800] text-[#090A0D] font-display text-sm font-bold uppercase tracking-[0.06em]"
                    >
                      Daftar Gratis
                    </Link>
                    <Link
                      href="/login"
                      onClick={() => setOpen(false)}
                      className="h-11 w-full inline-flex items-center justify-center border border-[#3A4052] text-[#F3F4F6] font-display text-sm font-bold uppercase tracking-[0.06em]"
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
