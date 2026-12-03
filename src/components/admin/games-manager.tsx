"use client";

import { Archive, Check, Gamepad2, ImagePlus, Loader2, Pencil, Plus, Star, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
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
  coverUrl: string | null;
  maxPlayers: number | null;
  isPopular: boolean;
  units: Array<{ unitId: string }>;
}

interface SearchGameHit {
  id: string;
  externalId: string;
  title: string;
  genre: string | null;
  maxPlayers: number;
  coverUrl: string | null;
  source: "RAWG_PS" | "STEAM";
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
    coverUrl: "",
    maxPlayers: 2,
    isPopular: false,
  });
  const [searching, setSearching] = useState(false);
  const [searchHits, setSearchHits] = useState<SearchGameHit[]>([]);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [showManualMeta, setShowManualMeta] = useState(false);
  const suppressNextSearch = useRef(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Live debounced search langsung dari input Judul Game (300ms)
  useEffect(() => {
    if (!modalOpen) return;
    const q = form.title.trim();
    if (suppressNextSearch.current) {
      suppressNextSearch.current = false;
      return;
    }
    if (q.length < 2) {
      setSearchHits([]);
      setDropdownOpen(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/admin/games/search?q=${encodeURIComponent(q)}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const json = (await res.json()) as { items: SearchGameHit[] };
          setSearchHits(json.items);
          setDropdownOpen(json.items.length > 0);
        }
      } catch {
        // Abaikan abort
      } finally {
        setSearching(false);
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [form.title, modalOpen]);

  function openCreate() {
    setEditing(null);
    suppressNextSearch.current = true;
    setForm({ title: "", slug: "", genre: "", coverUrl: "", maxPlayers: 2, isPopular: false });
    setSearchHits([]);
    setDropdownOpen(false);
    setShowManualMeta(false);
    setModalOpen(true);
  }

  function openEdit(g: AdminGameItem) {
    setEditing(g);
    suppressNextSearch.current = true;
    setForm({
      title: g.title,
      slug: g.slug,
      genre: g.genre ?? "",
      coverUrl: g.coverUrl ?? "",
      maxPlayers: g.maxPlayers ?? 2,
      isPopular: g.isPopular,
    });
    setSearchHits([]);
    setDropdownOpen(false);
    setShowManualMeta(true);
    setModalOpen(true);
  }

  async function applySearchHit(hit: SearchGameHit) {
    suppressNextSearch.current = true;
    const slug = hit.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    setForm((prev) => ({
      ...prev,
      title: hit.title,
      slug,
      genre: hit.genre ?? prev.genre,
      maxPlayers: hit.maxPlayers ?? prev.maxPlayers,
      coverUrl: hit.coverUrl ?? prev.coverUrl,
    }));
    setDropdownOpen(false);
    setSearchHits([]);

    // Jika berasal dari Steam fallback, ambil 3 genre & maxPlayers otomatis dari appdetails
    if (hit.source === "STEAM" && hit.externalId) {
      try {
        const res = await fetch(`/api/admin/games/search?steamId=${encodeURIComponent(hit.externalId)}`);
        if (res.ok) {
          const detail = (await res.json()) as {
            genre: string | null;
            maxPlayers: number;
            coverUrl: string | null;
          };
          setForm((prev) => ({
            ...prev,
            genre: detail.genre ?? prev.genre,
            maxPlayers: detail.maxPlayers ?? prev.maxPlayers,
            coverUrl: detail.coverUrl ?? prev.coverUrl,
          }));
        }
      } catch {
        // Biarkan nilai default
      }
    }
  }

  async function handleUploadCover(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCover(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/games/upload-cover", { method: "POST", body: fd });
      const json = (await res.json()) as { coverUrl?: string; error?: string };
      if (!res.ok || !json.coverUrl) {
        toast.error(json.error ?? "Gagal mengunggah poster.");
        return;
      }
      setForm((prev) => ({ ...prev, coverUrl: json.coverUrl! }));
      toast.success("Poster berhasil diunggah.");
    } finally {
      setUploadingCover(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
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
        coverUrl: form.coverUrl || null,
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
                  <div className="flex items-center gap-2.5">
                    {g.coverUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={g.coverUrl}
                        alt={g.title}
                        className="h-9 w-16 shrink-0 object-cover border border-[#262A36]"
                      />
                    ) : (
                      <div className="h-9 w-16 shrink-0 bg-[#0E1015] border border-[#262A36] flex items-center justify-center">
                        <Gamepad2 className="h-4 w-4 text-[#3A4052]" />
                      </div>
                    )}
                    <div>
                      <div className="font-medium text-[#F3F4F6]">{g.title}</div>
                      <div className="font-mono text-[11px] text-[#9CA3AF]">{g.slug}</div>
                    </div>
                  </div>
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
            <form onSubmit={handleSaveGame} className="p-5 space-y-4">
              {/* Single Live-Search Combobox untuk Judul Game */}
              <div className="relative">
                <Label htmlFor="g-title">Judul Game (Live Search Katalog Resmi)</Label>
                <div className="relative">
                  <Input
                    id="g-title"
                    required
                    autoComplete="off"
                    placeholder="Ketik judul game, misal: FC 25, Tekken 8, GTA V..."
                    value={form.title}
                    onFocus={() => {
                      if (searchHits.length > 0) setDropdownOpen(true);
                    }}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                  />
                  {searching && (
                    <Loader2 className="absolute right-3 top-2.5 h-4 w-4 animate-spin text-[#F5B800]" />
                  )}
                </div>
                {dropdownOpen && searchHits.length > 0 && (
                  <div className="absolute left-0 right-0 z-30 mt-1 max-h-52 overflow-y-auto divide-y divide-[#262A36] border border-[#F5B800]/60 bg-[#0E1015]">
                    {searchHits.map((hit) => (
                      <button
                        key={hit.id}
                        type="button"
                        onClick={() => applySearchHit(hit)}
                        className="flex w-full items-center gap-3 p-2 text-left hover:bg-[#191C24]"
                      >
                        {hit.coverUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={hit.coverUrl}
                            alt={hit.title}
                            className="h-9 w-16 shrink-0 object-cover border border-[#262A36]"
                          />
                        ) : (
                          <div className="h-9 w-16 shrink-0 bg-[#12141A] border border-[#262A36] flex items-center justify-center">
                            <Gamepad2 className="h-4 w-4 text-[#3A4052]" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold text-[#F3F4F6]">
                            {hit.title}
                          </p>
                          <p className="font-mono text-[10px] text-[#9CA3AF]">
                            {hit.source === "RAWG_PS" ? "Katalog PlayStation" : "Katalog Game"}
                            {hit.genre ? ` · ${hit.genre}` : ""}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Poster Preview + Upload (tanpa input URL mentah) */}
              <div className="space-y-1.5">
                <Label>Poster / Cover Game</Label>
                <div className="flex items-center gap-3 border border-[#262A36] bg-[#0E1015] p-3">
                  {form.coverUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={form.coverUrl}
                      alt="Poster game"
                      className="h-16 w-28 shrink-0 object-cover border border-[#262A36]"
                    />
                  ) : (
                    <div className="h-16 w-28 shrink-0 border border-dashed border-[#3A4052] bg-[#12141A] flex flex-col items-center justify-center text-[10px] text-[#9CA3AF]">
                      <Gamepad2 className="h-5 w-5 text-[#3A4052]" />
                      <span>Otomatis</span>
                    </div>
                  )}
                  <div className="flex-1 space-y-2 text-xs">
                    <p className="text-[#9CA3AF]">
                      Terisi otomatis saat pilih dari hasil pencarian, atau unggah poster sendiri
                      (JPG/PNG/WebP maks 2 MB).
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => void handleUploadCover(e)}
                      />
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={uploadingCover}
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <ImagePlus className="mr-1.5 h-3.5 w-3.5" />
                        {uploadingCover ? "Mengunggah..." : "Unggah Poster"}
                      </Button>
                      {form.coverUrl && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setForm({ ...form, coverUrl: "" })}
                        >
                          <Trash2 className="mr-1 h-3.5 w-3.5 text-[#F43F5E]" />
                          Hapus
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Info Genre & Maks Pemain terisi otomatis */}
              <div className="border border-[#262A36] bg-[#0E1015] p-3 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-[11px] font-bold uppercase tracking-[0.06em] text-[#9CA3AF]">
                    INFO GAME OTOMATIS
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowManualMeta((v) => !v)}
                    className="text-[11px] text-[#F5B800] hover:underline"
                  >
                    {showManualMeta ? "Sembunyikan edit manual" : "Ubah manual"}
                  </button>
                </div>

                {!showManualMeta ? (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[#F3F4F6]">
                      Genre:{" "}
                      <strong className="text-[#F5B800]">
                        {form.genre || "Otomatis saat pilih game"}
                      </strong>
                    </span>
                    <span className="font-mono text-[#9CA3AF] tabular-nums">
                      Maks {form.maxPlayers} Pemain
                    </span>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <Label htmlFor="g-genre">Genre (maks 3, pisahkan koma)</Label>
                      <Input
                        id="g-genre"
                        placeholder="Action, Adventure, Open World"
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
                )}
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
