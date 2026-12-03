"use client";

import { Ban, Play, Plus, Rocket } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatEnumLabel } from "@/lib/labels";
import { formatRupiah } from "@/lib/money";
import {
  cancelTournamentAction,
  createTournamentAction,
  generateBracketAction,
  publishTournamentAction,
} from "@/server/actions/tournament.actions";

interface AdminTournamentRow {
  id: string;
  title: string;
  gameTitle: string;
  status: string;
  startAtLabel: string;
  capacity: number;
  confirmedCount: number;
  entryFee: number;
  blockedUnits: string[];
}

interface AdminTournamentsClientProps {
  tournaments: AdminTournamentRow[];
  games: Array<{ id: string; title: string }>;
  units: Array<{ id: string; code: string; name: string; consoleType: string }>;
}

export function AdminTournamentsClient({
  tournaments,
  games,
  units,
}: AdminTournamentsClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [title, setTitle] = useState("");
  const [gameId, setGameId] = useState(games[0]?.id ?? "");
  const [description, setDescription] = useState("Turnamen komunitas PadDock sistem gugur.");
  const [rules, setRules] = useState("Single elimination, 10 menit per match, keputusan wasit mutlak.");
  const [prizeInfo, setPrizeInfo] = useState("Juara 1: Rp 250.000 + Voucher 3 Jam");
  const [startAt, setStartAt] = useState("");
  const [endAt, setEndAt] = useState("");
  const [capacity, setCapacity] = useState<4 | 8 | 16>(8);
  const [entryFee, setEntryFee] = useState("0");
  const [entryFeeMinutes, setEntryFeeMinutes] = useState("");

  const [publishUnitIds, setPublishUnitIds] = useState<Record<string, string[]>>({});

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await createTournamentAction({
        title,
        gameId,
        description,
        rules,
        prizeInfo,
        startAt: new Date(startAt).toISOString(),
        endAt: new Date(endAt).toISOString(),
        capacity,
        entryFee: Number(entryFee || "0"),
        entryFeeMinutes: entryFeeMinutes ? Number(entryFeeMinutes) : null,
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success("Turnamen DRAFT berhasil dibuat.");
      setTitle("");
      router.refresh();
    });
  }

  function toggleUnit(tournamentId: string, unitId: string) {
    setPublishUnitIds((prev) => {
      const curr = prev[tournamentId] ?? [];
      return {
        ...prev,
        [tournamentId]: curr.includes(unitId)
          ? curr.filter((x) => x !== unitId)
          : [...curr, unitId],
      };
    });
  }

  function handlePublish(tournamentId: string) {
    const selected = publishUnitIds[tournamentId] ?? [];
    if (selected.length === 0) {
      toast.error("Pilih minimal 1 unit konsol untuk diblokir.");
      return;
    }
    startTransition(async () => {
      const res = await publishTournamentAction({ tournamentId, unitIds: selected });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success("Turnamen dipublikasikan & unit berhasil dikunci!");
      router.refresh();
    });
  }

  function handleGenerateBracket(tournamentId: string) {
    startTransition(async () => {
      const res = await generateBracketAction({ tournamentId });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(`Bracket ${res.data.bracketSize} slot dibuat! Turnamen dimulai.`);
      router.refresh();
    });
  }

  function handleCancel(tournamentId: string) {
    startTransition(async () => {
      const res = await cancelTournamentAction({ tournamentId, reason: "Dibatalkan admin" });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success("Turnamen dibatalkan & blokir unit dilepas.");
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      {/* Form Buat Turnamen */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base uppercase">
            <Plus className="h-4 w-4 text-[#F5B800]" />
            Buat Turnamen Baru (DRAFT)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="t-title">Judul Turnamen</Label>
              <Input
                id="t-title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="PadDock FC 25 Weekly Cup"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="t-game">Game</Label>
              <select
                id="t-game"
                value={gameId}
                onChange={(e) => setGameId(e.target.value)}
                className="h-10 w-full border border-[#232835] bg-[#0B0C10] px-3 text-sm text-[#F4F6FA]"
              >
                {games.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="t-start">Waktu Mulai</Label>
              <Input
                id="t-start"
                type="datetime-local"
                required
                value={startAt}
                onChange={(e) => setStartAt(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="t-end">Waktu Selesai</Label>
              <Input
                id="t-end"
                type="datetime-local"
                required
                value={endAt}
                onChange={(e) => setEndAt(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="t-cap">Kapasitas Bracket</Label>
              <select
                id="t-cap"
                value={capacity}
                onChange={(e) => setCapacity(Number(e.target.value) as 4 | 8 | 16)}
                className="h-10 w-full border border-[#232835] bg-[#0B0C10] px-3 text-sm text-[#F4F6FA]"
              >
                <option value={4}>4 Peserta</option>
                <option value={8}>8 Peserta</option>
                <option value={16}>16 Peserta</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label htmlFor="t-fee">Biaya (Rp, 0=Gratis)</Label>
                <Input
                  id="t-fee"
                  type="number"
                  min={0}
                  value={entryFee}
                  onChange={(e) => setEntryFee(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="t-min">Opsi Saldo (Mnt)</Label>
                <Input
                  id="t-min"
                  type="number"
                  min={0}
                  value={entryFeeMinutes}
                  onChange={(e) => setEntryFeeMinutes(e.target.value)}
                  placeholder="Opsional"
                />
              </div>
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <Label htmlFor="t-prize">Info Hadiah</Label>
              <Input
                id="t-prize"
                value={prizeInfo}
                onChange={(e) => setPrizeInfo(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="t-desc">Deskripsi</Label>
              <Input
                id="t-desc"
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="t-rules">Peraturan Singkat</Label>
              <Input
                id="t-rules"
                required
                value={rules}
                onChange={(e) => setRules(e.target.value)}
              />
            </div>

            <div className="md:col-span-2">
              <Button type="submit" variant="primary" disabled={isPending}>
                Simpan Turnamen (DRAFT)
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Daftar Turnamen */}
      <div className="space-y-3">
        {tournaments.map((t) => (
          <Card key={t.id}>
            <CardContent className="space-y-3 py-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/tournaments/${t.id}`}
                      className="font-display text-base font-bold uppercase text-[#F4F6FA] hover:text-[#F5B800]"
                    >
                      {t.title}
                    </Link>
                    <Badge variant="tournament-subtle">{formatEnumLabel(t.status)}</Badge>
                  </div>
                  <p className="mt-0.5 text-[#9CA3AF]">
                    {t.gameTitle} · {t.startAtLabel} · {t.confirmedCount}/{t.capacity} peserta ·{" "}
                    {t.entryFee === 0 ? "Gratis" : formatRupiah(t.entryFee)}
                  </p>
                  {t.blockedUnits.length > 0 && (
                    <p className="mt-0.5 font-mono text-[11px] text-[#A78BFA]">
                      Unit terkunci: {t.blockedUnits.join(", ")}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {t.status === "OPEN_REGISTRATION" && (
                    <Button
                      type="button"
                      variant="tournament"
                      size="sm"
                      disabled={isPending}
                      onClick={() => handleGenerateBracket(t.id)}
                    >
                      <Play className="mr-1 h-3.5 w-3.5" />
                      Generate Bracket
                    </Button>
                  )}
                  {(t.status === "DRAFT" ||
                    t.status === "OPEN_REGISTRATION" ||
                    t.status === "ONGOING") && (
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      disabled={isPending}
                      onClick={() => handleCancel(t.id)}
                    >
                      <Ban className="mr-1 h-3.5 w-3.5" />
                      Batalkan
                    </Button>
                  )}
                </div>
              </div>

              {t.status === "DRAFT" && (
                <div className="border-t border-[#232835] pt-3 space-y-2">
                  <p className="font-semibold uppercase text-[#9CA3AF]">
                    Pilih Unit untuk Diblokir saat Publikasi:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {units.map((u) => {
                      const active = (publishUnitIds[t.id] ?? []).includes(u.id);
                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => toggleUnit(t.id, u.id)}
                          className={`border px-2.5 py-1 font-mono text-[11px] ${
                            active
                              ? "border-[#8B5CF6] bg-[#8B5CF6] font-bold text-[#FFFFFF]"
                              : "border-[#232835] bg-[#0B0C10] text-[#9CA3AF]"
                          }`}
                        >
                          {u.code}
                        </button>
                      );
                    })}
                  </div>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    disabled={isPending}
                    onClick={() => handlePublish(t.id)}
                  >
                    <Rocket className="mr-1.5 h-3.5 w-3.5" />
                    Publikasikan &amp; Blokir Unit
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
