"use client";

import { Plus, UtensilsCrossed } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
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
  menuItems,
}: {
  bookingId: string;
  menuItems: MenuItemOption[];
}) {
  const router = useRouter();
  const [cart, setCart] = useState<Record<string, number>>({});
  const [note, setNote] = useState("");
  const [isPending, startTransition] = useTransition();

  const total = Object.entries(cart).reduce((sum, [id, qty]) => {
    const item = menuItems.find((m) => m.id === id);
    return sum + (item ? item.price * qty : 0);
  }, 0);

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
      toast.success("Pesanan F&B terkirim ke kasir! Akan segera diantar ke unitmu.");
      setCart({});
      setNote("");
      router.refresh();
    });
  }

  if (menuItems.length === 0) return null;

  return (
    <Card className="border-l-4 border-l-[#F5B800]">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base uppercase">
          <UtensilsCrossed className="h-4 w-4 text-[#F5B800]" />
          Pesan Makanan &amp; Minuman ke Unit
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        <p className="text-[#9CA3AF]">
          Pesanan masuk ke tagihan sesi (Open-Tab) dan dibayar saat checkout.
        </p>

        <div className="grid gap-2 sm:grid-cols-2">
          {menuItems.map((m) => {
            const qty = cart[m.id] ?? 0;
            const out = m.stock !== null && m.stock <= 0;
            return (
              <div
                key={m.id}
                className="flex items-center justify-between border border-[#232835] bg-[#12141A] p-2.5"
              >
                <div>
                  <p className="font-semibold text-[#F4F6FA]">{m.name}</p>
                  <p className="font-mono text-[11px] text-[#9CA3AF] tabular-nums">
                    {formatRupiah(m.price)}
                    {out ? " · Habis" : m.stock !== null ? ` · Sisa ${m.stock}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={qty <= 0}
                    onClick={() =>
                      setCart((c) => ({ ...c, [m.id]: Math.max(0, (c[m.id] ?? 0) - 1) }))
                    }
                    className="h-7 w-7 border border-[#232835] bg-[#0B0C10] disabled:opacity-40"
                  >
                    -
                  </button>
                  <span className="w-5 text-center font-mono">{qty}</span>
                  <button
                    type="button"
                    disabled={out || (m.stock !== null && qty >= m.stock)}
                    onClick={() => setCart((c) => ({ ...c, [m.id]: (c[m.id] ?? 0) + 1 }))}
                    className="h-7 w-7 border border-[#232835] bg-[#0B0C10] disabled:opacity-40"
                  >
                    <Plus className="mx-auto h-3 w-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <Input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Catatan pesanan (misal: Es teh kurang gula)"
          className="h-9 text-xs"
        />

        <Button
          type="button"
          variant="primary"
          size="sm"
          disabled={total === 0 || isPending}
          onClick={handleSubmit}
        >
          {isPending ? "Mengirim..." : `Kirim Pesanan (${formatRupiah(total)})`}
        </Button>
      </CardContent>
    </Card>
  );
}
