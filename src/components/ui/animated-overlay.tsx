"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

interface AnimatedOverlayProps {
  open: boolean;
  onClose: () => void;
  ariaLabel: string;
  /**
   * "sheet": selalu bottom sheet dari bawah (cocok untuk mobile-only sheet)
   * "dialog": selalu modal di tengah layar
   * "responsive": bottom sheet di mobile (< sm), centered dialog di sm+
   */
  variant?: "sheet" | "dialog" | "responsive";
  /** Kelas tambahan pada container backdrop (mis. "md:hidden" untuk mobile-only sheet) */
  backdropClassName?: string;
  /** Kelas ukuran/layout panel konten */
  panelClassName?: string;
  children: React.ReactNode;
}

const EXIT_DURATION_MS = 200;

let activeScrollLocks = 0;
let savedBodyOverflow = "";
let savedBodyPaddingRight = "";

/**
 * Mengunci scroll body saat modal/drawer terbuka sambil mengkompensasi lebar scrollbar
 * agar halaman di belakang tidak bergeser ke kanan/kiri (ref-counted untuk modal bertumpuk).
 */
export function lockBodyScroll(): () => void {
  if (activeScrollLocks === 0) {
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    savedBodyOverflow = document.body.style.overflow;
    savedBodyPaddingRight = document.body.style.paddingRight;
    document.body.style.overflow = "hidden";
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }
  }
  activeScrollLocks += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    activeScrollLocks = Math.max(0, activeScrollLocks - 1);
    if (activeScrollLocks === 0) {
      document.body.style.overflow = savedBodyOverflow;
      document.body.style.paddingRight = savedBodyPaddingRight;
    }
  };
}

export function AnimatedOverlay({
  open,
  onClose,
  ariaLabel,
  variant = "responsive",
  backdropClassName,
  panelClassName,
  children,
}: AnimatedOverlayProps) {
  const [mounted, setMounted] = useState(open);
  const [visible, setVisible] = useState(false);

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
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [mounted, onClose]);

  useEffect(() => {
    if (!mounted) return;
    return lockBodyScroll();
  }, [mounted]);

  if (!mounted || typeof document === "undefined") return null;

  const containerAlign =
    variant === "sheet"
      ? "items-end justify-center p-0"
      : variant === "dialog"
        ? "items-center justify-center p-4"
        : "items-end sm:items-center justify-center p-0 sm:p-4";

  const panelMotion =
    variant === "sheet"
      ? visible
        ? "opacity-100 translate-y-0"
        : "opacity-0 translate-y-full"
      : variant === "dialog"
        ? visible
          ? "opacity-100 translate-y-0 scale-100"
          : "opacity-0 translate-y-3 scale-[0.98]"
        : visible
          ? "opacity-100 translate-y-0 sm:scale-100"
          : "opacity-0 translate-y-full sm:translate-y-3 sm:scale-[0.98]";

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      onClick={onClose}
      className={cn(
        "fixed inset-0 z-50 flex bg-[#090A0D]/80 transition-opacity duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]",
        containerAlign,
        visible ? "opacity-100" : "opacity-0 pointer-events-none",
        backdropClassName,
      )}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={cn(
          "transition-all duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] will-change-transform",
          panelMotion,
          panelClassName,
        )}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}
