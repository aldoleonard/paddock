"use client";

import {
  AlertTriangle,
  Archive,
  ArrowRight,
  Minus,
  PackagePlus,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { AnimatedOverlay } from "@/components/ui/animated-overlay";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PaginationBar } from "@/components/ui/pagination-bar";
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

type FnbFilter = "ALL" | "FOOD" | "DRINK" | "ADDON" | "LOW_STOCK" | "ARCHIVED";

const PAGE_SIZE = 12;

function categoryLabel(category: MenuItemDto["category"]): string {
  if (category === "FOOD") return "Makanan";
  if (category === "DRINK") return "Minuman";
  return "Add-On";
}

export function FnbManager({ items }: { items: MenuItemDto[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FnbFilter>("ALL");
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MenuItemDto | null>(null);
  const [stockItem, setStockItem] = useState<MenuItemDto | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<MenuItemDto | null>(null);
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

  const counts = useMemo(() => {
    let active = 0;
    let food = 0;
    let drink = 0;
    let addon = 0;
    let lowStock = 0;
    let archived = 0;
    for (const it of items) {
      if (!it.isActive) {
        archived++;
        continue;
      }
      active++;
      if (it.category === "FOOD") food++;
      else if (it.category === "DRINK") drink++;
      else addon++;
      if (it.stock !== null && it.stock <= 5) lowStock++;
    }
    return { active, food, drink, addon, lowStock, archived };
  }, [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((it) => {
      if (filter === "ARCHIVED") {
        if (it.isActive) return false;
      } else {
        if (!it.isActive) return false;
        if (filter === "FOOD" && it.category !== "FOOD") return false;
        if (filter === "DRINK" && it.category !== "DRINK") return false;
        if (filter === "ADDON" && it.category !== "ADDON") return false;
        if (filter === "LOW_STOCK" && (it.stock === null || it.stock > 5)) return false;
      }
      if (!q) return true;
      return (
        it.name.toLowerCase().includes(q) || categoryLabel(it.category).toLowerCase().includes(q)
      );
    });
  }, [items, filter, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = useMemo(
    () => filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filtered, safePage],
  );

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
        isActive: editing ? editing.isActive : true,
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

  function executeArchive() {
    if (!archiveTarget) return;
    startTransition(async () => {
      const res = await archiveMenuItemAction({ menuItemId: archiveTarget.id });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(`${archiveTarget.name} diarsipkan.`);
      setArchiveTarget(null);
      router.refresh();
    });
  }

  function handleRestore(item: MenuItemDto) {
    startTransition(async () => {
      const res = await upsertMenuItemAction({
        id: item.id,
        name: item.name,
        category: item.category,
        price: item.price,
        stock: item.category === "ADDON" ? null : item.stock,
        isControllerAddon: item.isControllerAddon,
        sortOrder: item.sortOrder,
        isActive: true,
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(`${item.name} dipulihkan ke katalog aktif.`);
      router.refresh();
    });
  }

  const lowStockItems = useMemo(
    () => items.filter((i) => i.isActive && i.stock !== null && i.stock <= 5),
    [items],
  );

  const groupedSections = useMemo(() => {
    const groups: Array<{ key: "FOOD" | "DRINK" | "ADDON"; label: string; rows: MenuItemDto[] }> = [
      { key: "FOOD", label: "Makanan", rows: paginated.filter((i) => i.category === "FOOD") },
      { key: "DRINK", label: "Minuman", rows: paginated.filter((i) => i.category === "DRINK") },
      {
        key: "ADDON",
        label: "Add-On & Stik",
        rows: paginated.filter((i) => i.category === "ADDON"),
      },
    ];
    return groups.filter((g) => g.rows.length > 0);
  }, [paginated]);

  const hasActiveFilter = filter !== "ALL" || query.trim().length > 0;

  return (
    <div className="space-y-6">
      {/* Header (Seragam PadDock, 0 dot dividers, 0 garis bawah berlebih) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-[-0.01em] text-[#F3F4F6]">
            Menu F&amp;B &amp; Add-On
          </h1>
          <p className="text-sm text-[#9CA3AF]">
            Kelola katalog makanan, minuman, add-on stik ekstra, dan pantau stok POS kasir.
          </p>
        </div>
        <Button
          type="button"
          variant="primary"
          size="default"
          className="w-full sm:w-auto shrink-0"
          onClick={openCreate}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Tambah Menu</span>
        </Button>
      </div>

      {/* Peringatan Stok Menipis — Full-width rapi di mobile portrait */}
      {lowStockItems.length > 0 && (
        <section className="border border-[#F43F5E]/50 bg-[#12141A] px-4 sm:px-5 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-2.5 min-w-0">
            <AlertTriangle
              className="h-4 w-4 text-[#F43F5E] shrink-0 mt-0.5 sm:mt-0"
              aria-hidden="true"
            />
            <div className="min-w-0 space-y-0.5">
              <h2 className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                Perlu Restock ({lowStockItems.length} Item)
              </h2>
              <p className="text-xs text-[#9CA3AF]">
                Stok menipis (maks. 5 porsi). Pilih item untuk langsung menambah stok.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2 w-full lg:w-auto shrink-0">
            {lowStockItems.slice(0, 4).map((item) => (
              <Button
                key={item.id}
                type="button"
                size="sm"
                variant="secondary"
                className="w-full sm:w-auto justify-between sm:justify-center"
                onClick={() => {
                  setStockItem(item);
                  setDelta(10);
                  setStockNote("");
                }}
              >
                <span className="truncate">{item.name}</span>
                <span className="font-mono text-[#F87171] tabular-nums shrink-0">
                  ({item.stock})
                </span>
              </Button>
            ))}
          </div>
        </section>
      )}

      {/* Toolbar Card Pembungkus Searchbar + Filter Tab (Identik 1:1 dengan Katalog Game) */}
      <div className="bg-[#12141A] border border-[#262A36] p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="relative flex-1 xl:max-w-sm">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9CA3AF]"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Cari nama menu..."
            aria-label="Cari nama menu"
            className="w-full h-10 bg-[#0E1015] border border-[#262A36] pl-9 pr-10 text-sm text-[#F3F4F6] placeholder:text-[#9CA3AF] focus-visible:outline-none focus-visible:border-[#F5B800]"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setPage(1);
              }}
              aria-label="Hapus pencarian"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 h-7 w-7 flex items-center justify-center text-[#9CA3AF] hover:bg-[#191C24] hover:text-[#F5B800] transition-colors cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div
          className="grid grid-cols-2 sm:flex gap-1.5 w-full xl:w-auto"
          role="group"
          aria-label="Filter kategori menu"
        >
          {(
            [
              { id: "ALL", label: `Semua (${counts.active})` },
              { id: "FOOD", label: `Makanan (${counts.food})` },
              { id: "DRINK", label: `Minuman (${counts.drink})` },
              { id: "ADDON", label: `Add-On (${counts.addon})` },
              { id: "LOW_STOCK", label: `Menipis (${counts.lowStock})` },
              { id: "ARCHIVED", label: `Arsip (${counts.archived})` },
            ] as const
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setFilter(tab.id);
                  setPage(1);
                }}
                className={`sm:flex-1 xl:flex-none h-9 px-2.5 xl:px-3.5 border text-center font-display text-xs font-bold uppercase tracking-[0.05em] transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? "border-[#F5B800] bg-[#F5B800]/15 text-[#F5B800]"
                    : "border-[#262A36] bg-[#0E1015] text-[#9CA3AF] hover:bg-[#191C24] hover:border-[#3A4052] hover:text-[#F3F4F6]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Grouped POS Menu Board (Full-width footer divider, 0 Nested Cards) */}
      {groupedSections.length === 0 ? (
        <div className="bg-[#12141A] border border-[#262A36] px-6 py-12 text-center space-y-2.5">
          <div className="mx-auto h-10 w-10 border border-[#262A36] bg-[#0E1015] flex items-center justify-center">
            <UtensilsCrossed className="h-4 w-4 text-[#9CA3AF]" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
              {filter === "ARCHIVED" && !query.trim()
                ? "Belum Ada Menu Diarsipkan"
                : hasActiveFilter
                  ? "Menu Tidak Ditemukan"
                  : "Belum Ada Menu F&B"}
            </h2>
            <p className="mx-auto max-w-sm text-xs text-[#9CA3AF] leading-relaxed">
              {filter === "ARCHIVED" && !query.trim()
                ? "Item yang diarsipkan akan tampil di sini dan dapat dipulihkan kapan saja."
                : hasActiveFilter
                  ? "Tidak ada menu yang cocok dengan filter atau kata kunci pencarian."
                  : "Tambahkan menu makanan, minuman, atau add-on stik untuk mulai berjualan."}
            </p>
          </div>
          {(query.trim() || (filter !== "ALL" && filter !== "ARCHIVED")) && (
            <div className="pt-1.5">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setQuery("");
                  setFilter("ALL");
                  setPage(1);
                }}
              >
                Reset Filter
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {groupedSections.map((group) => (
            <section key={group.key} className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xs sm:text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                  {group.label}
                </h2>
                <span className="font-mono text-xs text-[#9CA3AF] tabular-nums">
                  {group.rows.length} item
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {group.rows.map((item) => {
                  const isOut = item.isActive && item.stock === 0;
                  const isLow = item.isActive && item.stock !== null && item.stock > 0 && item.stock <= 5;
                  const stockPct =
                    item.stock !== null ? Math.min(100, Math.round((item.stock / 25) * 100)) : 0;

                  return (
                    <article
                      key={item.id}
                      className={`bg-[#12141A] border flex flex-col justify-between transition-colors ${
                        !item.isActive
                          ? "border-[#262A36] opacity-75"
                          : isOut
                            ? "border-[#F43F5E]/60"
                            : isLow
                              ? "border-[#F5B800]/50"
                              : "border-[#262A36] hover:border-[#3A4052]"
                      }`}
                    >
                      {/* Body Card */}
                      <div className="p-4 sm:p-5 space-y-3.5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <h3 className="font-display text-sm font-bold text-[#F3F4F6] truncate">
                                {item.name}
                              </h3>
                              {!item.isActive && <Badge variant="neutral">DIARSIPKAN</Badge>}
                              {item.isControllerAddon && (
                                <Badge variant="in-session">STIK EKSTRA</Badge>
                              )}
                            </div>
                            <p className="text-xs text-[#9CA3AF]">
                              {categoryLabel(item.category)}
                              {item.stock === null ? " - Tanpa pelacakan stok" : " - Stok POS"}
                            </p>
                          </div>
                          <p className="font-mono text-base font-bold text-[#F5B800] tabular-nums shrink-0">
                            {formatRupiah(item.price)}
                          </p>
                        </div>

                        {/* Indikator Stok dengan bar visual halus */}
                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                            <span className="text-[#9CA3AF]">Ketersediaan</span>
                            {item.stock === null ? (
                              <span className="text-[#D1D5DB] font-medium">Selalu Tersedia</span>
                            ) : isOut ? (
                              <Badge variant="critical">HABIS (0)</Badge>
                            ) : isLow ? (
                              <Badge variant="warning">MENIPIS ({item.stock})</Badge>
                            ) : (
                              <span className="font-semibold text-[#38B764]">
                                {item.stock} porsi
                              </span>
                            )}
                          </div>
                          {item.stock !== null && (
                            <div className="h-1 w-full bg-[#1F232E] overflow-hidden">
                              <div
                                className={`h-full ${
                                  isOut
                                    ? "bg-[#F43F5E]"
                                    : isLow
                                      ? "bg-[#F5B800]"
                                      : "bg-[#38B764]"
                                }`}
                                style={{ width: `${Math.max(item.stock > 0 ? 8 : 0, stockPct)}%` }}
                              />
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Footer Card Full-Width Divider (Seragam dengan Katalog Game, 0 nested bg) */}
                      <div className="px-4 sm:px-5 py-3 border-t border-[#1F232E] flex items-center gap-1.5">
                        {!item.isActive ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="primary"
                            className="flex-1"
                            disabled={isPending}
                            onClick={() => handleRestore(item)}
                          >
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Pulihkan Menu</span>
                          </Button>
                        ) : (
                          <>
                            {item.stock !== null && (
                              <Button
                                type="button"
                                size="sm"
                                variant={isOut || isLow ? "primary" : "secondary"}
                                className="flex-1"
                                onClick={() => {
                                  setStockItem(item);
                                  setDelta(10);
                                  setStockNote("");
                                }}
                              >
                                <PackagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Sesuaikan Stok</span>
                              </Button>
                            )}
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              className={item.stock === null ? "flex-1" : ""}
                              onClick={() => openEdit(item)}
                              aria-label={`Edit ${item.name}`}
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              {item.stock === null && <span>Edit Menu</span>}
                            </Button>
                            {!item.isControllerAddon && (
                              <Button
                                type="button"
                                size="sm"
                                variant="destructive"
                                disabled={isPending}
                                onClick={() => setArchiveTarget(item)}
                                aria-label={`Arsipkan ${item.name}`}
                              >
                                <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                              </Button>
                            )}
                          </>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}

          <PaginationBar
            variant="card"
            page={safePage}
            totalPages={totalPages}
            onPageChange={setPage}
            summary={
              <>
                Menampilkan{" "}
                <strong className="font-mono text-[#F3F4F6] tabular-nums">
                  {paginated.length}
                </strong>{" "}
                dari{" "}
                <strong className="font-mono text-[#F3F4F6] tabular-nums">
                  {filtered.length}
                </strong>{" "}
                menu
              </>
            }
          />
        </div>
      )}

      {/* DIALOG 1: Tambah / Edit Menu F&B (Input Rupiah & Stepper Seragam PadDock) */}
      <AnimatedOverlay
        open={modalOpen}
        onClose={() => !isPending && setModalOpen(false)}
        ariaLabel={editing ? "Edit Menu F&B" : "Tambah Menu Baru"}
        variant="responsive"
        panelClassName="w-full sm:max-w-md flex flex-col bg-[#12141A] border-t sm:border border-[#262A36]"
      >
        <div className="px-5 sm:px-6 py-4 border-b border-[#1F232E] flex items-center justify-between shrink-0">
          <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
            {editing ? "Edit Menu F&B" : "Tambah Menu Baru"}
          </h2>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setModalOpen(false)}
            aria-label="Tutup modal"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        <form onSubmit={handleSave}>
          <div className="p-5 sm:p-6 space-y-5">
            <div className="flex flex-col gap-2">
              <Label htmlFor="m-name" className="mb-0">
                Nama Item
              </Label>
              <Input
                id="m-name"
                required
                placeholder="Misal: Indomie Goreng Telur"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>

            <div className="flex flex-col gap-2">
              <Label className="mb-0">Kategori</Label>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: "FOOD", label: "Makanan" },
                    { id: "DRINK", label: "Minuman" },
                    { id: "ADDON", label: "Add-On" },
                  ] as const
                ).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        category: cat.id,
                        stock: cat.id === "ADDON" ? null : (form.stock ?? 10),
                      })
                    }
                    className={`h-9 px-2.5 border text-center font-display text-xs font-bold uppercase tracking-[0.06em] transition-colors cursor-pointer whitespace-nowrap ${
                      form.category === cat.id
                        ? "border-[#F5B800] bg-[#F5B800]/15 text-[#F5B800]"
                        : "border-[#262A36] bg-[#0E1015] text-[#9CA3AF] hover:bg-[#191C24] hover:border-[#3A4052] hover:text-[#F3F4F6]"
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            <div
              className={`grid gap-3 ${form.category !== "ADDON" ? "grid-cols-2" : "grid-cols-1"}`}
            >
              {/* Input Rupiah Seragam 1:1 dengan Dialog Buka/Tutup Shift */}
              <div className="flex flex-col gap-2">
                <Label htmlFor="m-price" className="mb-0">
                  Harga Jual
                </Label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-sm font-semibold text-[#9CA3AF]">
                    Rp
                  </span>
                  <Input
                    id="m-price"
                    type="text"
                    inputMode="numeric"
                    required
                    value={form.price > 0 ? form.price.toLocaleString("id-ID") : ""}
                    placeholder="15.000"
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, "");
                      setForm({ ...form, price: digits ? Number(digits) : 0 });
                    }}
                    className="h-10 pl-11 font-mono text-sm font-bold tabular-nums"
                  />
                </div>
              </div>

              {/* Stepper Seragam 1:1 dengan Dialog Unit & Tarif */}
              {form.category !== "ADDON" && (
                <div className="flex flex-col gap-2">
                  <Label className="mb-0">Stok Awal</Label>
                  <div className="h-10 border border-[#262A36] bg-[#0E1015] px-1.5 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setForm({ ...form, stock: Math.max(0, (form.stock ?? 0) - 1) })
                      }
                      disabled={(form.stock ?? 0) <= 0}
                      aria-label="Kurangi stok awal"
                      className="h-7 w-8 border border-[#262A36] bg-[#12141A] hover:border-[#F5B800] hover:text-[#F5B800] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35 shrink-0"
                    >
                      <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <span className="font-mono text-xs font-bold text-[#F3F4F6] tabular-nums select-none">
                      {form.stock ?? 0}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setForm({ ...form, stock: Math.min(999, (form.stock ?? 0) + 1) })
                      }
                      aria-label="Tambah stok awal"
                      className="h-7 w-8 border border-[#262A36] bg-[#12141A] hover:border-[#F5B800] hover:text-[#F5B800] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="px-5 sm:px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[#1F232E] flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
            <Button
              type="button"
              variant="secondary"
              className="w-full sm:w-auto"
              onClick={() => setModalOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="primary"
              className="w-full sm:w-auto"
              disabled={isPending}
            >
              {isPending ? "Menyimpan..." : "Simpan Menu"}
            </Button>
          </div>
        </form>
      </AnimatedOverlay>

      {/* DIALOG 2: Penyesuaian Stok Menu (Stepper Seragam 1:1 dengan Dialog Unit & Tarif) */}
      <AnimatedOverlay
        open={Boolean(stockItem)}
        onClose={() => !isPending && setStockItem(null)}
        ariaLabel="Penyesuaian Stok Menu"
        variant="responsive"
        panelClassName="w-full sm:max-w-md flex flex-col bg-[#12141A] border-t sm:border border-[#262A36]"
      >
        {stockItem && (
          <>
            <div className="px-5 sm:px-6 py-4 border-b border-[#1F232E] flex items-center justify-between gap-2 shrink-0">
              <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6] truncate">
                Stok - {stockItem.name}
              </h2>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setStockItem(null)}
                aria-label="Tutup modal stok"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>

            <form onSubmit={handleAdjustStock}>
              <div className="p-5 sm:p-6 space-y-5">
                <div className="bg-[#0E1015] px-4 py-3 flex items-center justify-between text-xs font-mono">
                  <span className="text-[#9CA3AF]">Stok Saat Ini</span>
                  <span className="inline-flex items-center gap-2 font-bold text-[#F3F4F6] tabular-nums">
                    <span>{stockItem.stock}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#6B7280]" aria-hidden="true" />
                    <span className="text-[#F5B800]">
                      {Math.max(0, (stockItem.stock ?? 0) + delta)} porsi
                    </span>
                  </span>
                </div>

                <div className="flex flex-col gap-2">
                  <Label className="mb-0">Perubahan (+ restock, - koreksi)</Label>
                  <div className="h-10 border border-[#262A36] bg-[#0E1015] px-1.5 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setDelta((prev) => prev - 1)}
                      aria-label="Kurangi perubahan stok"
                      className="h-7 w-8 border border-[#262A36] bg-[#12141A] hover:border-[#F5B800] hover:text-[#F5B800] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                    >
                      <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <span
                      className={`font-mono text-sm font-bold tabular-nums select-none ${
                        delta > 0
                          ? "text-[#38B764]"
                          : delta < 0
                            ? "text-[#F87171]"
                            : "text-[#9CA3AF]"
                      }`}
                    >
                      {delta > 0 ? `+${delta}` : delta}
                    </span>
                    <button
                      type="button"
                      onClick={() => setDelta((prev) => prev + 1)}
                      aria-label="Tambah perubahan stok"
                      className="h-7 w-8 border border-[#262A36] bg-[#12141A] hover:border-[#F5B800] hover:text-[#F5B800] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[-5, 5, 10, 20].map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setDelta(v)}
                        className={`h-9 border font-mono text-xs font-bold cursor-pointer transition-colors ${
                          delta === v
                            ? "border-[#F5B800] bg-[#F5B800]/15 text-[#F5B800]"
                            : "border-[#262A36] bg-[#0E1015] text-[#D1D5DB] hover:bg-[#191C24] hover:border-[#3A4052] hover:text-[#F3F4F6]"
                        }`}
                      >
                        {v > 0 ? `+${v}` : v}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <Label htmlFor="adj-note" className="mb-0">
                    Catatan Audit (Wajib)
                  </Label>
                  <Input
                    id="adj-note"
                    required
                    placeholder="Restock mingguan / koreksi opname"
                    value={stockNote}
                    onChange={(e) => setStockNote(e.target.value)}
                  />
                </div>
              </div>

              <div className="px-5 sm:px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[#1F232E] flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
                <Button
                  type="button"
                  variant="secondary"
                  className="w-full sm:w-auto"
                  onClick={() => setStockItem(null)}
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  className="w-full sm:w-auto"
                  disabled={isPending}
                >
                  {isPending ? "Menyimpan..." : "Simpan Stok"}
                </Button>
              </div>
            </form>
          </>
        )}
      </AnimatedOverlay>

      {/* DIALOG 3: Konfirmasi Arsip Menu */}
      <AnimatedOverlay
        open={Boolean(archiveTarget)}
        onClose={() => !isPending && setArchiveTarget(null)}
        ariaLabel="Konfirmasi Arsip Menu"
        variant="dialog"
        panelClassName="w-full max-w-md bg-[#12141A] border border-[#262A36]"
      >
        {archiveTarget && (
          <>
            <div className="px-5 sm:px-6 py-4 border-b border-[#1F232E] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[#F87171]">
                <Archive className="h-4 w-4 shrink-0" aria-hidden="true" />
                <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em]">
                  Arsipkan Menu
                </h2>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setArchiveTarget(null)}
                aria-label="Tutup"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
            <div className="p-5 sm:p-6 text-xs text-[#D1D5DB] leading-relaxed">
              Yakin ingin mengarsipkan menu{" "}
              <strong className="text-[#F3F4F6]">{archiveTarget.name}</strong>? Item tidak akan
              muncul di POS kasir, tetapi dapat dipulihkan kembali kapan saja melalui tab{" "}
              <strong className="text-[#F3F4F6]">Arsip</strong>.
            </div>
            <div className="px-5 sm:px-6 py-4 border-t border-[#1F232E] flex justify-end gap-2.5">
              <Button type="button" variant="secondary" onClick={() => setArchiveTarget(null)}>
                Batal
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={isPending}
                onClick={executeArchive}
              >
                {isPending ? "Memproses..." : "Ya, Arsipkan"}
              </Button>
            </div>
          </>
        )}
      </AnimatedOverlay>
    </div>
  );
}
