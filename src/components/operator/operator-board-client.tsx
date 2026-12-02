"use client";

import {
  ArrowRightLeft,
  Bell,
  CheckCircle2,
  Clock,
  Coffee,
  Gamepad2,
  LogOut,
  Plus,
  RefreshCw,
  ShoppingBag,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { CountdownTimer } from "@/components/shared/countdown-timer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDurationCompact, formatRupiah } from "@/lib/money";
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
  const [drawer, setDrawer] = useState<DrawerState>({ kind: "none" });

  // Walk-in form state
  const [walkInName, setWalkInName] = useState("");
  const [walkInPhone, setWalkInPhone] = useState("");
  const [walkInMinutes, setWalkInMinutes] = useState(60);
  const [walkInExtra, setWalkInExtra] = useState(0);

  // Extend / Transfer state
  const [extendAlternatives, setExtendAlternatives] = useState<
    Array<{ code: string; name: string; zoneName: string }>
  >([]);
  const [transferTarget, setTransferTarget] = useState("");
  const [transferReason, setTransferReason] = useState("");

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

  const activeUnitForDrawer =
    drawer.kind === "session"
      ? data.units.find((u) => u.code === drawer.unitCode) ?? null
      : null;

  function openSessionDrawer(unit: BoardUnit, tab: "extend" | "transfer" | "fnb" | "checkout") {
    setExtendAlternatives([]);
    setCart({});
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

  function handleQuickCheckIn(e: React.FormEvent) {
    e.preventDefault();
    if (!checkInCode.trim()) return;
    startTransition(async () => {
      const res = await checkInBookingAction({ bookingIdOrCode: checkInCode.trim() });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(`Check-In ${res.data.code} (${res.data.unitCode}) aktif!`);
      setCheckInCode("");
      await refreshBoard();
    });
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
      router.push(`/operator/receipt/${res.data.bookingId}`);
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
      router.push(`/operator/receipt/${res.data.orderId}`);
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
    <div className="space-y-5">
      {/* Header + Shift Status + Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 border border-[#232835] bg-[#12141A] p-4">
        <div className="flex flex-wrap items-center gap-3">
          {data.activeShift ? (
            <Badge variant="available">SHIFT OPEN · {data.activeShift.operatorName}</Badge>
          ) : (
            <Link href="/operator/shift">
              <Badge variant="critical">SHIFT BELUM BUKA — KLIK UNTUK BUKA</Badge>
            </Link>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={refreshing}
            onClick={() => void refreshBoard()}
          >
            <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Segarkan
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <form onSubmit={handleQuickCheckIn} className="flex items-center gap-1.5">
            <Input
              value={checkInCode}
              onChange={(e) => setCheckInCode(e.target.value.toUpperCase())}
              placeholder="Kode PADD-XXXX"
              className="h-9 w-40 font-mono text-xs uppercase"
            />
            <Button type="submit" variant="primary" size="sm" disabled={isPending}>
              <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
              Check-In
            </Button>
          </form>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              setCart({});
              setCounterCash("");
              setDrawer({ kind: "counter" });
            }}
          >
            <ShoppingBag className="mr-1.5 h-3.5 w-3.5" />
            Counter Sale
          </Button>
        </div>
      </div>

      {/* Antrean Pesanan F&B Mandiri Pelanggan */}
      {data.pendingFnbOrders.length > 0 && (
        <Card className="border-l-4 border-l-[#F5B800]">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm uppercase text-[#F5B800]">
              <Bell className="h-4 w-4" />
              Pesanan F&amp;B Mandiri Menunggu Diantar ({data.pendingFnbOrders.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 md:grid-cols-2">
            {data.pendingFnbOrders.map((o) => (
              <div
                key={o.id}
                className="flex flex-wrap items-center justify-between gap-2 border border-[#232835] bg-[#191C24] p-3 text-xs"
              >
                <div>
                  <p className="font-mono font-bold text-[#F4F6FA]">
                    {o.unitCode} · {o.bookingCode}{" "}
                    <span className="font-sans font-normal text-[#9CA3AF]">({o.customerName})</span>
                  </p>
                  <p className="mt-0.5 text-[#F4F6FA]">
                    {o.items.map((it) => `${it.nameSnapshot} ×${it.quantity}`).join(", ")}
                  </p>
                  {o.note && <p className="text-[11px] text-[#9CA3AF]">Catatan: {o.note}</p>}
                </div>
                <div className="flex items-center gap-1.5">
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
          </CardContent>
        </Card>
      )}

      {/* Grid Unit Konsol */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {data.units.map((u) => {
          const s = u.activeSession;
          const isMaintenance = u.status === "MAINTENANCE";

          return (
            <Card
              key={u.id}
              className={`flex flex-col justify-between ${
                s
                  ? "border-l-4 border-l-[#F5B800]"
                  : isMaintenance
                    ? "opacity-60"
                    : "border-l-4 border-l-[#10B981]"
              }`}
            >
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-base font-bold text-[#F4F6FA]">{u.code}</span>
                  {s ? (
                    <Badge variant="in-session">ACTIVE</Badge>
                  ) : isMaintenance ? (
                    <Badge variant="critical">MAINT</Badge>
                  ) : (
                    <Badge variant="available">FREE</Badge>
                  )}
                </div>
                <p className="text-[11px] text-[#9CA3AF]">
                  {u.zoneName} · {u.consoleType}
                </p>
              </CardHeader>

              <CardContent className="space-y-3 text-xs">
                {s ? (
                  <>
                    <div className="border border-[#232835] bg-[#0B0C10] p-2.5 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-[#F5B800]">{s.code}</span>
                        <CountdownTimer
                          targetIso={s.endAt}
                          serverNowIso={data.serverNow}
                          mode="remaining"
                          className="text-sm"
                        />
                      </div>
                      <p className="truncate text-[#F4F6FA]">{s.customerName}</p>
                      <div className="flex justify-between font-mono text-[11px] text-[#9CA3AF] tabular-nums">
                        <span>Stik: {s.expectedControllers}</span>
                        <span>Sisa: {formatRupiah(s.estimatedDue)}</span>
                      </div>
                      {s.pendingFnbCount > 0 && (
                        <p className="text-[10px] font-bold text-[#F97316]">
                          {s.pendingFnbCount} pesanan F&amp;B belum diantar
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => openSessionDrawer(u, "extend")}
                      >
                        <Clock className="mr-1 h-3 w-3" />
                        Extend
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => openSessionDrawer(u, "fnb")}
                      >
                        <Coffee className="mr-1 h-3 w-3" />
                        F&amp;B
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => openSessionDrawer(u, "transfer")}
                      >
                        <ArrowRightLeft className="mr-1 h-3 w-3" />
                        Pindah
                      </Button>
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        onClick={() => openSessionDrawer(u, "checkout")}
                      >
                        <LogOut className="mr-1 h-3 w-3" />
                        Checkout
                      </Button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="space-y-1 text-[#9CA3AF]">
                      <p className="font-mono tabular-nums">
                        Tarif: <strong className="text-[#F4F6FA]">{formatRupiah(u.currentHourlyRate)}/jam</strong>
                      </p>
                      {!isMaintenance && (
                        <p className="font-mono text-[11px] tabular-nums">
                          Walk-in aman maks: {formatDurationCompact(u.maxSafeWalkInMinutes)}
                        </p>
                      )}
                      {u.nextBooking && (
                        <p className="text-[11px] text-[#F5B800]">
                          Berikutnya: {u.nextBooking.code} ({u.nextBooking.customerName})
                        </p>
                      )}
                    </div>

                    {!isMaintenance && (
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        className="w-full"
                        disabled={u.maxSafeWalkInMinutes < 30}
                        onClick={() => {
                          setWalkInMinutes(Math.min(60, u.maxSafeWalkInMinutes || 60));
                          setWalkInExtra(0);
                          setDrawer({ kind: "walkin", unit: u });
                        }}
                      >
                        <UserPlus className="mr-1.5 h-3.5 w-3.5" />
                        Mulai Walk-In
                      </Button>
                    )}
                  </>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Slide-Over Action Drawer (Walk-In / Session Controls / Counter Sale) */}
      {drawer.kind !== "none" && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#090A0D]/80">
          <div className="h-full w-full max-w-md overflow-y-auto border-l border-[#232835] bg-[#12141A] p-5 space-y-5">
            <div className="flex items-center justify-between border-b border-[#232835] pb-3">
              <h2 className="font-display text-lg font-bold uppercase text-[#F5B800]">
                {drawer.kind === "walkin"
                  ? `Walk-In — ${drawer.unit.code}`
                  : drawer.kind === "counter"
                    ? "Quick Counter Sale F&B"
                    : `Kontrol Sesi — ${activeUnitForDrawer?.code ?? ""}`}
              </h2>
              <button
                type="button"
                aria-label="Tutup panel"
                onClick={() => setDrawer({ kind: "none" })}
                className="border border-[#232835] p-1.5 text-[#9CA3AF] hover:text-[#F4F6FA]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* DRAWER: WALK-IN */}
            {drawer.kind === "walkin" && (
              <form onSubmit={handleWalkInSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="wi-name">Nama Pelanggan</Label>
                  <Input
                    id="wi-name"
                    required
                    value={walkInName}
                    onChange={(e) => setWalkInName(e.target.value)}
                    placeholder="Misal: Budi"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="wi-phone">No. WA (Opsional)</Label>
                  <Input
                    id="wi-phone"
                    inputMode="tel"
                    value={walkInPhone}
                    onChange={(e) => setWalkInPhone(e.target.value.replace(/[^0-9+]/g, ""))}
                    placeholder="0812..."
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Durasi Awal (Maks Aman: {formatDurationCompact(drawer.unit.maxSafeWalkInMinutes)})</Label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[30, 60, 90, 120, 180].map((m) => (
                      <button
                        key={m}
                        type="button"
                        disabled={m > drawer.unit.maxSafeWalkInMinutes}
                        onClick={() => setWalkInMinutes(m)}
                        className={`border py-2 font-mono text-xs ${
                          walkInMinutes === m
                            ? "border-[#F5B800] bg-[#F5B800] font-bold text-[#090A0D]"
                            : "border-[#232835] bg-[#0B0C10] text-[#F4F6FA] disabled:opacity-40"
                        }`}
                      >
                        {formatDurationCompact(m)}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="wi-extra">
                    Ekstra Stik (Maks {drawer.unit.maxExtraControllers} ·{" "}
                    {formatRupiah(data.controllerAddonPrice)}/stik)
                  </Label>
                  <Input
                    id="wi-extra"
                    type="number"
                    min={0}
                    max={drawer.unit.maxExtraControllers}
                    value={walkInExtra}
                    onChange={(e) => setWalkInExtra(Number(e.target.value))}
                  />
                </div>
                <Button type="submit" variant="primary" className="w-full" disabled={isPending}>
                  {isPending ? "Memulai..." : "Mulai Sesi Walk-In"}
                </Button>
              </form>
            )}

            {/* DRAWER: SESSION CONTROLS */}
            {drawer.kind === "session" && activeUnitForDrawer?.activeSession && (
              <div className="space-y-4">
                <div className="grid grid-cols-4 border border-[#232835] text-[11px] font-bold uppercase">
                  {(["extend", "transfer", "fnb", "checkout"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setDrawer({ ...drawer, tab: t })}
                      className={`py-2 ${
                        drawer.tab === t
                          ? "bg-[#F5B800] text-[#090A0D]"
                          : "bg-[#0B0C10] text-[#9CA3AF]"
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>

                {/* TAB EXTEND */}
                {drawer.tab === "extend" && (
                  <div className="space-y-4">
                    <p className="text-xs text-[#9CA3AF]">
                      Tambah durasi bermain untuk{" "}
                      <strong className="font-mono text-[#F4F6FA]">
                        {activeUnitForDrawer.activeSession.code}
                      </strong>
                      :
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {[30, 60, 120].map((m) => (
                        <Button
                          key={m}
                          type="button"
                          variant="secondary"
                          disabled={isPending}
                          onClick={() =>
                            handleExtend(activeUnitForDrawer.activeSession!.bookingId, m)
                          }
                        >
                          +{formatDurationCompact(m)}
                        </Button>
                      ))}
                    </div>

                    <div className="border-t border-[#232835] pt-3">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={isPending}
                        onClick={() =>
                          handleAddExtraController(activeUnitForDrawer.activeSession!.bookingId)
                        }
                      >
                        <Gamepad2 className="mr-1.5 h-3.5 w-3.5" />
                        +1 Ekstra Stik ({formatRupiah(data.controllerAddonPrice)})
                      </Button>
                    </div>

                    {extendAlternatives.length > 0 && (
                      <div className="border border-[#F5B800] bg-[#191C24] p-3 space-y-2">
                        <p className="text-xs font-bold uppercase text-[#F5B800]">
                          Unit Alternatif Tersedia (Pindah 1-Klik):
                        </p>
                        {extendAlternatives.map((alt) => (
                          <div
                            key={alt.code}
                            className="flex items-center justify-between border border-[#232835] bg-[#12141A] p-2 text-xs"
                          >
                            <span>
                              <strong className="font-mono">{alt.code}</strong> · {alt.zoneName}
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

                {/* TAB TRANSFER */}
                {drawer.tab === "transfer" && (
                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="tr-unit">Pilih Unit Tujuan (Bebas)</Label>
                      <select
                        id="tr-unit"
                        value={transferTarget}
                        onChange={(e) => setTransferTarget(e.target.value)}
                        className="h-10 w-full border border-[#232835] bg-[#0B0C10] px-3 text-xs text-[#F4F6FA]"
                      >
                        {data.units
                          .filter(
                            (u) =>
                              u.code !== activeUnitForDrawer.code &&
                              u.status === "ACTIVE" &&
                              !u.activeSession,
                          )
                          .map((u) => (
                            <option key={u.code} value={u.code}>
                              {u.code} — {u.zoneName} ({formatRupiah(u.currentHourlyRate)}/jam)
                            </option>
                          ))}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="tr-reason">Alasan (Opsional)</Label>
                      <Input
                        id="tr-reason"
                        value={transferReason}
                        onChange={(e) => setTransferReason(e.target.value)}
                        placeholder="Misal: Upgrade ke VIP / stik bermasalah"
                      />
                    </div>
                    <Button
                      type="button"
                      variant="primary"
                      className="w-full"
                      disabled={!transferTarget || isPending}
                      onClick={() =>
                        handleTransfer(
                          activeUnitForDrawer.activeSession!.bookingId,
                          transferTarget,
                        )
                      }
                    >
                      Konfirmasi Pindah Unit
                    </Button>
                  </div>
                )}

                {/* TAB OPEN-TAB F&B */}
                {drawer.tab === "fnb" && (
                  <div className="space-y-4">
                    <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                      {data.menuItems.map((m) => {
                        const qty = cart[m.id] ?? 0;
                        return (
                          <div
                            key={m.id}
                            className="flex items-center justify-between border border-[#232835] bg-[#0B0C10] p-2 text-xs"
                          >
                            <div>
                              <p className="font-semibold text-[#F4F6FA]">{m.name}</p>
                              <p className="font-mono text-[11px] text-[#9CA3AF] tabular-nums">
                                {formatRupiah(m.price)}
                                {m.stock !== null ? ` · Stok ${m.stock}` : ""}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setCart((c) => ({ ...c, [m.id]: Math.max(0, (c[m.id] ?? 0) - 1) }))
                                }
                                className="h-7 w-7 border border-[#232835] bg-[#12141A]"
                              >
                                -
                              </button>
                              <span className="w-6 text-center font-mono">{qty}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  setCart((c) => ({ ...c, [m.id]: (c[m.id] ?? 0) + 1 }))
                                }
                                className="h-7 w-7 border border-[#232835] bg-[#12141A]"
                              >
                                <Plus className="mx-auto h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <Button
                      type="button"
                      variant="primary"
                      className="w-full"
                      disabled={cartTotal === 0 || isPending}
                      onClick={() =>
                        handleOpenTabFnb(activeUnitForDrawer.activeSession!.bookingId)
                      }
                    >
                      Tambahkan ke Open-Tab ({formatRupiah(cartTotal)})
                    </Button>

                    {/* Daftar Item F&B Sesi Ini + Void */}
                    {activeUnitForDrawer.activeSession.fnbOrders.length > 0 && (
                      <div className="space-y-1.5 border-t border-[#232835] pt-3">
                        <p className="text-[11px] font-bold uppercase text-[#9CA3AF]">
                          Tab F&amp;B Sesi Ini
                        </p>
                        {activeUnitForDrawer.activeSession.fnbOrders.flatMap((o) =>
                          o.items.map((it) => (
                            <div
                              key={it.id}
                              className="flex items-center justify-between border border-[#232835] bg-[#0B0C10] px-2.5 py-1.5 text-xs"
                            >
                              <span className={it.voidedAt ? "line-through text-[#6B7280]" : ""}>
                                {it.nameSnapshot} ×{it.quantity} ({formatRupiah(it.subtotal)})
                              </span>
                              {!it.voidedAt && o.status === "DELIVERED" && (
                                <button
                                  type="button"
                                  disabled={isPending}
                                  onClick={() => handleVoidItem(it.id)}
                                  className="text-[#F43F5E] hover:underline"
                                  title="Void item"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          )),
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* TAB CHECKOUT */}
                {drawer.tab === "checkout" && (
                  <div className="space-y-3 text-xs">
                    <div className="border border-[#232835] bg-[#0B0C10] p-3 space-y-1.5 font-mono tabular-nums">
                      <div className="flex justify-between">
                        <span className="text-[#9CA3AF]">Sewa &amp; Add-on</span>
                        <span>{formatRupiah(activeUnitForDrawer.activeSession.chargesTotal)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#9CA3AF]">Open-Tab F&amp;B</span>
                        <span>
                          {formatRupiah(activeUnitForDrawer.activeSession.deliveredFnbTotal)}
                        </span>
                      </div>
                      {activeUnitForDrawer.activeSession.overtimeAmount > 0 && (
                        <div className="flex justify-between text-[#F43F5E]">
                          <span>
                            Overtime ({activeUnitForDrawer.activeSession.overtimeMinutes}m)
                          </span>
                          <span>
                            {formatRupiah(activeUnitForDrawer.activeSession.overtimeAmount)}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between text-[#10B981]">
                        <span>Sudah Dibayar</span>
                        <span>-{formatRupiah(activeUnitForDrawer.activeSession.paidAmount)}</span>
                      </div>
                      <div className="flex justify-between border-t border-[#232835] pt-2 text-sm font-bold text-[#F5B800]">
                        <span>SISA TAGIHAN</span>
                        <span>
                          {formatRupiah(
                            activeUnitForDrawer.activeSession.estimatedDue +
                              Number(penaltyAmount || "0"),
                          )}
                        </span>
                      </div>
                    </div>

                    {/* Handover Controller Guard */}
                    <label className="flex items-start gap-2 border border-[#F5B800]/50 bg-[#191C24] p-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={controllersVerified}
                        onChange={(e) => setControllersVerified(e.target.checked)}
                        className="mt-0.5 h-4 w-4 accent-[#F5B800]"
                      />
                      <span>
                        Saya konfirmasi{" "}
                        <strong className="text-[#F5B800]">
                          {activeUnitForDrawer.activeSession.expectedControllers} stik
                        </strong>{" "}
                        (utama + ekstra) telah dikembalikan dalam kondisi baik.
                      </span>
                    </label>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <Label htmlFor="co-ctrl">Jumlah Stik Kembali</Label>
                        <Input
                          id="co-ctrl"
                          type="number"
                          min={0}
                          max={8}
                          value={controllersReturned}
                          onChange={(e) => setControllersReturned(Number(e.target.value))}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="co-pen">Denda (Rp, Opsional)</Label>
                        <Input
                          id="co-pen"
                          type="number"
                          min={0}
                          value={penaltyAmount}
                          onChange={(e) => setPenaltyAmount(e.target.value)}
                        />
                      </div>
                    </div>

                    {Number(penaltyAmount || "0") > 0 && (
                      <Input
                        value={penaltyReason}
                        onChange={(e) => setPenaltyReason(e.target.value)}
                        placeholder="Alasan denda..."
                      />
                    )}

                    <div className="grid grid-cols-2 gap-2">
                      {(["CASH", "QRIS_SIM"] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setCheckoutMethod(m)}
                          className={`border py-2 font-mono text-xs font-bold ${
                            checkoutMethod === m
                              ? "border-[#F5B800] bg-[#F5B800] text-[#090A0D]"
                              : "border-[#232835] bg-[#0B0C10] text-[#9CA3AF]"
                          }`}
                        >
                          {m === "CASH" ? "TUNAI (CASH)" : "QRIS"}
                        </button>
                      ))}
                    </div>

                    {checkoutMethod === "CASH" && (
                      <div className="space-y-1">
                        <Label htmlFor="co-cash">Uang Tunai Diterima (Rp)</Label>
                        <Input
                          id="co-cash"
                          type="number"
                          min={0}
                          value={checkoutCash}
                          onChange={(e) => setCheckoutCash(e.target.value)}
                        />
                      </div>
                    )}

                    <Button
                      type="button"
                      variant="primary"
                      className="w-full"
                      disabled={isPending || !controllersVerified}
                      onClick={() =>
                        handleCheckout(activeUnitForDrawer.activeSession!.bookingId)
                      }
                    >
                      {isPending ? "Memproses Checkout..." : "Selesaikan Sesi & Cetak Struk"}
                    </Button>
                  </div>
                )}
              </div>
            )}

            {/* DRAWER: COUNTER SALE */}
            {drawer.kind === "counter" && (
              <div className="space-y-4">
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {data.menuItems.map((m) => {
                    const qty = cart[m.id] ?? 0;
                    return (
                      <div
                        key={m.id}
                        className="flex items-center justify-between border border-[#232835] bg-[#0B0C10] p-2 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-[#F4F6FA]">{m.name}</p>
                          <p className="font-mono text-[11px] text-[#9CA3AF] tabular-nums">
                            {formatRupiah(m.price)}
                            {m.stock !== null ? ` · Stok ${m.stock}` : ""}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setCart((c) => ({ ...c, [m.id]: Math.max(0, (c[m.id] ?? 0) - 1) }))
                            }
                            className="h-7 w-7 border border-[#232835] bg-[#12141A]"
                          >
                            -
                          </button>
                          <span className="w-6 text-center font-mono">{qty}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setCart((c) => ({ ...c, [m.id]: (c[m.id] ?? 0) + 1 }))
                            }
                            className="h-7 w-7 border border-[#232835] bg-[#12141A]"
                          >
                            <Plus className="mx-auto h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex justify-between border-t border-[#232835] pt-3 font-mono text-sm font-bold">
                  <span>TOTAL</span>
                  <span className="text-[#F5B800] tabular-nums">{formatRupiah(cartTotal)}</span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {(["CASH", "QRIS_SIM"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setCounterMethod(m)}
                      className={`border py-2 font-mono text-xs font-bold ${
                        counterMethod === m
                          ? "border-[#F5B800] bg-[#F5B800] text-[#090A0D]"
                          : "border-[#232835] bg-[#0B0C10] text-[#9CA3AF]"
                      }`}
                    >
                      {m === "CASH" ? "TUNAI (CASH)" : "QRIS"}
                    </button>
                  ))}
                </div>

                {counterMethod === "CASH" && (
                  <div className="space-y-1">
                    <Label htmlFor="ctr-cash">Uang Tunai Diterima (Rp)</Label>
                    <Input
                      id="ctr-cash"
                      type="number"
                      min={0}
                      value={counterCash}
                      onChange={(e) => setCounterCash(e.target.value)}
                      placeholder={String(cartTotal)}
                    />
                  </div>
                )}

                <Button
                  type="button"
                  variant="primary"
                  className="w-full"
                  disabled={cartTotal === 0 || isPending}
                  onClick={handleCounterSale}
                >
                  Bayar &amp; Cetak Struk Counter
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
