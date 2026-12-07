"use client";

import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { lockBodyScroll } from "@/components/ui/animated-overlay";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface OperatorDrawerShellProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  footer?: React.ReactNode;
  /** Opsional: ubah layout body (mis. flex-col tanpa overflow luar agar list di dalam full-height) */
  bodyClassName?: string;
  children: React.ReactNode;
}

const DRAWER_TRANSITION_MS = 280;

/**
 * Slide-over right drawer 100% identik dengan UnitDetailDrawer (/floor-plan):
 * - Lebar sm:max-w-[480px]
 * - Transisi 280ms cubic-bezier(0.32, 0.72, 0, 1)
 * - Header px-6 py-4 bg-[#0E1015] + tombol X ghost icon
 * - Footer sticky di bagian paling bawah (nol space kosong menggantung)
 */
export function OperatorDrawerShell({
  open,
  onClose,
  title,
  subtitle,
  footer,
  bodyClassName,
  children,
}: OperatorDrawerShellProps) {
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
    const timer = window.setTimeout(() => setMounted(false), DRAWER_TRANSITION_MS);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!mounted) return;
    const unlock = lockBodyScroll();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      unlock();
    };
  }, [mounted, onClose]);

  if (!mounted || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        aria-hidden="true"
        onClick={onClose}
        className={cn(
          "fixed inset-0 bg-[#090A0D]/75 transition-opacity duration-[280ms] ease-[cubic-bezier(0.32,0.72,0,1)]",
          visible ? "opacity-100" : "opacity-0 pointer-events-none",
        )}
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          "relative z-10 flex h-full w-full sm:max-w-[480px] flex-col border-l border-[#262A36] bg-[#12141A] transform-gpu transition-transform duration-[280ms] ease-[cubic-bezier(0.32,0.72,0,1)] will-change-transform",
          visible ? "translate-x-0" : "translate-x-full",
        )}
      >
        {/* Sticky Header — menyatu di #12141A tanpa nested bg */}
        <div className="px-6 py-4 border-b border-[#1F232E] flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold uppercase tracking-[0.02em] text-[#F3F4F6] truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-[#9CA3AF] mt-0.5 truncate">{subtitle}</p>
            )}
          </div>
          <Button type="button" variant="ghost" size="icon" onClick={onClose} aria-label="Tutup">
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Body */}
        <div className={cn("flex-1 min-h-0 overflow-y-auto px-6 py-5 space-y-5", bodyClassName)}>
          {children}
        </div>

        {/* Sticky Footer */}
        {footer && (
          <div className="border-t border-[#1F232E] px-6 py-4 shrink-0">{footer}</div>
        )}
      </aside>
    </div>,
    document.body,
  );
}
