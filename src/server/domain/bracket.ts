import type { BracketSlot, MatchStatus, WinReason } from "@prisma/client";
import { DomainError } from "@/lib/errors";

export interface GeneratedMatch {
  roundNumber: number;
  matchNumber: number;
  status: MatchStatus;
  participantAId: string | null;
  participantBId: string | null;
  winnerId: string | null;
  winReason: WinReason | null;
  nextRoundNumber: number | null;
  nextMatchNumber: number | null;
  nextSlot: BracketSlot | null;
}

export interface GeneratedBracket {
  bracketSize: 4 | 8 | 16;
  totalRounds: number;
  matches: GeneratedMatch[];
}

// Urutan seed standar agar BYE tersebar seimbang di paruh atas & bawah
const SEED_ORDERS: Record<4 | 8 | 16, number[]> = {
  4: [1, 4, 2, 3],
  8: [1, 8, 4, 5, 2, 7, 3, 6],
  16: [1, 16, 8, 9, 4, 13, 5, 12, 2, 15, 7, 10, 3, 14, 6, 11],
};

export function resolveBracketSize(participantCount: number, maxCapacity = 16): 4 | 8 | 16 {
  if (participantCount < 2) {
    throw new DomainError(
      "NOT_ENOUGH_PARTICIPANTS",
      "Minimal 2 peserta terkonfirmasi untuk membuat bracket turnamen.",
    );
  }
  if (participantCount > maxCapacity || participantCount > 16) {
    throw new DomainError(
      "VALIDATION_ERROR",
      `Jumlah peserta (${participantCount}) melebihi kapasitas bracket maksimal (${Math.min(maxCapacity, 16)}).`,
    );
  }
  if (participantCount <= 4) return 4;
  if (participantCount <= 8) return 8;
  return 16;
}

/**
 * Generator Single-Elimination Bracket (4 / 8 / 16 slot).
 * - Peserta diurutkan berdasarkan seed (1..n).
 * - BYE ditempatkan deterministik untuk seed teratas (seimbang atas/bawah, tidak pernah 2 slot kosong).
 * - Penerima BYE langsung dimajukan ke slot babak ke-2.
 */
export function generateSingleEliminationBracket(
  orderedParticipantIds: string[],
  maxCapacity = 16,
): GeneratedBracket {
  const n = orderedParticipantIds.length;
  const bracketSize = resolveBracketSize(n, maxCapacity);
  const totalRounds = Math.log2(bracketSize);
  const seedOrder = SEED_ORDERS[bracketSize];

  // Map (round, match) -> GeneratedMatch
  const byKey = new Map<string, GeneratedMatch>();
  const keyOf = (r: number, m: number) => `${r}:${m}`;

  for (let round = 1; round <= totalRounds; round++) {
    const matchCount = bracketSize / 2 ** round;
    for (let matchNumber = 1; matchNumber <= matchCount; matchNumber++) {
      const hasNext = round < totalRounds;
      const nextRoundNumber = hasNext ? round + 1 : null;
      const nextMatchNumber = hasNext ? Math.ceil(matchNumber / 2) : null;
      const nextSlot: BracketSlot | null = hasNext
        ? matchNumber % 2 === 1
          ? "TOP"
          : "BOTTOM"
        : null;

      byKey.set(keyOf(round, matchNumber), {
        roundNumber: round,
        matchNumber,
        status: "PENDING",
        participantAId: null,
        participantBId: null,
        winnerId: null,
        winReason: null,
        nextRoundNumber,
        nextMatchNumber,
        nextSlot,
      });
    }
  }

  // Isi Round 1 sesuai seedOrder
  const round1MatchCount = bracketSize / 2;
  for (let m = 1; m <= round1MatchCount; m++) {
    const seedA = seedOrder[(m - 1) * 2]!;
    const seedB = seedOrder[(m - 1) * 2 + 1]!;
    const pA = seedA <= n ? orderedParticipantIds[seedA - 1]! : null;
    const pB = seedB <= n ? orderedParticipantIds[seedB - 1]! : null;

    const match = byKey.get(keyOf(1, m))!;
    match.participantAId = pA;
    match.participantBId = pB;

    if (pA && pB) {
      match.status = "READY";
    } else if (pA || pB) {
      const winner = pA ?? pB!;
      match.status = "BYE";
      match.winnerId = winner;
      match.winReason = "BYE";

      // Langsung majukan penerima BYE ke babak berikutnya
      if (match.nextRoundNumber && match.nextMatchNumber && match.nextSlot) {
        const nextMatch = byKey.get(keyOf(match.nextRoundNumber, match.nextMatchNumber))!;
        if (match.nextSlot === "TOP") {
          nextMatch.participantAId = winner;
        } else {
          nextMatch.participantBId = winner;
        }
        if (nextMatch.participantAId && nextMatch.participantBId) {
          nextMatch.status = "READY";
        }
      }
    }
  }

  const matches: GeneratedMatch[] = [];
  for (let round = 1; round <= totalRounds; round++) {
    const matchCount = bracketSize / 2 ** round;
    for (let matchNumber = 1; matchNumber <= matchCount; matchNumber++) {
      matches.push(byKey.get(keyOf(round, matchNumber))!);
    }
  }

  return { bracketSize, totalRounds, matches };
}
