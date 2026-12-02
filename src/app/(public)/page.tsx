import { CheckSquare, Gamepad2, Trophy } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function HomePage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 space-y-10">
      <section className="bg-[#12141A] border border-[#262A36] border-l-4 border-l-[#F5B800] p-6 md:p-10 space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="available">
            <CheckSquare className="h-3.5 w-3.5" />
            <span>SISTEM FASE 1 AKTIF</span>
          </Badge>
          <Badge variant="tournament">VIP ROOM &amp; TURNAMEN</Badge>
        </div>

        <h1 className="font-display text-3xl md:text-[2.75rem] font-bold uppercase leading-[1.1] tracking-[-0.02em] text-[#F3F4F6]">
          Console Gaming Lounge Booking &amp; Live Floor-Plan
        </h1>
        <p className="text-sm md:text-base text-[#9CA3AF] max-w-2xl">
          Pantau unit PS4, PS5, dan VIP Room secara real-time, kunci slot main bebas bentrok, dan
          check-in cepat lewat Digital Pass QR.
        </p>

        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            href="/floor-plan"
            className="h-11 min-h-[44px] px-5 inline-flex items-center gap-2 bg-[#F5B800] text-[#090A0D] font-display text-sm font-bold uppercase tracking-[0.04em] hover:bg-[#FFD026]"
          >
            <Gamepad2 className="h-4 w-4" />
            <span>Lihat Unit Kosong</span>
          </Link>
          <Link
            href="/login"
            className="h-11 min-h-[44px] px-5 inline-flex items-center gap-2 border border-[#3A4052] text-[#F3F4F6] font-display text-sm font-semibold uppercase tracking-[0.04em] hover:bg-[#191C24] hover:border-[#F5B800] hover:text-[#F5B800]"
          >
            <span>Masuk / Demo Login</span>
          </Link>
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="border-l-4 border-l-[#10B981]">
          <CardHeader>
            <CardTitle className="uppercase">Regular PS4</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm text-[#9CA3AF]">
            <p className="font-mono tabular-nums text-[#F3F4F6] font-semibold">
              Rp 8.000 / jam (Weekday)
            </p>
            <p className="font-mono tabular-nums text-xs">Rp 10.000 / jam (Weekend)</p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-[#F5B800]">
          <CardHeader>
            <CardTitle className="uppercase">Regular PS5</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm text-[#9CA3AF]">
            <p className="font-mono tabular-nums text-[#F3F4F6] font-semibold">
              Rp 12.000 / jam (Weekday)
            </p>
            <p className="font-mono tabular-nums text-xs">Rp 15.000 / jam (Weekend)</p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-[#8B5CF6]">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="uppercase">VIP Room</CardTitle>
            <Badge variant="tournament">
              <Trophy className="h-3 w-3" />
              <span>VIP</span>
            </Badge>
          </CardHeader>
          <CardContent className="space-y-1 text-sm text-[#9CA3AF]">
            <p className="font-mono tabular-nums text-[#F3F4F6] font-semibold">
              Rp 25.000 / jam (Weekday)
            </p>
            <p className="font-mono tabular-nums text-xs">Rp 30.000 / jam (Weekend)</p>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
