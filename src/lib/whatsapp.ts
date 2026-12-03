/**
 * Normalisasi nomor WhatsApp Indonesia ke format internasional (628...).
 */
export function normalizeIndoPhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 9) return null;
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  if (digits.startsWith("62")) return digits;
  return `62${digits}`;
}

export function buildWaMeUrl(phone: string | null | undefined, message: string): string | null {
  const normalized = normalizeIndoPhone(phone);
  if (!normalized) return null;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}
