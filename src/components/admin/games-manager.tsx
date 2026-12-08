"use client";

import {
  Archive,
  Check,
  Gamepad2,
  ImagePlus,
  Loader2,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Star,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { AnimatedOverlay } from "@/components/ui/animated-overlay";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { cn } from "@/lib/utils";
import {
  archiveGameAction,
  restoreGameAction,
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
  isActive: boolean;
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

type GameFilter = "ALL" | "POPULAR" | "UNMAPPED" | "ARCHIVED";
const GAMES_PER_PAGE = 8;
const MAX_POPULAR_GAMES = 4;

export function GamesManager({
  games,
  units,
}: {
  games: AdminGameItem[];
  units: AdminUnitShort[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<GameFilter>("ALL");
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminGameItem | null>(null);
  const [mappingGame, setMappingGame] = useState<AdminGameItem | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<AdminGameItem | null>(null);
  const [restoreTarget, setRestoreTarget] = useState<AdminGameItem | null>(null);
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
  const suppressNextSearch = useRef(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeGames = useMemo(() => games.filter((g) => g.isActive), [games]);
  const archivedGames = useMemo(() => games.filter((g) => !g.isActive), [games]);

  const counts = useMemo(() => {
    let popular = 0;
    let unmapped = 0;
    for (const g of activeGames) {
      if (g.isPopular) popular++;
      if (g.units.length === 0) unmapped++;
    }
    return { all: activeGames.length, popular, unmapped, archived: archivedGames.length };
  }, [activeGames, archivedGames]);

  const unitsByZone = useMemo(() => {
    const groups = new Map<string, AdminUnitShort[]>();
    for (const u of units) {
      const list = groups.get(u.zone.name) ?? [];
      list.push(u);
      groups.set(u.zone.name, list);
    }
    return Array.from(groups.entries()).map(([zoneName, zoneUnits]) => ({
      zoneName,
      zoneUnits,
    }));
  }, [units]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const source = filter === "ARCHIVED" ? archivedGames : activeGames;
    return source.filter((g) => {
      if (filter === "POPULAR" && !g.isPopular) return false;
      if (filter === "UNMAPPED" && g.units.length > 0) return false;
      if (!q) return true;
      return (
        g.title.toLowerCase().includes(q) ||
        (g.genre ?? "").toLowerCase().includes(q) ||
        g.slug.toLowerCase().includes(q)
      );
    });
  }, [activeGames, archivedGames, filter, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / GAMES_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const paginated = useMemo(
    () => filtered.slice((safePage - 1) * GAMES_PER_PAGE, safePage * GAMES_PER_PAGE),
    [filtered, safePage],
  );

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

    if (hit.source === "STEAM" && hit.externalId) {
      try {
        const res = await fetch(
          `/api/admin/games/search?steamId=${encodeURIComponent(hit.externalId)}`,
        );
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

  function executeArchive() {
    if (!archiveTarget) return;
    startTransition(async () => {
      const res = await archiveGameAction({ gameId: archiveTarget.id });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(`Game ${archiveTarget.title} dipindahkan ke Arsip.`);
      setArchiveTarget(null);
      router.refresh();
    });
  }

  function executeRestore() {
    if (!restoreTarget) return;
    startTransition(async () => {
      const res = await restoreGameAction({ gameId: restoreTarget.id });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(`Game ${restoreTarget.title} dipulihkan ke Katalog Aktif.`);
      setRestoreTarget(null);
      router.refresh();
    });
  }

  const otherPopularCount = useMemo(
    () => activeGames.filter((g) => g.isPopular && g.id !== editing?.id).length,
    [activeGames, editing],
  );
  const canTogglePopularOn = Boolean(editing?.isPopular) || otherPopularCount < MAX_POPULAR_GAMES;

  return (
    <div className="space-y-6">
      {/* Header + Inline Library Telemetry (tanpa border-b & dot divider) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-[-0.01em] text-[#F3F4F6]">
            Katalog Game
          </h1>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#9CA3AF]">
            <span>
              <strong className="font-mono text-[#F3F4F6] tabular-nums">{counts.all}</strong> Aktif
            </span>
            <span>
              <strong className="font-mono text-[#F5B800] tabular-nums">
                {counts.popular}/{MAX_POPULAR_GAMES}
              </strong>{" "}
              Populer Beranda
            </span>
            <span>
              <strong
                className={`font-mono tabular-nums ${
                  counts.unmapped > 0 ? "text-[#F87171]" : "text-[#38B764]"
                }`}
              >
                {counts.unmapped}
              </strong>{" "}
              Belum Dimapping
            </span>
            {counts.archived > 0 && (
              <span>
                <strong className="font-mono text-[#9CA3AF] tabular-nums">{counts.archived}</strong>{" "}
                Arsip
              </span>
            )}
          </div>
        </div>
        <Button
          type="button"
          variant="primary"
          size="default"
          className="w-full sm:w-auto shrink-0"
          onClick={openCreate}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Tambah Game</span>
        </Button>
      </div>

      {/* Filter Toolbar Card (Searchbar & Filter Tab standar PadDock) */}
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
            placeholder="Cari judul game atau genre..."
            aria-label="Cari judul game atau genre"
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
          aria-label="Filter katalog game"
        >
          {(
            [
              { id: "ALL", label: `Semua (${counts.all})` },
              { id: "POPULAR", label: `Populer (${counts.popular})` },
              { id: "UNMAPPED", label: `Belum Dimapping (${counts.unmapped})` },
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
                className={`sm:flex-1 xl:flex-none h-9 px-3 border text-center font-display text-xs font-bold uppercase tracking-[0.06em] transition-colors cursor-pointer whitespace-nowrap ${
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

      {/* Steam/Epic Visual Game Library Poster Grid */}
      {filtered.length === 0 ? (
        <div className="bg-[#12141A] border border-[#262A36] px-6 py-12 text-center space-y-2.5">
          <div className="mx-auto h-10 w-10 border border-[#262A36] bg-[#0E1015] flex items-center justify-center">
            <Gamepad2 className="h-4 w-4 text-[#9CA3AF]" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
              {filter === "ARCHIVED" && !query.trim()
                ? "Belum Ada Game Diarsipkan"
                : "Game Tidak Ditemukan"}
            </h2>
            <p className="mx-auto max-w-sm text-xs text-[#9CA3AF] leading-relaxed">
              {filter === "ARCHIVED" && !query.trim()
                ? "Game yang diarsipkan akan tampil di sini dan dapat dipulihkan kapan saja."
                : "Tidak ada game yang cocok dengan filter atau kata kunci pencarian."}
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
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {paginated.map((g) => {
              const isUnmapped = g.units.length === 0;
              return (
                <article
                  key={g.id}
                  className="bg-[#12141A] border border-[#262A36] hover:border-[#3A4052] transition-colors flex flex-col justify-between"
                >
                  <div>
                    {/* Cover Art Capsule (0 nested card border, 0 undersized text) */}
                    <div className="relative aspect-[16/9] w-full bg-[#090A0D] overflow-hidden">
                      {g.coverUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={g.coverUrl}
                          alt={g.title}
                          className={`h-full w-full object-cover ${!g.isActive ? "opacity-55 grayscale" : ""}`}
                        />
                      ) : (
                        <div className="h-full w-full flex flex-col items-center justify-center gap-1.5 text-[#6B7280]">
                          <Gamepad2 className="h-6 w-6" aria-hidden="true" />
                          <span className="font-display text-xs uppercase tracking-[0.06em]">
                            Tanpa Cover
                          </span>
                        </div>
                      )}

                      {!g.isActive ? (
                        <span className="absolute top-2 left-2 bg-[#12141A] text-[#9CA3AF] px-2 py-0.5 font-display text-xs font-bold uppercase tracking-[0.06em]">
                          Diarsipkan
                        </span>
                      ) : (
                        g.isPopular && (
                          <span className="absolute top-2 left-2 inline-flex items-center gap-1 bg-[#F5B800] text-[#090A0D] px-2 py-0.5 font-display text-xs font-bold uppercase tracking-[0.06em]">
                            <Star className="h-3 w-3 fill-current" aria-hidden="true" />
                            Populer
                          </span>
                        )
                      )}

                      {g.isActive && (
                        <span
                          className={`absolute bottom-2 right-2 px-2 py-0.5 font-mono text-xs font-bold tabular-nums ${
                            isUnmapped
                              ? "bg-[#1B1114]/95 text-[#F87171]"
                              : "bg-[#090A0D]/90 text-[#F5B800]"
                          }`}
                        >
                          {g.units.length}/{units.length} Unit
                        </span>
                      )}
                    </div>

                    {/* Metadata (h2 langsung di bawah h1 agar tidak loncat level heading) */}
                    <div className="p-4 space-y-2">
                      <div className="space-y-0.5">
                        <h2 className="font-display text-sm font-bold uppercase tracking-[0.02em] text-[#F3F4F6] truncate">
                          {g.title}
                        </h2>
                        <p className="text-xs text-[#9CA3AF] truncate">{g.genre ?? "Umum"}</p>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-[#D1D5DB]">
                        <Users className="h-3.5 w-3.5 text-[#9CA3AF] shrink-0" aria-hidden="true" />
                        <span>
                          Maks{" "}
                          <strong className="font-mono tabular-nums">{g.maxPlayers ?? 2}</strong>{" "}
                          Pemain
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Quick Actions Footer (Permukaan seragam bg-[#12141A], 0 nested cards) */}
                  <div className="px-4 py-3 border-t border-[#1F232E] flex items-center gap-1.5">
                    {!g.isActive ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="primary"
                        className="w-full"
                        disabled={isPending}
                        onClick={() => setRestoreTarget(g)}
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Pulihkan Game</span>
                      </Button>
                    ) : (
                      <>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          className="flex-1"
                          onClick={() => openMapping(g)}
                        >
                          <Gamepad2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Unit</span>
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() => openEdit(g)}
                          aria-label={`Edit ${g.title}`}
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="destructive"
                          disabled={isPending}
                          onClick={() => setArchiveTarget(g)}
                          aria-label={`Arsipkan ${g.title}`}
                        >
                          <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          <PaginationBar
            variant="card"
            page={safePage}
            totalPages={totalPages}
            onPageChange={setPage}
            summary={
              <span>
                Menampilkan{" "}
                <strong className="font-mono text-[#F3F4F6] tabular-nums">{paginated.length}</strong>{" "}
                dari{" "}
                <strong className="font-mono text-[#F3F4F6] tabular-nums">{filtered.length}</strong>{" "}
                game
              </span>
            }
          />
        </div>
      )}

      {/* Create / Edit Game Modal — Chrome Identik Dialog Shift + Jarak Label 8px */}
      <AnimatedOverlay
        open={modalOpen}
        onClose={() => !isPending && setModalOpen(false)}
        ariaLabel={editing ? "Edit Game" : "Tambah Game Baru"}
        variant="responsive"
        panelClassName="w-full sm:max-w-2xl max-h-[90dvh] flex flex-col bg-[#12141A] border-t sm:border border-[#262A36]"
      >
        <div className="px-5 sm:px-6 py-4 border-b border-[#1F232E] flex items-center justify-between gap-3 shrink-0">
          <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
            {editing ? "Edit Game" : "Tambah Game Baru"}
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

        <form onSubmit={handleSaveGame} className="flex flex-col flex-1 min-h-0">
          <div className="p-5 sm:p-6 overflow-y-auto flex-1 grid grid-cols-1 sm:grid-cols-12 gap-5">
            {/* Kolom Kiri (5/12): Poster 16:9 + Aksi Unggah */}
            <div className="sm:col-span-5 flex flex-col gap-2">
              <Label className="mb-0">Poster Game</Label>
              <div className="aspect-[16/9] w-full bg-[#090A0D] border border-[#262A36] overflow-hidden flex items-center justify-center">
                {form.coverUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={form.coverUrl}
                    alt={form.title || "Poster game"}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-1.5 text-[#6B7280]">
                    <Gamepad2 className="h-6 w-6 text-[#3A4052]" aria-hidden="true" />
                    <span className="font-display text-xs uppercase tracking-[0.06em]">
                      Terisi Otomatis
                    </span>
                  </div>
                )}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => void handleUploadCover(e)}
              />
              <div className="flex items-center gap-2 pt-0.5">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="flex-1"
                  disabled={uploadingCover}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{uploadingCover ? "Mengunggah..." : "Unggah Poster"}</span>
                </Button>
                {form.coverUrl && (
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    onClick={() => setForm({ ...form, coverUrl: "" })}
                    aria-label="Hapus poster"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                )}
              </div>
              <p className="text-xs text-[#9CA3AF] leading-relaxed">
                Otomatis saat pilih judul, atau unggah manual (JPG/PNG/WebP, maks 2 MB).
              </p>
            </div>

            {/* Kolom Kanan (7/12): Input Form Konsisten (Jarak Label 8px) */}
            <div className="sm:col-span-7 space-y-5">
              {/* Judul Game + Dropdown tepat 3 baris utuh */}
              <div className="relative flex flex-col gap-2">
                <Label htmlFor="g-title" className="mb-0">
                  Judul Game
                </Label>
                <div className="relative">
                  <Input
                    id="g-title"
                    required
                    autoComplete="off"
                    placeholder="Ketik judul game (mis. EA FC 27, Tekken 8)..."
                    value={form.title}
                    onFocus={() => {
                      if (searchHits.length > 0) setDropdownOpen(true);
                    }}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                  />
                  {searching && (
                    <Loader2 className="absolute right-3 top-3 h-4 w-4 animate-spin text-[#F5B800]" />
                  )}
                </div>
                {dropdownOpen && searchHits.length > 0 && (
                  <div className="absolute left-0 right-0 top-full z-30 mt-1 max-h-[194px] overflow-y-auto divide-y divide-[#1F232E] border border-[#F5B800]/60 bg-[#0E1015]">
                    {searchHits.map((hit) => (
                      <button
                        key={hit.id}
                        type="button"
                        onClick={() => applySearchHit(hit)}
                        className="flex h-[64px] w-full items-center gap-3 px-2.5 text-left hover:bg-[#191C24] cursor-pointer"
                      >
                        {hit.coverUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={hit.coverUrl}
                            alt={hit.title}
                            className="h-10 w-[72px] shrink-0 object-cover border border-[#262A36]"
                          />
                        ) : (
                          <div className="h-10 w-[72px] shrink-0 bg-[#12141A] border border-[#262A36] flex items-center justify-center">
                            <Gamepad2 className="h-4 w-4 text-[#3A4052]" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <p className="truncate text-xs font-semibold text-[#F3F4F6]">
                            {hit.title}
                          </p>
                          <p className="truncate text-xs text-[#9CA3AF]">
                            {hit.genre || (hit.source === "RAWG_PS" ? "PlayStation" : "Katalog")}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Genre (Read-only konsisten dengan style Input) */}
              <div className="flex flex-col gap-2">
                <Label className="mb-0">Genre (Otomatis)</Label>
                <div className="min-h-10 px-3 py-2 border border-[#262A36] bg-[#090A0D] flex items-center text-sm text-[#D1D5DB]">
                  {form.genre || (
                    <span className="text-[#6B7280]">Terisi otomatis saat memilih judul</span>
                  )}
                </div>
              </div>

              {/* Maksimal Pemain */}
              <div className="flex flex-col gap-2">
                <Label className="mb-0">Maksimal Pemain</Label>
                <div className="h-10 border border-[#262A36] bg-[#0E1015] px-1.5 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={form.maxPlayers <= 1}
                    onClick={() =>
                      setForm({ ...form, maxPlayers: Math.max(1, form.maxPlayers - 1) })
                    }
                    aria-label="Kurangi maksimal pemain"
                    className="h-7 w-8 border border-[#262A36] bg-[#12141A] hover:border-[#F5B800] hover:text-[#F5B800] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35"
                  >
                    <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <span className="font-mono text-xs font-bold text-[#F3F4F6] tabular-nums">
                    {form.maxPlayers} Pemain Lokal
                  </span>
                  <button
                    type="button"
                    disabled={form.maxPlayers >= 16}
                    onClick={() =>
                      setForm({ ...form, maxPlayers: Math.min(16, form.maxPlayers + 1) })
                    }
                    aria-label="Tambah maksimal pemain"
                    className="h-7 w-8 border border-[#262A36] bg-[#12141A] hover:border-[#F5B800] hover:text-[#F5B800] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Tampilkan di Beranda — Flat bg-[#0E1015] tanpa nested border */}
              <div className="bg-[#0E1015] p-3.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    className={`flex items-center gap-2.5 ${
                      canTogglePopularOn ? "cursor-pointer" : "cursor-not-allowed opacity-60"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={form.isPopular}
                      disabled={!canTogglePopularOn && !form.isPopular}
                      onChange={(e) => setForm({ ...form, isPopular: e.target.checked })}
                      className="h-4 w-4 accent-[#F5B800] shrink-0"
                    />
                    <span className="font-display text-xs font-bold uppercase tracking-[0.04em] text-[#F3F4F6]">
                      Tampilkan di Beranda
                    </span>
                  </label>
                  <span
                    className={`font-mono text-xs font-bold tabular-nums ${
                      counts.popular >= MAX_POPULAR_GAMES ? "text-[#F5B800]" : "text-[#9CA3AF]"
                    }`}
                  >
                    {counts.popular}/{MAX_POPULAR_GAMES} Slot
                  </span>
                </div>
                <p className="text-xs text-[#9CA3AF] leading-relaxed">
                  {!canTogglePopularOn && !form.isPopular
                    ? `Kuota ${MAX_POPULAR_GAMES} game unggulan di Beranda sudah penuh. Lepas centang game populer lain terlebih dahulu.`
                    : `Halaman utama menampilkan maksimal ${MAX_POPULAR_GAMES} game populer pilihan.`}
                </p>
              </div>
            </div>
          </div>

          <div className="px-5 sm:px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[#1F232E] flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 shrink-0">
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
              {isPending ? "Menyimpan..." : "Simpan Game"}
            </Button>
          </div>
        </form>
      </AnimatedOverlay>

      {/* Zone-Grouped Multi-select Unit Mapping Modal (0 nested cards, chrome seragam) */}
      <AnimatedOverlay
        open={Boolean(mappingGame)}
        onClose={() => !isPending && setMappingGame(null)}
        ariaLabel="Mapping Unit Game"
        variant="responsive"
        panelClassName="w-full sm:max-w-2xl max-h-[88dvh] flex flex-col bg-[#12141A] border-t sm:border border-[#262A36]"
      >
        {mappingGame && (
          <>
            <div className="px-5 sm:px-6 py-4 border-b border-[#1F232E] flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6] truncate">
                  Mapping Unit - {mappingGame.title}
                </h2>
                <p className="text-xs text-[#9CA3AF] mt-0.5">
                  <strong className="font-mono text-[#F5B800] tabular-nums">
                    {selectedUnitIds.length}
                  </strong>{" "}
                  dari{" "}
                  <strong className="font-mono text-[#F3F4F6] tabular-nums">{units.length}</strong>{" "}
                  unit aktif terpilih
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setMappingGame(null)}
                aria-label="Tutup modal mapping"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
            <div className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1">
              {(() => {
                const ps5Ids = units.filter((u) => u.consoleType === "PS5").map((u) => u.id);
                const isAllSelected = selectedUnitIds.length === units.length && units.length > 0;
                const isPs5Only =
                  ps5Ids.length > 0 &&
                  selectedUnitIds.length === ps5Ids.length &&
                  ps5Ids.every((id) => selectedUnitIds.includes(id));
                const isNoneSelected = selectedUnitIds.length === 0;
                return (
                  <div
                    className="grid grid-cols-3 gap-1.5"
                    role="group"
                    aria-label="Preset pilihan unit"
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedUnitIds(units.map((u) => u.id))}
                      className={`h-9 px-2.5 border text-center font-display text-xs font-bold uppercase tracking-[0.06em] transition-colors cursor-pointer whitespace-nowrap ${
                        isAllSelected
                          ? "border-[#F5B800] bg-[#F5B800]/15 text-[#F5B800]"
                          : "border-[#262A36] bg-[#0E1015] text-[#9CA3AF] hover:bg-[#191C24] hover:border-[#3A4052] hover:text-[#F3F4F6]"
                      }`}
                    >
                      Semua Unit
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedUnitIds(ps5Ids)}
                      className={`h-9 px-2.5 border text-center font-display text-xs font-bold uppercase tracking-[0.06em] transition-colors cursor-pointer whitespace-nowrap ${
                        isPs5Only
                          ? "border-[#F5B800] bg-[#F5B800]/15 text-[#F5B800]"
                          : "border-[#262A36] bg-[#0E1015] text-[#9CA3AF] hover:bg-[#191C24] hover:border-[#3A4052] hover:text-[#F3F4F6]"
                      }`}
                    >
                      PS5 / VIP
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedUnitIds([])}
                      className={`h-9 px-2.5 border text-center font-display text-xs font-bold uppercase tracking-[0.06em] transition-colors cursor-pointer whitespace-nowrap ${
                        isNoneSelected
                          ? "border-[#F43F5E]/60 bg-[#1B1114] text-[#F87171]"
                          : "border-[#262A36] bg-[#0E1015] text-[#9CA3AF] hover:bg-[#191C24] hover:border-[#3A4052] hover:text-[#F87171]"
                      }`}
                    >
                      Kosongkan
                    </button>
                  </div>
                );
              })()}

              <div className="divide-y divide-[#1F232E]">
                {unitsByZone.map(({ zoneName, zoneUnits }) => {
                  const zoneIds = zoneUnits.map((u) => u.id);
                  const selectedInZone = zoneIds.filter((id) =>
                    selectedUnitIds.includes(id),
                  ).length;
                  const allSelectedInZone = selectedInZone === zoneIds.length;

                  return (
                    <div key={zoneName} className="py-4 first:pt-0 last:pb-0 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                            {zoneName}
                          </span>
                          <span className="font-mono text-xs text-[#9CA3AF] tabular-nums">
                            {selectedInZone}/{zoneIds.length}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            if (allSelectedInZone) {
                              setSelectedUnitIds((prev) =>
                                prev.filter((id) => !zoneIds.includes(id)),
                              );
                            } else {
                              setSelectedUnitIds((prev) =>
                                Array.from(new Set([...prev, ...zoneIds])),
                              );
                            }
                          }}
                          className="font-display text-xs font-bold uppercase tracking-[0.05em] text-[#F5B800] hover:text-[#FFD026] cursor-pointer"
                        >
                          {allSelectedInZone ? "Lepas Zona" : "Pilih Zona"}
                        </button>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {zoneUnits.map((u) => {
                          const checked = selectedUnitIds.includes(u.id);
                          return (
                            <button
                              key={u.id}
                              type="button"
                              onClick={() => toggleUnit(u.id)}
                              className={cn(
                                "h-10 px-3 border text-left transition-colors cursor-pointer flex items-center justify-between gap-2",
                                checked
                                  ? "bg-[#F5B800]/15 border-[#F5B800] text-[#F3F4F6]"
                                  : "bg-[#0E1015] border-[#262A36] text-[#9CA3AF] hover:border-[#3A4052] hover:text-[#F3F4F6]",
                              )}
                            >
                              <span className="font-display text-xs font-bold uppercase truncate">
                                {u.code}
                              </span>
                              {checked && (
                                <Check className="h-3.5 w-3.5 text-[#F5B800] shrink-0" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="px-5 sm:px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[#1F232E] flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 shrink-0">
              <Button
                variant="secondary"
                className="w-full sm:w-auto"
                onClick={() => setMappingGame(null)}
              >
                Batal
              </Button>
              <Button
                variant="primary"
                className="w-full sm:w-auto"
                disabled={isPending}
                onClick={handleSaveMapping}
              >
                {isPending ? "Menyimpan..." : "Simpan Mapping"}
              </Button>
            </div>
          </>
        )}
      </AnimatedOverlay>

      {/* Archive Confirmation Modal */}
      <AnimatedOverlay
        open={Boolean(archiveTarget)}
        onClose={() => !isPending && setArchiveTarget(null)}
        ariaLabel="Konfirmasi Arsip Game"
        variant="dialog"
        panelClassName="w-full max-w-md bg-[#12141A] border border-[#262A36]"
      >
        {archiveTarget && (
          <>
            <div className="px-5 sm:px-6 py-4 border-b border-[#1F232E] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[#F87171]">
                <Archive className="h-4 w-4 shrink-0" aria-hidden="true" />
                <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em]">
                  Arsipkan Game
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
            <div className="p-5 sm:p-6 space-y-2 text-xs text-[#D1D5DB] leading-relaxed">
              <p>
                Game <strong className="text-[#F3F4F6]">{archiveTarget.title}</strong> akan
                disembunyikan dari katalog, Beranda, dan filter Denah Unit.
              </p>
              <p className="text-[#9CA3AF]">
                Riwayat turnamen tetap aman, dan game bisa diaktifkan kembali kapan saja lewat tab{" "}
                <strong className="text-[#F5B800]">Arsip</strong>.
              </p>
            </div>
            <div className="px-5 sm:px-6 py-4 border-t border-[#1F232E] flex justify-end gap-2.5">
              <Button variant="secondary" onClick={() => setArchiveTarget(null)}>
                Batal
              </Button>
              <Button variant="destructive" disabled={isPending} onClick={executeArchive}>
                {isPending ? "Mengarsipkan..." : "Ya, Arsipkan"}
              </Button>
            </div>
          </>
        )}
      </AnimatedOverlay>

      {/* Restore Confirmation Modal */}
      <AnimatedOverlay
        open={Boolean(restoreTarget)}
        onClose={() => !isPending && setRestoreTarget(null)}
        ariaLabel="Konfirmasi Pulihkan Game"
        variant="dialog"
        panelClassName="w-full max-w-md bg-[#12141A] border border-[#262A36]"
      >
        {restoreTarget && (
          <>
            <div className="px-5 sm:px-6 py-4 border-b border-[#1F232E] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[#38B764]">
                <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                  Pulihkan Game
                </h2>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setRestoreTarget(null)}
                aria-label="Tutup"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
            <div className="p-5 sm:p-6 text-xs text-[#D1D5DB] leading-relaxed">
              Aktifkan kembali game <strong className="text-[#F3F4F6]">{restoreTarget.title}</strong>{" "}
              ke Katalog Game aktif? Game akan langsung muncul kembali di filter Denah Unit.
            </div>
            <div className="px-5 sm:px-6 py-4 border-t border-[#1F232E] flex justify-end gap-2.5">
              <Button variant="secondary" onClick={() => setRestoreTarget(null)}>
                Batal
              </Button>
              <Button variant="primary" disabled={isPending} onClick={executeRestore}>
                {isPending ? "Memulihkan..." : "Ya, Pulihkan Game"}
              </Button>
            </div>
          </>
        )}
      </AnimatedOverlay>
    </div>
  );
}
