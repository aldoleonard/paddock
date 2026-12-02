const idrFormatter = new Intl.NumberFormat("id-ID", {
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
});

export function formatRupiah(amount: number, opts?: { signed?: boolean }): string {
  const rounded = Math.trunc(amount);
  const absFormatted = idrFormatter.format(Math.abs(rounded));
  if (rounded < 0) return `-Rp ${absFormatted}`;
  if (opts?.signed && rounded > 0) return `+Rp ${absFormatted}`;
  return `Rp ${absFormatted}`;
}

export function formatDurationMinutes(totalMinutes: number): string {
  const safe = Math.max(0, Math.trunc(totalMinutes));
  const hours = Math.floor(safe / 60);
  const minutes = safe % 60;
  if (hours === 0) return `${minutes} menit`;
  if (minutes === 0) return `${hours} jam`;
  return `${hours} jam ${minutes} menit`;
}

export function formatDurationCompact(totalMinutes: number): string {
  const safe = Math.max(0, Math.trunc(totalMinutes));
  const hours = Math.floor(safe / 60);
  const minutes = safe % 60;
  if (hours === 0) return `${minutes}m`;
  if (minutes === 0) return `${hours}j`;
  return `${hours}j ${minutes}m`;
}
