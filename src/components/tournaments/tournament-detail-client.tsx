"use client";

import { Ban, Trophy, UserCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { SandboxNotice } from "@/components/shared/sandbox-notice";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatRupiah } from "@/lib/money";
import {
  cancelMyTournamentRegistrationAction,
  registerTournamentAction,
} from "@/server/actions/tournament.actions";

interface BracketMatch {
  id: string;
  roundNumber: number;
  matchNumber: number;
  status: string;
  participantAName: string | null;
  participantBName: string | null;
  scoreA: number | null;
  scoreB: number | null;
  winnerId: string | null;
  participantAId: string | null;
  participantBId: string | null;
  winReason: string | null;
}

interface TournamentDetailClientProps {
  tournamentId: string;
  status: string;
  entryFee: number;
  entryFeeMinutes: number | null;
  capacity: number;
  registeredCount: number;
  isLoggedIn: boolean;
  isCustomer: boolean;
  simulatorEnabled: boolean;
  myRegistration: {
    id: string;
    status: string;
    pendingPayment: {
      id: string;
      orderId: string;
      amount: number;
      expiresAtIso: string | null;
    } | null;
  } | null;
  initialMatches: BracketMatch[];
  championName: string | null;
  runnerUpName: string | null;
}

export function TournamentDetailClient({
  tournamentId,
  status,
  entryFee,
  entryFeeMinutes,
  capacity,
  registeredCount,
  isLoggedIn,
  isCustomer,
  simulatorEnabled,
  myRegistration,
  initialMatches,
  championName,
  runnerUpName,
}: TournamentDetailClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [matches, setMatches] = useState(initialMatches);
  const [champion, setChampion] = useState(championName);
  const [runnerUp, setRunnerUp] = useState(runnerUpName);
  const [freshPending, setFreshPending] = useState<{
    paymentId: string;
    orderId: string;
    amount: number;
    expiresAt: string;
  } | null>(null);

  // Live polling bracket saat ONGOING
  useEffect(() => {
    if (status !== "ONGOING") return;
    const id = setInterval(async () => {
      const res = await fetch(`/api/tournaments/${tournamentId}/bracket`, { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as {
        championName: string | null;
        runnerUpName: string | null;
        matches: BracketMatch[];
      };
      setMatches(json.matches);
      setChampion(json.championName);
      setRunnerUp(json.runnerUpName);
    }, 15_000);
    return () => clearInterval(id);
  }, [status, tournamentId]);

  function handleRegister(method: "FREE" | "MIDTRANS" | "BALANCE") {
    startTransition(async () => {
      const res = await registerTournamentAction({
        tournamentId,
        paymentMethod: method,
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      if (res.data.payment) {
        toast.success("Slot turnamen dikunci 15 menit. Selesaikan pembayaran.");
        setFreshPending(res.data.payment);
      } else {
        toast.success("Pendaftaran turnamen terkonfirmasi!");
        router.refresh();
      }
    });
  }

  function handleCancelReg() {
    startTransition(async () => {
      const res = await cancelMyTournamentRegistrationAction({ tournamentId });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success("Pendaftaran turnamen dibatalkan.");
      setFreshPending(null);
      router.refresh();
    });
  }

  const rounds = Array.from(new Set(matches.map((m) => m.roundNumber))).sort((a, b) => a - b);
  const totalRounds = rounds.length;

  function roundLabel(r: number) {
    if (r === totalRounds) return "FINAL";
    if (r === totalRounds - 1) return "SEMIFINAL";
    return `BABAK ${r}`;
  }

  return (
    <div className="space-y-6">
      {/* Banner Juara */}
      {champion && (
        <Card className="border-l-4 border-l-[#F5B800] bg-[#191C24]">
          <CardContent className="flex flex-wrap items-center justify-between gap-4 py-4">
            <div className="flex items-center gap-3">
              <Trophy className="h-7 w-7 text-[#F5B800]" />
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#F5B800]">
                  JUARA TURNAMEN
                </p>
                <p className="font-display text-xl font-bold text-[#F4F6FA]">{champion}</p>
              </div>
            </div>
            {runnerUp && (
              <div className="text-right">
                <p className="text-[11px] uppercase tracking-[0.06em] text-[#9CA3AF]">RUNNER-UP</p>
                <p className="font-semibold text-[#F4F6FA]">{runnerUp}</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Aksi Pendaftaran Pelanggan */}
      {status === "OPEN_REGISTRATION" && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base uppercase">Pendaftaran Peserta</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {freshPending ? (
              <SandboxNotice
                paymentId={freshPending.paymentId}
                orderId={freshPending.orderId}
                amount={freshPending.amount}
                expiresAtIso={freshPending.expiresAt}
                simulatorEnabled={simulatorEnabled}
                onSettled={() => {
                  setFreshPending(null);
                  router.refresh();
                }}
              />
            ) : myRegistration?.status === "PENDING_PAYMENT" && myRegistration.pendingPayment ? (
              <SandboxNotice
                paymentId={myRegistration.pendingPayment.id}
                orderId={myRegistration.pendingPayment.orderId}
                amount={myRegistration.pendingPayment.amount}
                expiresAtIso={myRegistration.pendingPayment.expiresAtIso}
                simulatorEnabled={simulatorEnabled}
                onSettled={() => router.refresh()}
              />
            ) : myRegistration?.status === "CONFIRMED" ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#10B981]">
                  <UserCheck className="h-4 w-4" />
                  Kamu terdaftar sebagai peserta resmi!
                </span>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  disabled={isPending}
                  onClick={handleCancelReg}
                >
                  <Ban className="mr-1.5 h-3.5 w-3.5" />
                  Batalkan Pendaftaran
                </Button>
              </div>
            ) : !isLoggedIn ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[#9CA3AF]">
                  Login sebagai Customer untuk mendaftar turnamen ini.
                </p>
                <Link href={`/login?callbackUrl=/tournaments/${tournamentId}`}>
                  <Button variant="primary" size="sm">
                    Login untuk Daftar
                  </Button>
                </Link>
              </div>
            ) : !isCustomer ? (
              <p className="text-xs text-[#9CA3AF]">
                Pendaftaran peserta hanya tersedia untuk akun Customer.
              </p>
            ) : registeredCount >= capacity ? (
              <Badge variant="critical">KUOTA PENUH ({registeredCount}/{capacity})</Badge>
            ) : (
              <div className="flex flex-wrap gap-2">
                {entryFee === 0 ? (
                  <Button
                    type="button"
                    variant="tournament"
                    disabled={isPending}
                    onClick={() => handleRegister("FREE")}
                  >
                    Daftar Gratis Sekarang
                  </Button>
                ) : (
                  <>
                    <Button
                      type="button"
                      variant="tournament"
                      disabled={isPending}
                      onClick={() => handleRegister("MIDTRANS")}
                    >
                      Daftar via Midtrans ({formatRupiah(entryFee)})
                    </Button>
                    {entryFeeMinutes && entryFeeMinutes > 0 && (
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={isPending}
                        onClick={() => handleRegister("BALANCE")}
                      >
                        Daftar via Saldo ({entryFeeMinutes} mnt)
                      </Button>
                    )}
                  </>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Bracket Tree */}
      {matches.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between text-base uppercase">
              <span>Bracket Single Elimination</span>
              {status === "ONGOING" && <Badge variant="tournament">LIVE POLLING</Badge>}
            </CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <div className="flex min-w-[640px] gap-6">
              {rounds.map((r) => {
                const roundMatches = matches.filter((m) => m.roundNumber === r);
                return (
                  <div key={r} className="flex-1 space-y-3">
                    <p className="border-b border-[#232835] pb-1.5 text-center font-display text-xs font-bold uppercase tracking-[0.08em] text-[#A78BFA]">
                      {roundLabel(r)}
                    </p>
                    <div className="flex flex-col justify-around gap-4">
                      {roundMatches.map((m) => {
                        const aWon = Boolean(m.winnerId && m.winnerId === m.participantAId);
                        const bWon = Boolean(m.winnerId && m.winnerId === m.participantBId);
                        return (
                          <div
                            key={m.id}
                            className="border border-[#232835] bg-[#0B0C10] text-xs"
                          >
                            <div className="flex items-center justify-between border-b border-[#232835] bg-[#12141A] px-2.5 py-1 text-[10px] font-mono text-[#9CA3AF]">
                              <span>M{m.matchNumber}</span>
                              <span>
                                {m.winReason === "WALKOVER"
                                  ? "WO"
                                  : m.status === "BYE"
                                    ? "BYE"
                                    : m.status}
                              </span>
                            </div>
                            <div
                              className={`flex items-center justify-between border-b border-[#232835] px-2.5 py-2 ${
                                aWon ? "bg-[#F5B800]/10 font-bold text-[#F5B800]" : "text-[#F4F6FA]"
                              }`}
                            >
                              <span className="truncate">{m.participantAName ?? "TBD / BYE"}</span>
                              <span className="font-mono tabular-nums">{m.scoreA ?? "-"}</span>
                            </div>
                            <div
                              className={`flex items-center justify-between px-2.5 py-2 ${
                                bWon ? "bg-[#F5B800]/10 font-bold text-[#F5B800]" : "text-[#F4F6FA]"
                              }`}
                            >
                              <span className="truncate">{m.participantBName ?? "TBD / BYE"}</span>
                              <span className="font-mono tabular-nums">{m.scoreB ?? "-"}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
