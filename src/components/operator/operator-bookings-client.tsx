"use client";

import { CheckCircle2, MessageCircle, Printer, UserX } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatRupiah } from "@/lib/money";
import { buildWaMeUrl } from "@/lib/whatsapp";
import { checkInBookingAction, markNoShowAction } from "@/server/actions/operator.actions";

interface BookingRow {
  id: string;
  code: string;
  status: string;
  source: string;
  customerName: string;
  customerPhone: string | null;
  unitCode: string;
  consoleType: string;
  startLabel: string;
  endLabel: string;
  totalAmount: number;
  paidAmount: number;
  canMarkNoShow: boolean;
}

const STATUS_BADGE: Record<
  string,
  { label: string; variant: "available" | "in-session" | "warning" | "critical" | "neutral" }
> = {
  PENDING_PAYMENT: { label: "PENDING", variant: "warning" },
  CONFIRMED: { label: "CONFIRMED", variant: "in-session" },
  ACTIVE: { label: "ACTIVE", variant: "available" },
  COMPLETED: { label: "COMPLETED", variant: "neutral" },
  CANCELLED: { label: "CANCELLED", variant: "critical" },
  EXPIRED: { label: "EXPIRED", variant: "critical" },
  NO_SHOW: { label: "NO-SHOW", variant: "critical" },
};

export function OperatorBookingsClient({ bookings }: { bookings: BookingRow[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleCheckIn(code: string) {
    startTransition(async () => {
      const res = await checkInBookingAction({ bookingIdOrCode: code });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(`Check-in ${res.data.code} (${res.data.unitCode}) berhasil!`);
      router.refresh();
    });
  }

  function handleNoShow(bookingId: string, code: string) {
    startTransition(async () => {
      const res = await markNoShowAction({ bookingId });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(`Booking ${code} ditandai NO-SHOW.`);
      router.refresh();
    });
  }

  if (bookings.length === 0) {
    return (
      <div className="border border-[#232835] bg-[#12141A] p-8 text-center text-sm text-[#9CA3AF]">
        Tidak ada jadwal booking untuk tanggal ini.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto border border-[#232835] bg-[#12141A]">
      <table className="w-full border-collapse text-left text-xs">
        <thead>
          <tr className="border-b border-[#232835] bg-[#191C24] text-[11px] uppercase tracking-[0.06em] text-[#9CA3AF]">
            <th className="p-3">Kode</th>
            <th className="p-3">Unit</th>
            <th className="p-3">Pelanggan</th>
            <th className="p-3">Jadwal (WIB)</th>
            <th className="p-3">Status</th>
            <th className="p-3 text-right">Tagihan / Dibayar</th>
            <th className="p-3 text-right">Aksi</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#232835]">
          {bookings.map((b) => {
            const meta = STATUS_BADGE[b.status] ?? {
              label: b.status,
              variant: "neutral" as const,
            };
            return (
              <tr key={b.id}>
                <td className="p-3 font-mono font-bold text-[#F5B800] whitespace-nowrap">
                  {b.code}
                </td>
                <td className="p-3 whitespace-nowrap">
                  <span className="font-mono font-semibold text-[#F4F6FA]">{b.unitCode}</span>{" "}
                  <span className="text-[#9CA3AF]">({b.consoleType})</span>
                </td>
                <td className="p-3 text-[#F4F6FA]">{b.customerName}</td>
                <td className="p-3 font-mono text-[#9CA3AF] tabular-nums whitespace-nowrap">
                  {b.startLabel} – {b.endLabel}
                </td>
                <td className="p-3">
                  <Badge variant={meta.variant}>{meta.label}</Badge>
                </td>
                <td className="p-3 text-right font-mono tabular-nums whitespace-nowrap">
                  <span className="text-[#F4F6FA]">{formatRupiah(b.totalAmount)}</span>
                  <span className="block text-[10px] text-[#10B981]">
                    Bayar: {formatRupiah(b.paidAmount)}
                  </span>
                </td>
                <td className="p-3 text-right whitespace-nowrap">
                  <div className="inline-flex gap-1.5">
                    {(() => {
                      const waUrl = buildWaMeUrl(
                        b.customerPhone,
                        `Halo ${b.customerName}, pengingat jadwal PadDock untuk unit ${b.unitCode} (${b.startLabel}–${b.endLabel} WIB). Kode Check-In: ${b.code}. Ditunggu di arena!`,
                      );
                      return waUrl ? (
                        <a href={waUrl} target="_blank" rel="noopener noreferrer">
                          <Button type="button" variant="outline" size="sm" title="Kirim Pengingat WA">
                            <MessageCircle className="h-3.5 w-3.5 text-[#10B981]" />
                          </Button>
                        </a>
                      ) : null;
                    })()}
                    {b.status === "CONFIRMED" && (
                      <>
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          disabled={isPending}
                          onClick={() => handleCheckIn(b.code)}
                        >
                          <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                          Check-In
                        </Button>
                        {b.canMarkNoShow && (
                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            disabled={isPending}
                            onClick={() => handleNoShow(b.id, b.code)}
                          >
                            <UserX className="mr-1 h-3.5 w-3.5" />
                            No-Show
                          </Button>
                        )}
                      </>
                    )}
                    {b.status === "COMPLETED" && (
                      <Link href={`/operator/receipt/${b.id}`}>
                        <Button type="button" variant="secondary" size="sm">
                          <Printer className="mr-1 h-3.5 w-3.5" />
                          Struk
                        </Button>
                      </Link>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
