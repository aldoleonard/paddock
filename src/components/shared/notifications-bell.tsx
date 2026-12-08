"use client";

import {
  ArrowUpRight,
  Bell,
  CalendarClock,
  Check,
  Coins,
  Trophy,
  UtensilsCrossed,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatedOverlay } from "@/components/ui/animated-overlay";
import { Button } from "@/components/ui/button";
import { formatWibDateShort, formatWibTime } from "@/lib/time";
import type { CustomerNotificationItem } from "@/server/services/notification.service";

interface NotificationsBellProps {
  userId: string;
  items: CustomerNotificationItem[];
}

function categoryIcon(cat: CustomerNotificationItem["category"]) {
  switch (cat) {
    case "TOURNAMENT":
      return Trophy;
    case "BOOKING":
      return CalendarClock;
    case "PACKAGE":
      return Coins;
    case "FNB":
      return UtensilsCrossed;
  }
}

export function NotificationsBell({ userId, items }: NotificationsBellProps) {
  const storageKey = `paddock_notif_read_${userId}`;
  const containerRef = useRef<HTMLDivElement>(null);
  const [readIds, setReadIds] = useState<string[]>([]);
  const [listOpen, setListOpen] = useState(false);
  const [selected, setSelected] = useState<CustomerNotificationItem | null>(null);
  const [renderedSelected, setRenderedSelected] = useState<CustomerNotificationItem | null>(null);
  const [isMobileViewport, setIsMobileViewport] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const sync = () => setIsMobileViewport(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (selected) {
      setRenderedSelected(selected);
    }
  }, [selected]);

  // shortcut: read-state stored in localStorage per userId, upgrade to DB Notification table if cross-device sync is needed
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) setReadIds(JSON.parse(raw) as string[]);
    } catch {
      // ignore storage errors
    }
  }, [storageKey]);

  const readSet = useMemo(() => new Set(readIds), [readIds]);
  const unreadCount = useMemo(
    () => items.filter((item) => !readSet.has(item.id)).length,
    [items, readSet],
  );

  function markRead(ids: string[]) {
    const merged = Array.from(new Set([...readIds, ...ids]));
    setReadIds(merged);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(merged));
    } catch {
      // ignore
    }
  }

  // Click outside to close desktop dropdown
  useEffect(() => {
    if (!listOpen || selected) return;
    function onPointerDown(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setListOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setListOpen(false);
    }
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [listOpen, selected]);

  function renderNotificationList() {
    if (items.length === 0) {
      return (
        <div className="px-6 py-12 text-center space-y-2.5">
          <div className="mx-auto h-10 w-10 border border-[#262A36] bg-[#0E1015] flex items-center justify-center">
            <Bell className="h-4 w-4 text-[#9CA3AF]" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <p className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
              Belum Ada Notifikasi
            </p>
            <p className="mx-auto max-w-xs text-xs text-[#9CA3AF] leading-relaxed">
              Aktivitas booking, turnamen, dan paket jam kamu akan muncul di sini.
            </p>
          </div>
        </div>
      );
    }

    return (
      <div className="divide-y divide-[#262A36]">
        {items.map((item) => {
          const Icon = categoryIcon(item.category);
          const unread = !readSet.has(item.id);
          const dt = new Date(item.createdAtIso);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                markRead([item.id]);
                setListOpen(false);
                setSelected(item);
              }}
              className={`w-full h-[76px] text-left px-4 py-3 hover:bg-[#191C24] transition-colors flex items-center gap-3 cursor-pointer ${
                unread ? "bg-[#161922]" : "bg-[#12141A]"
              }`}
            >
              <div className="mt-0.5 h-8 w-8 shrink-0 border border-[#262A36] bg-[#0E1015] flex items-center justify-center">
                <Icon className="h-4 w-4 text-[#F5B800]" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#F3F4F6] truncate">{item.title}</p>
                  {unread && (
                    <span className="h-2 w-2 bg-[#F5B800] shrink-0" aria-label="Belum dibaca" />
                  )}
                </div>
                <p className="text-xs text-[#9CA3AF] line-clamp-1">{item.summary}</p>
                <div className="flex items-center gap-2 text-xs text-[#9CA3AF]">
                  <span className="font-display font-bold uppercase text-[#F5B800]">
                    {item.badge}
                  </span>
                  <span className="font-mono tabular-nums">
                    {formatWibDateShort(dt)}, {formatWibTime(dt)} WIB
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setListOpen((prev) => !prev)}
        aria-expanded={listOpen}
        aria-label={`Notifikasi (${unreadCount} belum dibaca)`}
        className={`relative inline-flex items-center justify-center h-9 w-9 bg-[#12141A] border transition-colors cursor-pointer shrink-0 ${
          listOpen
            ? "border-[#F5B800] text-[#F5B800]"
            : "border-[#262A36] hover:border-[#F5B800] text-[#F3F4F6] hover:text-[#F5B800]"
        }`}
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-[#F5B800] text-[#090A0D] font-mono text-[10px] font-bold flex items-center justify-center tabular-nums">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {/* Desktop Dropdown Popover (Tepat 5 Item Penuh = 380px Tanpa Terpotong) */}
      {listOpen && !selected && (
        <div
          role="dialog"
          aria-label="Daftar Notifikasi"
          className="hidden md:flex flex-col absolute right-0 top-full mt-2 w-[390px] z-50 bg-[#12141A] border border-[#262A36] ring-4 ring-[#090A0D]/80 animate-modal-panel"
        >
          <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[#1F232E] shrink-0">
            <span className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
              Notifikasi ({items.length})
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markRead(items.map((i) => i.id))}
                className="text-xs font-medium text-[#F5B800] hover:text-[#FFD026] transition-colors cursor-pointer"
              >
                Tandai semua dibaca
              </button>
            )}
          </div>
          <div className="overflow-y-auto max-h-[min(380px,calc(100dvh-200px))]">{renderNotificationList()}</div>
        </div>
      )}

      {/* Mobile Bottom Sheet untuk Daftar Notifikasi (Hanya Mount & Lock Scroll di Mobile < 768px) */}
      <AnimatedOverlay
        open={isMobileViewport && listOpen && !selected}
        onClose={() => setListOpen(false)}
        ariaLabel="Pusat Notifikasi"
        variant="sheet"
        backdropClassName="md:hidden"
        panelClassName="w-full max-h-[82dvh] flex flex-col bg-[#12141A] border-t border-[#262A36]"
      >
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#262A36] shrink-0">
          <span className="font-display text-sm font-bold uppercase tracking-[0.04em] text-[#F3F4F6]">
            Notifikasi ({items.length})
          </span>
          <div className="flex items-center gap-3">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markRead(items.map((i) => i.id))}
                className="text-xs font-medium text-[#F5B800] hover:text-[#FFD026] transition-colors cursor-pointer"
              >
                Tandai dibaca
              </button>
            )}
            <button
              type="button"
              onClick={() => setListOpen(false)}
              aria-label="Tutup notifikasi"
              className="h-8 w-8 flex items-center justify-center text-[#9CA3AF] hover:text-[#F3F4F6] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className="overflow-y-auto flex-1">{renderNotificationList()}</div>
      </AnimatedOverlay>

      {/* Modal Detail Notifikasi (Smooth Open/Close — Sheet di Mobile, Dialog di Desktop) */}
      <AnimatedOverlay
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        ariaLabel={renderedSelected?.title ?? "Detail Notifikasi"}
        variant="responsive"
        panelClassName="w-full sm:max-w-lg max-h-[88dvh] flex flex-col bg-[#12141A] border-t sm:border border-[#262A36]"
      >
        {renderedSelected && (
          <>
            <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-[#262A36] shrink-0">
              <div className="min-w-0">
                <span className="font-mono text-xs font-bold uppercase text-[#F5B800]">
                  {renderedSelected.badge}
                </span>
                <h2 className="font-display text-sm sm:text-base font-bold uppercase tracking-[0.04em] text-[#F3F4F6] truncate">
                  {renderedSelected.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Tutup detail notifikasi"
                className="h-8 w-8 flex items-center justify-center text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#191C24] transition-colors cursor-pointer shrink-0"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1">
              <dl className="divide-y divide-[#1F232E] bg-[#0E1015] text-xs">
                {renderedSelected.details.map((row) => (
                  <div
                    key={row.label}
                    className="p-3.5 flex items-center justify-between gap-3"
                  >
                    <dt className="text-[#9CA3AF] shrink-0">{row.label}</dt>
                    <dd className="font-semibold text-[#F3F4F6] text-right">{row.value}</dd>
                  </div>
                ))}
              </dl>

              {renderedSelected.rules && renderedSelected.rules.length > 0 && (
                <div className="bg-[#0E1015] p-4 space-y-2.5">
                  <p className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#F5B800]">
                    Informasi &amp; Peraturan Turnamen
                  </p>
                  <ul className="space-y-1.5 text-xs text-[#D1D5DB]">
                    {renderedSelected.rules.map((r) => (
                      <li key={r} className="flex items-start gap-2">
                        <Check className="h-3.5 w-3.5 text-[#F5B800] mt-0.5 shrink-0" />
                        <span>{r}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="px-5 sm:px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[#1F232E] flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 shrink-0">
              <Button
                type="button"
                variant="secondary"
                size="default"
                className="w-full sm:w-auto"
                onClick={() => setSelected(null)}
              >
                Tutup
              </Button>
              <Link
                href={renderedSelected.href}
                onClick={() => setSelected(null)}
                className="w-full sm:w-auto"
              >
                <Button variant="primary" size="default" className="w-full sm:w-auto">
                  <span>{renderedSelected.ctaLabel}</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </Link>
            </div>
          </>
        )}
      </AnimatedOverlay>
    </div>
  );
}
