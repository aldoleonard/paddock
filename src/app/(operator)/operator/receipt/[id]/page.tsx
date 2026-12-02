import { notFound } from "next/navigation";
import { ReceiptToolbar } from "@/components/operator/receipt-print-button";
import { requireRole } from "@/lib/auth";
import { DomainError } from "@/lib/errors";
import { formatRupiah } from "@/lib/money";
import { formatWibDateTime } from "@/lib/time";
import { getReceiptData } from "@/server/services/operator-session.service";

interface ReceiptPageProps {
  params: Promise<{ id: string }>;
}

export default async function OperatorReceiptPage({ params }: ReceiptPageProps) {
  await requireRole(["OPERATOR", "ADMIN"]);
  const { id } = await params;

  let receipt;
  try {
    receipt = await getReceiptData(id);
  } catch (err) {
    if (err instanceof DomainError && err.code === "NOT_FOUND") {
      notFound();
    }
    throw err;
  }

  return (
    <div className="mx-auto max-w-md space-y-4">
      <ReceiptToolbar />

      {/* Struk cetak thermal 58mm/80mm */}
      <div className="mx-auto w-full max-w-[320px] border border-[#232835] bg-[#FFFFFF] p-4 font-mono text-[11px] leading-relaxed text-[#090A0D] print:max-w-none print:border-0 print:p-0">
        <div className="border-b border-dashed border-[#090A0D] pb-2 text-center">
          <p className="text-sm font-bold uppercase tracking-wider">{receipt.lounge.name}</p>
          <p>{receipt.lounge.address}</p>
          <p>Telp: {receipt.lounge.phone}</p>
        </div>

        {receipt.kind === "SESSION" ? (
          <>
            <div className="border-b border-dashed border-[#090A0D] py-2 space-y-0.5">
              <div className="flex justify-between">
                <span>Kode Sesi</span>
                <span className="font-bold">{receipt.booking.code}</span>
              </div>
              <div className="flex justify-between">
                <span>Unit</span>
                <span>
                  {receipt.booking.unit.code} ({receipt.booking.unit.consoleType})
                </span>
              </div>
              <div className="flex justify-between">
                <span>Pelanggan</span>
                <span>{receipt.booking.user?.name ?? receipt.booking.walkInName ?? "Walk-In"}</span>
              </div>
              <div className="flex justify-between">
                <span>Waktu</span>
                <span>
                  {formatWibDateTime(receipt.booking.checkedOutAt ?? receipt.booking.endAt)}
                </span>
              </div>
            </div>

            <div className="border-b border-dashed border-[#090A0D] py-2 space-y-1">
              {receipt.booking.charges.map((c) => (
                <div key={c.id} className="flex justify-between gap-2">
                  <span className="truncate">{c.description}</span>
                  <span className="shrink-0 tabular-nums">
                    {c.minutesFromBalance > 0
                      ? `${c.minutesFromBalance}m`
                      : formatRupiah(c.amount)}
                  </span>
                </div>
              ))}
              {receipt.booking.fnbOrders.flatMap((o) =>
                o.items
                  .filter((it) => !it.voidedAt)
                  .map((it) => (
                    <div key={it.id} className="flex justify-between gap-2">
                      <span className="truncate">
                        {it.nameSnapshot} ×{it.quantity}
                      </span>
                      <span className="shrink-0 tabular-nums">{formatRupiah(it.subtotal)}</span>
                    </div>
                  )),
              )}
            </div>

            <div className="border-b border-dashed border-[#090A0D] py-2 space-y-1">
              <div className="flex justify-between text-xs font-bold">
                <span>TOTAL</span>
                <span className="tabular-nums">
                  {formatRupiah(receipt.booking.totalAmount ?? receipt.booking.baseAmount)}
                </span>
              </div>
              {receipt.booking.payments.map((p) => (
                <div key={p.id} className="space-y-0.5">
                  <div className="flex justify-between">
                    <span>Bayar ({p.method})</span>
                    <span className="tabular-nums">{formatRupiah(p.amount)}</span>
                  </div>
                  {p.cashTendered != null && (
                    <div className="flex justify-between text-[10px]">
                      <span>Tunai / Kembali</span>
                      <span className="tabular-nums">
                        {formatRupiah(p.cashTendered)} / {formatRupiah(p.changeAmount ?? 0)}
                      </span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        ) : (
          <>
            <div className="border-b border-dashed border-[#090A0D] py-2 space-y-0.5">
              <div className="flex justify-between">
                <span>Tipe</span>
                <span className="font-bold">COUNTER SALE</span>
              </div>
              <div className="flex justify-between">
                <span>Order</span>
                <span>{receipt.fnbOrder.payment?.orderId ?? receipt.fnbOrder.id.slice(-8)}</span>
              </div>
              <div className="flex justify-between">
                <span>Waktu</span>
                <span>{formatWibDateTime(receipt.fnbOrder.createdAt)}</span>
              </div>
            </div>

            <div className="border-b border-dashed border-[#090A0D] py-2 space-y-1">
              {receipt.fnbOrder.items.map((it) => (
                <div key={it.id} className="flex justify-between gap-2">
                  <span className="truncate">
                    {it.nameSnapshot} ×{it.quantity}
                  </span>
                  <span className="shrink-0 tabular-nums">{formatRupiah(it.subtotal)}</span>
                </div>
              ))}
            </div>

            <div className="border-b border-dashed border-[#090A0D] py-2 space-y-1">
              <div className="flex justify-between text-xs font-bold">
                <span>TOTAL</span>
                <span className="tabular-nums">{formatRupiah(receipt.fnbOrder.total)}</span>
              </div>
              {receipt.fnbOrder.payment && (
                <>
                  <div className="flex justify-between">
                    <span>Metode</span>
                    <span>{receipt.fnbOrder.payment.method}</span>
                  </div>
                  {receipt.fnbOrder.payment.cashTendered != null && (
                    <div className="flex justify-between text-[10px]">
                      <span>Tunai / Kembali</span>
                      <span className="tabular-nums">
                        {formatRupiah(receipt.fnbOrder.payment.cashTendered)} /{" "}
                        {formatRupiah(receipt.fnbOrder.payment.changeAmount ?? 0)}
                      </span>
                    </div>
                  )}
                </>
              )}
            </div>
          </>
        )}

        <p className="pt-2 text-center text-[10px]">Terima kasih sudah bermain di PadDock!</p>
      </div>
    </div>
  );
}
