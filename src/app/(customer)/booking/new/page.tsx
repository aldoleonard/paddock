import { ArrowLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { BookingWizard } from "@/components/booking/booking-wizard";
import { requireRole } from "@/lib/auth";
import { isPaymentSimulatorEnabled } from "@/lib/env";
import { formatDurationCompact } from "@/lib/money";
import { addMinutes, dayTypeOf, formatWibDate } from "@/lib/time";
import { listBookableUnitsAndPackages } from "@/server/services/booking.service";
import { getFloorPlanData } from "@/server/services/floor-plan.service";
import { getUserBalance } from "@/server/services/ledger.service";

interface NewBookingPageProps {
  searchParams: Promise<{
    unit?: string;
    date?: string;
    start?: string;
    duration?: string;
  }>;
}

const DAY_NAMES = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

function buildUpcomingDates(daysAhead: number) {
  const now = new Date();
  const list: Array<{ iso: string; label: string; isWeekend: boolean }> = [];
  for (let i = 0; i <= daysAhead; i++) {
    const d = addMinutes(now, i * 24 * 60);
    const iso = formatWibDate(d);
    const dt = new Date(`${iso}T12:00:00+07:00`);
    const label =
      i === 0
        ? "Hari Ini"
        : i === 1
          ? "Besok"
          : `${DAY_NAMES[dt.getUTCDay()]}, ${dt.getUTCDate()} ${MONTH_NAMES[dt.getUTCMonth()]}`;
    list.push({
      iso,
      label,
      isWeekend: dayTypeOf(dt) === "WEEKEND",
    });
  }
  return list;
}

export default async function NewBookingPage({ searchParams }: NewBookingPageProps) {
  const actor = await requireRole(["CUSTOMER"]);
  const params = await searchParams;

  const [catalog, balanceMinutes, floorPlan] = await Promise.all([
    listBookableUnitsAndPackages(),
    getUserBalance(actor.id),
    getFloorPlanData(),
  ]);

  const dates = buildUpcomingDates(catalog.setting.maxBookingDaysAhead);
  const parsedDuration = params.duration ? Number.parseInt(params.duration, 10) : undefined;

  return (
    <div className="space-y-8">
      {/* Breadcrumb + Header Halaman — konsisten tanpa border-b berlebih */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-1">
        <div className="space-y-2 max-w-xl">
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-1.5 font-display text-xs font-semibold uppercase tracking-[0.08em]"
          >
            <Link
              href="/bookings"
              className="inline-flex items-center gap-1.5 text-[#9CA3AF] hover:text-[#F5B800] transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Booking Saya</span>
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-[#4B5563]" aria-hidden="true" />
            <span className="text-[#F5B800]">Buat Booking</span>
          </nav>
          <h1 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-[-0.01em] text-[#F3F4F6]">
            Booking Unit Konsol
          </h1>
          <p className="text-sm text-[#9CA3AF]">
            Pilih unit, tanggal &amp; jam WIB, lalu kunci jadwal bermainmu.
          </p>
        </div>

        <div className="md:text-right">
          <p className="text-xs text-[#9CA3AF]">Saldo Jam Tersedia</p>
          <p className="font-mono text-base font-bold text-[#F5B800] tabular-nums">
            {formatDurationCompact(balanceMinutes)}
          </p>
        </div>
      </div>

      <BookingWizard
        units={catalog.units}
        floorPlanZones={floorPlan.zones}
        durationPackages={catalog.durationPackages}
        dates={dates}
        userBalanceMinutes={balanceMinutes}
        controllerAddonPrice={catalog.controllerAddonPrice}
        dpPercent={catalog.setting.dpPercent}
        simulatorEnabled={isPaymentSimulatorEnabled()}
        initialUnitCode={params.unit}
        initialDate={params.date}
        initialStartTime={params.start}
        initialDuration={Number.isFinite(parsedDuration) ? parsedDuration : undefined}
      />
    </div>
  );
}
