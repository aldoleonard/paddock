import { BookingWizard } from "@/components/booking/booking-wizard";
import { requireRole } from "@/lib/auth";
import { isPaymentSimulatorEnabled } from "@/lib/env";
import { addMinutes, dayTypeOf, formatWibDate } from "@/lib/time";
import { listBookableUnitsAndPackages } from "@/server/services/booking.service";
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

  const [catalog, balanceMinutes] = await Promise.all([
    listBookableUnitsAndPackages(),
    getUserBalance(actor.id),
  ]);

  const dates = buildUpcomingDates(catalog.setting.maxBookingDaysAhead);
  const parsedDuration = params.duration ? Number.parseInt(params.duration, 10) : undefined;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold uppercase tracking-[-0.01em]">
          Booking Unit Konsol
        </h1>
        <p className="text-sm text-[#9CA3AF]">
          Pilih unit, jadwal WIB, durasi main, lalu kunci slot dengan Midtrans atau Saldo Paket Jam.
        </p>
      </div>

      <BookingWizard
        units={catalog.units}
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
