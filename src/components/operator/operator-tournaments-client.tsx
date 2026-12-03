"use client";

import { Trophy } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatEnumLabel } from "@/lib/labels";
import { recordMatchScoreAction } from "@/server/actions/tournament.actions";

interface MatchItem {
  id: string;
  roundNumber: number;
  matchNumber: number;
  status: string;
  participantAId: string | null;
  participantBId: string | null;
  participantAName: string | null;
  participantBName: string | null;
  scoreA: number | null;
  scoreB: number | null;
  winnerId: string | null;
  winReason: string | null;
}

interface OngoingTournament {
  id: string;
  title: string;
  gameTitle: string;
  matches: MatchItem[];
}

export function OperatorTournamentsClient({ tournaments }: { tournaments: OngoingTournament[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [scores, setScores] = useState<Record<string, { a: string; b: string }>>({});

  function getScore(m: MatchItem) {
    return scores[m.id] ?? {
      a: m.scoreA != null ? String(m.scoreA) : "0",
      b: m.scoreB != null ? String(m.scoreB) : "0",
    };
  }

  function submitNormal(m: MatchItem) {
    const s = getScore(m);
    startTransition(async () => {
      const res = await recordMatchScoreAction({
        matchId: m.id,
        scoreA: Number(s.a),
        scoreB: Number(s.b),
        winReason: "NORMAL",
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(
        res.data.isFinal ? "Final selesai! Juara turnamen ditetapkan." : "Skor match disimpan.",
      );
      router.refresh();
    });
  }

  function submitWo(m: MatchItem, winnerId: string) {
    startTransition(async () => {
      const res = await recordMatchScoreAction({
        matchId: m.id,
        scoreA: winnerId === m.participantAId ? 1 : 0,
        scoreB: winnerId === m.participantBId ? 1 : 0,
        winReason: "WALKOVER",
        walkoverWinnerId: winnerId,
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success("Kemenangan Walkover (WO) dicatat.");
      router.refresh();
    });
  }

  if (tournaments.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-sm text-[#9CA3AF]">
          Tidak ada turnamen berstatus ONGOING saat ini.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {tournaments.map((t) => (
        <Card key={t.id} className="border-l-4 border-l-[#8B5CF6]">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-lg uppercase">
                <Trophy className="h-4 w-4 text-[#A78BFA]" />
                {t.title}
              </CardTitle>
              <Badge variant="tournament">{t.gameTitle}</Badge>
            </div>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-2">
            {t.matches
              .filter((m) => m.status === "READY" || m.status === "COMPLETED")
              .map((m) => {
                const s = getScore(m);
                return (
                  <div
                    key={m.id}
                    className="border border-[#232835] bg-[#0B0C10] p-3 space-y-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-[#A78BFA]">
                        Babak {m.roundNumber} · Match {m.matchNumber}
                      </span>
                      <Badge variant={m.status === "COMPLETED" ? "available" : "in-session"}>
                        {formatEnumLabel(m.status)}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-[1fr_64px] items-center gap-2">
                      <span className="truncate font-semibold text-[#F4F6FA]">
                        {m.participantAName ?? "TBD"}
                      </span>
                      <Input
                        type="number"
                        min={0}
                        value={s.a}
                        onChange={(e) =>
                          setScores((prev) => ({ ...prev, [m.id]: { ...s, a: e.target.value } }))
                        }
                        className="h-8 text-center font-mono"
                      />
                      <span className="truncate font-semibold text-[#F4F6FA]">
                        {m.participantBName ?? "TBD"}
                      </span>
                      <Input
                        type="number"
                        min={0}
                        value={s.b}
                        onChange={(e) =>
                          setScores((prev) => ({ ...prev, [m.id]: { ...s, b: e.target.value } }))
                        }
                        className="h-8 text-center font-mono"
                      />
                    </div>

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        disabled={isPending}
                        onClick={() => submitNormal(m)}
                      >
                        Simpan Skor
                      </Button>
                      {m.participantAId && (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={isPending}
                          onClick={() => submitWo(m, m.participantAId!)}
                        >
                          WO: {m.participantAName?.split(" ")[0]}
                        </Button>
                      )}
                      {m.participantBId && (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={isPending}
                          onClick={() => submitWo(m, m.participantBId!)}
                        >
                          WO: {m.participantBName?.split(" ")[0]}
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
