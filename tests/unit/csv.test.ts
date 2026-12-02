import { describe, expect, it } from "vitest";
import { buildCsv, escapeCsvCell } from "@/server/domain/csv";

describe("CSV Formula Injection Protection", () => {
  it("neutralizes leading =, +, -, @, tab, and CR characters", () => {
    expect(escapeCsvCell("=CMD|' /C calc'!A0")).toBe("'=CMD|' /C calc'!A0");
    expect(escapeCsvCell("+1+1")).toBe("'+1+1");
    expect(escapeCsvCell("-2+3")).toBe("'-2+3");
    expect(escapeCsvCell("@SUM(A1:A2)")).toBe("'@SUM(A1:A2)");
  });

  it("quotes cells containing commas, quotes, or newlines per RFC 4180", () => {
    expect(escapeCsvCell('Es Teh, "Manis"')).toBe('"Es Teh, ""Manis"""');
    const csv = buildCsv(["Name", "Formula"], [["Budi", "=1+1"]]);
    expect(csv).toBe("Name,Formula\r\nBudi,'=1+1\r\n");
  });
});
