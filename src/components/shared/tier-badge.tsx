import type { MemberTier } from "@/lib/loyalty";

interface TierEmblemProps {
  tier: MemberTier;
  size?: number;
  className?: string;
}

/**
 * Emblem geometris 0px bergaya esports tactical untuk jenjang member PadDock.
 */
export function TierEmblem({ tier, size = 36, className }: TierEmblemProps) {
  if (tier === "LEGEND") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        aria-hidden="true"
        className={className}
      >
        <polygon points="18,2 33,9 30,27 18,34 6,27 3,9" fill="#F5B800" />
        <polygon points="18,5 30,10.5 27.5,25 18,30.5 8.5,25 6,10.5" fill="#090A0D" />
        <polygon points="18,8 26,12 18,16 10,12" fill="#F5B800" />
        <polygon points="10,16 18,20 26,16 26,19.5 18,23.5 10,19.5" fill="#F5B800" />
        <polygon points="12,22 18,25 24,22 24,25 18,28 12,25" fill="#F3F4F6" />
      </svg>
    );
  }

  if (tier === "PRO") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        aria-hidden="true"
        className={className}
      >
        <polygon
          points="18,3 32,10 29,27 18,33 7,27 4,10"
          fill="#191C24"
          stroke="#F5B800"
          strokeWidth="2"
        />
        <polygon points="11,13 18,17.5 25,13 25,16.5 18,21 11,16.5" fill="#F5B800" />
        <polygon points="11,20 18,24.5 25,20 25,23.5 18,28 11,23.5" fill="#F3F4F6" />
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <polygon
        points="18,3 32,10 29,27 18,33 7,27 4,10"
        fill="#191C24"
        stroke="#6B7280"
        strokeWidth="2"
      />
      <polygon points="11,15 18,20 25,15 25,19 18,24 11,19" fill="#D1D5DB" />
      <rect x="16" y="10" width="4" height="3" fill="#F5B800" />
    </svg>
  );
}

/**
 * Pill tier member resmi (ikon TierEmblem + label tier) untuk Kartu Member PadDock.
 */
export function TierPill({ tier, className = "" }: { tier: MemberTier; className?: string }) {
  const tone =
    tier === "ROOKIE"
      ? "border-[#3A4052] bg-[#191C24] text-[#D1D5DB]"
      : "border-[#F5B800]/50 bg-[#F5B800]/10 text-[#F5B800]";

  return (
    <span
      className={`inline-flex items-center gap-1.5 border px-2 py-0.5 font-display text-xs font-bold uppercase tracking-[0.06em] leading-none ${tone} ${className}`}
    >
      <TierEmblem tier={tier} size={14} className="shrink-0" />
      <span>{tier}</span>
    </span>
  );
}
