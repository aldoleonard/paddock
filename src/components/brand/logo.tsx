import { cn } from "@/lib/utils";

export interface PadDockLogoProps {
  variant?: "symbol" | "horizontal";
  tone?: "dark" | "light" | "mono";
  accent?: "gold" | "tournament";
  size?: number;
  className?: string;
}

/**
 * Logo resmi PadDock — Opsi 1 (Tactical P):
 * Monolit P berpotongan chamfer 45° paralel + blok bay 0px terkunci di kanan bawah.
 */
export function PadDockLogo({
  variant = "horizontal",
  tone = "dark",
  accent = "gold",
  size = 28,
  className,
}: PadDockLogoProps) {
  const accentFill =
    tone === "mono" ? "currentColor" : accent === "tournament" ? "#8B5CF6" : "#F5B800";
  const primaryFill =
    tone === "mono" ? "currentColor" : tone === "light" ? "#090A0D" : "#F3F4F6";

  const symbol = (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 256 256"
      width={size}
      height={size}
      role="img"
      aria-label="PadDock"
      className="shrink-0"
    >
      <path
        fill={primaryFill}
        fillRule="evenodd"
        d="M24 16 H180 L232 68 V164 H76 V240 H24 Z M76 64 H160 L180 84 V116 H76 Z"
      />
      <path fill={accentFill} d="M140 188 H232 V240 H140 Z" />
    </svg>
  );

  if (variant === "symbol") {
    return <span className={cn("inline-flex items-center", className)}>{symbol}</span>;
  }

  return (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      {symbol}
      <span
        className="font-display font-bold uppercase tracking-[0.08em] leading-none"
        style={{ fontSize: Math.round(size * 0.72) }}
      >
        <span style={{ color: primaryFill }}>PAD</span>
        <span style={{ color: accentFill }}>DOCK</span>
      </span>
    </span>
  );
}
