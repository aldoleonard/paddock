"use client";

import { Ban } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cancelMyBookingAction } from "@/server/actions/booking.actions";

interface CancelBookingButtonProps {
  bookingId: string;
  bookingCode: string;
  canCancel: boolean;
  cutoffReason?: string;
}

export function CancelBookingButton({
  bookingId,
  bookingCode,
  canCancel,
  cutoffReason,
}: CancelBookingButtonProps) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleConfirmCancel() {
    startTransition(async () => {
      const res = await cancelMyBookingAction({ bookingId });
      if (!res.success) {
        toast.error(res.error);
        setConfirming(false);
        return;
      }
      if (res.data.refundType === "BALANCE") {
        toast.success(`Booking ${bookingCode} dibatalkan. Saldo ${res.data.minutes} menit dikembalikan.`);
      } else if (res.data.refundType === "REFUND_DUE") {
        toast.success(
          `Booking ${bookingCode} dibatalkan. Permintaan pengembalian dana dicatat untuk diproses admin.`,
        );
      } else {
        toast.success(`Booking ${bookingCode} berhasil dibatalkan.`);
      }
      setConfirming(false);
      router.refresh();
    });
  }

  if (!canCancel) {
    return cutoffReason ? (
      <p className="text-xs text-[#9CA3AF]">{cutoffReason}</p>
    ) : null;
  }

  if (confirming) {
    return (
      <div className="flex flex-wrap items-center gap-2 border border-[#F87171]/40 bg-[#F87171]/10 p-3">
        <span className="text-xs text-[#F4F6FA]">
          Yakin batalkan booking <strong className="font-mono">{bookingCode}</strong>?
        </span>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="destructive"
            size="sm"
            disabled={isPending}
            onClick={handleConfirmCancel}
          >
            {isPending ? "Membatalkan..." : "Ya, Batalkan"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={isPending}
            onClick={() => setConfirming(false)}
          >
            Batal
          </Button>
        </div>
      </div>
    );
  }

  return (
    <Button type="button" variant="destructive" size="sm" onClick={() => setConfirming(true)}>
      <Ban className="mr-1.5 h-3.5 w-3.5" />
      Batalkan Booking
    </Button>
  );
}
