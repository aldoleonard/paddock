"use client";

import { Check, Copy } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";
import { Button } from "@/components/ui/button";

interface QrPassProps {
  code: string;
  subtitle?: string;
  className?: string;
}

export function QrPass({ code, subtitle, className = "" }: QrPassProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback diabaikan jika clipboard API tidak tersedia
    }
  }

  return (
    <div
      className={`flex flex-col items-center justify-center gap-4 border border-[#262A36] bg-[#12141A] p-6 ${className}`}
    >
      {/* Container QR wajib latar putih murni agar kontras scanner kamera 100% terbaca */}
      <div className="border-2 border-[#F5B800] bg-[#FFFFFF] p-4">
        <QRCodeSVG
          value={code}
          size={196}
          bgColor="#FFFFFF"
          fgColor="#090A0D"
          level="M"
        />
      </div>

      <div className="text-center">
        <p className="font-display text-xs font-semibold uppercase tracking-[0.08em] text-[#9CA3AF]">
          Kode Check-In Digital Pass
        </p>
        <p className="mt-1 font-mono text-2xl font-bold tracking-[0.14em] text-[#F5B800] tabular-nums">
          {code}
        </p>
        {subtitle && <p className="mt-1 text-xs text-[#9CA3AF]">{subtitle}</p>}
      </div>

      <Button type="button" variant="secondary" size="sm" onClick={handleCopy}>
        {copied ? (
          <>
            <Check className="mr-1.5 h-3.5 w-3.5 text-[#38B764]" />
            Tersalin
          </>
        ) : (
          <>
            <Copy className="mr-1.5 h-3.5 w-3.5" />
            Salin Kode
          </>
        )}
      </Button>
    </div>
  );
}
