import crypto from "node:crypto";
import type { PaymentStatus } from "@prisma/client";

export function computeMidtransSignature(params: {
  orderId: string;
  statusCode: string;
  grossAmount: string;
  serverKey: string;
}): string {
  return crypto
    .createHash("sha512")
    .update(`${params.orderId}${params.statusCode}${params.grossAmount}${params.serverKey}`)
    .digest("hex");
}

export function verifyMidtransSignature(params: {
  orderId: string;
  statusCode: string;
  grossAmount: string;
  signatureKey: string;
  serverKey: string;
}): boolean {
  const expected = computeMidtransSignature({
    orderId: params.orderId,
    statusCode: params.statusCode,
    grossAmount: params.grossAmount,
    serverKey: params.serverKey,
  });

  const expectedBuf = Buffer.from(expected, "utf8");
  const actualBuf = Buffer.from(params.signatureKey.trim().toLowerCase(), "utf8");
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export function mapMidtransStatus(
  transactionStatus: string,
  fraudStatus?: string | null,
): PaymentStatus {
  const tx = transactionStatus.toLowerCase();
  const fraud = (fraudStatus ?? "").toLowerCase();

  if (tx === "settlement") return "SETTLED";
  if (tx === "capture") {
    return fraud === "challenge" ? "PENDING" : "SETTLED";
  }
  if (tx === "pending") return "PENDING";
  if (tx === "expire") return "EXPIRED";
  if (tx === "cancel") return "CANCELLED";
  if (tx === "deny" || tx === "failure") return "FAILED";
  if (tx === "refund" || tx === "partial_refund") return "REFUNDED";
  return "PENDING";
}
