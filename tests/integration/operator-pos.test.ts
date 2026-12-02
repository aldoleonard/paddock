import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Actor } from "@/lib/auth";
import { DomainError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { addMinutes } from "@/lib/time";
import {
  confirmCustomerFnbOrder,
  createCustomerSelfFnbOrder,
  createQuickCounterSale,
} from "@/server/services/fnb.service";
import {
  checkoutSession,
  createWalkInSession,
  extendActiveSession,
} from "@/server/services/operator-session.service";
import { closeShift, getActiveShift, openShift } from "@/server/services/shift.service";

const RUN_DB_TESTS = process.env.RUN_DB_TESTS === "1";

describe.skipIf(!RUN_DB_TESTS)("Fase 4 Operator POS, Atomic F&B Stock & Shift (PostgreSQL 16)", () => {
  const tag = `pos-${Date.now().toString(36)}`;
  let operatorActor: Actor;
  let customerActor: Actor;
  let testMenuItemId = "";
  let testUnitCode = "";
  let openedTestShiftId: string | null = null;
  let preExistingOpenShiftId: string | null = null;
  const createdBookingIds: string[] = [];
  const createdOrderIds: string[] = [];

  beforeAll(async () => {
    const [op, cust, unit, existingShift] = await Promise.all([
      prisma.user.findFirst({ where: { role: "OPERATOR" } }),
      prisma.user.findFirst({ where: { role: "CUSTOMER" } }),
      prisma.consoleUnit.findFirst({
        where: { isActive: true, status: "ACTIVE" },
        orderBy: { code: "desc" },
      }),
      getActiveShift(prisma),
    ]);

    if (!op || !cust || !unit) {
      throw new Error("Seeded operator/customer/unit not found");
    }
    operatorActor = { id: op.id, name: op.name, email: op.email, role: op.role };
    customerActor = { id: cust.id, name: cust.name, email: cust.email, role: cust.role };
    testUnitCode = unit.code;

    // Tutup sementara shift open bila ada, lalu buka shift khusus test
    if (existingShift) {
      preExistingOpenShiftId = existingShift.id;
      await prisma.cashierShift.update({
        where: { id: existingShift.id },
        data: { status: "CLOSED", closedAt: new Date(), closingNote: "Temp closed by test" },
      });
    }

    const shift = await openShift(operatorActor, 100_000);
    openedTestShiftId = shift.id;

    const menuItem = await prisma.menuItem.create({
      data: {
        name: `Test Snack ${tag}`,
        category: "FOOD",
        price: 10_000,
        stock: 3,
        isActive: true,
      },
    });
    testMenuItemId = menuItem.id;
  }, 30_000);

  afterAll(async () => {
    if (createdOrderIds.length > 0) {
      await prisma.payment.deleteMany({ where: { fnbOrderId: { in: createdOrderIds } } });
      await prisma.fnbOrder.deleteMany({ where: { id: { in: createdOrderIds } } });
    }
    if (createdBookingIds.length > 0) {
      await prisma.payment.deleteMany({ where: { bookingId: { in: createdBookingIds } } });
      await prisma.fnbOrder.deleteMany({ where: { bookingId: { in: createdBookingIds } } });
      await prisma.bookingCharge.deleteMany({ where: { bookingId: { in: createdBookingIds } } });
      await prisma.booking.deleteMany({ where: { id: { in: createdBookingIds } } });
    }
    if (testMenuItemId) {
      await prisma.menuItem.deleteMany({ where: { id: testMenuItemId } });
    }
    if (openedTestShiftId) {
      await prisma.payment.deleteMany({ where: { shiftId: openedTestShiftId } });
      await prisma.cashierShift.deleteMany({ where: { id: openedTestShiftId } });
    }
    if (preExistingOpenShiftId) {
      await prisma.cashierShift.update({
        where: { id: preExistingOpenShiftId },
        data: { status: "OPEN", closedAt: null, closingNote: null },
      });
    }
    await prisma.$disconnect();
  }, 30_000);

  it(
    "NFR-CON-04: 10 parallel counter sales for item with stock=3 -> exactly 3 succeed, 7 INSUFFICIENT_STOCK, stock=0",
    async () => {
      const results = await Promise.allSettled(
        Array.from({ length: 10 }).map(() =>
          createQuickCounterSale(operatorActor, {
            items: [{ menuItemId: testMenuItemId, quantity: 1 }],
            method: "CASH",
            cashTendered: 10_000,
          }),
        ),
      );

      const fulfilled = results.filter(
        (r): r is PromiseFulfilledResult<Awaited<ReturnType<typeof createQuickCounterSale>>> =>
          r.status === "fulfilled",
      );
      const rejected = results.filter((r): r is PromiseRejectedResult => r.status === "rejected");

      for (const f of fulfilled) createdOrderIds.push(f.value.order.id);

      expect(fulfilled).toHaveLength(3);
      expect(rejected).toHaveLength(7);
      for (const r of rejected) {
        expect(r.reason).toBeInstanceOf(DomainError);
        expect((r.reason as DomainError).code).toBe("INSUFFICIENT_STOCK");
      }

      const itemAfter = await prisma.menuItem.findUnique({ where: { id: testMenuItemId } });
      expect(itemAfter?.stock).toBe(0);
    },
    20_000,
  );

  it(
    "Checkout enforces HANDOVER_REQUIRED, PENDING_ORDERS_EXIST, and computes full billing formula + Shift close variance",
    async () => {
      // Tambah stok 2 lagi untuk uji pesanan F&B sesi
      await prisma.menuItem.update({
        where: { id: testMenuItemId },
        data: { stock: 2 },
      });

      const baseNow = new Date();
      // Pastikan unit bebas di jam ini (gunakan 2 hari ke depan agar tidak bentrok dengan seed hari ini)
      const sessionStart = addMinutes(baseNow, 2 * 24 * 60);
      const walkIn = await createWalkInSession(
        operatorActor,
        {
          unitCode: testUnitCode,
          durationMinutes: 60,
          walkInName: `Tester ${tag}`,
          extraControllers: 0,
        },
        sessionStart,
      );
      createdBookingIds.push(walkIn.bookingId);

      // Kaitkan booking ke customerActor agar bisa uji self-order F&B
      await prisma.booking.update({
        where: { id: walkIn.bookingId },
        data: { userId: customerActor.id },
      });

      // Extend +30 menit
      await extendActiveSession(
        operatorActor,
        { bookingId: walkIn.bookingId, addMinutes: 30 },
        addMinutes(sessionStart, 10),
      );

      // Customer self-order F&B (PENDING_DELIVERY)
      const pendingOrder = await createCustomerSelfFnbOrder(customerActor, {
        bookingId: walkIn.bookingId,
        items: [{ menuItemId: testMenuItemId, quantity: 1 }],
      });

      // Guard 1: Checkout tanpa controllersVerified ditolak
      await expect(
        checkoutSession(
          operatorActor,
          {
            bookingId: walkIn.bookingId,
            controllersVerified: false,
            controllersReturned: 2,
            paymentMethod: "QRIS_SIM",
          },
          addMinutes(sessionStart, 90),
        ),
      ).rejects.toMatchObject({ code: "HANDOVER_REQUIRED" });

      // Guard 2: Checkout dengan PENDING_DELIVERY ditolak
      await expect(
        checkoutSession(
          operatorActor,
          {
            bookingId: walkIn.bookingId,
            controllersVerified: true,
            controllersReturned: 2,
            paymentMethod: "QRIS_SIM",
          },
          addMinutes(sessionStart, 90),
        ),
      ).rejects.toMatchObject({ code: "PENDING_ORDERS_EXIST" });

      // Konfirmasi pesanan F&B -> stok turun 2 -> 1
      await confirmCustomerFnbOrder(operatorActor, pendingOrder.id);

      // Checkout dengan overtime 10m (over 5m grace -> 15m block) + denda 5.000 via QRIS_SIM
      const checkoutAt = addMinutes(sessionStart, 100); // endAt = +90m, jadi 10m overtime
      const res = await checkoutSession(
        operatorActor,
        {
          bookingId: walkIn.bookingId,
          controllersVerified: true,
          controllersReturned: 2,
          penaltyAmount: 5_000,
          penaltyReason: "Kabel putus",
          paymentMethod: "QRIS_SIM",
        },
        checkoutAt,
      );

      expect(res.grandTotal).toBeGreaterThan(15_000);

      // Tutup shift & verifikasi expectedCash (100k awal + 30k dari 3 counter sale cash = 130k), variance (-2k), nonCashTotal (>0)
      const closed = await closeShift(operatorActor, {
        shiftId: openedTestShiftId!,
        actualCash: 128_000,
        closingNote: "Test close",
      });
      expect(closed.summary.expectedCash).toBe(130_000);
      expect(closed.shift.variance).toBe(-2_000);
      expect(closed.summary.nonCashTotal).toBe(res.grandTotal);

      // Shift CLOSED tidak bisa ditutup ulang
      await expect(
        closeShift(operatorActor, {
          shiftId: openedTestShiftId!,
          actualCash: 130_000,
        }),
      ).rejects.toMatchObject({ code: "INVALID_TRANSITION" });
    },
    20_000,
  );
});
