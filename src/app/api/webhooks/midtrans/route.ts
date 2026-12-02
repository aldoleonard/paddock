import { NextResponse } from "next/server";
import { z } from "zod";
import { getEnv } from "@/lib/env";
import { DomainError } from "@/lib/errors";
import { mapMidtransStatus, verifyMidtransSignature } from "@/server/domain/midtrans-signature";
import { applyPaymentResult, verifyWebhookOrderAndAmount } from "@/server/services/midtrans.service";

const webhookSchema = z.object({
  order_id: z.string().min(1),
  status_code: z.string().min(1),
  gross_amount: z.string().min(1),
  signature_key: z.string().min(1),
  transaction_status: z.string().min(1),
  fraud_status: z.string().optional().nullable(),
  transaction_id: z.string().optional().nullable(),
  payment_type: z.string().optional().nullable(),
});

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const parsed = webhookSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: "INVALID_PAYLOAD" }, { status: 400 });
    }

    const env = getEnv();
    const {
      order_id,
      status_code,
      gross_amount,
      signature_key,
      transaction_status,
      fraud_status,
      transaction_id,
    } = parsed.data;

    // 1) Verifikasi signature SHA-512 constant-time (AGENT_RULES §4.3)
    const validSignature = verifyMidtransSignature({
      orderId: order_id,
      statusCode: status_code,
      grossAmount: gross_amount,
      signatureKey: signature_key,
      serverKey: env.MIDTRANS_SERVER_KEY,
    });

    if (!validSignature) {
      console.warn(
        JSON.stringify({
          level: "warn",
          event: "midtrans_invalid_signature",
          orderId: order_id,
        }),
      );
      return NextResponse.json({ ok: false, error: "INVALID_SIGNATURE" }, { status: 403 });
    }

    // 2) Validasi order_id & gross_amount terhadap DB melalui service
    const check = await verifyWebhookOrderAndAmount(order_id, gross_amount);
    if (check.status === "NOT_FOUND") {
      return NextResponse.json({ ok: false, error: "NOT_FOUND" }, { status: 404 });
    }
    if (check.status === "AMOUNT_MISMATCH") {
      return NextResponse.json({ ok: false, error: "AMOUNT_MISMATCH" }, { status: 400 });
    }

    // 3) Jalankan handler idempoten bersama
    const normalizedStatus = mapMidtransStatus(transaction_status, fraud_status);
    const result = await applyPaymentResult({
      orderId: order_id,
      normalizedStatus,
      rawPayload: body,
      midtransTransactionId: transaction_id ?? undefined,
      midtransStatus: transaction_status,
    });

    return NextResponse.json(
      { ok: true, idempotent: result.idempotent, status: result.paymentStatus },
      { status: 200 },
    );
  } catch (err) {
    if (err instanceof DomainError && err.code === "NOT_FOUND") {
      return NextResponse.json({ ok: false, error: "NOT_FOUND" }, { status: 404 });
    }
    console.error(
      JSON.stringify({
        level: "error",
        event: "midtrans_webhook_error",
        message: err instanceof Error ? err.message : String(err),
      }),
    );
    return NextResponse.json({ ok: false, error: "INTERNAL_ERROR" }, { status: 500 });
  }
}
