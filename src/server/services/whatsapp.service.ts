import { normalizeIndoPhone } from "@/lib/whatsapp";

/**
 * Pengirim notifikasi WhatsApp otomatis (Fonnte Gateway).
 * Jika FONNTE_TOKEN belum dikonfigurasi di .env, hanya mencatat log agar alur transaksi tetap aman.
 */
export async function sendWhatsAppNotification(params: {
  phone: string | null | undefined;
  message: string;
}): Promise<{ sent: boolean; skipped?: string }> {
  const target = normalizeIndoPhone(params.phone);
  if (!target) return { sent: false, skipped: "NO_PHONE" };

  const token = process.env.FONNTE_TOKEN?.trim();
  if (!token) {
    console.info(
      JSON.stringify({
        level: "info",
        event: "whatsapp_notification_dry_run",
        target,
        preview: params.message.slice(0, 80),
      }),
    );
    return { sent: false, skipped: "NO_TOKEN" };
  }

  try {
    const res = await fetch("https://api.fonnte.com/send", {
      method: "POST",
      headers: {
        Authorization: token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ target, message: params.message }),
      signal: AbortSignal.timeout(4000),
    });
    return { sent: res.ok };
  } catch {
    return { sent: false, skipped: "NETWORK_ERROR" };
  }
}
