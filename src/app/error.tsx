"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Home, RotateCcw } from "lucide-react";
import { PadDockLogo } from "@/components/brand/logo";

interface AppErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function AppError({ error, reset }: AppErrorProps) {
  useEffect(() => {
    console.error("PadDock route error:", error);
  }, [error]);

  return (
    <div className="min-h-screen bg-[#090A0D] flex items-center justify-center px-4 py-12">
      <div className="max-w-lg w-full bg-[#12141A] border border-[#262A36] border-t-2 border-t-[#F43F5E]">
        {/* Top Bar */}
        <div className="px-6 py-4 border-b border-[#1F232E] flex items-center justify-between gap-3">
          <Link href="/" className="inline-flex items-center">
            <PadDockLogo size={24} />
          </Link>
          <span className="font-mono text-xs font-semibold uppercase tracking-[0.08em] px-2.5 py-1 bg-[#F43F5E]/10 border border-[#F43F5E]/30 text-[#F43F5E] tabular-nums">
            ERROR 500
          </span>
        </div>

        {/* Body */}
        <div className="p-6 sm:p-8 space-y-4">
          <div className="font-mono text-5xl sm:text-6xl font-bold tracking-[-0.03em] text-[#F43F5E] leading-none tabular-nums">
            500
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-xl sm:text-2xl font-bold uppercase tracking-[0.03em] text-[#F3F4F6]">
              Terjadi Gangguan Sistem
            </h1>
            <p className="text-sm text-[#9CA3AF] leading-relaxed">
              Permintaan tidak dapat diproses saat ini karena kendala sementara pada server atau koneksi. Silakan coba muat ulang halaman.
            </p>
          </div>
          {error.digest && (
            <div className="px-3 py-2 bg-[#0E1015] border border-[#1F232E] flex items-center justify-between gap-2 text-xs">
              <span className="text-[#6B7280] uppercase font-display tracking-[0.05em]">Kode Referensi</span>
              <code className="font-mono text-[#D1D5DB] tabular-nums">{error.digest}</code>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="px-6 sm:px-8 py-4 border-t border-[#1F232E] bg-[#0E1015] flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center justify-center gap-2 h-10 px-4 bg-[#F5B800] text-[#090A0D] font-display text-xs font-bold uppercase tracking-[0.05em] hover:bg-[#FFD026] transition-colors cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Coba Lagi</span>
          </button>
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 h-10 px-4 bg-[#191C24] border border-[#262A36] text-[#F3F4F6] font-display text-xs font-bold uppercase tracking-[0.05em] hover:border-[#3A4052] hover:bg-[#202430] transition-colors"
          >
            <Home className="h-3.5 w-3.5 text-[#9CA3AF]" aria-hidden="true" />
            <span>Kembali ke Beranda</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
