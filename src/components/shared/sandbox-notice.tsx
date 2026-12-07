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
      toast.success("Pembayaran berhasil dikonfirmasi! Saldo & status langsung diperbarui.");
      onSettled?.();
      router.refresh();
    });
  }

  return (
    <div className="border border-[#262A36] bg-[#191C24] p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#F5B800]" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#F5B800]">
              Menunggu Pembayaran - Midtrans Sandbox
            </p>
            <p className="text-xs text-[#9CA3AF]">
              Order <span className="font-mono text-[#F3F4F6]">{orderId}</span>
            </p>
            <p className="font-mono text-sm font-bold text-[#F3F4F6] tabular-nums">
              Total {formatRupiah(amount)}
            </p>
          </div>
        </div>
        {expiresAtIso && (
          <div className="border border-[#262A36] bg-[#0E1015] px-3 py-2 text-right shrink-0">
            <p className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
              Batas Bayar
            </p>
            <CountdownTimer targetIso={expiresAtIso} mode="hold" className="text-base" />
          </div>
        )}
      </div>

      <p className="text-xs text-[#9CA3AF] leading-relaxed">
        Mode sandbox aktif untuk simulasi pembayaran lunas secara instan dan verifikasi kredit saldo
        tanpa kartu sungguhan.
      </p>

      <div className="flex flex-col sm:flex-row gap-2.5">
        {simulatorEnabled && (
          <Button
            type="button"
            variant="primary"
            size="default"
            className="w-full sm:w-auto"
            disabled={isPending}
            onClick={handleSimulate}
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>{busyMode === "sim" ? "Memproses..." : "Simulasikan Bayar Sukses"}</span>
          </Button>
        )}
        <Button
          type="button"
          variant="secondary"
          size="default"
          className="w-full sm:w-auto"
          disabled={isPending}
          onClick={handleSync}
        >
          <RefreshCw
            className={`h-4 w-4 ${busyMode === "sync" ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          <span>{busyMode === "sync" ? "Mengecek..." : "Cek Status"}</span>
        </Button>
      </div>
    </div>
  );
}
