"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

interface CountdownTimerProps {
  targetIso: string;
  serverNowIso?: string;
  mode?: "remaining" | "hold" | "toStart" | "prep";
  className?: string;
  onExpire?: () => void;
}

function formatHms(totalSeconds: number): string {
  const abs = Math.max(0, Math.floor(Math.abs(totalSeconds)));
  const h = Math.floor(abs / 3600);
  const m = Math.floor((abs % 3600) / 60);
  const s = abs % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

export function CountdownTimer({
  targetIso,
  serverNowIso,
  mode = "remaining",
  className,
  onExpire,
}: CountdownTimerProps) {
  const [offsetMs] = useState(() =>
    serverNowIso ? new Date(serverNowIso).getTime() - Date.now() : 0,
  );
  const [nowMs, setNowMs] = useState(() => Date.now() + offsetMs);

  useEffect(() => {
    const id = setInterval(() => {
      setNowMs(Date.now() + offsetMs);
    }, 1000);
    return () => clearInterval(id);
  }, [offsetMs]);

  const targetMs = new Date(targetIso).getTime();
  const diffSec = Math.floor((targetMs - nowMs) / 1000);

  useEffect(() => {
    if (diffSec <= 0 && onExpire) {
      onExpire();
    }
  }, [diffSec <= 0, onExpire]);

  const isOvertime = diffSec < 0;
  const isWarning = !isOvertime && diffSec <= 300;
  const label =
    mode === "prep"
      ? isOvertime
        ? "WAKTU HABIS"
        : formatHms(diffSec)
      : mode === "hold"
        ? isOvertime
          ? "KEDALUWARSA"
          : formatHms(diffSec)
        : mode === "toStart"
          ? isOvertime
            ? "WAKTU TIBA"
            : `-${formatHms(diffSec)}`
          : isOvertime
            ? `+${formatHms(diffSec)} OVERTIME`
            : formatHms(diffSec);

  return (
    <span
      className={cn(
        "font-mono tabular-nums font-bold tracking-wider",
        isOvertime
          ? "text-[#F87171]"
          : isWarning
            ? "text-[#F5B800]"
            : "text-[#F4F6FA]",
        className,
      )}
      aria-live={isWarning || isOvertime ? "polite" : "off"}
    >
      {label}
    </span>
  );
}
