import type { Prisma } from "@prisma/client";
import type { Actor } from "@/lib/auth";
import { DomainError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { getActiveShift, requireOpenShift } from "@/server/services/shift.service";

export interface FnbCartItemInput {
  menuItemId: string;
  quantity: number;
}

function consolidateItems(items: FnbCartItemInput[]): FnbCartItemInput[] {
  const map = new Map<string, number>();
  for (const item of items) {
    if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
      throw new DomainError("VALIDATION_ERROR", "Jumlah item F&B harus minimal 1.");
    }
    map.set(item.menuItemId, (map.get(item.menuItemId) ?? 0) + item.quantity);
  }
  return Array.from(map.entries()).map(([menuItemId, quantity]) => ({ menuItemId, quantity }));
}

async function decrementStockAtomic(
  tx: Prisma.TransactionClient,
  menuItem: { id: string; name: string; stock: number | null },
  qty: number,
) {
  if (menuItem.stock === null) return; // Unlimited stock
  const updated = await tx.menuItem.updateMany({
    where: { id: menuItem.id, stock: { gte: qty } },
    data: { stock: { decrement: qty } },
  });
  if (updated.count === 0) {
    throw new DomainError("INSUFFICIENT_STOCK", `Stok ${menuItem.name} tidak mencukupi.`);
  }
}

export async function listActiveFnbMenu() {
  return prisma.menuItem.findMany({
    where: { isActive: true, isControllerAddon: false },
    orderBy: [{ category: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      category: true,
      price: true,
      stock: true,
    },
  });
}

/**
 * Customer memesan F&B mandiri pada sesi ACTIVE miliknya.
 * Stok BELUM dipotong sampai Operator mengonfirmasi pengantaran (PENDING_DELIVERY -> DELIVERED).
 */
export async function createCustomerSelfFnbOrder(
  actor: Actor,
  params: { bookingId: string; items: FnbCartItemInput[]; note?: string },
) {
  const items = consolidateItems(params.items);
  if (items.length === 0) {
    throw new DomainError("VALIDATION_ERROR", "Pilih minimal 1 item menu.");
  }

  return prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({
      where: { id: params.bookingId },
      select: { id: true, userId: true, status: true },
    });

    if (!booking || booking.userId !== actor.id) {
      throw new DomainError("NOT_FOUND", "Sesi booking tidak ditemukan.");
    }
    if (booking.status !== "ACTIVE") {
      throw new DomainError(
        "INVALID_TRANSITION",
        "Pemesanan F&B mandiri hanya tersedia saat sesi sedang aktif bermain.",
      );
    }

    const menuRows = await tx.menuItem.findMany({
      where: {
        id: { in: items.map((i) => i.menuItemId) },
        isActive: true,
        isControllerAddon: false,
      },
    });
    const menuMap = new Map(menuRows.map((m) => [m.id, m]));

    let total = 0;
    const itemCreates = items.map((i) => {
      const m = menuMap.get(i.menuItemId);
      if (!m) throw new DomainError("NOT_FOUND", "Item menu tidak tersedia.");
      if (m.stock !== null && m.stock < i.quantity) {
        throw new DomainError("INSUFFICIENT_STOCK", `Stok ${m.name} tersisa ${m.stock}.`);
      }
      const subtotal = m.price * i.quantity;
      total += subtotal;
      return {
        menuItemId: m.id,
        nameSnapshot: m.name,
        unitPriceSnapshot: m.price,
        quantity: i.quantity,
        subtotal,
      };
    });

    return tx.fnbOrder.create({
      data: {
        type: "SESSION_TAB",
        source: "CUSTOMER",
        status: "PENDING_DELIVERY",
        bookingId: booking.id,
        total,
        note: params.note?.trim() || null,
        createdById: actor.id,
        items: { create: itemCreates },
      },
      include: { items: true },
    });
  });
}

/**
 * Operator menambah Open-Tab F&B langsung ke sesi ACTIVE (stok dipotong atomik & langsung DELIVERED).
 */
export async function addOperatorSessionFnbOrder(
  actor: Actor,
  params: { bookingId: string; items: FnbCartItemInput[]; note?: string },
) {
  const items = consolidateItems(params.items);
  if (items.length === 0) {
    throw new DomainError("VALIDATION_ERROR", "Pilih minimal 1 item menu.");
  }

  return prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({
      where: { id: params.bookingId },
      select: { id: true, status: true },
    });
    if (!booking) throw new DomainError("NOT_FOUND", "Sesi booking tidak ditemukan.");
    if (booking.status !== "ACTIVE") {
      throw new DomainError("INVALID_TRANSITION", "Open-Tab F&B hanya untuk sesi ACTIVE.");
    }

    const activeShift = await getActiveShift(tx);
    const menuRows = await tx.menuItem.findMany({
      where: {
        id: { in: items.map((i) => i.menuItemId) },
        isActive: true,
        isControllerAddon: false,
      },
    });
    const menuMap = new Map(menuRows.map((m) => [m.id, m]));

    let total = 0;
    const itemCreates = [];
    for (const i of items) {
      const m = menuMap.get(i.menuItemId);
      if (!m) throw new DomainError("NOT_FOUND", "Item menu tidak tersedia.");
      await decrementStockAtomic(tx, m, i.quantity);
      const subtotal = m.price * i.quantity;
      total += subtotal;
      itemCreates.push({
        menuItemId: m.id,
        nameSnapshot: m.name,
        unitPriceSnapshot: m.price,
        quantity: i.quantity,
        subtotal,
      });
    }

    return tx.fnbOrder.create({
      data: {
        type: "SESSION_TAB",
        source: "OPERATOR",
        status: "DELIVERED",
        bookingId: booking.id,
        shiftId: activeShift?.id ?? null,
        total,
        note: params.note?.trim() || null,
        createdById: actor.id,
        deliveredById: actor.id,
        deliveredAt: new Date(),
        items: { create: itemCreates },
      },
      include: { items: true },
    });
  });
}

/**
 * Operator mengonfirmasi pesanan F&B mandiri pelanggan (PENDING_DELIVERY -> DELIVERED) + potong stok atomik.
 */
export async function confirmCustomerFnbOrder(actor: Actor, orderId: string) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "FnbOrder" WHERE id = ${orderId} FOR UPDATE`;

    const order = await tx.fnbOrder.findUnique({
      where: { id: orderId },
      include: {
        booking: { select: { status: true } },
        items: { include: { menuItem: { select: { id: true, name: true, stock: true } } } },
      },
    });

    if (!order) throw new DomainError("NOT_FOUND", "Pesanan F&B tidak ditemukan.");
    if (order.status !== "PENDING_DELIVERY") {
      throw new DomainError("INVALID_TRANSITION", "Pesanan F&B ini sudah diproses.");
    }
    if (order.booking && order.booking.status !== "ACTIVE") {
      throw new DomainError("INVALID_TRANSITION", "Sesi terkait tidak lagi aktif.");
    }

    for (const item of order.items) {
      await decrementStockAtomic(tx, item.menuItem, item.quantity);
    }

    const activeShift = await getActiveShift(tx);
    return tx.fnbOrder.update({
      where: { id: order.id },
      data: {
        status: "DELIVERED",
        deliveredById: actor.id,
        deliveredAt: new Date(),
        shiftId: activeShift?.id ?? null,
      },
    });
  });
}

export async function cancelPendingFnbOrder(actor: Actor, orderId: string, reason?: string) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.fnbOrder.findUnique({ where: { id: orderId } });
    if (!order) throw new DomainError("NOT_FOUND", "Pesanan F&B tidak ditemukan.");
    if (order.status !== "PENDING_DELIVERY") {
      throw new DomainError(
        "INVALID_TRANSITION",
        "Hanya pesanan berstatus menunggu pengantaran yang bisa dibatalkan.",
      );
    }

    return tx.fnbOrder.update({
      where: { id: order.id },
      data: {
        status: "CANCELLED",
        cancelReason: reason?.trim() || `Dibatalkan oleh ${actor.name}`,
        cancelledAt: new Date(),
      },
    });
  });
}

export async function voidFnbOrderItem(actor: Actor, orderItemId: string, reason: string) {
  if (!reason.trim()) {
    throw new DomainError("VALIDATION_ERROR", "Alasan void item wajib diisi.");
  }

  return prisma.$transaction(async (tx) => {
    const item = await tx.fnbOrderItem.findUnique({
      where: { id: orderItemId },
      include: {
        menuItem: { select: { id: true, stock: true } },
        order: { include: { booking: { select: { status: true } } } },
      },
    });
    if (!item) throw new DomainError("NOT_FOUND", "Item pesanan tidak ditemukan.");
    if (item.voidedAt) {
      throw new DomainError("INVALID_TRANSITION", "Item ini sudah di-void sebelumnya.");
    }
    if (item.order.booking && item.order.booking.status !== "ACTIVE") {
      throw new DomainError("INVALID_TRANSITION", "Void hanya diizinkan pada sesi ACTIVE.");
    }

    await tx.fnbOrderItem.update({
      where: { id: item.id },
      data: {
        voidedAt: new Date(),
        voidReason: reason.trim(),
        voidedById: actor.id,
      },
    });

    await tx.fnbOrder.update({
      where: { id: item.orderId },
      data: { total: { decrement: item.subtotal } },
    });

    if (item.order.status === "DELIVERED" && item.menuItem.stock !== null) {
      await tx.menuItem.update({
        where: { id: item.menuItem.id },
        data: { stock: { increment: item.quantity } },
      });
    }

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "FNB_ITEM_VOIDED",
        entityType: "FnbOrderItem",
        entityId: item.id,
        after: { reason: reason.trim(), subtotal: item.subtotal, quantity: item.quantity },
      },
    });

    return { voidedSubtotal: item.subtotal };
  });
}

/**
 * Quick Counter Sale (pembelian F&B langsung di meja kasir tanpa sesi main).
 * Wajib memiliki CashierShift OPEN + stok atomik + langsung cetak struk.
 */
export async function createQuickCounterSale(
  actor: Actor,
  params: {
    items: FnbCartItemInput[];
    method: "CASH" | "QRIS_SIM";
    cashTendered?: number;
    note?: string;
  },
) {
  const items = consolidateItems(params.items);
  if (items.length === 0) {
    throw new DomainError("VALIDATION_ERROR", "Pilih minimal 1 item menu.");
  }

  return prisma.$transaction(async (tx) => {
    const shift = await requireOpenShift(tx);

    const menuRows = await tx.menuItem.findMany({
      where: {
        id: { in: items.map((i) => i.menuItemId) },
        isActive: true,
        isControllerAddon: false,
      },
    });
    const menuMap = new Map(menuRows.map((m) => [m.id, m]));

    let total = 0;
    const itemCreates = [];
    for (const i of items) {
      const m = menuMap.get(i.menuItemId);
      if (!m) throw new DomainError("NOT_FOUND", "Item menu tidak tersedia.");
      await decrementStockAtomic(tx, m, i.quantity);
      const subtotal = m.price * i.quantity;
      total += subtotal;
      itemCreates.push({
        menuItemId: m.id,
        nameSnapshot: m.name,
        unitPriceSnapshot: m.price,
        quantity: i.quantity,
        subtotal,
      });
    }

    let cashTendered: number | null = null;
    let changeAmount: number | null = null;
    if (params.method === "CASH") {
      if (params.cashTendered === undefined || params.cashTendered < total) {
        throw new DomainError(
          "VALIDATION_ERROR",
          "Uang tunai yang diterima kurang dari total tagihan.",
        );
      }
      cashTendered = params.cashTendered;
      changeAmount = params.cashTendered - total;
    }

    const now = new Date();
    const order = await tx.fnbOrder.create({
      data: {
        type: "COUNTER_SALE",
        source: "OPERATOR",
        status: "DELIVERED",
        shiftId: shift.id,
        total,
        note: params.note?.trim() || null,
        createdById: actor.id,
        deliveredById: actor.id,
        deliveredAt: now,
        items: { create: itemCreates },
      },
      include: { items: true },
    });

    const orderId = `CTR-${order.id.slice(-8)}-${Date.now().toString(36)}`.slice(0, 50);
    const payment = await tx.payment.create({
      data: {
        orderId,
        purpose: "COUNTER_SALE",
        method: params.method,
        status: "SETTLED",
        amount: total,
        cashTendered,
        changeAmount,
        fnbOrderId: order.id,
        shiftId: shift.id,
        settledAt: now,
        createdById: actor.id,
      },
    });

    return { order, payment };
  });
}
