"use client";

import { CheckCircle2, RefreshCw, ShieldAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { CountdownTimer } from "@/components/shared/countdown-timer";
import { Button } from "@/components/ui/button";
import { formatRupiah } from "@/lib/money";
import {
  simulatePaymentSuccessAction,
  syncPaymentStatusAction,
} from "@/server/actions/payment.actions";

interface SandboxNoticeProps {
  paymentId: string;
  orderId: string;
  amount: number;
  expiresAtIso?: string | null;
  simulatorEnabled: boolean;
  onSettled?: () => void;
}

export function SandboxNotice({
  paymentId,
  orderId,
  amount,
  expiresAtIso,
  simulatorEnabled,
  onSettled,
}: SandboxNoticeProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [busyMode, setBusyMode] = useState<"sync" | "sim" | null>(null);

  function handleSync() {
    setBusyMode("sync");
    startTransition(async () => {
      const res = await syncPaymentStatusAction({ paymentId });
      setBusyMode(null);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      if (res.data.paymentStatus === "SETTLED") {
        toast.success("Pembayaran terkonfirmasi lunas.");
        onSettled?.();
      } else {
        toast.info(`Status saat ini: ${res.data.paymentStatus}`);
      }
      router.refresh();
    });
  }

  function handleSimulate() {
    setBusyMode("sim");
    startTransition(async () => {
      const res = await simulatePaymentSuccessAction({ paymentId });
      setBusyMode(null);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success("Simulasi pembayaran berhasil! Status langsung diperbarui.");
      onSettled?.();
      router.refresh();
    });
  }

  return (
    <div className="border border-[#232835] border-l-4 border-l-[#F5B800] bg-[#191C24] p-4 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#F5B800]" />
          <div>
            <p className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#F5B800]">
              MENUNGGU PEMBAYARAN — MIDTRANS SANDBOX
            </p>
            <p className="mt-0.5 text-xs text-[#9CA3AF]">
              Order <span className="font-mono text-[#F4F6FA]">{orderId}</span> · Total{" "}
              <span className="font-mono font-semibold text-[#F4F6FA] tabular-nums">
                {formatRupiah(amount)}
              </span>
            </p>
          </div>
        </div>
        {expiresAtIso && (
          <div className="border border-[#232835] bg-[#12141A] px-2.5 py-1 text-right">
            <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
              BATAS BAYAR
            </p>
            <CountdownTimer targetIso={expiresAtIso} mode="hold" className="text-sm" />
          </div>
        )}
      </div>

      <p className="text-xs text-[#9CA3AF]">
        Di mode lokal/sandbox, kamu bisa mensimulasikan pembayaran lunas secara instan untuk menguji
        alur konfirmasi, Digital Pass QR, dan kredit saldo tanpa kartu sungguhan.
      </p>

      <div className="flex flex-wrap gap-2">
        {simulatorEnabled && (
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={isPending}
            onClick={handleSimulate}
          >
            <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
            {busyMode === "sim" ? "Memproses..." : "Simulasikan Bayar Sukses (Demo)"}
          </Button>
        )}
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={isPending}
          onClick={handleSync}
        >
          <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${busyMode === "sync" ? "animate-spin" : ""}`} />
          {busyMode === "sync" ? "Mengecek..." : "Cek Status Pembayaran"}
        </Button>
      </div>
    </div>
  );
}
