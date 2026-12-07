"use client";

import { Minus, Plus, UtensilsCrossed } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatEnumLabel } from "@/lib/labels";
import { formatRupiah } from "@/lib/money";
import { createCustomerFnbOrderAction } from "@/server/actions/fnb.actions";

interface MenuItemOption {
  id: string;
  name: string;
  category: string;
  price: number;
  stock: number | null;
}

export function CustomerFnbOrder({
  bookingId,
  unitCode,
  menuItems,
}: {
  bookingId: string;
  unitCode?: string;
  menuItems: MenuItemOption[];
}) {
  const router = useRouter();
  const [category, setCategory] = useState<string>("ALL");
  const [cart, setCart] = useState<Record<string, number>>({});
  const [note, setNote] = useState("");
  const [isPending, startTransition] = useTransition();

  const categories = useMemo(
    () => Array.from(new Set(menuItems.map((m) => m.category))),
    [menuItems],
  );

  const visibleItems = useMemo(
    () => (category === "ALL" ? menuItems : menuItems.filter((m) => m.category === category)),
    [menuItems, category],
  );

  const { total, totalQty } = useMemo(() => {
    let sum = 0;
    let qtySum = 0;
    for (const [id, qty] of Object.entries(cart)) {
      if (qty <= 0) continue;
      const item = menuItems.find((m) => m.id === id);
      if (item) {
        sum += item.price * qty;
        qtySum += qty;
      }
    }
    return { total: sum, totalQty: qtySum };
  }, [cart, menuItems]);

  function handleSubmit() {
    const items = Object.entries(cart)
      .filter(([, q]) => q > 0)
      .map(([menuItemId, quantity]) => ({ menuItemId, quantity }));
    if (items.length === 0) return;

    startTransition(async () => {
      const res = await createCustomerFnbOrderAction({
        bookingId,
        items,
        note: note.trim() || undefined,
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success("Pesanan F&B terkirim ke kasir dan akan segera diantar ke unitmu.");
      setCart({});
      setNote("");
      router.refresh();
    });
  }

  if (menuItems.length === 0) return null;

  return (
    <section id="fnb" className="border border-[#262A36] bg-[#12141A] scroll-mt-24">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-[#262A36]">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <UtensilsCrossed className="h-4 w-4 text-[#F5B800]" aria-hidden="true" />
            <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
              Pesan Makanan &amp; Minuman {unitCode ? `ke ${unitCode}` : "ke Unit"}
            </h2>
          </div>
          <p className="text-xs text-[#9CA3AF]">
            Masuk ke tagihan sesi (Open-Tab) dan dibayar saat checkout.
          </p>
        </div>

        {categories.length > 1 && (
          <div
            className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-1.5 w-full sm:w-auto"
            role="group"
            aria-label="Kategori menu"
          >
            <button
              type="button"
              onClick={() => setCategory("ALL")}
              className={`h-9 px-3.5 text-center font-display text-xs font-bold uppercase tracking-[0.06em] border transition-colors cursor-pointer whitespace-nowrap ${
                category === "ALL"
                  ? "border-[#F5B800] bg-[#F5B800]/15 text-[#F5B800]"
                  : "border-[#262A36] bg-[#0E1015] text-[#9CA3AF] hover:bg-[#191C24] hover:border-[#3A4052] hover:text-[#F3F4F6]"
              }`}
            >
              Semua
            </button>
            {categories.map((cat) => {
              const label =
                cat === "FOOD"
                  ? "Makanan"
                  : cat === "DRINK"
                    ? "Minuman"
                    : cat === "SNACK"
                      ? "Camilan"
                      : formatEnumLabel(cat);
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`h-9 px-3.5 text-center font-display text-xs font-bold uppercase tracking-[0.06em] border transition-colors cursor-pointer whitespace-nowrap ${
                    category === cat
                      ? "border-[#F5B800] bg-[#F5B800]/15 text-[#F5B800]"
                      : "border-[#262A36] bg-[#0E1015] text-[#9CA3AF] hover:bg-[#191C24] hover:border-[#3A4052] hover:text-[#F3F4F6]"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Daftar Menu Recessed Tiles (0 nested cards) */}
      <div className="p-5 sm:p-6">
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {visibleItems.map((m) => {
            const qty = cart[m.id] ?? 0;
            const out = m.stock !== null && m.stock <= 0;
            return (
              <div
                key={m.id}
                className={`flex items-center justify-between gap-3 px-4 py-3 transition-colors ${
                  qty > 0
                    ? "bg-[#191C24] border-l-2 border-[#F5B800]"
                    : out
                      ? "bg-[#0E1015] opacity-60"
                      : "bg-[#0E1015]"
                }`}
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#F3F4F6] truncate">{m.name}</p>
                  <div className="mt-0.5 flex items-center gap-2 text-xs">
                    <span className="font-mono text-[#F5B800] font-semibold tabular-nums">
                      {formatRupiah(m.price)}
                    </span>
                    <span className={out ? "text-[#F43F5E]" : "text-[#9CA3AF]"}>
                      {out ? "Habis" : m.stock !== null ? `Stok ${m.stock}` : "Tersedia"}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    aria-label={`Kurangi ${m.name}`}
                    disabled={qty <= 0}
                    onClick={() =>
                      setCart((c) => ({ ...c, [m.id]: Math.max(0, (c[m.id] ?? 0) - 1) }))
                    }
                    className="h-8 w-8 border border-[#262A36] bg-[#12141A] hover:border-[#F5B800] text-[#F3F4F6] flex items-center justify-center disabled:opacity-35 disabled:hover:border-[#262A36] transition-colors cursor-pointer"
                  >
                    <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <span className="w-6 text-center font-mono text-xs font-bold text-[#F3F4F6] tabular-nums">
                    {qty}
                  </span>
                  <button
                    type="button"
                    aria-label={`Tambah ${m.name}`}
                    disabled={out || (m.stock !== null && qty >= m.stock)}
                    onClick={() => setCart((c) => ({ ...c, [m.id]: (c[m.id] ?? 0) + 1 }))}
                    className="h-8 w-8 border border-[#262A36] bg-[#12141A] hover:border-[#F5B800] text-[#F3F4F6] flex items-center justify-center disabled:opacity-35 disabled:hover:border-[#262A36] transition-colors cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Footer Bar Full-Width: Catatan + Tombol Kirim Pesanan (menyatu tanpa nested card) */}
      <div className="px-5 sm:px-6 py-4 border-t border-[#1F232E] flex flex-col sm:flex-row sm:items-center gap-3">
        <Input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Catatan pesanan (misal: Es teh kurang gula)"
          className="h-10 w-full sm:flex-1 text-xs"
        />
        <Button
          type="button"
          variant="primary"
          size="default"
          disabled={totalQty === 0 || isPending}
          onClick={handleSubmit}
          className="w-full sm:w-auto shrink-0"
        >
          {isPending
            ? "Mengirim..."
            : totalQty > 0
              ? `Kirim ${totalQty} Item (${formatRupiah(total)})`
              : "Pilih Menu Dulu"}
        </Button>
      </div>
    </section>
  );
}
