"use client";

import { Archive, Check, Gamepad2, Pencil, Plus, Star, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  archiveGameAction,
  setGameUnitsAction,
  upsertGameAction,
} from "@/server/actions/admin-catalog.actions";

interface AdminGameItem {
  id: string;
  title: string;
  slug: string;
  genre: string | null;
  maxPlayers: number | null;
  isPopular: boolean;
  units: Array<{ unitId: string }>;
}

interface AdminUnitShort {
  id: string;
  code: string;
  consoleType: "PS4" | "PS5";
  zone: { name: string };
}

export function GamesManager({
  games,
  units,
}: {
  games: AdminGameItem[];
  units: AdminUnitShort[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminGameItem | null>(null);
  const [mappingGame, setMappingGame] = useState<AdminGameItem | null>(null);
  const [selectedUnitIds, setSelectedUnitIds] = useState<string[]>([]);

  const [form, setForm] = useState({
    title: "",
    slug: "",
    genre: "",
    maxPlayers: 2,
    isPopular: false,
  });

  function openCreate() {
    setEditing(null);
    setForm({ title: "", slug: "", genre: "", maxPlayers: 2, isPopular: false });
    setModalOpen(true);
  }

  function openEdit(g: AdminGameItem) {
    setEditing(g);
    setForm({
      title: g.title,
      slug: g.slug,
      genre: g.genre ?? "",
      maxPlayers: g.maxPlayers ?? 2,
      isPopular: g.isPopular,
    });
    setModalOpen(true);
  }

  function openMapping(g: AdminGameItem) {
    setMappingGame(g);
    setSelectedUnitIds(g.units.map((u) => u.unitId));
  }

  function toggleUnit(unitId: string) {
    setSelectedUnitIds((prev) =>
      prev.includes(unitId) ? prev.filter((id) => id !== unitId) : [...prev, unitId],
    );
  }

  function handleSaveGame(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await upsertGameAction({
        id: editing?.id,
        title: form.title,
        slug: form.slug || undefined,
        genre: form.genre || null,
        maxPlayers: form.maxPlayers,
        isPopular: form.isPopular,
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(editing ? "Game diperbarui." : "Game baru ditambahkan.");
      setModalOpen(false);
      router.refresh();
    });
  }

  function handleSaveMapping() {
    if (!mappingGame) return;
    startTransition(async () => {
      const res = await setGameUnitsAction({
        gameId: mappingGame.id,
        unitIds: selectedUnitIds,
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(`Mapping unit untuk ${mappingGame.title} disimpan.`);
      setMappingGame(null);
      router.refresh();
    });
  }

  function handleArchive(g: AdminGameItem) {
    if (!window.confirm(`Arsipkan game "${g.title}"?`)) return;
    startTransition(async () => {
      const res = await archiveGameAction({ gameId: g.id });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(`Game ${g.title} diarsipkan.`);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold uppercase tracking-[-0.01em]">
            Katalog Game &amp; Mapping Unit
          </h1>
          <p className="text-sm text-[#9CA3AF]">
            Kelola daftar game terinstal per unit konsol yang tampil di filter floor plan.
          </p>
        </div>
        <Button type="button" onClick={openCreate}>
          <Plus className="h-4 w-4" />
          <span>Tambah Game</span>
        </Button>
      </div>

      <div className="border border-[#262A36] bg-[#12141A] overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead className="bg-[#0E1015] border-b border-[#262A36]">
            <tr className="font-display text-[11px] font-bold uppercase tracking-[0.08em] text-[#9CA3AF]">
              <th className="h-10 px-3">Judul Game</th>
              <th className="h-10 px-3">Genre</th>
              <th className="h-10 px-3 text-right">Maks Pemain</th>
              <th className="h-10 px-3 text-right">Terinstal di Unit</th>
              <th className="h-10 px-3">Populer</th>
              <th className="h-10 px-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {games.map((g) => (
              <tr
                key={g.id}
                className="border-b border-[#1F232E] last:border-b-0 hover:bg-[#191C24] text-[13px]"
              >
                <td className="px-3 py-2.5">
                  <div className="font-medium text-[#F3F4F6]">{g.title}</div>
                  <div className="font-mono text-[11px] text-[#9CA3AF]">{g.slug}</div>
                </td>
                <td className="px-3 py-2.5 text-[#9CA3AF]">{g.genre ?? "-"}</td>
                <td className="px-3 py-2.5 font-mono tabular-nums text-right">
                  {g.maxPlayers ?? "-"}
                </td>
                <td className="px-3 py-2.5 font-mono tabular-nums text-right text-[#F5B800] font-semibold">
                  {g.units.length} / {units.length}
                </td>
                <td className="px-3 py-2.5">
                  {g.isPopular ? (
                    <Badge variant="in-session">
                      <Star className="h-3 w-3" />
                      <span>POPULER</span>
                    </Badge>
                  ) : (
                    <Badge variant="neutral">BIASA</Badge>
                  )}
                </td>
                <td className="px-3 py-2.5 text-right">
                  <div className="inline-flex items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => openMapping(g)}
                    >
                      <Gamepad2 className="h-3.5 w-3.5" />
                      <span>Mapping Unit</span>
                    </Button>
                    <Button type="button" size="sm" variant="outline" onClick={() => openEdit(g)}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      disabled={isPending}
                      onClick={() => handleArchive(g)}
                    >
                      <Archive className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Create / Edit Game Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-[#090A0D]/80" onClick={() => setModalOpen(false)} />
          <div className="relative z-10 w-full max-w-md bg-[#191C24] border border-[#3A4052] border-t-2 border-t-[#F5B800]">
            <div className="px-5 py-4 bg-[#12141A] border-b border-[#262A36] flex items-center justify-between">
              <h2 className="font-display text-base font-bold uppercase">
                {editing ? "Edit Game" : "Tambah Game Baru"}
              </h2>
              <Button variant="ghost" size="icon" onClick={() => setModalOpen(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <form onSubmit={handleSaveGame} className="p-5 space-y-3.5">
              <div>
                <Label htmlFor="g-title">Judul Game</Label>
                <Input
                  id="g-title"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="g-slug">Slug (kosongkan untuk otomatis)</Label>
                <Input
                  id="g-slug"
                  className="font-mono"
                  placeholder="ea-fc-27"
                  value={form.slug}
                  onChange={(e) => setForm({ ...form, slug: e.target.value.toLowerCase() })}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="g-genre">Genre</Label>
                  <Input
                    id="g-genre"
                    placeholder="Sports / Fighting"
                    value={form.genre}
                    onChange={(e) => setForm({ ...form, genre: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="g-max">Maks Pemain</Label>
                  <Input
                    id="g-max"
                    type="number"
                    min={1}
                    max={16}
                    className="font-mono tabular-nums"
                    value={form.maxPlayers}
                    onChange={(e) => setForm({ ...form, maxPlayers: Number(e.target.value) })}
                  />
                </div>
              </div>
              <label className="flex items-center gap-2.5 pt-1 cursor-pointer text-sm text-[#F3F4F6]">
                <input
                  type="checkbox"
                  checked={form.isPopular}
                  onChange={(e) => setForm({ ...form, isPopular: e.target.checked })}
                  className="h-4 w-4 accent-[#F5B800]"
                />
                <span>Tampilkan di highlight Game Populer (Landing Page)</span>
              </label>

              <div className="pt-3 border-t border-[#262A36] flex justify-end gap-2">
                <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
                  Batal
                </Button>
                <Button type="submit" disabled={isPending}>
                  {isPending ? "Menyimpan..." : "Simpan Game"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Multi-select Unit Mapping Modal */}
      {mappingGame && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-[#090A0D]/80" onClick={() => setMappingGame(null)} />
          <div className="relative z-10 w-full max-w-xl bg-[#191C24] border border-[#3A4052] border-t-2 border-t-[#F5B800]">
            <div className="px-5 py-4 bg-[#12141A] border-b border-[#262A36] flex items-center justify-between">
              <div>
                <h2 className="font-display text-base font-bold uppercase">
                  Mapping Unit: {mappingGame.title}
                </h2>
                <p className="font-mono text-xs text-[#9CA3AF]">
                  {selectedUnitIds.length} dari {units.length} unit dipilih
                </p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setMappingGame(null)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="p-5 space-y-3 max-h-[60vh] overflow-y-auto">
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setSelectedUnitIds(units.map((u) => u.id))}
                >
                  Pilih Semua
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setSelectedUnitIds(
                      units.filter((u) => u.consoleType === "PS5").map((u) => u.id),
                    )
                  }
                >
                  Hanya PS5 / VIP
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setSelectedUnitIds([])}
                >
                  Kosongkan
                </Button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {units.map((u) => {
                  const checked = selectedUnitIds.includes(u.id);
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => toggleUnit(u.id)}
                      className={cn(
                        "p-2.5 border text-left transition-colors cursor-pointer flex items-center justify-between",
                        checked
                          ? "bg-[#F5B800]/15 border-[#F5B800] text-[#F3F4F6]"
                          : "bg-[#0E1015] border-[#262A36] text-[#9CA3AF] hover:border-[#3A4052]",
                      )}
                    >
                      <div>
                        <div className="font-display text-xs font-bold">{u.code}</div>
                        <div className="text-[10px] text-[#9CA3AF]">{u.zone.name}</div>
                      </div>
                      {checked && <Check className="h-4 w-4 text-[#F5B800]" />}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="px-5 py-3.5 bg-[#12141A] border-t border-[#262A36] flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setMappingGame(null)}>
                Batal
              </Button>
              <Button disabled={isPending} onClick={handleSaveMapping}>
                {isPending ? "Menyimpan..." : "Simpan Mapping"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
