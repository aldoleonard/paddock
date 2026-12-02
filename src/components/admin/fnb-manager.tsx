"use client";

import { Archive, PackagePlus, Pencil, Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatRupiah } from "@/lib/money";
import {
  adjustMenuItemStockAction,
  archiveMenuItemAction,
  upsertMenuItemAction,
} from "@/server/actions/admin-catalog.actions";

interface MenuItemDto {
  id: string;
  name: string;
  category: "FOOD" | "DRINK" | "ADDON";
  price: number;
  stock: number | null;
  isControllerAddon: boolean;
  isActive: boolean;
  sortOrder: number;
}

export function FnbManager({ items }: { items: MenuItemDto[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MenuItemDto | null>(null);
  const [stockItem, setStockItem] = useState<MenuItemDto | null>(null);
  const [delta, setDelta] = useState(10);
  const [stockNote, setStockNote] = useState("");

  const [form, setForm] = useState({
    name: "",
    category: "FOOD" as "FOOD" | "DRINK" | "ADDON",
    price: 15_000,
    stock: 20 as number | null,
    isControllerAddon: false,
    sortOrder: 0,
  });

  function openCreate() {
    setEditing(null);
    setForm({
      name: "",
      category: "FOOD",
      price: 15_000,
      stock: 20,
      isControllerAddon: false,
      sortOrder: items.length + 1,
    });
    setModalOpen(true);
  }

  function openEdit(item: MenuItemDto) {
    setEditing(item);
    setForm({
      name: item.name,
      category: item.category,
      price: item.price,
      stock: item.stock,
      isControllerAddon: item.isControllerAddon,
      sortOrder: item.sortOrder,
    });
    setModalOpen(true);
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await upsertMenuItemAction({
        id: editing?.id,
        ...form,
        stock: form.category === "ADDON" ? null : form.stock,
        isActive: true,
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(editing ? "Menu diperbarui." : "Item menu ditambahkan.");
      setModalOpen(false);
      router.refresh();
    });
  }

  function handleAdjustStock(e: React.FormEvent) {
    e.preventDefault();
    if (!stockItem) return;
    startTransition(async () => {
      const res = await adjustMenuItemStockAction({
        menuItemId: stockItem.id,
        delta,
        note: stockNote,
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(`Stok ${stockItem.name} diperbarui menjadi ${res.data.stock}.`);
      setStockItem(null);
      setStockNote("");
      router.refresh();
    });
  }

  function handleArchive(item: MenuItemDto) {
    if (!window.confirm(`Arsipkan menu "${item.name}"?`)) return;
    startTransition(async () => {
      const res = await archiveMenuItemAction({ menuItemId: item.id });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(`${item.name} diarsipkan.`);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold uppercase tracking-[-0.01em]">
            Manajemen Menu F&amp;B &amp; Add-On
          </h1>
          <p className="text-sm text-[#9CA3AF]">
            Kelola katalog makanan, minuman, tarif ekstra stik, dan penyesuaian stok.
          </p>
        </div>
        <Button type="button" onClick={openCreate}>
          <Plus className="h-4 w-4" />
          <span>Tambah Menu</span>
        </Button>
      </div>

      <div className="border border-[#262A36] bg-[#12141A] overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead className="bg-[#0E1015] border-b border-[#262A36]">
            <tr className="font-display text-[11px] font-bold uppercase tracking-[0.08em] text-[#9CA3AF]">
              <th className="h-10 px-3">Nama Item</th>
              <th className="h-10 px-3">Kategori</th>
              <th className="h-10 px-3 text-right">Harga Jual</th>
              <th className="h-10 px-3 text-right">Stok</th>
              <th className="h-10 px-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr
                key={item.id}
                className="border-b border-[#1F232E] last:border-b-0 hover:bg-[#191C24] text-[13px]"
              >
                <td className="px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-[#F3F4F6]">{item.name}</span>
                    {item.isControllerAddon && <Badge variant="in-session">STIK EKSTRA</Badge>}
                  </div>
                </td>
                <td className="px-3 py-2.5">
                  <Badge variant="neutral">{item.category}</Badge>
                </td>
                <td className="px-3 py-2.5 font-mono tabular-nums text-right text-[#F5B800] font-semibold">
                  {formatRupiah(item.price)}
                </td>
                <td className="px-3 py-2.5 font-mono tabular-nums text-right">
                  {item.stock === null ? (
                    <span className="text-xs text-[#9CA3AF]">Tidak dilacak</span>
                  ) : item.stock === 0 ? (
                    <Badge variant="critical">HABIS (0)</Badge>
                  ) : item.stock <= 5 ? (
                    <Badge variant="warning">MENIPIS ({item.stock})</Badge>
                  ) : (
                    <span>{item.stock}</span>
                  )}
                </td>
                <td className="px-3 py-2.5 text-right">
                  <div className="inline-flex items-center gap-1.5">
                    {item.stock !== null && (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setStockItem(item);
                          setDelta(10);
                          setStockNote("");
                        }}
                      >
                        <PackagePlus className="h-3.5 w-3.5" />
                        <span>Stok</span>
                      </Button>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => openEdit(item)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    {!item.isControllerAddon && (
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        disabled={isPending}
                        onClick={() => handleArchive(item)}
                      >
                        <Archive className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Create / Edit Menu Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-[#090A0D]/80" onClick={() => setModalOpen(false)} />
          <div className="relative z-10 w-full max-w-md bg-[#191C24] border border-[#3A4052] border-t-2 border-t-[#F5B800]">
            <div className="px-5 py-4 bg-[#12141A] border-b border-[#262A36] flex items-center justify-between">
              <h2 className="font-display text-base font-bold uppercase">
                {editing ? "Edit Menu F&B" : "Tambah Menu Baru"}
              </h2>
              <Button variant="ghost" size="icon" onClick={() => setModalOpen(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-3.5">
              <div>
                <Label htmlFor="m-name">Nama Item</Label>
                <Input
                  id="m-name"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="m-cat">Kategori</Label>
                  <select
                    id="m-cat"
                    value={form.category}
                    onChange={(e) => {
                      const cat = e.target.value as "FOOD" | "DRINK" | "ADDON";
                      setForm({
                        ...form,
                        category: cat,
                        stock: cat === "ADDON" ? null : (form.stock ?? 10),
                      });
                    }}
                    className="w-full h-10 px-3 rounded-none bg-[#0E1015] border border-[#262A36] text-sm text-[#F3F4F6]"
                  >
                    <option value="FOOD">Makanan (FOOD)</option>
                    <option value="DRINK">Minuman (DRINK)</option>
                    <option value="ADDON">Add-On (ADDON)</option>
                  </select>
                </div>
                <div>
                  <Label htmlFor="m-price">Harga Jual (Rp)</Label>
                  <Input
                    id="m-price"
                    type="number"
                    min={0}
                    step={500}
                    className="font-mono tabular-nums"
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: Number(e.target.value) })}
                  />
                </div>
              </div>
              {form.category !== "ADDON" && (
                <div>
                  <Label htmlFor="m-stock">Stok Awal</Label>
                  <Input
                    id="m-stock"
                    type="number"
                    min={0}
                    className="font-mono tabular-nums"
                    value={form.stock ?? 0}
                    onChange={(e) => setForm({ ...form, stock: Number(e.target.value) })}
                  />
                </div>
              )}
              <div className="pt-3 border-t border-[#262A36] flex justify-end gap-2">
                <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
                  Batal
                </Button>
                <Button type="submit" disabled={isPending}>
                  Simpan Menu
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Stock Adjustment Modal */}
      {stockItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-[#090A0D]/80" onClick={() => setStockItem(null)} />
          <div className="relative z-10 w-full max-w-md bg-[#191C24] border border-[#3A4052] border-t-2 border-t-[#F5B800]">
            <div className="px-5 py-4 bg-[#12141A] border-b border-[#262A36] flex items-center justify-between">
              <h2 className="font-display text-base font-bold uppercase">
                Penyesuaian Stok: {stockItem.name}
              </h2>
              <Button variant="ghost" size="icon" onClick={() => setStockItem(null)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <form onSubmit={handleAdjustStock} className="p-5 space-y-3.5">
              <div className="bg-[#0E1015] border border-[#262A36] px-3 py-2 flex items-center justify-between text-xs">
                <span className="text-[#9CA3AF]">Stok Saat Ini</span>
                <span className="font-mono tabular-nums font-bold text-[#F3F4F6]">
                  {stockItem.stock}
                </span>
              </div>
              <div>
                <Label htmlFor="adj-delta">Perubahan (+ restock, − koreksi)</Label>
                <Input
                  id="adj-delta"
                  type="number"
                  required
                  className="font-mono tabular-nums"
                  value={delta}
                  onChange={(e) => setDelta(Number(e.target.value))}
                />
              </div>
              <div>
                <Label htmlFor="adj-note">Catatan Audit (wajib)</Label>
                <Input
                  id="adj-note"
                  required
                  placeholder="Restock mingguan / koreksi opname"
                  value={stockNote}
                  onChange={(e) => setStockNote(e.target.value)}
                />
              </div>
              <div className="pt-3 border-t border-[#262A36] flex justify-end gap-2">
                <Button type="button" variant="secondary" onClick={() => setStockItem(null)}>
                  Batal
                </Button>
                <Button type="submit" disabled={isPending}>
                  Simpan Stok
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
