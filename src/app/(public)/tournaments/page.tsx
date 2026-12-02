import { Calendar, Trophy, Users } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatRupiah } from "@/lib/money";
import { formatWibDateTime } from "@/lib/time";
import { listPublicTournaments } from "@/server/services/tournament.service";

const STATUS_META: Record<
  string,
  { label: string; variant: "tournament" | "available" | "neutral" }
> = {
  OPEN_REGISTRATION: { label: "BUKA PENDAFTARAN", variant: "available" },
  ONGOING: { label: "BERLANGSUNG", variant: "tournament" },
  COMPLETED: { label: "SELESAI", variant: "neutral" },
};

export default async function PublicTournamentsPage() {
  const tournaments = await listPublicTournaments();

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <div>
        <h1 className="font-display text-3xl font-bold uppercase tracking-[-0.01em]">
          Mini-Tournament PadDock
        </h1>
        <p className="text-sm text-[#9CA3AF]">
          Kompetisi sistem gugur (Single Elimination) di arena PadDock. Daftar langsung atau pantau
          bracket live.
        </p>
      </div>

      {tournaments.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-[#9CA3AF]">
            Belum ada turnamen yang dipublikasikan saat ini.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {tournaments.map((t) => {
            const meta = STATUS_META[t.status] ?? {
              label: t.status,
              variant: "neutral" as const,
            };
            return (
              <Link key={t.id} href={`/tournaments/${t.id}`} className="block">
                <Card className="h-full border-t-2 border-t-[#8B5CF6] transition-colors hover:border-[#F5B800]">
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant={meta.variant}>{meta.label}</Badge>
                      <span className="font-mono text-xs text-[#A78BFA]">{t.gameTitle}</span>
                    </div>
                    <CardTitle className="mt-2 text-lg uppercase">{t.title}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-xs">
                    <div className="flex items-center gap-2 text-[#9CA3AF]">
                      <Calendar className="h-3.5 w-3.5 shrink-0 text-[#F5B800]" />
                      <span className="font-mono tabular-nums">
                        {formatWibDateTime(new Date(t.startAt))}
                      </span>
                    </div>
                    <div className="flex items-center justify-between border-t border-[#232835] pt-3">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[#F4F6FA] tabular-nums">
                        <Users className="h-3.5 w-3.5 text-[#A78BFA]" />
                        {t.registeredCount} / {t.capacity} Peserta
                      </span>
                      <span className="font-mono font-bold text-[#F5B800] tabular-nums">
                        {t.entryFee === 0 ? "GRATIS" : formatRupiah(t.entryFee)}
                      </span>
                    </div>
                    {t.prizeInfo && (
                      <p className="flex items-center gap-1.5 text-[11px] text-[#9CA3AF]">
                        <Trophy className="h-3.5 w-3.5 shrink-0 text-[#F5B800]" />
                        <span className="truncate">{t.prizeInfo}</span>
                      </p>
                    )}
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
