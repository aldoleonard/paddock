import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Actor } from "@/lib/auth";
import { DomainError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { addMinutes, formatWibDate, wibDateAt } from "@/lib/time";
import { createOnlineBooking, quoteBookingForUnit } from "@/server/services/booking.service";
import { applyPaymentResult } from "@/server/services/midtrans.service";
import { purchasePrepaidPackage } from "@/server/services/package.service";

const RUN_DB_TESTS = process.env.RUN_DB_TESTS === "1";

describe.skipIf(!RUN_DB_TESTS)("Fase 3 DB Concurrency & Hold Expiration (PostgreSQL 16)", () => {
  const tag = `it-${Date.now().toString(36)}`;
  const createdUserIds: string[] = [];
  const createdBookingIds: string[] = [];
  const createdPurchaseIds: string[] = [];
  let unitCode = "";
  let unitId = "";
  let prepaidPackageId = "";
  let testActors: Actor[] = [];

  beforeAll(async () => {
    const unit = await prisma.consoleUnit.findFirst({
      where: { isActive: true, status: "ACTIVE" },
      orderBy: { code: "asc" },
    });
    if (!unit) throw new Error("Seeded ConsoleUnit not found");
    unitCode = unit.code;
    unitId = unit.id;

    const pkg = await prisma.prepaidPackage.findFirst({
      where: { isActive: true },
      orderBy: { minutes: "asc" },
    });
    if (!pkg) throw new Error("Seeded PrepaidPackage not found");
    prepaidPackageId = pkg.id;

    // Buat 20 user sintetis agar uji 20 paralel benar-benar menguji lock ConsoleUnit (bukan hold limit per user)
    for (let i = 0; i < 20; i++) {
      const user = await prisma.user.create({
        data: {
          name: `Test Gamer ${tag}-${i}`,
          email: `${tag}-${i}@paddock.test`,
          passwordHash: "$2b$10$placeholderhashnotusedinservice",
          role: "CUSTOMER",
        },
      });
      createdUserIds.push(user.id);
      testActors.push({
        id: user.id,
        name: user.name,
        email: user.email,
        role: "CUSTOMER",
      });
    }
  }, 30_000);

  afterAll(async () => {
    if (createdBookingIds.length > 0) {
      await prisma.payment.deleteMany({ where: { bookingId: { in: createdBookingIds } } });
      await prisma.bookingCharge.deleteMany({ where: { bookingId: { in: createdBookingIds } } });
      await prisma.booking.deleteMany({ where: { id: { in: createdBookingIds } } });
    }
    // TimeLedger dilindungi trigger PostgreSQL append-only (tidak boleh dihapus),
    // jadi hanya hapus user sintetis yang tidak memiliki entri TimeLedger.
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({
        where: {
          id: { in: createdUserIds },
          ledger: { none: {} },
        },
      });
    }
    await prisma.$disconnect();
  }, 30_000);

  it(
    "NFR-CON-02: 20 parallel createOnlineBooking on the same unit & slot -> exactly 1 succeeds, 19 SLOT_CONFLICT",
    async () => {
      // Gunakan tanggal 5 hari ke depan jam 11:00 WIB agar bebas dari data seed
      const targetDate = formatWibDate(addMinutes(new Date(), 5 * 24 * 60));
      const startAt = wibDateAt(targetDate, "11:00");
      const prepared = await quoteBookingForUnit({
        unitCode,
        startAt: startAt.toISOString(),
        durationMinutes: 60,
        durationPackageId: null,
        extraControllers: 0,
      });

      const results = await Promise.allSettled(
        testActors.map((actor) =>
          createOnlineBooking(
            actor,
            {
              unitCode,
              startAt: startAt.toISOString(),
              durationMinutes: 60,
              durationPackageId: null,
              extraControllers: 0,
              paymentPlan: "FULL",
              expectedTotal: prepared.quote.totalAmount,
            },
            { skipRateLimit: true },
          ),
        ),
      );

      const fulfilled = results.filter(
        (r): r is PromiseFulfilledResult<Awaited<ReturnType<typeof createOnlineBooking>>> =>
          r.status === "fulfilled",
      );
      const rejected = results.filter((r): r is PromiseRejectedResult => r.status === "rejected");

      for (const f of fulfilled) {
        createdBookingIds.push(f.value.bookingId);
      }

      expect(fulfilled).toHaveLength(1);
      expect(rejected).toHaveLength(19);
      for (const r of rejected) {
        expect(r.reason).toBeInstanceOf(DomainError);
        expect((r.reason as DomainError).code).toBe("SLOT_CONFLICT");
      }
    },
    30_000,
  );

  it(
    "NFR-CON-05: 5 parallel applyPaymentResult(SETTLED) on same PackagePurchase -> 1 transition, 1 TimeLedger row",
    async () => {
      const actor = testActors[0]!;
      const created = await purchasePrepaidPackage(actor, prepaidPackageId);
      createdPurchaseIds.push(created.purchaseId);

      const results = await Promise.all(
        Array.from({ length: 5 }).map((_, idx) =>
          applyPaymentResult({
            orderId: created.payment.orderId,
            normalizedStatus: "SETTLED",
            rawPayload: { test: true, attempt: idx },
            midtransTransactionId: `TEST-TX-${tag}`,
            midtransStatus: "settlement",
            isSimulated: true,
          }),
        ),
      );

      const nonIdempotent = results.filter((r) => !r.idempotent);
      const idempotent = results.filter((r) => r.idempotent);
      expect(nonIdempotent).toHaveLength(1);
      expect(idempotent).toHaveLength(4);

      const ledgerCount = await prisma.timeLedger.count({
        where: { packagePurchaseId: created.purchaseId, type: "PURCHASE" },
      });
      expect(ledgerCount).toBe(1);
    },
    20_000,
  );

  it(
    "Hold Expiration: expired PENDING_PAYMENT hold is lazily marked EXPIRED and slot can be booked immediately",
    async () => {
      const targetDate = formatWibDate(addMinutes(new Date(), 6 * 24 * 60));
      const startAt = wibDateAt(targetDate, "13:00");
      const endAt = addMinutes(startAt, 60);

      // Sisipkan booking PENDING_PAYMENT yang sudah kedaluwarsa 5 menit lalu
      const stale = await prisma.booking.create({
        data: {
          code: `PADD-E${tag.slice(-3).toUpperCase()}`,
          source: "ONLINE",
          userId: testActors[1]!.id,
          unitId,
          startAt,
          endAt,
          status: "PENDING_PAYMENT",
          paymentPlan: "FULL",
          zoneCodeSnapshot: "REG_PS4",
          dayTypeSnapshot: "WEEKDAY",
          hourlyRateSnapshot: 12_000,
          baseAmount: 12_000,
          totalAmount: 12_000,
          expiresAt: addMinutes(new Date(), -5),
        },
      });
      createdBookingIds.push(stale.id);

      const prepared = await quoteBookingForUnit({
        unitCode,
        startAt: startAt.toISOString(),
        durationMinutes: 60,
        durationPackageId: null,
        extraControllers: 0,
      });

      const booked = await createOnlineBooking(
        testActors[2]!,
        {
          unitCode,
          startAt: startAt.toISOString(),
          durationMinutes: 60,
          durationPackageId: null,
          extraControllers: 0,
          paymentPlan: "FULL",
          expectedTotal: prepared.quote.totalAmount,
        },
        { skipRateLimit: true },
      );
      createdBookingIds.push(booked.bookingId);

      const refreshedStale = await prisma.booking.findUnique({
        where: { id: stale.id },
        select: { status: true },
      });
      expect(refreshedStale?.status).toBe("EXPIRED");
      expect(booked.status).toBe("PENDING_PAYMENT");
    },
    20_000,
  );
});
