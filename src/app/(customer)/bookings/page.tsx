import { Plus } from "lucide-react";
import Link from "next/link";
import {
  BookingsListClient,
  type BookingTicketItem,
} from "@/components/booking/bookings-list-client";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth";
import { listCustomerBookingsOverview } from "@/server/services/booking.service";
import { extractCoreInstruction } from "@/server/services/midtrans.service";

interface BookingsPageProps {
  searchParams: Promise<{ tab?: string }>;
}

export default async function CustomerBookingsPage({ searchParams }: BookingsPageProps) {
  const actor = await requireRole(["CUSTOMER"]);
  const params = await searchParams;
  const initialTab = params.tab === "history" ? "history" : "upcoming";

  const data = await listCustomerBookingsOverview(actor.id);

  function toTicketItem(
    item: (typeof data.upcoming)[number],
  ): BookingTicketItem {
    return {
      id: item.id,
      code: item.code,
      status: item.status,
      startAtIso: item.startAt.toISOString(),
      endAtIso: item.endAt.toISOString(),
      expiresAtIso: item.expiresAt?.toISOString() ?? null,
      durationMinutes: Math.max(
        0,
        Math.round((item.endAt.getTime() - item.startAt.getTime()) / 60_000),
      ),
      totalAmount:
        item.totalAmount ?? item.charges.reduce((sum, c) => sum + c.amount, 0),
      balanceMinutesUsed: item.balanceMinutesUsed,
      paymentPlan: item.paymentPlan,
      paymentChannelLabel:
        extractCoreInstruction(item.payments[0]?.rawNotification)?.channelLabel ?? null,
      unitCode: item.unit.code,
      unitName: item.unit.name,
      consoleType: item.unit.consoleType,
      zoneName: item.unit.zone.name,
      roomCategory: item.unit.zone.roomCategory,
    };
  }

  return (
    <div className="space-y-8">
      {/* Header Halaman: Konsisten tanpa border-b berlebih */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-1">
        <div className="space-y-1.5 max-w-xl">
          <h1 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-[-0.01em] text-[#F3F4F6]">
            Booking Saya
          </h1>
          <p className="text-sm text-[#9CA3AF]">
            Pantau sesi berjalan, Digital Pass QR, tagihan tertunda, dan riwayat struk bermainmu.
          </p>
        </div>

        <Link href="/booking/new" className="w-full md:w-auto shrink-0">
          <Button variant="primary" size="default" className="w-full md:w-auto whitespace-nowrap">
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Booking Baru</span>
          </Button>
        </Link>
      </div>

      <BookingsListClient
        initialTab={initialTab}
        serverNowIso={data.serverNow}
        upcoming={data.upcoming.map(toTicketItem)}
        history={data.history.map(toTicketItem)}
        counts={data.counts}
      />
    </div>
  );
}
