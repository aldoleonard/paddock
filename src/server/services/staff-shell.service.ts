import { prisma } from "@/lib/prisma";
import { formatWibDate, wibDateAt } from "@/lib/time";

export interface StaffAlertItem {
  id: string;
  severity: "warning" | "critical" | "info" | "tournament";
  title: string;
  description: string;
  href: string;
}

export interface StaffShellData {
  alerts: StaffAlertItem[];
  shift: {
    isOpen: boolean;
    operatorName: string | null;
  };
  arena: {
    activeSessions: number;
    totalUnits: number;
    maintenanceUnits: number;
  };
  badges: {
    pendingFnbCount: number;
    readyMatchCount: number;
    ongoingTournamentCount: number;
    maintenanceCount: number;
  };
}

export async function getStaffShellData(mode: "OPERATOR" | "ADMIN"): Promise<StaffShellData> {
  const now = new Date();
  const todayStr = formatWibDate(now);
  const start = wibDateAt(todayStr, "00:00");
  const end = wibDateAt(todayStr, "24:00");

  const [
    openShift,
    pendingFnbCount,
    readyMatchCount,
    ongoingTournamentCount,
    todayConfirmedCount,
    activeSessions,
    totalUnits,
    maintenanceUnits,
    refundDueCount,
  ] = await Promise.all([
    prisma.cashierShift.findFirst({
      where: { status: "OPEN" },
      select: { operator: { select: { name: true } } },
    }),
    prisma.fnbOrder.count({ where: { status: "PENDING_DELIVERY" } }),
    prisma.match.count({
      where: { status: "READY", tournament: { status: "ONGOING" } },
    }),
    prisma.tournament.count({ where: { status: "ONGOING" } }),
    prisma.booking.count({
      where: {
        status: "CONFIRMED",
        startAt: { gte: start, lte: end },
      },
    }),
    prisma.booking.count({ where: { status: "ACTIVE" } }),
    prisma.consoleUnit.count({ where: { isActive: true } }),
    prisma.consoleUnit.count({ where: { isActive: true, status: "MAINTENANCE" } }),
    prisma.payment.count({ where: { status: "REFUND_DUE" } }),
  ]);

  const alerts: StaffAlertItem[] = [];

  if (mode === "OPERATOR") {
    if (!openShift) {
      alerts.push({
        id: "shift-closed",
        severity: "critical",
        title: "Shift Kasir Belum Dibuka",
        description: "Buka shift terlebih dahulu agar transaksi walk-in & checkout aktif.",
        href: "/operator/shift",
      });
    }
    if (pendingFnbCount > 0) {
      alerts.push({
        id: "fnb-pending",
        severity: "warning",
        title: `${pendingFnbCount} Pesanan F&B Mandiri`,
        description: "Pesanan pelanggan menunggu konfirmasi pengantaran ke unit.",
        href: "/operator",
      });
    }
    if (readyMatchCount > 0) {
      alerts.push({
        id: "match-ready",
        severity: "tournament",
        title: `${readyMatchCount} Match Turnamen Siap Main`,
        description: "Panggil pemain atau catat skor di Meja Skor Turnamen.",
        href: "/operator/tournaments",
      });
    }
    if (todayConfirmedCount > 0) {
      alerts.push({
        id: "today-bookings",
        severity: "info",
        title: `${todayConfirmedCount} Reservasi Siap Check-In`,
        description: "Lihat jadwal reservasi hari ini untuk persiapan unit.",
        href: "/operator/bookings",
      });
    }
  } else {
    if (refundDueCount > 0) {
      alerts.push({
        id: "refund-due",
        severity: "warning",
        title: `${refundDueCount} Refund Menunggu Proses`,
        description: "Terdapat transaksi batal yang perlu ditandai selesai refund.",
        href: "/admin/reports",
      });
    }
    if (maintenanceUnits > 0) {
      alerts.push({
        id: "unit-maint",
        severity: "critical",
        title: `${maintenanceUnits} Unit Dalam Maintenance`,
        description: "Periksa status perbaikan unit agar bisa kembali digunakan.",
        href: "/admin/units",
      });
    }
    if (ongoingTournamentCount > 0) {
      alerts.push({
        id: "ongoing-tournaments",
        severity: "tournament",
        title: `${ongoingTournamentCount} Turnamen Sedang Berlangsung`,
        description: "Pantau bracket live dan progres pertandingan.",
        href: "/admin/tournaments",
      });
    }
    if (!openShift) {
      alerts.push({
        id: "admin-shift-closed",
        severity: "info",
        title: "Belum Ada Shift Kasir Aktif",
        description: "Meja kasir saat ini belum membuka laci kas.",
        href: "/operator/shift",
      });
    }
  }

  return {
    alerts,
    shift: {
      isOpen: Boolean(openShift),
      operatorName: openShift?.operator.name ?? null,
    },
    arena: {
      activeSessions,
      totalUnits,
      maintenanceUnits,
    },
    badges: {
      pendingFnbCount,
      readyMatchCount,
      ongoingTournamentCount,
      maintenanceCount: maintenanceUnits,
    },
  };
}
