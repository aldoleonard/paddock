import { describe, expect, it } from "vitest";
import { DomainError } from "@/lib/errors";
import { generateSingleEliminationBracket, resolveBracketSize } from "@/server/domain/bracket";

describe("Single-Elimination Bracket Generator", () => {
  it("rejects fewer than 2 participants", () => {
    expect(() => generateSingleEliminationBracket(["p1"], 8)).toThrow(DomainError);
  });

  it("generates valid brackets for every n from 2 to 16 with zero double-empty matches and auto BYE advancement", () => {
    for (let n = 2; n <= 16; n++) {
      const ids = Array.from({ length: n }, (_, i) => `P${i + 1}`);
      const size = resolveBracketSize(n, 16);
      const result = generateSingleEliminationBracket(ids, 16);

      expect(result.bracketSize).toBe(size);
      expect(result.matches).toHaveLength(size - 1);

      const round1 = result.matches.filter((m) => m.roundNumber === 1);
      expect(round1).toHaveLength(size / 2);

      // Tidak ada match Round 1 dengan 2 slot kosong
      for (const m of round1) {
        expect(m.participantAId !== null || m.participantBId !== null).toBe(true);
      }

      // Jumlah BYE = bracketSize - n
      const byes = round1.filter((m) => m.status === "BYE");
      expect(byes).toHaveLength(size - n);

      // Setiap penerima BYE otomatis masuk ke match babak 2
      const round2 = result.matches.filter((m) => m.roundNumber === 2);
      for (const b of byes) {
        expect(b.winnerId).toBeTruthy();
        expect(b.winReason).toBe("BYE");
        const target = round2.find((r2) => r2.matchNumber === b.nextMatchNumber)!;
        const slotVal = b.nextSlot === "TOP" ? target.participantAId : target.participantBId;
        expect(slotVal).toBe(b.winnerId);
      }
    }
  });
});
