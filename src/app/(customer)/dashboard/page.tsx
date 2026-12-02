import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { auth } from "@/lib/auth";

export default async function CustomerDashboardPage() {
  const session = await auth();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold uppercase tracking-[-0.01em]">
            Dashboard Pelanggan
          </h1>
          <p className="text-sm text-[#9CA3AF]">
            Selamat datang, {session?.user?.name ?? "Gamer"}.
          </p>
        </div>
        <Badge variant="available">ROLE: CUSTOMER</Badge>
      </div>

      <Card className="border-l-4 border-l-[#F5B800]">
        <CardHeader>
          <CardTitle className="uppercase">Fondasi Fase 1 Siap</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-[#9CA3AF]">
          Autentikasi, RBAC, dan skema database sudah aktif. Modul floor plan, booking engine,
          Digital Pass QR, dan saldo paket jam akan dibangun pada Fase 2 &amp; 3.
        </CardContent>
      </Card>
    </div>
  );
}
