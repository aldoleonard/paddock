import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { auth } from "@/lib/auth";

export default async function OperatorBoardPage() {
  const session = await auth();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold uppercase tracking-[-0.01em]">
            Live Session Control Board
          </h1>
          <p className="text-sm text-[#9CA3AF]">
            Operator aktif: {session?.user?.name} ({session?.user?.role}).
          </p>
        </div>
        <Badge variant="in-session">ROLE: {session?.user?.role}</Badge>
      </div>

      <Card className="border-l-4 border-l-[#F5B800]">
        <CardHeader>
          <CardTitle className="uppercase">Meja Kasir — Fondasi Fase 1</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-[#9CA3AF]">
          Akses zona Operator terverifikasi. Control Board real-time, Check-In QR, Walk-In, Smart
          Extend, Open-Tab F&amp;B, Checkout Handover Guard, dan Shift Kasir akan diaktifkan pada
          Fase 4.
        </CardContent>
      </Card>
    </div>
  );
}
