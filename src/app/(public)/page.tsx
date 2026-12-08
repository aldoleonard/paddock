import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Coffee,
  Gamepad2,
  PlugZap,
  QrCode,
  ShieldCheck,
  Sofa,
  Trophy,
  Tv,
  Video,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { PadDockLogo } from "@/components/brand/logo";
import { Reveal } from "@/components/landing/reveal";
import { TierEmblem, TierPill } from "@/components/shared/tier-badge";
import { auth } from "@/lib/auth";
import { MEMBER_TIERS } from "@/lib/loyalty";
import { formatDurationMinutes, formatRupiah } from "@/lib/money";
import { formatWibDateShort, formatWibTime } from "@/lib/time";
import { getLandingData } from "@/server/services/floor-plan.service";

export const dynamic = "force-dynamic";

const ZONE_META: Record<
  string,
  {
    subtitle: string;
    badge?: string;
    specs: Array<{ icon: "tv" | "sofa" | "plug" | "cctv"; text: string }>;
  }
> = {
  REG_PS4: {
    subtitle: "Mabar santai & hemat",
    specs: [
      { icon: "tv", text: 'TV 43" Full HD' },
      { icon: "sofa", text: "2 Bean Bag Empuk" },
      { icon: "plug", text: "2 Stik DualShock 4 + Charging Dock" },
      { icon: "cctv", text: "AC Area Terbuka & Meja Camilan" },
    ],
  },
  REG_PS5: {
    subtitle: "Grafis 4K 120Hz · Paling diminati",
    badge: "POPULER",
    specs: [
      { icon: "tv", text: 'TV 55" 4K 120Hz HDR' },
      { icon: "sofa", text: "Sofa 2 Orang Empuk" },
      { icon: "plug", text: "2 Stik DualSense + Charging Dock" },
      { icon: "cctv", text: "AC Area Terbuka & Meja Camilan" },
    ],
  },
  VIP: {
    subtitle: "Ruang tertutup untuk rombongan",
    badge: "PRIVAT",
    specs: [
      { icon: "tv", text: 'TV OLED 65" 4K 120Hz + Soundbar' },
      { icon: "sofa", text: "Sofa L 4 Orang" },
      { icon: "plug", text: "4 Stik DualSense + Charging Dock" },
      { icon: "cctv", text: "Ruang Privat AC + CCTV 24 Jam" },
    ],
  },
};

const ARENA_PILLARS = [
  {
    title: "Denah Kursi Real-Time",
    desc: "Cek unit kosong dan jadwal harian tiap bilik sebelum berangkat.",
    Icon: Tv,
  },
  {
    title: "Ruang VIP Privat + CCTV 24 Jam",
    desc: 'Ruang privat AC, OLED 65" 4K, soundbar, dan sofa 4 orang.',
    Icon: ShieldCheck,
  },
  {
    title: "Pesan F&B dari Kursi",
    desc: "Order minuman dan camilan lewat HP, langsung diantar ke bilik.",
    Icon: Coffee,
  },
  {
    title: "Check-In Digital Pass QR",
    desc: "Scan kode QR PADD-XXXX di meja kasir untuk langsung bermain.",
    Icon: QrCode,
  },
];

const HOW_TO_PLAY = [
  {
    num: "01",
    title: "Pilih Kursi & Game",
    desc: "Buka denah live dan pilih unit PS4, PS5, atau VIP sesuai game incaranmu.",
    note: "Reguler PS4, PS5 & Ruang VIP",
  },
  {
    num: "02",
    title: "Kunci Jadwal & Bayar",
    desc: "Tentukan jam mulai dan durasi, lalu selesaikan pembayaran dari HP.",
    note: "QRIS, Virtual Account, atau Saldo Jam",
  },
  {
    num: "03",
    title: "Scan QR di Kasir",
    desc: "Tunjukkan Digital Pass QR di kasir sesuai jadwal, lalu langsung main.",
    note: "Verifikasi instan tanpa antre",
  },
];

const FAQ_ITEMS = [
  {
    num: "01",
    q: "Apakah ini sewa PS dibawa pulang?",
    a: "Bukan. PadDock adalah Console Gaming Lounge (main di tempat) lengkap dengan TV 4K, sofa/bean bag, dan layanan F&B.",
  },
  {
    num: "02",
    q: "Bisa langsung datang (Walk-In) tanpa booking?",
    a: "Bisa selama unit kosong. Booking online lewat Denah menjamin kursi dan game pilihanmu terkunci.",
  },
  {
    num: "03",
    q: "Bisa bayar DP dulu atau pakai Saldo Jam?",
    a: "Bisa. Pilih Bayar Lunas, DP 50% (sisa di kasir), atau potong Saldo Paket Jam tanpa masa hangus.",
  },
  {
    num: "04",
    q: "Apa bedanya Reguler PS5 dan Ruang VIP?",
    a: 'Keduanya memakai PS5. Ruang VIP adalah ruangan privat ber-AC dengan OLED 65" 4K, sofa 4 orang, dan CCTV 24 jam.',
  },
];

function ZoneSpecIcon({ type }: { type: "tv" | "sofa" | "plug" | "cctv" }) {
  const cls = "h-4 w-4 shrink-0 text-[#9CA3AF]";
  if (type === "tv") return <Tv className={cls} />;
  if (type === "sofa") return <Sofa className={cls} />;
  if (type === "cctv") return <Video className={cls} />;
  return <PlugZap className={cls} />;
}

export default async function HomePage() {
  const [data, session] = await Promise.all([getLandingData(), auth()]);
  const user = session?.user;

  return (
    <div className="w-full bg-[#090A0D] overflow-x-clip">
      {/* 1. HERO (FULL-BLEED BEHIND TRANSPARENT NAVBAR, REAL LOUNGE PHOTO) */}
      <section className="relative -mt-16 pt-16 w-full bg-[#090A0D] border-b border-[#1F232E] overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/hero-lounge.jpg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-70"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[#090A0D]/55"
        />

        <div className="relative mx-auto max-w-4xl px-4 min-h-[calc(100dvh-4rem)] flex flex-col items-center justify-center text-center py-16 gap-6">
          <p className="inline-flex items-center gap-2 border border-[#262A36] bg-[#090A0D]/85 px-3.5 py-1.5 font-mono text-xs text-[#D1D5DB] tabular-nums">
            <span className="h-2 w-2 bg-[#38B764] shrink-0" aria-hidden="true" />
            <span>BUKA {data.openHours}</span>
          </p>

          <h1 className="font-display text-3xl sm:text-6xl lg:text-[4.5rem] font-bold uppercase leading-[1.02] tracking-[-0.02em] text-[#F3F4F6]">
            ARENA PS5 &amp; PS4.
            <span className="block text-[#F5B800] mt-2">BOOKING KURSI LANGSUNG.</span>
          </h1>

          <p className="text-sm sm:text-base md:text-lg text-[#D1D5DB] max-w-lg leading-relaxed">
            Main PS4, PS5, dan ruang VIP OLED 65&quot; di tempat. Pilih kursi dari denah live,
            bayar lewat HP, scan QR di kasir.
          </p>

          <div className="w-full sm:w-auto flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <Link
              href="/floor-plan"
              className="h-12 w-full sm:w-auto px-7 inline-flex items-center justify-center gap-2.5 bg-[#F5B800] text-[#090A0D] font-display text-sm font-bold uppercase tracking-[0.06em] hover:bg-[#FFD026] transition-colors"
            >
              <Gamepad2 className="h-4 w-4" />
              <span>Pilih Kursi Sekarang</span>
            </Link>
            <a
              href="#tarif"
              className="h-12 w-full sm:w-auto px-6 inline-flex items-center justify-center gap-2 border border-[#3A4052] bg-[#090A0D]/85 text-[#F3F4F6] font-display text-sm font-semibold uppercase tracking-[0.06em] hover:border-[#F5B800] hover:text-[#F5B800] transition-colors"
            >
              <span>Lihat Tarif &amp; Zona</span>
            </a>
          </div>
        </div>
      </section>

      {/* 2. PILIHAN ZONA & TARIF PER JAM */}
      <section id="tarif" className="w-full bg-[#090A0D] py-24 scroll-mt-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
          <Reveal className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1.5 max-w-xl">
              <h2 className="font-display text-2xl md:text-3xl font-bold uppercase text-[#F3F4F6]">
                Pilih Kelas Arena &amp; Tarif
              </h2>
              <p className="text-sm text-[#9CA3AF]">
                Pilih kelas konsol sesuai kebutuhan mabar.
              </p>
            </div>
            <Link
              href="/floor-plan"
              className="inline-flex items-center gap-1.5 font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F5B800] hover:text-[#FFD026] transition-colors"
            >
              <span>Lihat Denah Arena</span>
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </Reveal>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 items-stretch">
            {data.zonesPricing.map((zone, idx) => {
              const isPopular = zone.code === "REG_PS5";
              const isThird = idx === 2;
              const meta = ZONE_META[zone.code] ?? ZONE_META.REG_PS4!;

              return (
                <Reveal
                  key={zone.code}
                  delay={idx * 70}
                  className={`${
                    isPopular
                      ? "border border-[#F5B800]/70 bg-[#12141A] p-6 sm:p-7 flex flex-col"
                      : "border border-[#262A36] bg-[#12141A] p-6 sm:p-7 flex flex-col"
                  }${isThird ? " md:col-span-2 lg:col-span-1" : ""}`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2 min-h-[28px]">
                      <h3 className="font-display text-xl font-bold uppercase text-[#F3F4F6]">
                        {zone.name}
                      </h3>
                      {meta.badge && (
                        <span
                          className={
                            isPopular
                              ? "bg-[#F5B800] px-2.5 py-0.5 font-display text-xs font-bold uppercase tracking-[0.06em] text-[#090A0D]"
                              : "border border-[#3A4052] px-2.5 py-0.5 font-display text-xs font-bold uppercase tracking-[0.06em] text-[#F3F4F6]"
                          }
                        >
                          {meta.badge}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-[#9CA3AF]">{meta.subtitle}</p>
                  </div>

                  <div className="mt-5 grid grid-cols-2 border-y border-[#1F232E] divide-x divide-[#1F232E] py-4">
                    <div className="pr-3 sm:pr-4 min-w-0">
                      <p className="font-mono text-xs uppercase text-[#9CA3AF]">Weekday</p>
                      <p className="mt-1 font-mono text-base sm:text-lg xl:text-xl font-bold text-[#F5B800] tabular-nums whitespace-nowrap">
                        {formatRupiah(zone.weekdayRate)}
                        <span className="text-xs font-normal text-[#9CA3AF]">/jam</span>
                      </p>
                    </div>
                    <div className="pl-3 sm:pl-4 min-w-0">
                      <p className="font-mono text-xs uppercase text-[#9CA3AF]">Weekend</p>
                      <p className="mt-1 font-mono text-base sm:text-lg xl:text-xl font-bold text-[#F3F4F6] tabular-nums whitespace-nowrap">
                        {formatRupiah(zone.weekendRate)}
                        <span className="text-xs font-normal text-[#9CA3AF]">/jam</span>
                      </p>
                    </div>
                  </div>

                  <ul className="mt-5 space-y-3 text-sm text-[#D1D5DB]">
                    {meta.specs.map((spec) => (
                      <li key={spec.text} className="flex items-center gap-3">
                        <ZoneSpecIcon type={spec.icon} />
                        <span>{spec.text}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-auto pt-6 space-y-5">
                    {zone.packages.length > 0 && (
                      <div className="border-t border-[#1F232E] pt-4 space-y-2.5">
                        <p className="font-mono text-xs uppercase text-[#9CA3AF]">Paket Hemat</p>
                        <div className="space-y-2 text-sm">
                          {zone.packages.slice(0, 2).map((pkg) => (
                            <div
                              key={pkg.id}
                              className="flex items-center justify-between gap-2 text-[#D1D5DB]"
                            >
                              <span className="truncate">
                                {pkg.name}{" "}
                                <span className="text-[#9CA3AF]">
                                  ({formatDurationMinutes(pkg.durationMinutes)})
                                </span>
                              </span>
                              <span className="font-mono font-bold text-[#F3F4F6] tabular-nums whitespace-nowrap">
                                {formatRupiah(pkg.price)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <Link
                      href={`/floor-plan?room=${zone.roomCategory}`}
                      className={
                        isPopular
                          ? "h-12 w-full inline-flex items-center justify-center bg-[#F5B800] font-display text-sm font-bold uppercase tracking-[0.06em] text-[#090A0D] hover:bg-[#FFD026] transition-colors"
                          : "h-12 w-full inline-flex items-center justify-center border border-[#3A4052] bg-[#0E1015] font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6] hover:border-[#F5B800] hover:text-[#F5B800] transition-colors"
                      }
                    >
                      Pilih Unit {zone.name}
                    </Link>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. KOLEKSI GAME SIAP MAIN (1 BARIS 4 KOLOM LANDSCAPE 16:9) */}
      {data.popularGames.length > 0 && (
        <section className="w-full bg-[#0E1015] py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
            <Reveal className="flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-1.5 max-w-md">
                <h2 className="font-display text-2xl md:text-3xl font-bold uppercase text-[#F3F4F6]">
                  Koleksi Game Siap Main
                </h2>
                <p className="text-sm text-[#9CA3AF]">
                  Game populer sudah terpasang di konsol. Tinggal pilih unit.
                </p>
              </div>
              <Link
                href="/floor-plan"
                className="inline-flex items-center gap-1.5 font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F5B800] hover:text-[#FFD026] transition-colors"
              >
                <span>Lihat Semua {data.totalGamesCount} Game</span>
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </Reveal>

            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {data.popularGames.slice(0, 4).map((game, idx) => (
                <Reveal key={game.slug} delay={idx * 65} className="flex">
                  <Link
                    href={`/floor-plan?game=${encodeURIComponent(game.slug)}`}
                    className="group w-full border border-[#262A36] bg-[#12141A] hover:border-[#F5B800] transition-colors flex flex-col"
                  >
                    <div className="aspect-[16/9] w-full bg-[#090A0D] border-b border-[#262A36] overflow-hidden">
                      {game.coverUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={game.coverUrl}
                          alt={game.title}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="h-full w-full flex items-center justify-center">
                          <Gamepad2 className="h-8 w-8 text-[#3A4052]" />
                        </div>
                      )}
                    </div>

                    <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                      <div className="space-y-1 min-w-0">
                        <h3 className="font-display text-base font-bold uppercase text-[#F3F4F6] group-hover:text-[#F5B800] transition-colors truncate">
                          {game.title}
                        </h3>
                        <p className="text-xs text-[#9CA3AF] truncate">
                          {game.genre ?? "PlayStation"}
                        </p>
                      </div>

                      <div className="border-t border-[#1F232E] pt-3 flex items-center justify-between gap-2">
                        <span className="font-mono text-xs text-[#D1D5DB] tabular-nums">
                          {game.unitCount} unit siap
                        </span>
                        <span className="inline-flex items-center gap-1 font-display text-xs font-bold uppercase text-[#F5B800]">
                          <span>Cek Unit</span>
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    </div>
                  </Link>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 4. FASILITAS ARENA (BRAND MONOLITH + OPEN SPEC LIST) */}
      <section className="w-full bg-[#090A0D] py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid gap-10 lg:grid-cols-12 items-stretch">
          <Reveal className="relative overflow-hidden lg:col-span-5 bg-[#12141A] border border-[#262A36] px-7 sm:px-8 flex flex-col justify-between">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-8 -bottom-8 opacity-[0.07]"
            >
              <PadDockLogo variant="symbol" size={220} />
            </div>

            <div className="relative py-5 border-b border-[#1F232E] flex items-center">
              <PadDockLogo variant="horizontal" size={26} />
            </div>

            <div className="relative py-8 flex-1 flex flex-col justify-center space-y-3">
              <h2 className="font-display text-2xl sm:text-3xl font-bold uppercase leading-[1.1] text-[#F3F4F6]">
                Bukan Rental Biasa.
                <span className="block text-[#F5B800] mt-1">Console Gaming Lounge.</span>
              </h2>
              <p className="text-sm leading-relaxed text-[#9CA3AF] max-w-sm">
                Main konsol di tempat dengan denah live, ruang VIP AC, dan pesan F&amp;B langsung
                dari bilik.
              </p>
            </div>

            <div className="relative py-5 border-t border-[#1F232E] grid grid-cols-3 divide-x divide-[#1F232E]">
              <div className="pr-3">
                <p className="font-mono text-lg sm:text-xl font-bold text-[#F3F4F6] tabular-nums leading-none">
                  {data.summary.total}
                </p>
                <p className="mt-1.5 font-mono text-xs text-[#9CA3AF]">Unit</p>
              </div>
              <div className="px-3">
                <p className="font-mono text-lg sm:text-xl font-bold text-[#F5B800] leading-none">
                  4K
                </p>
                <p className="mt-1.5 font-mono text-xs text-[#9CA3AF]">OLED VIP</p>
              </div>
              <div className="pl-3">
                <p className="font-mono text-lg sm:text-xl font-bold text-[#F3F4F6] leading-none">
                  24J
                </p>
                <p className="mt-1.5 font-mono text-xs text-[#9CA3AF]">CCTV VIP</p>
              </div>
            </div>
          </Reveal>

          <div className="lg:col-span-7 border-t border-[#262A36] divide-y divide-[#262A36] flex flex-col justify-between">
            {ARENA_PILLARS.map((pillar, idx) => {
              const Icon = pillar.Icon;
              return (
                <Reveal
                  key={pillar.title}
                  delay={idx * 65}
                  className="group py-6 sm:py-7 flex items-start justify-between gap-6"
                >
                  <div className="space-y-1.5 max-w-lg">
                    <h3 className="font-display text-lg font-bold uppercase text-[#F3F4F6]">
                      {pillar.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-[#9CA3AF]">{pillar.desc}</p>
                  </div>
                  <Icon className="h-5 w-5 shrink-0 text-[#6B7280] group-hover:text-[#F5B800] transition-colors mt-1" />
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. CARA MAIN (3-COL FLOW BOARD) */}
      <section className="w-full bg-[#0E1015] py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
          <Reveal className="mx-auto max-w-lg text-center space-y-2">
            <h2 className="font-display text-2xl md:text-3xl font-bold uppercase text-[#F3F4F6]">
              Cara Main di PadDock
            </h2>
            <p className="text-sm text-[#9CA3AF]">
              Booking kursi kurang dari dua menit langsung dari HP.
            </p>
          </Reveal>

          <Reveal delay={80}>
            <ol className="grid md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#262A36] border border-[#262A36] bg-[#12141A]">
              {HOW_TO_PLAY.map((step, idx) => (
                <li key={step.num} className="px-6 sm:px-7 flex flex-col justify-between">
                  <div className="py-6 sm:py-7 flex-1 space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-mono text-3xl sm:text-4xl font-bold text-[#F5B800] tabular-nums leading-none">
                        {step.num}
                      </span>
                      {idx === 0 ? (
                        <Gamepad2 className="h-5 w-5 text-[#9CA3AF]" />
                      ) : idx === 1 ? (
                        <Wallet className="h-5 w-5 text-[#9CA3AF]" />
                      ) : (
                        <QrCode className="h-5 w-5 text-[#F5B800]" />
                      )}
                    </div>

                    <div className="space-y-2">
                      <h3 className="font-display text-base lg:text-lg font-bold uppercase text-[#F3F4F6] whitespace-nowrap">
                        {step.title}
                      </h3>
                      <p className="text-sm leading-relaxed text-[#9CA3AF]">{step.desc}</p>
                    </div>
                  </div>

                  <p className="border-t border-[#1F232E] py-4 font-mono text-xs text-[#9CA3AF]">
                    {step.note}
                  </p>
                </li>
              ))}
            </ol>
          </Reveal>

          <Reveal delay={140} className="flex justify-center">
            <Link
              href="/floor-plan"
              className="h-12 w-full sm:w-auto px-7 inline-flex items-center justify-center gap-2 bg-[#F5B800] font-display text-sm font-bold uppercase tracking-[0.06em] text-[#090A0D] hover:bg-[#FFD026] transition-colors"
            >
              <span>Mulai Pilih Kursi Sekarang</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Reveal>
        </div>
      </section>

      {/* 6. KEUNTUNGAN MEMBER & PAKET JAM */}
      <section className="w-full bg-[#090A0D] py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-6">
          <Reveal className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1.5 max-w-xl">
              <h2 className="font-display text-2xl md:text-3xl font-bold uppercase text-[#F3F4F6]">
                Hemat untuk Pemain Rutin
              </h2>
              <p className="text-sm text-[#9CA3AF]">
                Akun gratis otomatis member, atau simpan saldo jam tanpa hangus.
              </p>
            </div>
            <Link
              href="/packages"
              className="inline-flex items-center gap-1.5 font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F5B800] hover:text-[#FFD026] transition-colors"
            >
              <span>Semua Paket Jam</span>
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </Reveal>

          <Reveal delay={70} className="border border-[#262A36] bg-[#12141A]">
            <div className="p-6 sm:p-8 grid gap-8 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-5 flex flex-col md:flex-row md:items-center lg:flex-col lg:items-start justify-between gap-4">
                <div className="space-y-3">
                  <h3 className="font-display text-xl sm:text-2xl font-bold uppercase text-[#F3F4F6]">
                    Main 10× Gratis 1 Jam
                  </h3>
                  <p className="text-sm leading-relaxed text-[#9CA3AF] max-w-sm">
                    Buat akun gratis dan otomatis aktif jadi member. Naikkan tier dari Rookie ke Pro
                    hingga Legend untuk bonus jam dan top-up yang makin besar.
                  </p>
                </div>
                <div className="pt-1 shrink-0">
                  <Link
                    href={user ? "/dashboard" : "/register"}
                    className="h-11 w-full sm:w-auto px-6 inline-flex items-center justify-center gap-2 bg-[#F5B800] text-[#090A0D] font-display text-sm font-bold uppercase tracking-[0.06em] hover:bg-[#FFD026] transition-colors whitespace-nowrap"
                  >
                    <span>{user ? "Lihat Kartu Member" : "Buat Akun Gratis"}</span>
                    <ArrowRight className="h-4 w-4 shrink-0" />
                  </Link>
                </div>
              </div>

              {/* Kartu Member 10-Stamp — permukaan recessed tanpa border luar (0 nested cards) */}
              <div className="lg:col-span-7 bg-[#0E1015] p-5 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <PadDockLogo variant="symbol" size={16} />
                    <span className="font-display text-xs font-bold uppercase tracking-[0.08em] text-[#F3F4F6]">
                      Kartu Member PadDock
                    </span>
                    <TierPill tier="PRO" />
                  </div>
                  <span className="font-mono text-xs text-[#F5B800] tabular-nums">
                    Contoh · 7/10 sesi
                  </span>
                </div>
                <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((slot) => {
                    const isFree = slot === 10;
                    const isStamped = slot <= 7;
                    return (
                      <div
                        key={slot}
                        className={
                          isFree
                            ? "h-11 px-1 bg-[#F5B800] flex items-center justify-center font-mono text-[10px] sm:text-xs font-bold text-[#090A0D] tabular-nums whitespace-nowrap text-center"
                            : isStamped
                              ? "h-11 bg-[#1A1D26] border border-[#F5B800]/50 flex items-center justify-center text-[#F5B800]"
                              : "h-11 bg-[#12141A] border border-[#1F232E] flex items-center justify-center font-mono text-xs text-[#9CA3AF] tabular-nums"
                        }
                      >
                        {isFree ? (
                          "+1 jam"
                        ) : isStamped ? (
                          <Check className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          slot
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* 3-Tier Member Perk Strip — terintegrasi via border-t tanpa nested card */}
            <div className="grid grid-cols-1 md:grid-cols-3 border-t border-[#262A36] divide-y md:divide-y-0 md:divide-x divide-[#262A36]">
              {MEMBER_TIERS.map((tier) => (
                <div key={tier.id} className="px-5 py-4 flex items-center gap-3">
                  <TierEmblem tier={tier.id} size={30} className="shrink-0" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                        {tier.label}
                      </span>
                      <span className="font-mono text-xs text-[#9CA3AF] tabular-nums">
                        ({tier.requirementLabel})
                      </span>
                    </div>
                    <p className="text-xs text-[#D1D5DB] mt-0.5">{tier.summaryPerk}</p>
                  </div>
                </div>
              ))}
            </div>
          </Reveal>

          <Reveal delay={130} className="pt-2 space-y-4">
            <p className="text-sm font-medium text-[#D1D5DB] max-w-md">
              Paket Deposit Jam (tanpa hangus, bisa dipakai cicil):
            </p>
            <div className="grid lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-[#262A36] border border-[#262A36] bg-[#12141A]">
              {data.prepaidPackages.map((pkg, idx) => {
                const hours = Math.max(1, pkg.minutes / 60);
                const perHour = Math.round(pkg.price / hours);
                const isBestValue = idx === data.prepaidPackages.length - 1;
                return (
                  <div key={pkg.id} className="p-6 sm:p-7 flex flex-col justify-between gap-5">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display text-base xl:text-lg font-bold uppercase text-[#F3F4F6] whitespace-nowrap">
                          {pkg.name}
                        </h3>
                        {isBestValue && (
                          <span className="bg-[#F5B800] px-2 py-0.5 font-display text-xs font-bold uppercase text-[#090A0D] shrink-0 whitespace-nowrap">
                            HEMAT
                          </span>
                        )}
                      </div>
                      <p className="font-mono text-2xl sm:text-3xl font-bold text-[#F5B800] tabular-nums">
                        {formatRupiah(pkg.price)}
                      </p>
                      <p className="text-sm text-[#9CA3AF]">
                        Saldo {formatDurationMinutes(pkg.minutes)}, hitungannya{" "}
                        <span className="font-mono text-[#D1D5DB] tabular-nums">
                          {formatRupiah(perHour)}/jam
                        </span>
                      </p>
                    </div>
                    <Link
                      href="/packages"
                      className="inline-flex items-center gap-1.5 font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6] hover:text-[#F5B800] transition-colors"
                    >
                      <span>Pilih Paket</span>
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                );
              })}
            </div>
          </Reveal>
        </div>
      </section>

      {/* 7. TURNAMEN KOMUNITAS (ESPORTS POSTER + MINI-BRACKET + LIVE SLOT TRACKER) */}
      <section className="w-full bg-[#0E1015] py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
          <Reveal className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1.5 max-w-md">
              <h2 className="font-display text-2xl md:text-3xl font-bold uppercase text-[#F3F4F6]">
                Mini-Tournament PadDock
              </h2>
              <p className="text-sm text-[#9CA3AF]">
                Kompetisi sistem gugur di arena dengan bracket live.
              </p>
            </div>
            <Link
              href="/tournaments"
              className="inline-flex items-center gap-1.5 font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F5B800] hover:text-[#FFD026] transition-colors"
            >
              <span>Semua Turnamen</span>
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </Reveal>

          {data.upcomingTournament ? (
            (() => {
              const t = data.upcomingTournament;
              const fillPercent = Math.min(
                100,
                Math.round((t.filledSlots / Math.max(1, t.capacity)) * 100),
              );
              const remainingSlots = Math.max(0, t.capacity - t.filledSlots);

              return (
                <Reveal
                  delay={80}
                  className="grid lg:grid-cols-12 border border-[#262A36] bg-[#12141A]"
                >
                  {/* Kiri: Poster 16:9 Edge-to-Edge dengan Tag Status & Game Overlay */}
                  <div className="relative lg:col-span-5 aspect-[16/9] lg:aspect-auto bg-[#090A0D] border-b lg:border-b-0 lg:border-r border-[#262A36] overflow-hidden">
                    {t.gameCoverUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={t.gameCoverUrl}
                        alt={t.gameTitle}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="h-full w-full flex items-center justify-center">
                        <Trophy className="h-10 w-10 text-[#262A36]" />
                      </div>
                    )}
                    <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 bg-[#F5B800] px-2.5 py-1 font-mono text-xs font-bold uppercase text-[#090A0D]">
                      <Trophy className="h-3.5 w-3.5" /> Buka Pendaftaran
                    </span>
                    <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 border border-[#3A4052] bg-[#090A0D]/90 px-2.5 py-1 font-display text-xs font-bold uppercase text-[#F3F4F6]">
                      <Gamepad2 className="h-3.5 w-3.5 text-[#F5B800]" />
                      <span>{t.gameTitle}</span>
                    </span>
                  </div>

                  {/* Kanan: Match Ticket Sejajar Penuh Tanpa Space Berlebih */}
                  <div className="lg:col-span-7 p-6 flex flex-col justify-between gap-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h3 className="font-display text-2xl sm:text-3xl font-bold uppercase leading-tight text-[#F3F4F6]">
                        {t.title}
                      </h3>
                      <span className="border border-[#F5B800]/60 bg-[#090A0D] px-3 py-1 font-mono text-xs font-bold uppercase text-[#F5B800] tabular-nums shrink-0">
                        {t.entryFee === 0 ? "GRATIS" : formatRupiah(t.entryFee)}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-[1.4fr_1fr_0.9fr] border-y border-[#1F232E] divide-y sm:divide-y-0 sm:divide-x divide-[#1F232E]">
                      <div className="py-3 sm:pr-4 min-w-0">
                        <p className="font-mono text-xs text-[#9CA3AF]">Jadwal Mulai</p>
                        <p className="mt-0.5 font-mono text-xs xl:text-sm font-bold text-[#F3F4F6] tabular-nums whitespace-nowrap">
                          {formatWibDateShort(new Date(t.startAt))},{" "}
                          {formatWibTime(new Date(t.startAt))} WIB
                        </p>
                      </div>
                      <div className="py-3 sm:px-4 min-w-0">
                        <p className="font-mono text-xs text-[#9CA3AF]">Batas Daftar</p>
                        <p className="mt-0.5 font-mono text-xs xl:text-sm font-bold text-[#F3F4F6] tabular-nums whitespace-nowrap">
                          {formatWibDateShort(new Date(t.registrationClosedAt))}
                        </p>
                      </div>
                      <div className="py-3 sm:pl-4 min-w-0">
                        <p className="font-mono text-xs text-[#9CA3AF]">Kuota</p>
                        <p className="mt-0.5 font-mono text-xs xl:text-sm font-bold text-[#F5B800] tabular-nums whitespace-nowrap">
                          {t.filledSlots}/{t.capacity} Terisi
                        </p>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between font-mono text-xs text-[#9CA3AF]">
                        <span>Progress Pendaftaran</span>
                        <span className="tabular-nums text-[#D1D5DB]">
                          {remainingSlots} slot tersisa
                        </span>
                      </div>
                      <div className="h-2 w-full bg-[#1F232E]">
                        <div
                          className="h-full bg-[#F5B800]"
                          style={{ width: `${Math.max(fillPercent, 4)}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-center gap-2 font-mono text-xs text-[#9CA3AF]">
                        <span>Babak 1</span>
                        <ArrowRight className="h-3.5 w-3.5 text-[#4B5563]" />
                        <span>Semifinal</span>
                        <ArrowRight className="h-3.5 w-3.5 text-[#4B5563]" />
                        <span className="text-[#F5B800] font-bold">Final</span>
                      </div>
                      <Link
                        href={`/tournaments/${t.id}`}
                        className="h-11 w-full sm:w-auto px-6 inline-flex items-center justify-center gap-2 bg-[#F5B800] text-[#090A0D] font-display text-sm font-bold uppercase tracking-[0.06em] hover:bg-[#FFD026] transition-colors shrink-0"
                      >
                        <span>Daftar &amp; Lihat Bracket</span>
                        <ArrowUpRight className="h-4 w-4" />
                      </Link>
                    </div>
                  </div>
                </Reveal>
              );
            })()
          ) : (
            <Reveal
              delay={80}
              className="grid lg:grid-cols-12 border border-[#262A36] bg-[#12141A]"
            >
              <div className="lg:col-span-7 p-6 sm:p-8 space-y-2.5">
                <h3 className="font-display text-2xl font-bold uppercase text-[#F3F4F6]">
                  Turnamen Sistem Gugur PadDock
                </h3>
                <p className="text-sm text-[#9CA3AF] max-w-md">
                  Belum ada turnamen yang membuka pendaftaran hari ini. Pantau jadwal rutin 4
                  hingga 16 peserta di halaman turnamen.
                </p>
              </div>
              <div className="lg:col-span-5 bg-[#090A0D] border-t lg:border-t-0 lg:border-l border-[#262A36] p-6 sm:p-8 flex flex-col justify-between gap-5">
                <div className="flex items-center justify-between font-mono text-xs text-[#9CA3AF]">
                  <span>4–16 Peserta</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#4B5563]" />
                  <span>Live Bracket</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#4B5563]" />
                  <span className="text-[#F5B800] font-bold">Juara</span>
                </div>
                <Link
                  href="/tournaments"
                  className="h-12 w-full inline-flex items-center justify-center gap-2 border border-[#3A4052] bg-[#12141A] text-[#F3F4F6] font-display text-sm font-bold uppercase tracking-[0.06em] hover:border-[#F5B800] hover:text-[#F5B800] transition-colors"
                >
                  <span>Lihat Riwayat &amp; Jadwal</span>
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
              </div>
            </Reveal>
          )}
        </div>
      </section>

      {/* 8. FAQ - OPEN 2x2 SCANNABLE Q&A GRID */}
      <section className="w-full bg-[#090A0D] py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
          <Reveal className="space-y-1.5 max-w-xl">
            <h2 className="font-display text-2xl md:text-3xl font-bold uppercase text-[#F3F4F6]">
              Pertanyaan Umum
            </h2>
            <p className="text-sm text-[#9CA3AF]">
              Info singkat sebelum booking atau datang langsung ke arena.
            </p>
          </Reveal>

          <div className="grid gap-x-10 gap-y-8 md:grid-cols-2">
            {FAQ_ITEMS.map((item, idx) => (
              <Reveal
                key={item.num}
                delay={idx * 60}
                className="border-t border-[#262A36] pt-6 space-y-2.5"
              >
                <div className="flex items-baseline gap-3">
                  <span className="font-mono text-base font-bold text-[#F5B800] tabular-nums">
                    {item.num}
                  </span>
                  <h3 className="font-display text-base sm:text-lg font-bold uppercase text-[#F3F4F6]">
                    {item.q}
                  </h3>
                </div>
                <p className="pl-8 text-sm leading-relaxed text-[#9CA3AF] max-w-lg">{item.a}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* 9. BRAND GOLD CLOSING CTA (WATERMARK TAMPIL DI MOBILE & DESKTOP) */}
      <section className="relative w-full bg-[#F5B800] text-[#090A0D] py-16 sm:py-20 overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-6 -bottom-6 sm:-right-7 sm:-bottom-8 leading-none opacity-[0.10] text-[#090A0D] scale-75 sm:scale-100 origin-bottom-right"
        >
          <PadDockLogo variant="symbol" tone="mono" size={250} />
        </div>

        <Reveal className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <h2 className="font-display text-3xl sm:text-5xl font-bold uppercase leading-[1.0] tracking-[-0.02em] text-[#090A0D]">
              Siap Mabar Hari Ini?
            </h2>
            <p className="text-sm sm:text-base font-medium text-[#090A0D]/80">
              Cek kursi PS4, PS5, atau Ruang VIP kosong dan kunci jadwalmu sekarang.
            </p>
          </div>
          <div className="w-full sm:w-auto flex flex-col sm:flex-row items-center gap-3 shrink-0">
            <Link
              href="/floor-plan"
              className="h-12 w-full sm:w-auto px-6 inline-flex items-center justify-center gap-2 bg-[#090A0D] text-[#F5B800] font-display text-sm font-bold uppercase tracking-[0.06em] hover:bg-[#191C24] transition-colors whitespace-nowrap"
            >
              <Gamepad2 className="h-4 w-4 shrink-0" />
              <span>Buka Denah Live</span>
            </Link>
            <Link
              href="/register"
              className="h-12 w-full sm:w-auto px-6 inline-flex items-center justify-center border-2 border-[#090A0D] text-[#090A0D] font-display text-sm font-bold uppercase tracking-[0.06em] hover:bg-[#090A0D] hover:text-[#F5B800] transition-colors whitespace-nowrap"
            >
              <span>Buat Akun Gratis</span>
            </Link>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
