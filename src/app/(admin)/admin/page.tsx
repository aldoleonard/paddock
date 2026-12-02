import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { auth } from "@/lib/auth";

export default async function AdminDashboardPage() {
  const session = await auth();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold uppercase tracking-[-0.01em]">
            Analytics Command Center
          </h1>
          <p className="text-sm text-[#9CA3AF]">Pemilik aktif: {session?.user?.name}.</p>
        </div>
        <Badge variant="tournament">ROLE: ADMIN</Badge>
      </div>

      <Card className="border-l-4 border-l-[#8B5CF6]">
        <CardHeader>
          <CardTitle className="uppercase">Panel Pemilik — Fondasi Fase 1</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-[#9CA3AF]">
          Akses zona Admin terverifikasi. Master data (Unit, Game, Tarif, F&amp;B) masuk pada Fase
          2, dan Analytics Recharts + Turnamen + Laporan CSV pada Fase 5.
        </CardContent>
      </Card>
    </div>
  );
}
