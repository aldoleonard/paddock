import { describe, expect, it } from "vitest";
import {
  computeMidtransSignature,
  mapMidtransStatus,
  verifyMidtransSignature,
} from "@/server/domain/midtrans-signature";

describe("Midtrans SHA-512 signature verification", () => {
  const serverKey = "SB-Mid-server-test-key-123";
  const orderId = "BKG-PADD-ABCD-1234";
  const statusCode = "200";
  const grossAmount = "30000.00";

  it("verifies a valid SHA-512 signature", () => {
    const sig = computeMidtransSignature({ orderId, statusCode, grossAmount, serverKey });
    expect(
      verifyMidtransSignature({
        orderId,
        statusCode,
        grossAmount,
        signatureKey: sig,
        serverKey,
      }),
    ).toBe(true);
  });

  it("rejects tampered grossAmount or wrong serverKey", () => {
    const sig = computeMidtransSignature({ orderId, statusCode, grossAmount, serverKey });
    expect(
      verifyMidtransSignature({
        orderId,
        statusCode,
        grossAmount: "1000.00",
        signatureKey: sig,
        serverKey,
      }),
    ).toBe(false);

    expect(
      verifyMidtransSignature({
        orderId,
        statusCode,
        grossAmount,
        signatureKey: "invalid-short-sig",
        serverKey,
      }),
    ).toBe(false);
  });
});

describe("mapMidtransStatus", () => {
  it("maps settlement, capture, challenge, expire, cancel, deny", () => {
    expect(mapMidtransStatus("settlement")).toBe("SETTLED");
    expect(mapMidtransStatus("capture", "accept")).toBe("SETTLED");
    expect(mapMidtransStatus("capture", "challenge")).toBe("PENDING");
    expect(mapMidtransStatus("expire")).toBe("EXPIRED");
    expect(mapMidtransStatus("cancel")).toBe("CANCELLED");
    expect(mapMidtransStatus("deny")).toBe("FAILED");
    expect(mapMidtransStatus("refund")).toBe("REFUNDED");
  });
});
