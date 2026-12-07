import bcrypt from "bcryptjs";
import type { Actor } from "@/lib/auth";
import { DomainError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { addMinutes, formatWibDate, getWibParts } from "@/lib/time";
import { buildCsv } from "@/server/domain/csv";

export async function getAdminDashboardAnalytics(now = new Date()) {
  const todayWib = formatWibDate(now);
  const thirtyDaysAgo = addMinutes(now, -30 * 24 * 60);

  const [
    settledPayments,
    bookings30d,
    activeBookingsCount,
    refundDueCount,
    varianceShifts,
    units,
    openTabFnbAgg,
  ] = await Promise.all([
      prisma.payment.findMany({
        where: { status: "SETTLED", settledAt: { gte: thirtyDaysAgo } },
        select: {
          amount: true,
          purpose: true,
          method: true,
          settledAt: true,
          bookingId: true,
          booking: {
            select: {
              fnbOrders: {
                where: { status: { not: "CANCELLED" } },
                select: { total: true },
              },
            },
          },
        },
      }),
      prisma.booking.findMany({
        where: {
          status: { in: ["ACTIVE", "COMPLETED"] },
          startAt: { gte: thirtyDaysAgo },
        },
        select: {
          unitId: true,
          startAt: true,
          endAt: true,
          totalAmount: true,
          baseAmount: true,
        },
      }),
      prisma.booking.count({ where: { status: "ACTIVE" } }),
      prisma.payment.count({ where: { status: "REFUND_DUE" } }),
      prisma.cashierShift.findMany({
        where: { status: "CLOSED", variance: { not: 0 } },
        orderBy: { closedAt: "desc" },
        take: 5,
        include: { operator: { select: { name: true } } },
      }),
      prisma.consoleUnit.findMany({
        where: { isActive: true },
        orderBy: { code: "asc" },
        select: { id: true, code: true, name: true, consoleType: true },
      }),
      prisma.fnbOrder.aggregate({
        where: {
          type: "SESSION_TAB",
          status: { in: ["PENDING_DELIVERY", "DELIVERED"] },
          booking: { status: "ACTIVE" },
        },
        _sum: { total: true },
      }),
    ]);

  let revenueToday = 0;
  let revenue30d = 0;
  let rentalRevenue30d = 0;
  let fnbRevenue30d = 0;

  // Daily trend (last 7 days WIB)
  const dayMap = new Map<string, { date: string; rental: number; fnb: number }>();
  for (let i = 6; i >= 0; i--) {
    const d = formatWibDate(addMinutes(now, -i * 24 * 60));
    dayMap.set(d, { date: d.slice(5), rental: 0, fnb: 0 });
  }

  const allocatedBookingFnb = new Set<string>();

  for (const p of settledPayments) {
    const settledDate = p.settledAt ? formatWibDate(p.settledAt) : null;
    revenue30d += p.amount;
    if (settledDate === todayWib) revenueToday += p.amount;

    let fnbPart = 0;
    if (p.purpose === "COUNTER_SALE") {
      fnbPart = p.amount;
    } else if (p.purpose === "CHECKOUT" && p.bookingId && !allocatedBookingFnb.has(p.bookingId)) {
      const bookingFnbTotal = (p.booking?.fnbOrders ?? []).reduce((sum, o) => sum + o.total, 0);
      fnbPart = Math.min(p.amount, bookingFnbTotal);
      allocatedBookingFnb.add(p.bookingId);
    }
    const rentalPart = p.amount - fnbPart;

    fnbRevenue30d += fnbPart;
    rentalRevenue30d += rentalPart;

    if (settledDate && dayMap.has(settledDate)) {
      const bucket = dayMap.get(settledDate)!;
      bucket.fnb += fnbPart;
      bucket.rental += rentalPart;
    }
  }

  // Peak hours (10..23 WIB)
  const hourCounts = Array.from({ length: 14 }, (_, idx) => ({
    hour: `${String(idx + 10).padStart(2, "0")}:00`,
    sessions: 0,
  }));
  const unitStats = new Map<string, { sessions: number; minutes: number; revenue: number }>();

  for (const b of bookings30d) {
    const h = getWibParts(b.startAt).hour;
    if (h >= 10 && h <= 23) {
      hourCounts[h - 10]!.sessions += 1;
    }
    const mins = Math.max(0, Math.round((b.endAt.getTime() - b.startAt.getTime()) / 60_000));
    const prev = unitStats.get(b.unitId) ?? { sessions: 0, minutes: 0, revenue: 0 };
    prev.sessions += 1;
    prev.minutes += mins;
    prev.revenue += b.totalAmount ?? b.baseAmount;
    unitStats.set(b.unitId, prev);
  }

  const occupancyTable = units.map((u) => {
    const st = unitStats.get(u.id) ?? { sessions: 0, minutes: 0, revenue: 0 };
    return {
      code: u.code,
      name: u.name,
      consoleType: u.consoleType,
      sessions: st.sessions,
      hours: Number((st.minutes / 60).toFixed(1)),
      revenue: st.revenue,
    };
  });

  return {
    kpi: {
      revenueToday,
      revenue30d,
      rentalRevenue30d,
      fnbRevenue30d,
      openTabFnbActive: openTabFnbAgg._sum?.total ?? 0,
      activeBookingsCount,
      refundDueCount,
    },
    peakHours: hourCounts,
    dailyRevenue: Array.from(dayMap.values()),
    occupancyTable,
    varianceAlerts: varianceShifts.map((s) => ({
      id: s.id,
      operatorName: s.operator.name,
      variance: s.variance ?? 0,
      expectedCash: s.expectedCash ?? 0,
      actualCash: s.actualCash ?? 0,
      closingNote: s.closingNote ?? null,
      closedAt: s.closedAt?.toISOString() ?? null,
    })),
  };
}

export async function getAdminReportsData() {
  const [shifts, payments, refunds, auditLogs, operators] = await Promise.all([
    prisma.cashierShift.findMany({
      orderBy: { openedAt: "desc" },
      take: 30,
      include: { operator: { select: { name: true } } },
    }),
    prisma.payment.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        booking: { select: { code: true } },
      },
    }),
    prisma.payment.findMany({
      where: { status: "REFUND_DUE" },
      orderBy: { createdAt: "asc" },
      include: {
        booking: { select: { code: true, user: { select: { name: true, email: true } } } },
        registration: {
          select: {
            tournament: { select: { title: true } },
            user: { select: { name: true, email: true } },
          },
        },
      },
    }),
    prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { actor: { select: { name: true, role: true } } },
    }),
    prisma.user.findMany({
      where: { role: { in: ["OPERATOR", "ADMIN"] } },
      orderBy: { createdAt: "desc" },
      select: { id: true, name: true, email: true, phone: true, role: true, isActive: true },
    }),
  ]);

  return { shifts, payments, refunds, auditLogs, operators };
}

export async function markPaymentRefunded(actor: Actor, paymentId: string, note: string) {
  return prisma.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({ where: { id: paymentId } });
    if (!payment) throw new DomainError("NOT_FOUND", "Pembayaran tidak ditemukan.");
    if (payment.status !== "REFUND_DUE") {
      throw new DomainError("INVALID_TRANSITION", "Pembayaran ini tidak dalam antrean refund.");
    }

    const updated = await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: "REFUNDED",
        refundNote: note.trim() || "Refund diproses manual oleh admin",
        refundedAt: new Date(),
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "PAYMENT_REFUNDED",
        entityType: "Payment",
        entityId: payment.id,
        after: { amount: payment.amount, note },
      },
    });

    return updated;
  });
}

export async function createOperatorAccount(
  actor: Actor,
  params: { name: string; email: string; phone?: string; password: string },
) {
  const normalizedEmail = params.email.trim().toLowerCase();
  const exists = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (exists) {
    throw new DomainError("VALIDATION_ERROR", "Email sudah terdaftar.");
  }

  const passwordHash = await bcrypt.hash(params.password, 10);
  const created = await prisma.user.create({
    data: {
      name: params.name.trim(),
      email: normalizedEmail,
      phone: params.phone?.trim() || null,
      passwordHash,
      role: "OPERATOR",
      isActive: true,
    },
    select: { id: true, name: true, email: true, role: true },
  });

  await prisma.auditLog.create({
    data: {
      actorId: actor.id,
      action: "OPERATOR_CREATED",
      entityType: "User",
      entityId: created.id,
      after: { email: created.email, name: created.name },
    },
  });

  return created;
}

export async function toggleOperatorActive(actor: Actor, userId: string) {
  if (actor.id === userId) {
    throw new DomainError("VALIDATION_ERROR", "Tidak dapat menonaktifkan akun sendiri.");
  }
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || user.role === "CUSTOMER") {
    throw new DomainError("NOT_FOUND", "Akun staff tidak ditemukan.");
  }

  const updated = await prisma.user.update({
    where: { id: userId },
    data: { isActive: !user.isActive },
  });

  await prisma.auditLog.create({
    data: {
      actorId: actor.id,
      action: "STAFF_TOGGLED",
      entityType: "User",
      entityId: userId,
      after: { isActive: updated.isActive },
    },
  });

  return updated;
}

export async function generateReportsCsv(type: "transactions" | "shifts"): Promise<string> {
  if (type === "shifts") {
    const shifts = await prisma.cashierShift.findMany({
      orderBy: { openedAt: "desc" },
      take: 200,
      include: { operator: { select: { name: true } } },
    });
    return buildCsv(
      [
        "Shift ID",
        "Operator",
        "Status",
        "Opened At",
        "Closed At",
        "Opening Cash",
        "Expected Cash",
        "Actual Cash",
        "Variance",
        "Non-Cash Total",
        "Closing Note",
      ],
      shifts.map((s) => [
        s.id,
        s.operator.name,
        s.status,
        s.openedAt.toISOString(),
        s.closedAt?.toISOString() ?? "",
        s.openingCash,
        s.expectedCash ?? "",
        s.actualCash ?? "",
        s.variance ?? "",
        s.nonCashTotal ?? "",
        s.closingNote ?? "",
      ]),
    );
  }

  const payments = await prisma.payment.findMany({
    orderBy: { createdAt: "desc" },
    take: 500,
    include: { booking: { select: { code: true } } },
  });
  return buildCsv(
    ["Order ID", "Purpose", "Method", "Status", "Amount", "Booking Code", "Settled At"],
    payments.map((p) => [
      p.orderId,
      p.purpose,
      p.method,
      p.status,
      p.amount,
      p.booking?.code ?? "",
      p.settledAt?.toISOString() ?? "",
    ]),
  );
}
