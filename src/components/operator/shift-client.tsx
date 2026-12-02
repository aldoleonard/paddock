"use client";

import { Lock, Unlock, Wallet } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatRupiah } from "@/lib/money";
import { closeShiftAction, openShiftAction } from "@/server/actions/shift.actions";
import type { ShiftSummary } from "@/server/services/shift.service";

interface ShiftClientProps {
  activeShift: {
    id: string;
    operatorName: string;
    openedAtLabel: string;
    openingCash: number;
  } | null;
  activeSummary: ShiftSummary | null;
  recentShifts: Array<{
    id: string;
    operatorName: string;
    openedAtLabel: string;
    closedAtLabel: string;
    openingCash: number;
    expectedCash: number;
    actualCash: number;
    variance: number;
    nonCashTotal: number;
    closingNote: string | null;
  }>;
}

export function ShiftClient({ activeShift, activeSummary, recentShifts }: ShiftClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [openingCash, setOpeningCash] = useState("200000");
  const [actualCash, setActualCash] = useState(
    activeSummary ? String(activeSummary.expectedCash) : "",
  );
  const [closingNote, setClosingNote] = useState("");

  function handleOpenShift(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await openShiftAction({ openingCash: Number(openingCash) });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success("Shift kasir berhasil dibuka!");
      router.refresh();
    });
  }

  function handleCloseShift(e: React.FormEvent) {
    e.preventDefault();
    if (!activeShift) return;
    startTransition(async () => {
      const res = await closeShiftAction({
        shiftId: activeShift.id,
        actualCash: Number(actualCash),
        closingNote: closingNote.trim() || undefined,
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(
        `Shift ditutup. Selisih kas: ${formatRupiah(res.data.variance, { signed: true })}`,
      );
      setClosingNote("");
      router.refresh();
    });
  }

  const parsedActual = Number(actualCash || "0");
  const liveVariance = activeSummary ? parsedActual - activeSummary.expectedCash : 0;

  return (
    <div className="space-y-6">
      {activeShift && activeSummary ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="border-l-4 border-l-[#10B981]">
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base uppercase">
                <Unlock className="h-4 w-4 text-[#10B981]" />
                Shift Aktif
              </CardTitle>
              <Badge variant="available">OPEN</Badge>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="flex justify-between">
                <span className="text-[#9CA3AF]">Operator</span>
                <span className="font-semibold text-[#F4F6FA]">{activeShift.operatorName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#9CA3AF]">Dibuka Pada</span>
                <span className="font-mono text-[#F4F6FA] tabular-nums">
                  {activeShift.openedAtLabel}
                </span>
              </div>
              <div className="border-t border-[#232835] pt-3 space-y-2">
                <div className="flex justify-between">
                  <span className="text-[#9CA3AF]">Modal Awal Kas</span>
                  <span className="font-mono tabular-nums">
                    {formatRupiah(activeSummary.openingCash)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#9CA3AF]">Penerimaan Tunai (CASH)</span>
                  <span className="font-mono text-[#10B981] tabular-nums">
                    +{formatRupiah(activeSummary.cashSales)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#9CA3AF]">Non-Tunai (QRIS / Midtrans)</span>
                  <span className="font-mono tabular-nums">
                    {formatRupiah(activeSummary.nonCashTotal)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-[#232835] pt-2 text-sm font-bold">
                  <span>KAS DIHARAPKAN (EXPECTED)</span>
                  <span className="font-mono text-[#F5B800] tabular-nums">
                    {formatRupiah(activeSummary.expectedCash)}
                  </span>
                </div>
                <p className="text-[11px] text-[#9CA3AF]">
                  Total transaksi tercatat di shift ini:{" "}
                  <strong className="font-mono text-[#F4F6FA]">
                    {activeSummary.transactionCount}
                  </strong>
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base uppercase">
                <Lock className="h-4 w-4 text-[#F5B800]" />
                Tutup Shift &amp; Rekonsiliasi Kas
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCloseShift} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="actual-cash">Kas Fisik Aktual di Laci (Rp)</Label>
                  <Input
                    id="actual-cash"
                    type="number"
                    min={0}
                    required
                    value={actualCash}
                    onChange={(e) => setActualCash(e.target.value)}
                  />
                  <p className="font-mono text-xs tabular-nums">
                    Estimasi selisih:{" "}
                    <span
                      className={
                        liveVariance === 0
                          ? "text-[#10B981]"
                          : liveVariance > 0
                            ? "text-[#F5B800]"
                            : "text-[#F43F5E]"
                      }
                    >
                      {formatRupiah(liveVariance, { signed: true })}
                    </span>
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="closing-note">Catatan Tutup Shift (Opsional)</Label>
                  <Input
                    id="closing-note"
                    type="text"
                    maxLength={300}
                    value={closingNote}
                    onChange={(e) => setClosingNote(e.target.value)}
                    placeholder="Misal: Selisih kembalian receh Rp 1.000"
                  />
                </div>

                <Button type="submit" variant="destructive" className="w-full" disabled={isPending}>
                  {isPending ? "Menutup Shift..." : "Tutup Shift (Final)"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      ) : (
        <Card className="max-w-lg border-l-4 border-l-[#F5B800]">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base uppercase">
              <Wallet className="h-4 w-4 text-[#F5B800]" />
              Buka Shift Kasir Baru
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleOpenShift} className="space-y-4">
              <p className="text-xs text-[#9CA3AF]">
                Transaksi walk-in, counter sale, dan checkout sesi memerlukan shift kasir aktif.
              </p>
              <div className="space-y-1.5">
                <Label htmlFor="opening-cash">Modal Awal Laci Kas (Rp)</Label>
                <Input
                  id="opening-cash"
                  type="number"
                  min={0}
                  required
                  value={openingCash}
                  onChange={(e) => setOpeningCash(e.target.value)}
                />
              </div>
              <Button type="submit" variant="primary" className="w-full" disabled={isPending}>
                {isPending ? "Membuka Shift..." : "Buka Shift Sekarang"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Riwayat Shift Tertutup */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base uppercase">Riwayat Shift Tertutup</CardTitle>
        </CardHeader>
        <CardContent>
          {recentShifts.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#9CA3AF]">Belum ada riwayat shift.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#232835] text-[11px] uppercase tracking-[0.06em] text-[#9CA3AF]">
                    <th className="py-2 pr-3">Operator</th>
                    <th className="py-2 pr-3">Tutup</th>
                    <th className="py-2 pr-3 text-right">Expected</th>
                    <th className="py-2 pr-3 text-right">Aktual</th>
                    <th className="py-2 pr-3 text-right">Selisih</th>
                    <th className="py-2 text-right">Non-Tunai</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#232835]">
                  {recentShifts.map((s) => (
                    <tr key={s.id}>
                      <td className="py-2.5 pr-3 font-medium text-[#F4F6FA]">{s.operatorName}</td>
                      <td className="py-2.5 pr-3 font-mono text-[#9CA3AF] tabular-nums whitespace-nowrap">
                        {s.closedAtLabel}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono tabular-nums">
                        {formatRupiah(s.expectedCash)}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono tabular-nums">
                        {formatRupiah(s.actualCash)}
                      </td>
                      <td
                        className={`py-2.5 pr-3 text-right font-mono font-bold tabular-nums ${
                          s.variance === 0
                            ? "text-[#10B981]"
                            : s.variance > 0
                              ? "text-[#F5B800]"
                              : "text-[#F43F5E]"
                        }`}
                      >
                        {formatRupiah(s.variance, { signed: true })}
                      </td>
                      <td className="py-2.5 text-right font-mono text-[#9CA3AF] tabular-nums">
                        {formatRupiah(s.nonCashTotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
