"use client";

import {
  AlertTriangle,
  ArrowRightLeft,
  Bell,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Coffee,
  Gamepad2,
  Lock,
  LogOut,
  Minus,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  ShoppingBag,
  Trash2,
  UserPlus,
  Wrench,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { OperatorDrawerShell } from "@/components/operator/operator-drawer-shell";
import { QrScannerModal } from "@/components/operator/qr-scanner-modal";
import { ReceiptModal } from "@/components/operator/receipt-modal";
import { CountdownTimer } from "@/components/shared/countdown-timer";
import { AnimatedOverlay } from "@/components/ui/animated-overlay";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDurationCompact, formatRupiah } from "@/lib/money";
import { formatWibTime } from "@/lib/time";

function formatIdrInput(digits: string): string {
  const clean = digits.replace(/\D/g, "");
  if (!clean) return "";
  return Number(clean).toLocaleString("id-ID");
}
import {
  addOperatorFnbOrderAction,
  cancelFnbOrderAction,
  confirmFnbOrderAction,
  createCounterSaleAction,
  voidFnbItemAction,
} from "@/server/actions/fnb.actions";
import {
  addExtraControllersAction,
  checkInBookingAction,
  checkoutSessionAction,
  createWalkInAction,
  extendSessionAction,
  transferSessionAction,
} from "@/server/actions/operator.actions";
import type { getOperatorBoardData } from "@/server/services/operator-session.service";

type BoardData = Awaited<ReturnType<typeof getOperatorBoardData>>;
type BoardUnit = BoardData["units"][number];

type DrawerState =
  | { kind: "none" }
  | { kind: "walkin"; unit: BoardUnit }
  | { kind: "session"; unitCode: string; tab: "extend" | "transfer" | "fnb" | "checkout" }
  | { kind: "counter" };

export function OperatorBoardClient({ initialData }: { initialData: BoardData }) {
  const router = useRouter();
  const [data, setData] = useState<BoardData>(initialData);
  const [refreshing, setRefreshing] = useState(false);
  const [isPending, startTransition] = useTransition();

  const [checkInCode, setCheckInCode] = useState("");
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "FREE" | "MAINTENANCE">("ALL");
  const [zoneFilter, setZoneFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [drawer, setDrawer] = useState<DrawerState>({ kind: "none" });
  const [renderedDrawer, setRenderedDrawer] = useState<DrawerState>({ kind: "none" });
  const [fnbQuery, setFnbQuery] = useState("");
  const [transferDropdownOpen, setTransferDropdownOpen] = useState(false);

  useEffect(() => {
    if (drawer.kind === "walkin" || drawer.kind === "session") {
      setRenderedDrawer(drawer);
    }
  }, [drawer]);

  // Walk-in form state
  const [walkInName, setWalkInName] = useState("");
  const [walkInPhone, setWalkInPhone] = useState("");
  const [walkInMinutes, setWalkInMinutes] = useState(60);
  const [walkInExtra, setWalkInExtra] = useState(0);

  // Extend / Transfer state
  const [extendMinutes, setExtendMinutes] = useState(60);
  const [extendAlternatives, setExtendAlternatives] = useState<
    Array<{ code: string; name: string; zoneName: string }>
  >([]);
  const [transferTarget, setTransferTarget] = useState("");
  const [transferReason, setTransferReason] = useState("");
  const [confirmDialog, setConfirmDialog] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    onConfirm: () => void;
  } | null>(null);
  const [receiptId, setReceiptId] = useState<string | null>(null);

  // F&B Cart state (shared for Open-Tab & Counter Sale)
  const [cart, setCart] = useState<Record<string, number>>({});
  const [counterMethod, setCounterMethod] = useState<"CASH" | "QRIS_SIM">("CASH");
  const [counterCash, setCounterCash] = useState("");

  // Checkout state
  const [controllersVerified, setControllersVerified] = useState(false);
  const [controllersReturned, setControllersReturned] = useState(2);
  const [handoverNote, setHandoverNote] = useState("");
  const [penaltyAmount, setPenaltyAmount] = useState("0");
  const [penaltyReason, setPenaltyReason] = useState("");
  const [checkoutMethod, setCheckoutMethod] = useState<"CASH" | "QRIS_SIM">("CASH");
  const [checkoutCash, setCheckoutCash] = useState("");

  const refreshBoard = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch("/api/operator/board", { cache: "no-store" });
      if (res.ok) {
        const next = (await res.json()) as BoardData;
        setData(next);
      }
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const id = setInterval(() => {
      void refreshBoard();
    }, 15_000);
    return () => clearInterval(id);
  }, [refreshBoard]);

  const zones = useMemo(
    () => Array.from(new Set(data.units.map((u) => u.zoneName))),
    [data.units],
  );

  const boardStats = useMemo(() => {
    let active = 0;
    let free = 0;
    let maintenance = 0;
    for (const u of data.units) {
      if (u.activeSession) active += 1;
      else if (u.status === "MAINTENANCE") maintenance += 1;
      else free += 1;
    }
    return { active, free, maintenance, total: data.units.length };
  }, [data.units]);

  const filteredUnits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return data.units.filter((u) => {
      const unitState = u.activeSession
        ? "ACTIVE"
        : u.status === "MAINTENANCE"
          ? "MAINTENANCE"
          : "FREE";
      if (statusFilter !== "ALL" && unitState !== statusFilter) return false;
      if (zoneFilter !== "ALL" && u.zoneName !== zoneFilter) return false;
      if (!q) return true;
      return (
        u.code.toLowerCase().includes(q) ||
        u.zoneName.toLowerCase().includes(q) ||
        (u.activeSession?.code.toLowerCase().includes(q) ?? false) ||
        (u.activeSession?.customerName.toLowerCase().includes(q) ?? false) ||
        (u.nextBooking?.code.toLowerCase().includes(q) ?? false)
      );
    });
  }, [data.units, statusFilter, zoneFilter, searchQuery]);

  const activeUnitForDrawer =
    renderedDrawer.kind === "session"
      ? data.units.find((u) => u.code === renderedDrawer.unitCode) ?? null
      : null;

  const activeUnits = useMemo(
    () => filteredUnits.filter((u) => Boolean(u.activeSession)),
    [filteredUnits],
  );
  const idleUnits = useMemo(
    () => filteredUnits.filter((u) => !u.activeSession),
    [filteredUnits],
  );
  const filteredMenuItems = useMemo(() => {
    const q = fnbQuery.trim().toLowerCase();
    if (!q) return data.menuItems;
    return data.menuItems.filter((m) => m.name.toLowerCase().includes(q));
  }, [data.menuItems, fnbQuery]);

  function openSessionDrawer(unit: BoardUnit, tab: "extend" | "transfer" | "fnb" | "checkout") {
    setExtendMinutes(60);
    setExtendAlternatives([]);
    setCart({});
    setFnbQuery("");
    setTransferDropdownOpen(false);
    if (unit.activeSession) {
      setControllersVerified(false);
      setControllersReturned(unit.activeSession.expectedControllers);
      setHandoverNote("");
      setPenaltyAmount("0");
      setPenaltyReason("");
      setCheckoutCash(String(unit.activeSession.estimatedDue));
    }
    const firstFree = data.units.find(
      (u) => u.code !== unit.code && u.status === "ACTIVE" && !u.activeSession,
    );
    setTransferTarget(firstFree?.code ?? "");
    setDrawer({ kind: "session", unitCode: unit.code, tab });
  }

  const executeCheckIn = useCallback(
    (rawCode: string) => {
      const cleaned = rawCode.trim().toUpperCase();
      if (!cleaned) return;
      startTransition(async () => {
        const res = await checkInBookingAction({ bookingIdOrCode: cleaned });
        if (!res.success) {
          toast.error(res.error);
          return;
        }
        toast.success(`Check-In ${res.data.code} (${res.data.unitCode}) aktif!`);
        setCheckInCode("");
        await refreshBoard();
      });
    },
    [refreshBoard],
  );

  function handleQuickCheckIn(e: React.FormEvent) {
    e.preventDefault();
    executeCheckIn(checkInCode);
  }

  function handleWalkInSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (drawer.kind !== "walkin") return;
    startTransition(async () => {
      const res = await createWalkInAction({
        unitCode: drawer.unit.code,
        durationMinutes: walkInMinutes,
        walkInName,
        walkInPhone: walkInPhone.trim() || undefined,
        extraControllers: walkInExtra,
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(`Sesi Walk-In ${res.data.code} dimulai di ${res.data.unitCode}`);
      setWalkInName("");
      setWalkInPhone("");
      setWalkInExtra(0);
      setDrawer({ kind: "none" });
      await refreshBoard();
    });
  }

  function handleExtend(bookingId: string, addMinutes: number) {
    startTransition(async () => {
      setExtendAlternatives([]);
      const res = await extendSessionAction({ bookingId, addMinutes });
      if (!res.success) {
        toast.error(res.error);
        const alts = res.details?.alternatives as
          | Array<{ code: string; name: string; zoneName: string }>
          | undefined;
        if (alts && alts.length > 0) setExtendAlternatives(alts);
        return;
      }
      toast.success(`Sesi diperpanjang +${addMinutes} menit (${formatRupiah(res.data.extendAmount)})`);
      await refreshBoard();
    });
  }

  function handleTransfer(bookingId: string, toUnitCode: string) {
    startTransition(async () => {
      const res = await transferSessionAction({
        bookingId,
        toUnitCode,
        reason: transferReason.trim() || undefined,
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(
        `Dipindahkan ${res.data.fromUnitCode} → ${res.data.toUnitCode}${
          res.data.adjustment > 0 ? ` (+${formatRupiah(res.data.adjustment)})` : ""
        }`,
      );
      setDrawer({ kind: "none" });
      await refreshBoard();
    });
  }

  function handleAddExtraController(bookingId: string) {
    startTransition(async () => {
      const res = await addExtraControllersAction({ bookingId, quantity: 1 });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(`+1 ekstra stik ditambahkan (${formatRupiah(res.data.amount)})`);
      await refreshBoard();
    });
  }

  function handleOpenTabFnb(bookingId: string) {
    const items = Object.entries(cart)
      .filter(([, q]) => q > 0)
      .map(([menuItemId, quantity]) => ({ menuItemId, quantity }));
    if (items.length === 0) return;

    startTransition(async () => {
      const res = await addOperatorFnbOrderAction({ bookingId, items });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(`Open-Tab F&B ditambahkan (${formatRupiah(res.data.total)})`);
      setCart({});
      await refreshBoard();
    });
  }

  function handleVoidItem(orderItemId: string) {
    startTransition(async () => {
      const res = await voidFnbItemAction({
        orderItemId,
        reason: "Void oleh kasir sebelum checkout",
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(`Item di-void (-${formatRupiah(res.data.voidedSubtotal)})`);
      await refreshBoard();
    });
  }

  function handleCheckout(bookingId: string) {
    startTransition(async () => {
      const res = await checkoutSessionAction({
        bookingId,
        controllersVerified,
        controllersReturned,
        handoverNote: handoverNote.trim() || undefined,
        penaltyAmount: Number(penaltyAmount || "0"),
        penaltyReason: penaltyReason.trim() || undefined,
        paymentMethod: checkoutMethod,
        cashTendered: checkoutMethod === "CASH" ? Number(checkoutCash || "0") : undefined,
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(
        `Checkout ${res.data.code} selesai! Total ${formatRupiah(res.data.grandTotal)}`,
      );
      setDrawer({ kind: "none" });
      setReceiptId(res.data.bookingId);
      await refreshBoard();
    });
  }

  function handleCounterSale() {
    const items = Object.entries(cart)
      .filter(([, q]) => q > 0)
      .map(([menuItemId, quantity]) => ({ menuItemId, quantity }));
    if (items.length === 0) return;

    startTransition(async () => {
      const res = await createCounterSaleAction({
        items,
        method: counterMethod,
        cashTendered: counterMethod === "CASH" ? Number(counterCash || "0") : undefined,
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(`Counter Sale lunas (${formatRupiah(res.data.total)})`);
      setCart({});
      setDrawer({ kind: "none" });
      setReceiptId(res.data.orderId);
      await refreshBoard();
    });
  }

  function handleConfirmPendingFnb(orderId: string) {
    startTransition(async () => {
      const res = await confirmFnbOrderAction({ orderId });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success("Pesanan F&B diantar & stok dipotong.");
      await refreshBoard();
    });
  }

  function handleCancelPendingFnb(orderId: string) {
    startTransition(async () => {
      const res = await cancelFnbOrderAction({ orderId });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.info("Pesanan F&B pelanggan dibatalkan.");
      await refreshBoard();
    });
  }

  const cartTotal = Object.entries(cart).reduce((sum, [id, qty]) => {
    const item = data.menuItems.find((m) => m.id === id);
    return sum + (item ? item.price * qty : 0);
  }, 0);

  return (
    <div className="space-y-6">
      {/* Header Halaman: Ringkas, Tanpa border-b Berlebih & Tanpa Duplikasi Badge Shift */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-1">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-[-0.01em] text-[#F3F4F6]">
            Control Board
          </h1>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#9CA3AF]">
            <span>
              <span className="font-mono font-bold text-[#F5B800] tabular-nums">
                {boardStats.active}
              </span>{" "}
              main
            </span>
            <span>
              <span className="font-mono font-bold text-[#38B764] tabular-nums">
                {boardStats.free}
              </span>{" "}
              tersedia
            </span>
            {data.pendingFnbOrders.length > 0 && (
              <span>
                <span className="font-mono font-bold text-[#F97316] tabular-nums">
                  {data.pendingFnbOrders.length}
                </span>{" "}
                F&amp;B menunggu
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full md:w-auto">
          {!data.activeShift && (
            <Link href="/operator/shift" className="col-span-2 sm:col-span-1 w-full sm:w-auto">
              <Button variant="destructive" size="sm" className="w-full sm:w-auto">
                Buka Shift
              </Button>
            </Link>
          )}

          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="w-full sm:w-auto"
            disabled={refreshing}
            onClick={() => void refreshBoard()}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            <span>Segarkan</span>
          </Button>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="w-full sm:w-auto"
            disabled={!data.activeShift}
            title={!data.activeShift ? "Buka shift kasir terlebih dahulu" : undefined}
            onClick={() => {
              setCart({});
              setCounterCash("");
              setDrawer({ kind: "counter" });
            }}
          >
            <ShoppingBag className="h-3.5 w-3.5 text-[#F5B800]" aria-hidden="true" />
            <span>Counter Sale</span>
          </Button>
        </div>
      </div>

      {/* Banner Peringatan Shift Tertutup (Sinkron dengan Guard Backend requireOpenShift) */}
      {!data.activeShift && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-[#F43F5E]/50 bg-[#F43F5E]/10 px-4 py-3 text-xs">
          <div className="flex items-start sm:items-center gap-2.5 text-[#F3F4F6]">
            <AlertTriangle className="h-4 w-4 text-[#F43F5E] shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
            <span>
              <strong className="text-[#F43F5E]">Shift kasir belum dibuka.</strong> Transaksi{" "}
              <strong>Walk-In</strong>, <strong>Counter Sale F&amp;B</strong>, dan{" "}
              <strong>Checkout</strong> terkunci sampai shift dibuka. Check-In QR online &amp;
              Open-Tab tetap dapat dijalankan.
            </span>
          </div>
          <Link href="/operator/shift" className="shrink-0">
            <Button variant="primary" size="sm" className="w-full sm:w-auto">
              Buka Shift Sekarang
            </Button>
          </Link>
        </div>
      )}

      {/* Toolbar Tunggal: Search + Filter Status + Check-In QR (Identik dengan Dashboard Customer) */}
      <section className="bg-[#12141A] border border-[#262A36] p-3.5 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Searchbar identik 100% dengan /bookings & /tournaments (termasuk tombol X) */}
          <div className="relative flex-1 lg:max-w-sm">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9CA3AF]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari unit, kode booking, atau nama..."
              aria-label="Cari unit, kode booking, atau nama"
              className="w-full h-10 bg-[#0E1015] border border-[#262A36] pl-9 pr-10 text-sm text-[#F3F4F6] placeholder:text-[#9CA3AF] focus-visible:outline-none focus-visible:border-[#F5B800]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Hapus pencarian"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 h-7 w-7 flex items-center justify-center text-[#9CA3AF] hover:bg-[#191C24] hover:text-[#F5B800] transition-colors cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Filter Status — standar PadDock (identik dengan /tournaments & /bookings) */}
          <div
            className="grid grid-cols-2 sm:flex sm:flex-wrap gap-1.5 w-full lg:w-auto"
            role="group"
            aria-label="Filter status unit"
          >
            {(
              [
                { id: "ALL", label: `Semua (${boardStats.total})` },
                { id: "ACTIVE", label: `Main (${boardStats.active})` },
                { id: "FREE", label: `Tersedia (${boardStats.free})` },
                { id: "MAINTENANCE", label: `Maint (${boardStats.maintenance})` },
              ] as const
            ).map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`h-9 px-3.5 border text-center font-display text-xs font-bold uppercase tracking-[0.06em] transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? "border-[#F5B800] bg-[#F5B800]/15 text-[#F5B800]"
                      : "border-[#262A36] bg-[#0E1015] text-[#9CA3AF] hover:bg-[#191C24] hover:border-[#3A4052] hover:text-[#F3F4F6]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Baris Bawah: Filter Zona + Check-In Cepat Digital Pass QR */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-t border-[#1F232E] pt-3">
          <div
            className="grid grid-cols-2 sm:flex sm:flex-wrap gap-1.5 w-full lg:w-auto"
            role="group"
            aria-label="Filter zona unit"
          >
            <button
              type="button"
              onClick={() => setZoneFilter("ALL")}
              className={`h-9 px-3.5 border text-center font-display text-xs font-bold uppercase tracking-[0.06em] transition-colors cursor-pointer whitespace-nowrap ${
                zoneFilter === "ALL"
                  ? "border-[#F5B800] bg-[#F5B800]/15 text-[#F5B800]"
                  : "border-[#262A36] bg-[#0E1015] text-[#9CA3AF] hover:bg-[#191C24] hover:border-[#3A4052] hover:text-[#F3F4F6]"
              }`}
            >
              Semua Zona
            </button>
            {zones.map((z) => {
              const active = zoneFilter === z;
              return (
                <button
                  key={z}
                  type="button"
                  onClick={() => setZoneFilter(z)}
                  className={`h-9 px-3.5 border text-center font-display text-xs font-bold uppercase tracking-[0.06em] transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? "border-[#F5B800] bg-[#F5B800]/15 text-[#F5B800]"
                      : "border-[#262A36] bg-[#0E1015] text-[#9CA3AF] hover:bg-[#191C24] hover:border-[#3A4052] hover:text-[#F3F4F6]"
                  }`}
                >
                  {z}
                </button>
              );
            })}
          </div>

          <form onSubmit={handleQuickCheckIn} className="flex flex-col sm:flex-row sm:items-center gap-2">
            <div className="relative w-full sm:flex-1 sm:w-52">
              <input
                type="text"
                value={checkInCode}
                onChange={(e) => setCheckInCode(e.target.value.toUpperCase())}
                placeholder="Check-In PADD-XXXX"
                aria-label="Kode booking check-in"
                className="w-full h-9 bg-[#0E1015] border border-[#262A36] px-3 pr-8 font-mono text-xs uppercase text-[#F3F4F6] placeholder:text-[#9CA3AF] focus-visible:outline-none focus-visible:border-[#F5B800]"
              />
              {checkInCode && (
                <button
                  type="button"
                  onClick={() => setCheckInCode("")}
                  aria-label="Hapus kode check-in"
                  className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7 flex items-center justify-center text-[#9CA3AF] hover:bg-[#191C24] hover:text-[#F5B800] transition-colors cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="w-full sm:w-auto whitespace-nowrap"
                onClick={() => setQrModalOpen(true)}
              >
                <QrCode className="h-3.5 w-3.5 text-[#F5B800] shrink-0" aria-hidden="true" />
                <span>Scan QR</span>
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                className="w-full sm:w-auto whitespace-nowrap"
                disabled={isPending || !checkInCode.trim()}
              >
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Check-In</span>
              </Button>
            </div>
          </form>
        </div>
      </section>

      {/* Antrean Pesanan F&B Mandiri Pelanggan (0 nested cards) */}
      {data.pendingFnbOrders.length > 0 && (
        <section className="bg-[#12141A] border border-[#F5B800]/60">
          <div className="flex items-center justify-between gap-2 px-5 py-3.5 border-b border-[#1F232E]">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#F5B800]" aria-hidden="true" />
              <h2 className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#F5B800]">
                Antrean F&amp;B Mandiri ({data.pendingFnbOrders.length})
              </h2>
            </div>
          </div>
          <div className="p-4 grid gap-2.5 md:grid-cols-2">
            {data.pendingFnbOrders.map((o) => (
              <div
                key={o.id}
                className="flex flex-wrap items-center justify-between gap-3 bg-[#0E1015] px-4 py-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-mono font-bold text-[#F3F4F6]">
                    {o.unitCode} · {o.bookingCode}{" "}
                    <span className="font-sans font-normal text-[#9CA3AF]">({o.customerName})</span>
                  </p>
                  <p className="mt-0.5 text-[#D1D5DB]">
                    {o.items.map((it) => `${it.nameSnapshot} ×${it.quantity}`).join(", ")}
                  </p>
                  {o.note && <p className="mt-0.5 text-xs text-[#9CA3AF]">Catatan: {o.note}</p>}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="mr-1 font-mono font-bold text-[#F5B800] tabular-nums">
                    {formatRupiah(o.total)}
                  </span>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    disabled={isPending}
                    onClick={() => handleConfirmPendingFnb(o.id)}
                  >
                    Antar
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    disabled={isPending}
                    onClick={() => handleCancelPendingFnb(o.id)}
                  >
                    Tolak
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Grid Unit Konsol: Dipisah 2 Section agar Kartu Aktif Tidak Meregangkan Kartu Tersedia */}
      {filteredUnits.length === 0 ? (
        <div className="border border-[#262A36] bg-[#12141A] py-12 px-6 text-center space-y-2.5">
          <div className="mx-auto h-10 w-10 border border-[#262A36] bg-[#0E1015] flex items-center justify-center">
            <Gamepad2 className="h-4 w-4 text-[#9CA3AF]" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
              Unit Tidak Ditemukan
            </h2>
            <p className="mx-auto max-w-sm text-xs text-[#9CA3AF] leading-relaxed">
              Tidak ada unit yang cocok dengan filter atau kata kunci pencarian.
            </p>
          </div>
          {(searchQuery.trim() || statusFilter !== "ALL" || zoneFilter !== "ALL") && (
            <div className="pt-1.5">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setSearchQuery("");
                  setStatusFilter("ALL");
                  setZoneFilter("ALL");
                }}
              >
                Reset Filter
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Section 1: Sesi Sedang Berjalan */}
          {activeUnits.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-xs font-bold uppercase tracking-[0.08em] text-[#F5B800]">
                  Sesi Sedang Berjalan ({activeUnits.length})
                </h2>
              </div>
              <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 items-stretch">
                {activeUnits.map((u) => {
                  const s = u.activeSession!;
                  return (
                    <article
                      key={u.id}
                      className="flex flex-col justify-between bg-[#12141A] border border-[#F5B800]/60"
                    >
                      <div className="px-4 py-3 border-b border-[#1F232E] flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="font-display text-sm font-bold uppercase text-[#F3F4F6]">
                            {u.code}
                          </span>
                          <span className="ml-2 text-xs text-[#9CA3AF]">{u.zoneName}</span>
                        </div>
                        <Badge variant="in-session" className="shrink-0">
                          MAIN
                        </Badge>
                      </div>

                      <div className="p-4 flex-1 space-y-2 text-xs">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-mono font-bold text-[#F5B800]">{s.code}</span>
                          <CountdownTimer
                            targetIso={s.endAt}
                            serverNowIso={data.serverNow}
                            mode="remaining"
                            className="text-base"
                          />
                        </div>
                        <div className="flex items-center justify-between gap-2 min-w-0">
                          <p className="truncate font-semibold text-sm text-[#F3F4F6]">
                            {s.customerName}
                          </p>
                          {(s.pendingFnbCount > 0 || s.customerExtendedCount > 0) && (
                            <span className="shrink-0 font-mono text-xs text-[#F5B800] tabular-nums">
                              {s.pendingFnbCount > 0
                                ? `${s.pendingFnbCount} F&B`
                                : `+${s.customerExtendedCount}× extend`}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
                          <span>
                            <span className="font-mono tabular-nums text-[#D1D5DB]">
                              {s.expectedControllers}
                            </span>{" "}
                            stik
                          </span>
                          {s.estimatedDue === 0 ? (
                            <span className="text-[#38B764] font-semibold">
                              {s.balanceMinutesUsed > 0 ? "Lunas (Saldo)" : "Lunas"}
                            </span>
                          ) : (
                            <span>
                              Sisa{" "}
                              <strong className="font-mono text-[#F3F4F6] tabular-nums">
                                {formatRupiah(s.estimatedDue)}
                              </strong>
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="px-4 pb-4 pt-3 border-t border-[#1F232E] grid grid-cols-2 gap-1.5">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => openSessionDrawer(u, "extend")}
                        >
                          <Clock className="h-3.5 w-3.5" />
                          <span>Perpanjang</span>
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => openSessionDrawer(u, "fnb")}
                        >
                          <Coffee className="h-3.5 w-3.5" />
                          <span>F&amp;B</span>
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => openSessionDrawer(u, "transfer")}
                        >
                          <ArrowRightLeft className="h-3.5 w-3.5" />
                          <span>Pindah</span>
                        </Button>
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          disabled={!data.activeShift}
                          title={!data.activeShift ? "Buka shift kasir untuk checkout" : undefined}
                          onClick={() => openSessionDrawer(u, "checkout")}
                        >
                          {data.activeShift ? (
                            <LogOut className="h-3.5 w-3.5" />
                          ) : (
                            <Lock className="h-3.5 w-3.5" />
                          )}
                          <span>Checkout</span>
                        </Button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {/* Section 2: Unit Tersedia & Maintenance (Tinggi 100% Seragam & Kompak) */}
          {idleUnits.length > 0 && (
            <section className="space-y-3">
              {activeUnits.length > 0 && (
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-xs font-bold uppercase tracking-[0.08em] text-[#9CA3AF]">
                    Unit Tersedia &amp; Lainnya ({idleUnits.length})
                  </h2>
                </div>
              )}
              <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 items-stretch">
                {idleUnits.map((u) => {
                  const isMaintenance = u.status === "MAINTENANCE";
                  const canWalkIn = !isMaintenance && u.maxSafeWalkInMinutes >= 30;

                  return (
                    <article
                      key={u.id}
                      className={`flex flex-col justify-between border transition-colors ${
                        isMaintenance
                          ? "bg-[#0E1015] border-[#262A36]"
                          : "bg-[#12141A] border-[#262A36] hover:border-[#3A4052]"
                      }`}
                    >
                      <div className="px-4 py-3 border-b border-[#1F232E] flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="font-display text-sm font-bold uppercase text-[#F3F4F6]">
                            {u.code}
                          </span>
                          <span className="ml-2 text-xs text-[#9CA3AF]">{u.zoneName}</span>
                        </div>
                        {isMaintenance ? (
                          <Badge variant="critical" className="shrink-0">
                            MAINT
                          </Badge>
                        ) : (
                          <Badge variant="available" className="shrink-0">
                            TERSEDIA
                          </Badge>
                        )}
                      </div>

                      <div className="p-4 flex-1 space-y-1.5 text-xs">
                        <p className="font-mono text-sm font-bold text-[#F3F4F6] tabular-nums">
                          {formatRupiah(u.currentHourlyRate)}
                          <span className="font-sans text-xs font-normal text-[#9CA3AF]">/jam</span>
                        </p>
                        {isMaintenance ? (
                          <p className="text-xs text-[#9CA3AF] flex items-center gap-1.5">
                            <Wrench className="h-3.5 w-3.5 text-[#F43F5E] shrink-0" />
                            <span>Perawatan teknis</span>
                          </p>
                        ) : canWalkIn ? (
                          <p className="text-xs text-[#9CA3AF]">
                            Maks. walk-in{" "}
                            <span className="font-mono text-[#D1D5DB] tabular-nums">
                              {formatDurationCompact(u.maxSafeWalkInMinutes)}
                            </span>
                          </p>
                        ) : (
                          <p className="text-xs text-[#6B7280]">Di luar jam operasional</p>
                        )}
                        {u.nextBooking && (
                          <p className="text-xs text-[#F5B800] truncate">
                            Next: <span className="font-mono font-bold">{u.nextBooking.code}</span>
                          </p>
                        )}
                      </div>

                      <div className="px-4 pb-4 pt-3 border-t border-[#1F232E]">
                        {isMaintenance ? (
                          <div className="h-9 flex items-center justify-center font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#6B7280]">
                            Nonaktif
                          </div>
                        ) : (
                          <Button
                            type="button"
                            variant={canWalkIn && data.activeShift ? "primary" : "secondary"}
                            size="sm"
                            className="w-full"
                            disabled={!canWalkIn || !data.activeShift}
                            onClick={() => {
                              setWalkInMinutes(Math.min(60, u.maxSafeWalkInMinutes || 60));
                              setWalkInExtra(0);
                              setDrawer({ kind: "walkin", unit: u });
                            }}
                          >
                            {!data.activeShift ? (
                              <Lock className="h-3.5 w-3.5" />
                            ) : (
                              <UserPlus className="h-3.5 w-3.5" />
                            )}
                            <span>
                              {!data.activeShift
                                ? "Shift Belum Buka"
                                : canWalkIn
                                  ? "Mulai Walk-In"
                                  : "Di Luar Jam Buka"}
                            </span>
                          </Button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Modal Scan Digital Pass QR */}
      <QrScannerModal
        open={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        onDetected={(code) => {
          setCheckInCode(code);
          executeCheckIn(code);
        }}
      />

      {/* Slide-Over Action Drawer (Identik dengan UnitDetailDrawer /floor-plan + Sticky Footer) */}
      <OperatorDrawerShell
        open={drawer.kind === "walkin" || drawer.kind === "session"}
        onClose={() => {
          setDrawer({ kind: "none" });
          setTransferDropdownOpen(false);
        }}
        title={
          renderedDrawer.kind === "walkin"
            ? `Sesi Walk-In - ${renderedDrawer.unit.code}`
            : `Kontrol Sesi - ${activeUnitForDrawer?.code ?? ""}`
        }
        subtitle={
          renderedDrawer.kind === "walkin"
            ? `${renderedDrawer.unit.zoneName} (${formatRupiah(renderedDrawer.unit.currentHourlyRate)}/jam)`
            : activeUnitForDrawer?.activeSession
              ? `${activeUnitForDrawer.activeSession.code} - ${activeUnitForDrawer.activeSession.customerName}`
              : undefined
        }
        footer={
          renderedDrawer.kind === "walkin" ? (
            <Button
              type="submit"
              form="walkin-form"
              variant="primary"
              size="default"
              className="w-full"
              disabled={isPending}
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              <span>{isPending ? "Memulai Sesi..." : "Mulai Sesi Walk-In"}</span>
            </Button>
          ) : renderedDrawer.kind === "session" && activeUnitForDrawer?.activeSession ? (
            renderedDrawer.tab === "extend" ? (
              <Button
                type="button"
                variant="primary"
                size="default"
                className="w-full"
                disabled={isPending}
                onClick={() => {
                  const est = Math.round(
                    (activeUnitForDrawer.currentHourlyRate * extendMinutes) / 60,
                  );
                  setConfirmDialog({
                    title: `Perpanjang Sesi ${activeUnitForDrawer.code}`,
                    description: `Tambah durasi +${formatDurationCompact(extendMinutes)} untuk ${activeUnitForDrawer.activeSession!.code} (estimasi +${formatRupiah(est)})?`,
                    confirmLabel: `Ya, Perpanjang +${formatDurationCompact(extendMinutes)}`,
                    onConfirm: () => {
                      setConfirmDialog(null);
                      handleExtend(activeUnitForDrawer.activeSession!.bookingId, extendMinutes);
                    },
                  });
                }}
              >
                <Clock className="h-4 w-4" aria-hidden="true" />
                <span>
                  Perpanjang +{formatDurationCompact(extendMinutes)} (
                  {formatRupiah(
                    Math.round((activeUnitForDrawer.currentHourlyRate * extendMinutes) / 60),
                  )}
                  )
                </span>
              </Button>
            ) : renderedDrawer.tab === "transfer" ? (
              <Button
                type="button"
                variant="primary"
                size="default"
                className="w-full"
                disabled={!transferTarget || isPending}
                onClick={() =>
                  setConfirmDialog({
                    title: "Konfirmasi Pindah Unit",
                    description: `Pindahkan sesi ${activeUnitForDrawer.activeSession!.code} dari ${activeUnitForDrawer.code} ke ${transferTarget}?`,
                    confirmLabel: "Ya, Pindahkan Unit",
                    onConfirm: () => {
                      setConfirmDialog(null);
                      handleTransfer(activeUnitForDrawer.activeSession!.bookingId, transferTarget);
                    },
                  })
                }
              >
                <ArrowRightLeft className="h-4 w-4" aria-hidden="true" />
                <span>Konfirmasi Pindah Unit</span>
              </Button>
            ) : renderedDrawer.tab === "fnb" ? (
              <Button
                type="button"
                variant="primary"
                size="default"
                className="w-full"
                disabled={cartTotal === 0 || isPending}
                onClick={() =>
                  setConfirmDialog({
                    title: "Tambahkan ke Open-Tab",
                    description: `Tambahkan pesanan F&B senilai ${formatRupiah(cartTotal)} ke Open-Tab unit ${activeUnitForDrawer.code}?`,
                    confirmLabel: "Ya, Tambahkan",
                    onConfirm: () => {
                      setConfirmDialog(null);
                      handleOpenTabFnb(activeUnitForDrawer.activeSession!.bookingId);
                    },
                  })
                }
              >
                <Coffee className="h-4 w-4" aria-hidden="true" />
                <span>Tambahkan ke Open-Tab ({formatRupiah(cartTotal)})</span>
              </Button>
            ) : (() => {
              const totalDue =
                activeUnitForDrawer.activeSession!.estimatedDue + Number(penaltyAmount || "0");
              const cashVal = Number(checkoutCash || "0");
              const checkoutCashInsufficient =
                checkoutMethod === "CASH" && totalDue > 0 && cashVal < totalDue;
              return (
                <Button
                  type="button"
                  variant="primary"
                  size="default"
                  className="w-full"
                  disabled={
                    isPending || !controllersVerified || !data.activeShift || checkoutCashInsufficient
                  }
                  onClick={() => {
                    setConfirmDialog({
                      title: `Checkout ${activeUnitForDrawer.code}`,
                      description: `Selesaikan sesi ${activeUnitForDrawer.activeSession!.code} dengan sisa tagihan ${formatRupiah(totalDue)} (${checkoutMethod === "CASH" ? "Tunai" : "QRIS"}) dan cetak struk?`,
                      confirmLabel: "Ya, Selesaikan Sesi",
                      onConfirm: () => {
                        setConfirmDialog(null);
                        handleCheckout(activeUnitForDrawer.activeSession!.bookingId);
                      },
                    });
                  }}
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {isPending
                      ? "Memproses Checkout..."
                      : checkoutCashInsufficient
                        ? `Tunai Kurang ${formatRupiah(totalDue - cashVal)}`
                        : "Selesaikan Sesi & Cetak Struk"}
                  </span>
                </Button>
              );
            })()
          ) : undefined
        }
      >
        {/* DRAWER: WALK-IN */}
        {renderedDrawer.kind === "walkin" && (
          <form id="walkin-form" onSubmit={handleWalkInSubmit} className="space-y-5">
            <div className="space-y-1.5">
              <Label htmlFor="wi-name">Nama Pelanggan</Label>
              <Input
                id="wi-name"
                required
                value={walkInName}
                onChange={(e) => setWalkInName(e.target.value)}
                placeholder="Masukkan nama pelanggan"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="wi-phone">Nomor WhatsApp (Opsional)</Label>
              <Input
                id="wi-phone"
                inputMode="tel"
                className="font-mono tabular-nums"
                value={walkInPhone}
                onChange={(e) => setWalkInPhone(e.target.value.replace(/[^0-9+]/g, ""))}
                placeholder="0812xxxxxxxx"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <Label className="mb-0">Durasi Awal</Label>
                <span className="font-mono text-[#9CA3AF] tabular-nums">
                  Maks. {formatDurationCompact(renderedDrawer.unit.maxSafeWalkInMinutes)}
                </span>
              </div>
              <div className="grid grid-cols-5 border border-[#262A36] divide-x divide-[#262A36]">
                {[30, 60, 90, 120, 180].map((m) => {
                  const disabled = m > renderedDrawer.unit.maxSafeWalkInMinutes;
                  const active = walkInMinutes === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      disabled={disabled}
                      onClick={() => setWalkInMinutes(m)}
                      className={`h-9 font-mono text-xs tabular-nums transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                        active
                          ? "bg-[#F5B800] font-bold text-[#090A0D]"
                          : "bg-[#0E1015] text-[#D1D5DB] hover:bg-[#191C24]"
                      }`}
                    >
                      {formatDurationCompact(m)}
                    </button>
                  );
                })}
              </div>

              {/* Durasi Kustom (±30m) — recessed tanpa border ganda */}
              <div className="flex items-center justify-between bg-[#0E1015] p-2.5">
                <span className="text-xs text-[#9CA3AF] pl-2">Durasi Kustom (±30m)</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={walkInMinutes <= 30}
                    onClick={() => setWalkInMinutes((v) => Math.max(30, v - 30))}
                    className="h-8 w-8 border border-[#262A36] bg-[#12141A] hover:border-[#F5B800] hover:text-[#F5B800] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35"
                    aria-label="Kurangi 30 menit"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-16 text-center font-mono text-xs font-bold text-[#F3F4F6] tabular-nums">
                    {formatDurationCompact(walkInMinutes)}
                  </span>
                  <button
                    type="button"
                    disabled={walkInMinutes + 30 > renderedDrawer.unit.maxSafeWalkInMinutes}
                    onClick={() =>
                      setWalkInMinutes((v) =>
                        Math.min(renderedDrawer.unit.maxSafeWalkInMinutes, v + 30),
                      )
                    }
                    className="h-8 w-8 border border-[#262A36] bg-[#12141A] hover:border-[#F5B800] hover:text-[#F5B800] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35"
                    aria-label="Tambah 30 menit"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <Label className="mb-0">Ekstra Stik</Label>
                <span className="font-mono text-[#9CA3AF] tabular-nums">
                  +{formatRupiah(data.controllerAddonPrice)}/stik (Maks{" "}
                  {renderedDrawer.unit.maxExtraControllers})
                </span>
              </div>
              <div className="flex items-center justify-between bg-[#0E1015] p-2.5">
                <span className="text-xs text-[#9CA3AF] pl-1.5">Jumlah Stik Tambahan</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={walkInExtra <= 0}
                    onClick={() => setWalkInExtra((v) => Math.max(0, v - 1))}
                    className="h-8 w-8 border border-[#262A36] bg-[#12141A] hover:border-[#F5B800] hover:text-[#F5B800] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40"
                    aria-label="Kurangi ekstra stik"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-8 text-center font-mono text-sm font-bold text-[#F3F4F6] tabular-nums">
                    {walkInExtra}
                  </span>
                  <button
                    type="button"
                    disabled={walkInExtra >= renderedDrawer.unit.maxExtraControllers}
                    onClick={() =>
                      setWalkInExtra((v) => Math.min(renderedDrawer.unit.maxExtraControllers, v + 1))
                    }
                    className="h-8 w-8 border border-[#262A36] bg-[#12141A] hover:border-[#F5B800] hover:text-[#F5B800] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40"
                    aria-label="Tambah ekstra stik"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Ringkasan Estimasi Tarif Walk-In */}
            <div className="bg-[#0E1015] p-4 space-y-2 text-xs">
              <div className="flex justify-between text-[#9CA3AF]">
                <span>Sewa ({formatDurationCompact(walkInMinutes)})</span>
                <span className="font-mono text-[#F3F4F6] tabular-nums">
                  {formatRupiah(
                    Math.round((renderedDrawer.unit.currentHourlyRate * walkInMinutes) / 60),
                  )}
                </span>
              </div>
              {walkInExtra > 0 && (
                <div className="flex justify-between text-[#9CA3AF]">
                  <span>Ekstra Stik ×{walkInExtra}</span>
                  <span className="font-mono text-[#F3F4F6] tabular-nums">
                    {formatRupiah(walkInExtra * data.controllerAddonPrice)}
                  </span>
                </div>
              )}
              <div className="flex justify-between border-t border-[#1F232E] pt-2.5 text-sm font-bold text-[#F5B800]">
                <span className="font-display uppercase tracking-[0.04em]">Estimasi Total</span>
                <span className="font-mono tabular-nums">
                  {formatRupiah(
                    Math.round((renderedDrawer.unit.currentHourlyRate * walkInMinutes) / 60) +
                      walkInExtra * data.controllerAddonPrice,
                  )}
                </span>
              </div>
            </div>
          </form>
        )}

        {/* DRAWER: SESSION CONTROLS */}
        {renderedDrawer.kind === "session" && activeUnitForDrawer?.activeSession && (
          <div className="space-y-5">
            {/* Segmented Tab Bar: 2x2 di mobile portrait agar lega, 4 kolom di sm+ */}
            <div className="grid grid-cols-2 sm:grid-cols-4 border border-[#262A36] shrink-0">
              {(
                [
                  { id: "extend", label: "Perpanjang" },
                  { id: "transfer", label: "Pindah" },
                  { id: "fnb", label: "F&B" },
                  { id: "checkout", label: "Checkout" },
                ] as const
              ).map((t, idx) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setDrawer({ ...renderedDrawer, tab: t.id })}
                  className={`h-9 font-display text-xs font-bold uppercase tracking-[0.04em] transition-colors cursor-pointer ${
                    idx < 2 ? "border-b sm:border-b-0 border-[#262A36]" : ""
                  } ${idx % 2 === 0 ? "border-r border-[#262A36]" : "sm:border-r sm:last:border-r-0 border-[#262A36]"} ${
                    renderedDrawer.tab === t.id
                      ? "bg-[#F5B800] text-[#090A0D]"
                      : "bg-[#0E1015] text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#191C24]"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* TAB PERPANJANG: 4 Preset + Stepper Kustom ±30m + Estimasi + Konfirmasi */}
            {renderedDrawer.tab === "extend" && (
              <div className="space-y-5">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-display font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                      Pilih Durasi Tambahan
                    </span>
                    <span className="font-mono text-[#F5B800] tabular-nums">
                      +{formatDurationCompact(extendMinutes)}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 border border-[#262A36] divide-x divide-[#262A36]">
                    {[30, 60, 90, 120].map((m) => {
                      const active = extendMinutes === m;
                      return (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setExtendMinutes(m)}
                          className={`h-9 font-mono text-xs tabular-nums transition-colors cursor-pointer ${
                            active
                              ? "bg-[#F5B800] font-bold text-[#090A0D]"
                              : "bg-[#0E1015] text-[#D1D5DB] hover:bg-[#191C24]"
                          }`}
                        >
                          +{formatDurationCompact(m)}
                        </button>
                      );
                    })}
                  </div>

                  {/* Stepper Kustom ±30 Menit */}
                  <div className="flex items-center justify-between bg-[#0E1015] p-2.5">
                    <span className="text-xs text-[#9CA3AF] pl-1.5">Durasi Kustom (±30m)</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={extendMinutes <= 30}
                        onClick={() => setExtendMinutes((v) => Math.max(30, v - 30))}
                        className="h-8 w-8 border border-[#262A36] bg-[#12141A] hover:border-[#F5B800] hover:text-[#F5B800] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35"
                        aria-label="Kurangi 30 menit"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-16 text-center font-mono text-xs font-bold text-[#F3F4F6] tabular-nums">
                        +{formatDurationCompact(extendMinutes)}
                      </span>
                      <button
                        type="button"
                        disabled={extendMinutes >= 360}
                        onClick={() => setExtendMinutes((v) => Math.min(360, v + 30))}
                        className="h-8 w-8 border border-[#262A36] bg-[#12141A] hover:border-[#F5B800] hover:text-[#F5B800] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35"
                        aria-label="Tambah 30 menit"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Estimasi Biaya & Waktu Selesai Baru */}
                <div className="bg-[#0E1015] p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between text-[#9CA3AF]">
                    <span>Waktu Selesai Baru</span>
                    <span className="font-mono text-[#F3F4F6] tabular-nums">
                      {formatWibTime(new Date(activeUnitForDrawer.activeSession.endAt))} →{" "}
                      <strong className="text-[#F5B800]">
                        {formatWibTime(
                          new Date(
                            new Date(activeUnitForDrawer.activeSession.endAt).getTime() +
                              extendMinutes * 60_000,
                          ),
                        )}{" "}
                        WIB
                      </strong>
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 border-t border-[#1F232E] pt-2.5">
                    <div className="min-w-0">
                      <span className="text-[#9CA3AF] block">Estimasi Tambahan</span>
                      <span className="font-mono text-xs text-[#6B7280] whitespace-nowrap tabular-nums">
                        {formatRupiah(activeUnitForDrawer.currentHourlyRate)}/jam
                      </span>
                    </div>
                    <strong className="font-mono text-sm text-[#F5B800] whitespace-nowrap shrink-0 tabular-nums">
                      +{formatRupiah(Math.round((activeUnitForDrawer.currentHourlyRate * extendMinutes) / 60))}
                    </strong>
                  </div>
                </div>

                <div className="border-t border-[#262A36] pt-4 space-y-2">
                  <p className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                    Add-On Controller
                  </p>
                  <Button
                    type="button"
                    variant="secondary"
                    size="default"
                    className="w-full justify-between"
                    disabled={isPending}
                    onClick={() =>
                      setConfirmDialog({
                        title: "Tambah Ekstra Stik",
                        description: `Tambahkan +1 ekstra stik (+${formatRupiah(data.controllerAddonPrice)}) untuk sesi ${activeUnitForDrawer.activeSession!.code}?`,
                        confirmLabel: "Ya, Tambah +1 Stik",
                        onConfirm: () => {
                          setConfirmDialog(null);
                          handleAddExtraController(activeUnitForDrawer.activeSession!.bookingId);
                        },
                      })
                    }
                  >
                    <span className="inline-flex items-center gap-2">
                      <Gamepad2 className="h-4 w-4 text-[#F5B800]" />
                      <span>Tambah +1 Ekstra Stik</span>
                    </span>
                    <span className="font-mono text-xs text-[#F5B800]">
                      +{formatRupiah(data.controllerAddonPrice)}
                    </span>
                  </Button>
                </div>

                {extendAlternatives.length > 0 && (
                  <div className="border border-[#F5B800]/60 bg-[#0E1015] p-3.5 space-y-2.5">
                    <p className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#F5B800]">
                      Unit Alternatif Tersedia (Pindah 1-Klik)
                    </p>
                    {extendAlternatives.map((alt) => (
                      <div
                        key={alt.code}
                        className="flex items-center justify-between border border-[#262A36] bg-[#12141A] p-2.5 text-xs"
                      >
                        <span>
                          <strong className="font-mono text-[#F3F4F6]">{alt.code}</strong> ·{" "}
                          <span className="text-[#9CA3AF]">{alt.zoneName}</span>
                        </span>
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          disabled={isPending}
                          onClick={() =>
                            handleTransfer(
                              activeUnitForDrawer.activeSession!.bookingId,
                              alt.code,
                            )
                          }
                        >
                          Pindah
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB PINDAH UNIT (Custom 0px Dropdown Konsisten dengan /floor-plan) */}
            {renderedDrawer.tab === "transfer" && (() => {
              const availableTargets = data.units.filter(
                (u) =>
                  u.code !== activeUnitForDrawer.code &&
                  u.status === "ACTIVE" &&
                  !u.activeSession,
              );
              const selectedObj = availableTargets.find((u) => u.code === transferTarget) ?? null;

              return (
                <div className="space-y-4">
                  <div className="space-y-1.5 relative">
                    <Label>Pilih Unit Tujuan (Tersedia)</Label>
                    <button
                      type="button"
                      onClick={() => setTransferDropdownOpen((v) => !v)}
                      aria-expanded={transferDropdownOpen}
                      className={`w-full h-10 px-3 bg-[#0E1015] border text-sm flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        transferDropdownOpen
                          ? "border-[#F5B800] text-[#F3F4F6]"
                          : "border-[#262A36] text-[#F3F4F6] hover:border-[#3A4052]"
                      }`}
                    >
                      <span className="truncate font-mono text-xs">
                        {selectedObj
                          ? `${selectedObj.code} · ${selectedObj.zoneName} (${formatRupiah(selectedObj.currentHourlyRate)}/jam)`
                          : "Tidak ada unit kosong"}
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 text-[#9CA3AF] shrink-0 transition-transform ${
                          transferDropdownOpen ? "rotate-180 text-[#F5B800]" : ""
                        }`}
                      />
                    </button>

                    {transferDropdownOpen && availableTargets.length > 0 && (
                      <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-30 max-h-[202px] overflow-y-auto border border-[#3A4052] bg-[#0E1015] divide-y divide-[#1F232E] animate-modal-panel">
                        {availableTargets.map((u) => {
                          const active = u.code === transferTarget;
                          return (
                            <button
                              key={u.code}
                              type="button"
                              onClick={() => {
                                setTransferTarget(u.code);
                                setTransferDropdownOpen(false);
                              }}
                              className={`w-full h-10 px-3 text-left text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                                active
                                  ? "bg-[#F5B800]/15 text-[#F5B800] font-semibold"
                                  : "text-[#D1D5DB] hover:bg-[#191C24]"
                              }`}
                            >
                              <span className="truncate font-mono">
                                {u.code} · {u.zoneName}
                              </span>
                              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#9CA3AF] shrink-0">
                                {formatRupiah(u.currentHourlyRate)}/j
                                {active && <Check className="h-3.5 w-3.5 text-[#F5B800]" />}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="tr-reason">Alasan Pindah (Opsional)</Label>
                    <Input
                      id="tr-reason"
                      value={transferReason}
                      onChange={(e) => setTransferReason(e.target.value)}
                      placeholder="Misal: Upgrade ke VIP / stik bermasalah"
                    />
                  </div>

                  {selectedObj && (
                    <div className="bg-[#0E1015] p-3.5 text-xs text-[#9CA3AF] space-y-1.5 leading-relaxed">
                      <p>
                        Sisa durasi &amp; F&amp;B pindah otomatis ke{" "}
                        <strong className="font-display uppercase text-[#F3F4F6] whitespace-nowrap">
                          {selectedObj.code}
                        </strong>
                        .
                      </p>
                      {selectedObj.currentHourlyRate !== activeUnitForDrawer.currentHourlyRate && (
                        <p className="font-mono text-xs text-[#F5B800] tabular-nums">
                          Tarif {selectedObj.code}: {formatRupiah(selectedObj.currentHourlyRate)}/j
                          {" - "}Asal: {formatRupiah(activeUnitForDrawer.currentHourlyRate)}/j
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* TAB OPEN-TAB F&B (Tanpa Nested Scrollbar — Drawer Body Scroll Otomatis) */}
            {renderedDrawer.tab === "fnb" && (
              <div className="space-y-3">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9CA3AF]"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={fnbQuery}
                    onChange={(e) => setFnbQuery(e.target.value)}
                    placeholder="Cari menu makanan atau minuman..."
                    className="w-full h-10 bg-[#0E1015] border border-[#262A36] pl-9 pr-10 text-sm text-[#F3F4F6] placeholder:text-[#9CA3AF] focus-visible:outline-none focus-visible:border-[#F5B800]"
                  />
                  {fnbQuery && (
                    <button
                      type="button"
                      onClick={() => setFnbQuery("")}
                      aria-label="Hapus pencarian menu"
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 h-7 w-7 flex items-center justify-center text-[#9CA3AF] hover:bg-[#191C24] hover:text-[#F5B800] transition-colors cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="divide-y divide-[#1F232E] bg-[#0E1015]">
                  {filteredMenuItems.map((m) => {
                    const qty = cart[m.id] ?? 0;
                    const outOfStock = m.stock !== null && m.stock <= 0;
                    return (
                      <div
                        key={m.id}
                        className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-[#F3F4F6] truncate">{m.name}</p>
                          <p className="text-xs text-[#9CA3AF]">
                            <span className="font-mono text-[#F5B800] tabular-nums">
                              {formatRupiah(m.price)}
                            </span>
                            {m.stock !== null ? ` · Stok ${m.stock}` : ""}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={qty <= 0}
                            onClick={() =>
                              setCart((c) => ({ ...c, [m.id]: Math.max(0, (c[m.id] ?? 0) - 1) }))
                            }
                            className="h-8 w-8 border border-[#262A36] bg-[#12141A] hover:border-[#F5B800] hover:text-[#F5B800] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-6 text-center font-mono font-bold text-[#F3F4F6] tabular-nums">
                            {qty}
                          </span>
                          <button
                            type="button"
                            disabled={outOfStock || (m.stock !== null && qty >= m.stock)}
                            onClick={() =>
                              setCart((c) => ({ ...c, [m.id]: (c[m.id] ?? 0) + 1 }))
                            }
                            className="h-8 w-8 border border-[#262A36] bg-[#12141A] hover:border-[#F5B800] hover:text-[#F5B800] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {activeUnitForDrawer.activeSession.fnbOrders.length > 0 && (
                  <div className="space-y-2 border-t border-[#262A36] pt-3">
                    <p className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#9CA3AF]">
                      Tab F&amp;B Sesi Ini
                    </p>
                    <div className="border border-[#262A36] divide-y divide-[#1F232E] bg-[#0E1015]">
                      {activeUnitForDrawer.activeSession.fnbOrders.flatMap((o) =>
                        o.items.map((it) => (
                          <div
                            key={it.id}
                            className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                          >
                            <span className={it.voidedAt ? "line-through text-[#6B7280]" : "text-[#F3F4F6]"}>
                              {it.nameSnapshot} ×{it.quantity}{" "}
                              <span className="font-mono text-[#9CA3AF]">
                                ({formatRupiah(it.subtotal)})
                              </span>
                            </span>
                            {!it.voidedAt && o.status === "DELIVERED" && (
                              <button
                                type="button"
                                disabled={isPending}
                                onClick={() => handleVoidItem(it.id)}
                                className="text-[#F43F5E] hover:text-[#FB7185] transition-colors cursor-pointer"
                                title="Void item"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        )),
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB CHECKOUT (Stepper Stik + Auto-Denda + Preset Nominal Besar + Sticky Footer) */}
            {renderedDrawer.tab === "checkout" && (() => {
              // shortcut: fixed default missing-controller penalty Rp 150.000/stik, move to VenueSetting if venue wants custom fine per console
              const MISSING_CTRL_FINE = 150_000;
              const expectedCtrl = activeUnitForDrawer.activeSession.expectedControllers;
              const missingCtrl = Math.max(0, expectedCtrl - controllersReturned);
              const totalDue =
                activeUnitForDrawer.activeSession.estimatedDue + Number(penaltyAmount || "0");
              const cashVal = Number(checkoutCash || "0");
              const change = Math.max(0, cashVal - totalDue);

              function updateReturnedControllers(nextVal: number) {
                const clamped = Math.max(0, Math.min(expectedCtrl, nextVal));
                setControllersReturned(clamped);
                const missing = Math.max(0, expectedCtrl - clamped);
                if (missing > 0) {
                  const autoFine = missing * MISSING_CTRL_FINE;
                  setPenaltyAmount(String(autoFine));
                  setPenaltyReason(`${missing} stik belum dikembalikan`);
                  setCheckoutCash(String(activeUnitForDrawer!.activeSession!.estimatedDue + autoFine));
                } else {
                  setPenaltyAmount("0");
                  setPenaltyReason("");
                  setCheckoutCash(String(activeUnitForDrawer!.activeSession!.estimatedDue));
                }
              }

              return (
                <div className="space-y-4 text-xs">
                  <div className="bg-[#0E1015]">
                    <div className="p-4 space-y-2">
                      <div className="flex justify-between">
                        <span className="text-[#9CA3AF]">Sewa &amp; Add-on</span>
                        <span className="font-mono text-[#F3F4F6] tabular-nums">
                          {formatRupiah(activeUnitForDrawer.activeSession.chargesTotal)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#9CA3AF]">Open-Tab F&amp;B</span>
                        <span className="font-mono text-[#F3F4F6] tabular-nums">
                          {formatRupiah(activeUnitForDrawer.activeSession.deliveredFnbTotal)}
                        </span>
                      </div>
                      {activeUnitForDrawer.activeSession.overtimeAmount > 0 && (
                        <div className="flex justify-between text-[#F43F5E]">
                          <span>
                            Overtime ({activeUnitForDrawer.activeSession.overtimeMinutes}m)
                          </span>
                          <span className="font-mono tabular-nums">
                            {formatRupiah(activeUnitForDrawer.activeSession.overtimeAmount)}
                          </span>
                        </div>
                      )}
                      {Number(penaltyAmount || "0") > 0 && (
                        <div className="flex justify-between text-[#F43F5E]">
                          <span>Denda ({missingCtrl > 0 ? `${missingCtrl} stik` : "Manual"})</span>
                          <span className="font-mono tabular-nums">
                            +{formatRupiah(Number(penaltyAmount || "0"))}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between text-[#38B764]">
                        <span>Sudah Dibayar</span>
                        <span className="font-mono tabular-nums">
                          -{formatRupiah(activeUnitForDrawer.activeSession.paidAmount)}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between border-t border-[#1F232E] px-4 py-3 text-sm font-bold text-[#F5B800]">
                      <span className="font-display uppercase tracking-[0.04em]">Sisa Tagihan</span>
                      <span className="font-mono tabular-nums">{formatRupiah(totalDue)}</span>
                    </div>
                  </div>

                  {/* Stepper Stik Kembali + Auto-Denda */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between bg-[#0E1015] p-3">
                      <div>
                        <p className="font-display text-xs font-semibold uppercase tracking-[0.04em] text-[#F3F4F6]">
                          Stik Dikembalikan
                        </p>
                        <p className="text-xs text-[#9CA3AF]">
                          Wajib kembali:{" "}
                          <span className="font-mono text-[#D1D5DB] tabular-nums">
                            {expectedCtrl}
                          </span>{" "}
                          stik
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={controllersReturned <= 0}
                          onClick={() => updateReturnedControllers(controllersReturned - 1)}
                          aria-label="Kurangi stik kembali"
                          className="h-8 w-8 border border-[#262A36] bg-[#12141A] hover:border-[#F5B800] hover:text-[#F5B800] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-8 text-center font-mono text-sm font-bold text-[#F3F4F6] tabular-nums">
                          {controllersReturned}
                        </span>
                        <button
                          type="button"
                          disabled={controllersReturned >= expectedCtrl}
                          onClick={() => updateReturnedControllers(controllersReturned + 1)}
                          aria-label="Tambah stik kembali"
                          className="h-8 w-8 border border-[#262A36] bg-[#12141A] hover:border-[#F5B800] hover:text-[#F5B800] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {missingCtrl > 0 && (
                      <div className="border border-[#F43F5E]/50 bg-[#F43F5E]/10 p-3 space-y-2">
                        <p className="font-mono text-[11px] font-bold text-[#F43F5E]">
                          Auto-denda {missingCtrl} stik belum kembali:{" "}
                          {formatRupiah(Number(penaltyAmount || "0"))}
                        </p>
                        <Input
                          value={penaltyReason}
                          onChange={(e) => setPenaltyReason(e.target.value)}
                          placeholder="Catatan denda..."
                        />
                      </div>
                    )}
                  </div>

                  {/* Handover Controller Guard */}
                  <label className="flex items-start gap-2.5 border border-[#F5B800]/50 bg-[#0E1015] p-3.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={controllersVerified}
                      onChange={(e) => setControllersVerified(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-[#F5B800]"
                    />
                    <span className="text-[#D1D5DB] leading-relaxed">
                      Saya telah memeriksa kondisi{" "}
                      <strong className="text-[#F5B800]">{controllersReturned} stik</strong> yang
                      dikembalikan
                      {missingCtrl > 0
                        ? ` dan mencatat denda ${missingCtrl} stik hilang/rusak.`
                        : " dalam kondisi baik."}
                    </span>
                  </label>

                  {totalDue === 0 ? (
                    <div className="bg-[#0E1015] px-4 py-3 flex items-center justify-between text-xs">
                      <span className="text-[#38B764] font-semibold">
                        Tagihan sudah lunas - tidak ada pembayaran tambahan.
                      </span>
                      <span className="font-mono font-bold text-[#38B764] tabular-nums">Rp 0</span>
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-2 border border-[#262A36] divide-x divide-[#262A36]">
                        {(["CASH", "QRIS_SIM"] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setCheckoutMethod(m)}
                            className={`h-9 font-display text-xs font-bold uppercase tracking-[0.06em] transition-colors cursor-pointer ${
                              checkoutMethod === m
                                ? "bg-[#F5B800] text-[#090A0D]"
                                : "bg-[#0E1015] text-[#9CA3AF] hover:text-[#F3F4F6]"
                            }`}
                          >
                            {m === "CASH" ? "Tunai (Cash)" : "QRIS"}
                          </button>
                        ))}
                      </div>

                      {checkoutMethod === "CASH" && (
                        <div className="space-y-2">
                          <Label htmlFor="co-cash">Uang Tunai Diterima</Label>
                          <div className="relative">
                            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-xs text-[#9CA3AF]">
                              Rp
                            </span>
                            <Input
                              id="co-cash"
                              type="text"
                              inputMode="numeric"
                              className="pl-9 font-mono tabular-nums"
                              value={formatIdrInput(checkoutCash)}
                              onChange={(e) => setCheckoutCash(e.target.value.replace(/\D/g, ""))}
                              placeholder="0"
                            />
                          </div>
                          <div className="grid grid-cols-4 border border-[#262A36] divide-x divide-[#262A36]">
                            {[
                              { label: "Pas", val: totalDue },
                              { label: "20rb", val: 20000 },
                              { label: "50rb", val: 50000 },
                              { label: "100rb", val: 100000 },
                            ].map((p) => (
                              <button
                                key={p.label}
                                type="button"
                                onClick={() => setCheckoutCash(String(p.val))}
                                className="h-8 bg-[#0E1015] font-mono text-xs font-semibold text-[#D1D5DB] hover:bg-[#191C24] hover:text-[#F5B800] transition-colors cursor-pointer"
                              >
                                {p.label}
                              </button>
                            ))}
                          </div>
                          {cashVal < totalDue ? (
                            <div className="flex items-center justify-between h-10 px-3.5 border border-[#F43F5E]/50 bg-[#1B1114] text-xs">
                              <span className="font-sans font-medium text-[#F87171]">
                                Kurang Bayar
                              </span>
                              <strong className="font-mono font-bold text-[#F87171] tabular-nums">
                                -{formatRupiah(totalDue - cashVal)}
                              </strong>
                            </div>
                          ) : (
                            <div className="flex items-center justify-between h-10 px-3.5 border border-[#38B764]/40 bg-[#101C15] text-xs">
                              <span className="font-sans font-medium text-[#38B764]">
                                Kembalian
                              </span>
                              <strong className="font-mono font-bold text-[#38B764] tabular-nums">
                                {formatRupiah(change)}
                              </strong>
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>
              );
            })()}
          </div>
        )}

      </OperatorDrawerShell>

      {/* Dialog Counter Sale F&B (2 Kolom: Kiri Katalog Menu, Kanan Ringkasan & Pembayaran) */}
      <AnimatedOverlay
        open={drawer.kind === "counter"}
        onClose={() => !isPending && setDrawer({ kind: "none" })}
        ariaLabel="Counter Sale F&B"
        variant="responsive"
        panelClassName="w-full sm:max-w-4xl h-[90dvh] md:h-[min(680px,88dvh)] flex flex-col bg-[#12141A] border border-[#262A36]"
      >
        {(() => {
          const cashVal = Number(counterCash || "0");
          const change = Math.max(0, cashVal - cartTotal);
          const counterCashInsufficient =
            counterMethod === "CASH" && cartTotal > 0 && cashVal < cartTotal;
          const selectedItems = data.menuItems
            .map((m) => ({ item: m, qty: cart[m.id] ?? 0 }))
            .filter((entry) => entry.qty > 0);

          return (
            <>
              <div className="flex items-center justify-between gap-3 px-5 py-4 bg-[#0E1015] border-b border-[#262A36] shrink-0">
                <div className="min-w-0">
                  <h2 className="font-display text-base font-bold uppercase tracking-[0.04em] text-[#F3F4F6] truncate">
                    Counter Sale F&amp;B
                  </h2>
                  <p className="text-xs text-[#9CA3AF] mt-0.5 truncate">
                    Transaksi F&amp;B langsung di meja kasir
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={isPending}
                  onClick={() => setDrawer({ kind: "none" })}
                  aria-label="Tutup Counter Sale"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 flex-1 min-h-0 overflow-y-auto md:overflow-hidden">
                {/* Kiri: Cari & Daftar Menu */}
                <div className="md:col-span-7 md:border-r md:border-[#1F232E] flex flex-col min-h-0">
                  <div className="p-4 border-b border-[#1F232E] shrink-0">
                    <div className="relative">
                      <Search
                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9CA3AF]"
                        aria-hidden="true"
                      />
                      <input
                        type="text"
                        value={fnbQuery}
                        onChange={(e) => setFnbQuery(e.target.value)}
                        placeholder="Cari menu makanan atau minuman..."
                        aria-label="Cari menu makanan atau minuman"
                        className="w-full h-10 bg-[#0E1015] border border-[#262A36] pl-9 pr-10 text-sm text-[#F3F4F6] placeholder:text-[#9CA3AF] focus-visible:outline-none focus-visible:border-[#F5B800]"
                      />
                      {fnbQuery && (
                        <button
                          type="button"
                          onClick={() => setFnbQuery("")}
                          aria-label="Hapus pencarian menu"
                          className="absolute right-1.5 top-1/2 -translate-y-1/2 h-7 w-7 flex items-center justify-center text-[#9CA3AF] hover:bg-[#191C24] hover:text-[#F5B800] transition-colors cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="divide-y divide-[#1F232E] md:flex-1 md:overflow-y-auto">
                    {filteredMenuItems.length === 0 ? (
                      <div className="px-4 py-8 text-center space-y-1">
                        <p className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                          Menu Tidak Ditemukan
                        </p>
                        <p className="text-xs text-[#9CA3AF]">
                          Coba ubah kata kunci pencarian atau kategori menu.
                        </p>
                      </div>
                    ) : (
                      filteredMenuItems.map((m) => {
                        const qty = cart[m.id] ?? 0;
                        const outOfStock = m.stock !== null && m.stock <= 0;
                        return (
                          <div
                            key={m.id}
                            className={`flex items-center justify-between gap-3 px-4 py-2.5 transition-colors ${
                              qty > 0 ? "bg-[#191C24]" : "hover:bg-[#161922]"
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-[#F3F4F6] truncate">
                                {m.name}
                              </p>
                              <div className="flex items-center gap-2.5 text-xs text-[#9CA3AF] mt-0.5">
                                <span className="font-mono text-[#F5B800] tabular-nums">
                                  {formatRupiah(m.price)}
                                </span>
                                {m.stock !== null && (
                                  <span
                                    className={`font-mono tabular-nums ${
                                      outOfStock ? "text-[#F87171]" : "text-[#9CA3AF]"
                                    }`}
                                  >
                                    {outOfStock ? "Habis" : `Stok ${m.stock}`}
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={qty <= 0}
                                aria-label={`Kurangi ${m.name}`}
                                onClick={() =>
                                  setCart((c) => ({
                                    ...c,
                                    [m.id]: Math.max(0, (c[m.id] ?? 0) - 1),
                                  }))
                                }
                                className="h-8 w-8 border border-[#262A36] bg-[#0E1015] hover:border-[#F5B800] hover:text-[#F5B800] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="w-6 text-center font-mono text-xs font-bold text-[#F3F4F6] tabular-nums">
                                {qty}
                              </span>
                              <button
                                type="button"
                                disabled={outOfStock || (m.stock !== null && qty >= m.stock)}
                                aria-label={`Tambah ${m.name}`}
                                onClick={() =>
                                  setCart((c) => ({ ...c, [m.id]: (c[m.id] ?? 0) + 1 }))
                                }
                                className="h-8 w-8 border border-[#262A36] bg-[#0E1015] hover:border-[#F5B800] hover:text-[#F5B800] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Kanan: Ringkasan Pesanan & Pembayaran */}
                <div className="md:col-span-5 flex flex-col justify-between border-t md:border-t-0 border-[#262A36] bg-[#0E1015]/40 min-h-0">
                  <div className="p-4 space-y-3.5 md:flex-1 md:overflow-y-auto">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#9CA3AF]">
                          Pesanan ({selectedItems.reduce((sum, e) => sum + e.qty, 0)})
                        </span>
                        {cartTotal > 0 && (
                          <button
                            type="button"
                            onClick={() => setCart({})}
                            className="font-display text-xs font-semibold uppercase tracking-[0.04em] text-[#F43F5E] hover:text-[#FB7185] cursor-pointer"
                          >
                            Reset
                          </button>
                        )}
                      </div>

                      {selectedItems.length === 0 ? (
                        <div className="h-[180px] border-y border-[#1F232E] flex flex-col items-center justify-center px-3 text-center space-y-1">
                          <p className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                            Keranjang Masih Kosong
                          </p>
                          <p className="text-xs text-[#9CA3AF]">
                            Pilih menu di sebelah kiri untuk menambahkan pesanan.
                          </p>
                        </div>
                      ) : (
                        <div className="h-[180px] overflow-y-auto divide-y divide-[#1F232E] border-y border-[#1F232E] pr-1.5">
                          {selectedItems.map(({ item, qty }) => (
                            <div
                              key={item.id}
                              className="h-9 flex items-center justify-between gap-2 text-xs"
                            >
                              <span className="text-[#D1D5DB] truncate">
                                <span className="font-mono font-bold text-[#F5B800] mr-1.5 tabular-nums">
                                  {qty}×
                                </span>
                                {item.name}
                              </span>
                              <span className="font-mono text-[#F3F4F6] tabular-nums shrink-0">
                                {formatRupiah(item.price * qty)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between h-10 bg-[#0E1015] px-3.5">
                      <span className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#9CA3AF]">
                        Total Transaksi
                      </span>
                      <span className="font-mono text-base font-bold text-[#F5B800] tabular-nums">
                        {formatRupiah(cartTotal)}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 border border-[#262A36] divide-x divide-[#262A36]">
                      {(["CASH", "QRIS_SIM"] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setCounterMethod(m)}
                          className={`h-9 font-display text-xs font-bold uppercase tracking-[0.06em] transition-colors cursor-pointer ${
                            counterMethod === m
                              ? "bg-[#F5B800] text-[#090A0D]"
                              : "bg-[#0E1015] text-[#9CA3AF] hover:text-[#F3F4F6]"
                          }`}
                        >
                          {m === "CASH" ? "Tunai (Cash)" : "QRIS"}
                        </button>
                      ))}
                    </div>

                    {counterMethod === "CASH" && (
                      <div className="space-y-2">
                        <Label htmlFor="ctr-cash">Uang Tunai Diterima</Label>
                        <div className="relative">
                          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-xs text-[#9CA3AF]">
                            Rp
                          </span>
                          <Input
                            id="ctr-cash"
                            type="text"
                            inputMode="numeric"
                            className="pl-9 font-mono tabular-nums"
                            value={formatIdrInput(counterCash)}
                            onChange={(e) => setCounterCash(e.target.value.replace(/\D/g, ""))}
                            placeholder={formatIdrInput(String(cartTotal)) || "0"}
                          />
                        </div>
                        {cartTotal > 0 && (
                          <div className="grid grid-cols-4 border border-[#262A36] divide-x divide-[#262A36]">
                            {[
                              { label: "Pas", val: cartTotal },
                              { label: "20rb", val: 20000 },
                              { label: "50rb", val: 50000 },
                              { label: "100rb", val: 100000 },
                            ].map((p) => (
                              <button
                                key={p.label}
                                type="button"
                                onClick={() => setCounterCash(String(p.val))}
                                className="h-8 bg-[#0E1015] font-mono text-xs font-semibold text-[#D1D5DB] hover:bg-[#191C24] hover:text-[#F5B800] transition-colors cursor-pointer"
                              >
                                {p.label}
                              </button>
                            ))}
                          </div>
                        )}
                        {cartTotal > 0 &&
                          (cashVal < cartTotal ? (
                            <div className="flex items-center justify-between h-10 px-3.5 border border-[#F43F5E]/50 bg-[#1B1114] text-xs">
                              <span className="font-sans font-medium text-[#F87171]">
                                Kurang Bayar
                              </span>
                              <strong className="font-mono font-bold text-[#F87171] tabular-nums">
                                -{formatRupiah(cartTotal - cashVal)}
                              </strong>
                            </div>
                          ) : (
                            <div className="flex items-center justify-between h-10 px-3.5 border border-[#38B764]/40 bg-[#101C15] text-xs">
                              <span className="font-sans font-medium text-[#38B764]">
                                Kembalian
                              </span>
                              <strong className="font-mono font-bold text-[#38B764] tabular-nums">
                                {formatRupiah(change)}
                              </strong>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>

                  <div className="p-4 border-t border-[#1F232E] shrink-0">
                    <Button
                      type="button"
                      variant="primary"
                      size="default"
                      className="w-full whitespace-nowrap"
                      disabled={cartTotal === 0 || isPending || counterCashInsufficient}
                      onClick={() =>
                        setConfirmDialog({
                          title: "Konfirmasi Counter Sale",
                          description: `Proses pembayaran Counter Sale sebesar ${formatRupiah(cartTotal)} via ${counterMethod === "CASH" ? "Tunai (Cash)" : "QRIS"} dan cetak struk?`,
                          confirmLabel: "Ya, Bayar & Cetak",
                          onConfirm: () => {
                            setConfirmDialog(null);
                            handleCounterSale();
                          },
                        })
                      }
                    >
                      <ShoppingBag className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        {counterCashInsufficient
                          ? `Tunai Kurang ${formatRupiah(cartTotal - cashVal)}`
                          : `Bayar & Cetak (${formatRupiah(cartTotal)})`}
                      </span>
                    </Button>
                  </div>
                </div>
              </div>
            </>
          );
        })()}
      </AnimatedOverlay>

      {/* Dialog Konfirmasi Aksi Kasir (Mencegah Salah Klik pada Perpanjang / Pindah / F&B / Checkout) */}
      <AnimatedOverlay
        open={Boolean(confirmDialog)}
        onClose={() => !isPending && setConfirmDialog(null)}
        ariaLabel={confirmDialog?.title ?? "Konfirmasi Aksi"}
        variant="dialog"
        panelClassName="w-full max-w-md flex flex-col bg-[#12141A] border border-[#262A36]"
      >
        {confirmDialog && (
          <>
            <div className="flex items-center justify-between gap-3 px-6 py-4 bg-[#0E1015] border-b border-[#262A36]">
              <h3 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                {confirmDialog.title}
              </h3>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={isPending}
                onClick={() => setConfirmDialog(null)}
                aria-label="Tutup konfirmasi"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="p-6 text-sm text-[#D1D5DB] leading-relaxed">
              {confirmDialog.description}
            </div>
            <div className="px-6 py-4 border-t border-[#262A36] bg-[#0E1015] flex justify-end gap-2.5">
              <Button
                type="button"
                variant="secondary"
                size="default"
                disabled={isPending}
                onClick={() => setConfirmDialog(null)}
              >
                Batal
              </Button>
              <Button
                type="button"
                variant="primary"
                size="default"
                disabled={isPending}
                onClick={confirmDialog.onConfirm}
              >
                {confirmDialog.confirmLabel}
              </Button>
            </div>
          </>
        )}
      </AnimatedOverlay>

      <ReceiptModal receiptId={receiptId} onClose={() => setReceiptId(null)} />
    </div>
  );
}
