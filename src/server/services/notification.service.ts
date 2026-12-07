import { prisma } from "@/lib/prisma";
import { formatDurationCompact, formatRupiah } from "@/lib/money";
import { formatWibDateShort, formatWibTime } from "@/lib/time";
import type { BracketMatchNode } from "@/components/tournaments/tournament-bracket-board";

export interface HeaderLiveTournament {
  id: string;
  title: string;
  gameTitle: string;
  myRegistrationId: string;
  myLiveStatus: "MY_TURN" | "WAITING_OPPONENT" | "CHAMPION" | "ELIMINATED";
  roundLabel: string | null;
  opponentName: string | null;
  scheduledAtIso: string | null;
  blockedUnits: string[];
  championName: string | null;
  matches: BracketMatchNode[];
}

function getRoundLabel(round: number, maxRound: number): string {
  if (round === maxRound) return "Final";
  if (round === maxRound - 1) return "Semifinal";
  if (round === maxRound - 2) return "Perempat Final";
  return `Babak ${round}`;
}

export interface CustomerNotificationItem {
  id: string;
  category: "TOURNAMENT" | "BOOKING" | "PACKAGE" | "FNB";
  title: string;
  summary: string;
  createdAtIso: string;
  href: string;
  ctaLabel: string;
  badge: string;
  details: Array<{ label: string; value: string }>;
  rules?: string[];
}

export async function listCustomerNotifications(
  userId: string,
): Promise<CustomerNotificationItem[]> {
  const [registrations, bookings, ledgers, fnbOrders] = await Promise.all([
    prisma.tournamentRegistration.findMany({
      where: { userId, status: { in: ["CONFIRMED", "PENDING_PAYMENT", "CANCELLED"] } },
      orderBy: { createdAt: "desc" },
      take: 6,
      include: {
        tournament: {
          select: {
            id: true,
            title: true,
            status: true,
            startAt: true,
            rules: true,
            prizeInfo: true,
            entryFee: true,
            game: { select: { title: true } },
            unitBlocks: { select: { unit: { select: { code: true } } } },
            matches: {
              orderBy: [{ roundNumber: "asc" }, { matchNumber: "asc" }],
              include: {
                participantA: { select: { user: { select: { name: true } } } },
                participantB: { select: { user: { select: { name: true } } } },
              },
            },
          },
        },
      },
    }),
    prisma.booking.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
      take: 6,
      include: {
        unit: { select: { code: true, name: true, consoleType: true } },
      },
    }),
    prisma.timeLedger.findMany({
      where: { userId, minutes: { gt: 0 } },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
    prisma.fnbOrder.findMany({
      where: { booking: { userId } },
      orderBy: { createdAt: "desc" },
      take: 4,
      include: {
        booking: { select: { id: true, code: true, unit: { select: { code: true } } } },
        items: { select: { nameSnapshot: true, quantity: true } },
      },
    }),
  ]);

  const items: CustomerNotificationItem[] = [];

  const now = new Date();
  for (const reg of registrations) {
    const t = reg.tournament;

    // Notifikasi prioritas untuk giliran main & batas countdown persiapan turnamen ONGOING
    if (reg.status === "CONFIRMED" && t.status === "ONGOING" && t.matches.length > 0) {
      const maxRound = Math.max(...t.matches.map((m) => m.roundNumber));
      const readyMatch = t.matches.find(
        (m) =>
          m.status === "READY" &&
          (m.participantAId === reg.id || m.participantBId === reg.id),
      );
      if (readyMatch) {
        const roundLbl = getRoundLabel(readyMatch.roundNumber, maxRound);
        const opponentName =
          readyMatch.participantAId === reg.id
            ? (readyMatch.participantB?.user.name ?? "Lawan")
            : (readyMatch.participantA?.user.name ?? "Lawan");
        const deadline = readyMatch.scheduledAt;
        const isOverdue = Boolean(deadline && deadline.getTime() <= now.getTime());
        const unitLabel =
          t.unitBlocks.length > 0
            ? t.unitBlocks.map((b) => b.unit.code).join(", ")
            : "Meja Operator";

        items.push({
          id: `trn-call-${readyMatch.id}-${deadline?.getTime() ?? "ready"}`,
          category: "TOURNAMENT",
          title: deadline
            ? `Panggilan Match (${roundLbl}): ${t.title}`
            : `Giliran Main (${roundLbl}): ${t.title}`,
          summary: deadline
            ? isOverdue
              ? `vs ${opponentName} — Batas persiapan (${formatWibTime(deadline)} WIB) telah lewat. Segera lapor ke operator!`
              : `vs ${opponentName} — Batas persiapan hingga pukul ${formatWibTime(deadline)} WIB.`
            : `Pertandingan melawan ${opponentName} sudah siap dimulai.`,
          createdAtIso: now.toISOString(),
          href: `/tournaments/${t.id}`,
          ctaLabel: "Buka Halaman Turnamen",
          badge: deadline ? (isOverdue ? "Lewat Batas" : "Batas Persiapan") : "Giliran Main",
          details: [
            { label: "Turnamen", value: t.title },
            { label: "Babak", value: roundLbl },
            { label: "Lawan", value: opponentName },
            {
              label: "Batas Persiapan",
              value: deadline
                ? `${formatWibTime(deadline)} WIB${isOverdue ? " (Lewat Batas)" : ""}`
                : "Segera menuju meja operator",
            },
            { label: "Arena", value: unitLabel },
          ],
        });
      }
    }

    const ruleLines = t.rules
      .split(/\n|,\s+/)
      .map((line) => line.replace(/^(?:[-•*]\s+|\d+[.)]\s+)/, "").trim())
      .filter(Boolean)
      .slice(0, 4);

    const statusBadge =
      t.status === "CANCELLED"
        ? "Dibatalkan"
        : reg.status === "CONFIRMED"
          ? "Terdaftar"
          : reg.status === "PENDING_PAYMENT"
            ? "Menunggu Bayar"
            : "Batal";

    items.push({
      id: `trn-${reg.id}-${reg.status}`,
      category: "TOURNAMENT",
      title:
        t.status === "CANCELLED"
          ? `Turnamen Dibatalkan: ${t.title}`
          : reg.status === "CONFIRMED"
            ? `Terdaftar di ${t.title}`
            : reg.status === "PENDING_PAYMENT"
              ? `Selesaikan Pembayaran ${t.title}`
              : `Slot Dibatalkan: ${t.title}`,
      summary: `${t.game.title} — Mulai ${formatWibDateShort(t.startAt)}, ${formatWibTime(t.startAt)} WIB`,
      createdAtIso: reg.createdAt.toISOString(),
      href: `/tournaments/${t.id}`,
      ctaLabel: "Buka Halaman Turnamen",
      badge: statusBadge,
      details: [
        { label: "Game", value: t.game.title },
        {
          label: "Jadwal Mulai",
          value: `${formatWibDateShort(t.startAt)}, ${formatWibTime(t.startAt)} WIB`,
        },
        { label: "Hadiah", value: t.prizeInfo ?? "Trophy + Saldo Bermain" },
        { label: "Biaya Daftar", value: t.entryFee === 0 ? "Gratis" : formatRupiah(t.entryFee) },
      ],
      rules: ruleLines,
    });
  }

  for (const b of bookings) {
    const msUntilStart = b.startAt.getTime() - now.getTime();
    const isUpcomingSoon =
      b.status === "CONFIRMED" && msUntilStart > 0 && msUntilStart <= 24 * 60 * 60 * 1000;

    if (isUpcomingSoon) {
      const hoursLeft = Math.max(1, Math.ceil(msUntilStart / 3_600_000));
      items.push({
        id: `rem-${b.id}`,
        category: "BOOKING",
        title: `Pengingat: Main di ${b.unit.code} (${hoursLeft} jam lagi)`,
        summary: `Hadir minimal 10 menit sebelum ${formatWibTime(b.startAt)} WIB agar slot tidak hangus.`,
        createdAtIso: now.toISOString(),
        href: `/bookings/${b.id}`,
        ctaLabel: "Buka Digital Pass QR",
        badge: "Pengingat",
        details: [
          { label: "Kode Booking", value: b.code },
          { label: "Unit", value: `${b.unit.code} (${b.unit.name})` },
          {
            label: "Jadwal",
            value: `${formatWibDateShort(b.startAt)}, ${formatWibTime(b.startAt)} - ${formatWibTime(b.endAt)} WIB`,
          },
          { label: "Catatan", value: "Tunjukkan Digital Pass QR ke kasir saat tiba di arena." },
        ],
      });
    }

    const statusMap: Record<string, { title: string; badge: string }> = {
      ACTIVE: { title: `Sesi Aktif di ${b.unit.code}`, badge: "Sedang Main" },
      CONFIRMED: { title: `Booking ${b.code} Terkonfirmasi`, badge: "Siap Check-In" },
      PENDING_PAYMENT: { title: `Menunggu Pembayaran ${b.code}`, badge: "Menunggu Bayar" },
      COMPLETED: { title: `Sesi ${b.code} Selesai`, badge: "Selesai" },
      CANCELLED: { title: `Booking ${b.code} Dibatalkan`, badge: "Dibatalkan" },
      EXPIRED: { title: `Booking ${b.code} Kedaluwarsa`, badge: "Kedaluwarsa" },
      NO_SHOW: { title: `Booking ${b.code} Lewat Jadwal`, badge: "No-Show" },
    };
    const meta = statusMap[b.status] ?? { title: `Booking ${b.code}`, badge: b.status };
    items.push({
      id: `bkg-${b.id}-${b.status}`,
      category: "BOOKING",
      title: meta.title,
      summary: `${b.unit.code} (${b.unit.name}) — ${formatWibDateShort(b.startAt)}, ${formatWibTime(b.startAt)} WIB`,
      createdAtIso: b.updatedAt.toISOString(),
      href: `/bookings/${b.id}`,
      ctaLabel: b.status === "PENDING_PAYMENT" ? "Lanjutkan Bayar" : "Buka Detail Booking",
      badge: meta.badge,
      details: [
        { label: "Kode Booking", value: b.code },
        { label: "Unit", value: `${b.unit.code} (${b.unit.name})` },
        {
          label: "Jadwal",
          value: `${formatWibDateShort(b.startAt)}, ${formatWibTime(b.startAt)} - ${formatWibTime(b.endAt)} WIB`,
        },
        {
          label: "Pembayaran",
          value:
            b.balanceMinutesUsed > 0
              ? `Saldo Paket Jam (${b.balanceMinutesUsed} mnt)`
              : b.paymentPlan === "DP"
                ? "Down Payment (50%)"
                : "Bayar Lunas",
        },
      ],
    });
  }

  for (const l of ledgers) {
    const isBonus = Boolean(l.note?.toLowerCase().includes("bonus"));
    const isRefund = l.type === "REFUND";
    items.push({
      id: `ldg-${l.id}`,
      category: "PACKAGE",
      title: isBonus
        ? `Bonus Member +${formatDurationCompact(l.minutes)}`
        : isRefund
          ? `Refund Saldo +${formatDurationCompact(l.minutes)}`
          : `Top-Up Saldo +${formatDurationCompact(l.minutes)}`,
      summary: l.note ?? "Mutasi saldo paket jam berhasil dicatat.",
      createdAtIso: l.createdAt.toISOString(),
      href: "/packages",
      ctaLabel: "Lihat Paket Jam",
      badge: isBonus ? "Bonus" : isRefund ? "Refund" : "Top-Up",
      details: [
        { label: "Mutasi", value: `+${l.minutes} menit (${formatDurationCompact(l.minutes)})` },
        { label: "Saldo Akhir", value: `${formatDurationCompact(l.balanceAfter)} (${l.balanceAfter} mnt)` },
        { label: "Keterangan", value: l.note ?? "-" },
      ],
    });
  }

  for (const o of fnbOrders) {
    if (!o.booking) continue;
    const summaryText = o.items.map((it) => `${it.nameSnapshot} ×${it.quantity}`).join(", ");
    items.push({
      id: `fnb-${o.id}-${o.status}`,
      category: "FNB",
      title: `Pesanan F&B ke ${o.booking.unit.code}`,
      summary: summaryText,
      createdAtIso: o.createdAt.toISOString(),
      href: `/bookings/${o.booking.id}`,
      ctaLabel: "Lihat Pesanan",
      badge:
        o.status === "DELIVERED"
          ? "Diantar"
          : o.status === "CANCELLED"
            ? "Dibatalkan"
            : "Menunggu Diantar",
      details: [
        { label: "Unit", value: o.booking.unit.code },
        { label: "Item", value: summaryText },
        { label: "Total Open-Tab", value: formatRupiah(o.total) },
      ],
    });
  }

  return items
    .sort((a, b) => new Date(b.createdAtIso).getTime() - new Date(a.createdAtIso).getTime())
    .slice(0, 15);
}

export async function getHeaderCustomerContext(userId: string) {
  const now = new Date();
  const [activeSession, notifications, ongoingRegs] = await Promise.all([
    prisma.booking.findFirst({
      where: { userId, status: "ACTIVE" },
      orderBy: { startAt: "asc" },
      select: {
        id: true,
        endAt: true,
        unit: { select: { code: true } },
      },
    }),
    listCustomerNotifications(userId),
    prisma.tournamentRegistration.findMany({
      where: {
        userId,
        status: "CONFIRMED",
        tournament: { status: "ONGOING" },
      },
      orderBy: { tournament: { startAt: "asc" } },
      take: 5,
      include: {
        tournament: {
          select: {
            id: true,
            title: true,
            championRegistrationId: true,
            champion: { select: { user: { select: { name: true } } } },
            game: { select: { title: true } },
            unitBlocks: { select: { unit: { select: { code: true } } } },
            matches: {
              orderBy: [{ roundNumber: "asc" }, { matchNumber: "asc" }],
              include: {
                participantA: { select: { user: { select: { name: true } } } },
                participantB: { select: { user: { select: { name: true } } } },
              },
            },
          },
        },
      },
    }),
  ]);

  const liveTournaments: HeaderLiveTournament[] = ongoingRegs.map((r) => {
    const t = r.tournament;
    const maxRound =
      t.matches.length > 0 ? Math.max(...t.matches.map((m) => m.roundNumber)) : 1;
    const myMatches = t.matches.filter(
      (m) => m.participantAId === r.id || m.participantBId === r.id,
    );
    const readyMatch = myMatches.find((m) => m.status === "READY") ?? null;
    const pendingMatch = myMatches.find((m) => m.status === "PENDING") ?? null;
    const lostMatch = myMatches.find(
      (m) => m.status === "COMPLETED" && m.winnerId && m.winnerId !== r.id,
    );

    let myLiveStatus: HeaderLiveTournament["myLiveStatus"] = "WAITING_OPPONENT";
    let roundLabel: string | null = null;
    let opponentName: string | null = null;
    let scheduledAtIso: string | null = null;

    if (t.championRegistrationId === r.id) {
      myLiveStatus = "CHAMPION";
    } else if (readyMatch) {
      myLiveStatus = "MY_TURN";
      roundLabel = getRoundLabel(readyMatch.roundNumber, maxRound);
      opponentName =
        readyMatch.participantAId === r.id
          ? (readyMatch.participantB?.user.name ?? "Lawan")
          : (readyMatch.participantA?.user.name ?? "Lawan");
      scheduledAtIso = readyMatch.scheduledAt?.toISOString() ?? null;
    } else if (pendingMatch) {
      myLiveStatus = "WAITING_OPPONENT";
      roundLabel = getRoundLabel(pendingMatch.roundNumber, maxRound);
    } else if (lostMatch) {
      myLiveStatus = "ELIMINATED";
      roundLabel = getRoundLabel(lostMatch.roundNumber, maxRound);
    }

    return {
      id: t.id,
      title: t.title,
      gameTitle: t.game.title,
      myRegistrationId: r.id,
      myLiveStatus,
      roundLabel,
      opponentName,
      scheduledAtIso,
      blockedUnits: t.unitBlocks.map((b) => b.unit.code),
      championName: t.champion?.user.name ?? null,
      matches: t.matches.map((m) => ({
        id: m.id,
        roundNumber: m.roundNumber,
        matchNumber: m.matchNumber,
        status: m.status,
        participantAId: m.participantAId,
        participantBId: m.participantBId,
        participantAName: m.participantA?.user.name ?? null,
        participantBName: m.participantB?.user.name ?? null,
        scoreA: m.scoreA,
        scoreB: m.scoreB,
        winnerId: m.winnerId,
        winReason: m.winReason,
        scheduledAtIso: m.scheduledAt?.toISOString() ?? null,
      })),
    };
  });

  return {
    serverNowIso: now.toISOString(),
    activeSession: activeSession
      ? {
          bookingId: activeSession.id,
          unitCode: activeSession.unit.code,
          endAtIso: activeSession.endAt.toISOString(),
          serverNowIso: now.toISOString(),
        }
      : null,
    notifications,
    liveTournaments,
  };
}
