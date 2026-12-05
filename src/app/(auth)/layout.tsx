import { ArrowLeft, Check, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { PadDockLogo } from "@/components/brand/logo";

const AUTH_BENEFITS = [
  "Kunci kursi PS4, PS5, atau Ruang VIP dari denah live.",
  "Check-in cepat dengan Digital Pass QR tanpa antre.",
  "Otomatis member: main 10× gratis 1 jam bermain.",
  "Simpan Saldo Paket Jam tanpa masa kedaluwarsa.",
];

export default function AuthLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="min-h-dvh lg:h-dvh lg:overflow-hidden bg-[#090A0D] grid lg:grid-cols-12">
      {/* Panel Brand Kiri: Fixed 100% viewport height di desktop, tidak ikut scroll */}
      <aside className="relative hidden lg:flex lg:col-span-5 lg:h-full flex-col justify-between bg-[#12141A] border-r border-[#262A36] p-8 xl:p-12 overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -bottom-10 opacity-[0.06]"
        >
          <PadDockLogo variant="symbol" size={260} />
        </div>

        <div className="relative flex items-center justify-between gap-4">
          <Link href="/" className="focus-visible:outline-2 focus-visible:outline-[#F5B800]">
            <PadDockLogo size={28} />
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 font-display text-xs font-semibold uppercase tracking-[0.08em] text-[#9CA3AF] hover:text-[#F5B800] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Beranda</span>
          </Link>
        </div>

        <div className="relative space-y-6 max-w-md my-auto py-6">
          <div className="space-y-3">
            <p className="font-display text-xs font-bold uppercase tracking-[0.14em] text-[#F5B800]">
              Console Gaming Lounge
            </p>
            <h2 className="font-display text-3xl xl:text-[38px] font-bold uppercase tracking-[0.01em] leading-[1.08] text-[#F3F4F6]">
              Arena PS5 &amp; PS4.
              <span className="block text-[#F5B800] mt-1">Satu Akun untuk Semua.</span>
            </h2>
            <p className="text-sm leading-relaxed text-[#9CA3AF]">
              Masuk atau buat akun gratis untuk booking kursi, kelola saldo jam, dan ikut
              mini-tournament komunitas.
            </p>
          </div>

          <ul className="space-y-3 border-t border-[#262A36] pt-6 text-sm text-[#D1D5DB]">
            {AUTH_BENEFITS.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#F5B800]" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative flex items-center gap-2 font-mono text-xs text-[#9CA3AF]">
          <ShieldCheck className="h-4 w-4 text-[#F5B800] shrink-0" aria-hidden="true" />
          <span>Sesi terenkripsi HttpOnly · Proteksi rate-limit aktif</span>
        </div>
      </aside>

      {/* Panel Form Kanan: Scroll independen hanya di sisi kanan saat konten lebih tinggi dari viewport */}
      <div className="lg:col-span-7 lg:h-full lg:overflow-y-auto flex flex-col min-h-dvh lg:min-h-0 px-4 py-6 sm:px-8 sm:py-8">
        {/* Top Bar Ringkas Khusus Mobile/Tablet */}
        <div className="flex lg:hidden items-center justify-between gap-4 pb-5 border-b border-[#262A36] shrink-0">
          <Link href="/">
            <PadDockLogo size={24} />
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 font-display text-xs font-semibold uppercase tracking-[0.08em] text-[#9CA3AF] hover:text-[#F5B800]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Beranda</span>
          </Link>
        </div>

        <main className="flex-1 flex flex-col items-center justify-center py-6 sm:py-8">
          <div className="w-full max-w-[440px] my-auto">{children}</div>
        </main>

        <footer className="text-center font-mono text-xs text-[#6B7280] pt-4 shrink-0">
          © 2026 PadDock Gaming Lounge
        </footer>
      </div>
    </div>
  );
}
