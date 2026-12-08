import Link from "next/link";
import { ArrowLeft, LayoutGrid } from "lucide-react";
import { PadDockLogo } from "@/components/brand/logo";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#090A0D] flex items-center justify-center px-4 py-12">
      <div className="max-w-lg w-full bg-[#12141A] border border-[#262A36] border-t-2 border-t-[#F5B800]">
        {/* Top Bar */}
        <div className="px-6 py-4 border-b border-[#1F232E] flex items-center justify-between gap-3">
          <Link href="/" className="inline-flex items-center">
            <PadDockLogo size={24} />
          </Link>
          <span className="font-mono text-xs font-semibold uppercase tracking-[0.08em] px-2.5 py-1 bg-[#191C24] border border-[#262A36] text-[#F5B800] tabular-nums">
            ERROR 404
          </span>
        </div>

        {/* Body */}
        <div className="p-6 sm:p-8 space-y-4">
          <div className="font-mono text-5xl sm:text-6xl font-bold tracking-[-0.03em] text-[#F5B800] leading-none tabular-nums">
            404
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-xl sm:text-2xl font-bold uppercase tracking-[0.03em] text-[#F3F4F6]">
              Halaman Tidak Ditemukan
            </h1>
            <p className="text-sm text-[#9CA3AF] leading-relaxed">
              Rute yang Anda tuju tidak tersedia, sudah dipindahkan, atau tautan yang dibuka tidak valid.
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="px-6 sm:px-8 py-4 border-t border-[#1F232E] bg-[#0E1015] flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 h-10 px-4 bg-[#F5B800] text-[#090A0D] font-display text-xs font-bold uppercase tracking-[0.05em] hover:bg-[#FFD026] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Kembali ke Beranda</span>
          </Link>
          <Link
            href="/floor-plan"
            className="inline-flex items-center justify-center gap-2 h-10 px-4 bg-[#191C24] border border-[#262A36] text-[#F3F4F6] font-display text-xs font-bold uppercase tracking-[0.05em] hover:border-[#3A4052] hover:bg-[#202430] transition-colors"
          >
            <LayoutGrid className="h-3.5 w-3.5 text-[#9CA3AF]" aria-hidden="true" />
            <span>Lihat Denah Live</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
