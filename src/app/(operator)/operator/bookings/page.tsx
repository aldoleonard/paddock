import { OperatorBookingsClient } from "@/components/operator/operator-bookings-client";
import { requireRole } from "@/lib/auth";
import { addMinutes, formatWibTime } from "@/lib/time";
import { listOperatorBookings } from "@/server/services/operator-session.service";

interface OperatorBookingsPageProps {
  searchParams: Promise<{ date?: string }>;
}

export default async function OperatorBookingsPage({ searchParams }: OperatorBookingsPageProps) {
  await requireRole(["OPERATOR", "ADMIN"]);
  const params = await searchParams;
  const data = await listOperatorBookings(params.date);
  const now = new Date();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold uppercase tracking-[-0.01em]">
            Antrean Booking &amp; Check-In
          </h1>
          <p className="text-sm text-[#9CA3AF]">
            Jadwal tanggal <span className="font-mono text-[#F4F6FA]">{data.date}</span> · Masa
            tenggang No-Show {data.graceMinutes} menit.
          </p>
        </div>

        <form className="flex items-center gap-2">
          <input
            type="date"
            name="date"
            defaultValue={data.date}
            className="h-9 border border-[#232835] bg-[#12141A] px-3 font-mono text-xs text-[#F4F6FA]"
          />
          <button
            type="submit"
            className="h-9 border border-[#F5B800] bg-[#F5B800] px-3 font-display text-xs font-bold uppercase text-[#090A0D]"
          >
            Tampilkan
          </button>
        </form>
      </div>

      <OperatorBookingsClient
        bookings={data.bookings.map((b) => ({
          id: b.id,
          code: b.code,
          status: b.status,
          source: b.source,
          customerName: b.user?.name ?? b.walkInName ?? "Walk-In",
          customerPhone: b.user?.phone ?? b.walkInPhone ?? null,
          unitCode: b.unit.code,
          consoleType: b.unit.consoleType,
          startLabel: formatWibTime(b.startAt),
          endLabel: formatWibTime(b.endAt),
          totalAmount: b.totalAmount ?? b.baseAmount,
          paidAmount: b.paidAmount,
          canMarkNoShow:
            b.status === "CONFIRMED" && now >= addMinutes(b.startAt, data.graceMinutes),
        }))}
      />
    </div>
  );
}
