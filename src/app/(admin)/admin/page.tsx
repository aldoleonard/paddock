import { AlertTriangle, BarChart3, Gamepad2, TrendingUp, Wallet } from "lucide-react";
import Link from "next/link";
import { AdminAnalyticsCharts } from "@/components/admin/admin-analytics-charts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireRole } from "@/lib/auth";
import { formatRupiah } from "@/lib/money";
import { getAdminDashboardAnalytics } from "@/server/services/analytics.service";

export default async function AdminDashboardPage() {
  await requireRole(["ADMIN"]);
  const data = await getAdminDashboardAnalytics();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold uppercase tracking-[-0.01em]">
            Dashboard Analytics Admin
          </h1>
          <p className="text-sm text-[#9CA3AF]">
            Ringkasan pendapatan, jam sibuk, okupansi unit, dan peringatan operasional.
          </p>
        </div>
        <Link href="/admin/reports">
          <Button variant="primary" size="sm">
            <BarChart3 className="mr-1.5 h-4 w-4" />
            Laporan &amp; Ekspor CSV
          </Button>
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-t-2 border-t-[#F5B800]">
          <CardContent className="py-4">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.06em] text-[#9CA3AF]">
              <Wallet className="h-3.5 w-3.5 text-[#F5B800]" />
              OMZET HARI INI
            </p>
            <p className="mt-2 font-mono text-2xl font-bold text-[#F5B800] tabular-nums">
              {formatRupiah(data.kpi.revenueToday)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="py-4">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.06em] text-[#9CA3AF]">
              <TrendingUp className="h-3.5 w-3.5 text-[#10B981]" />
              OMZET 30 HARI
            </p>
            <p className="mt-2 font-mono text-2xl font-bold text-[#F4F6FA] tabular-nums">
              {formatRupiah(data.kpi.revenue30d)}
            </p>
            <p className="mt-1 font-mono text-[11px] text-[#9CA3AF] tabular-nums">
              Sewa {formatRupiah(data.kpi.rentalRevenue30d)} · Counter{" "}
              {formatRupiah(data.kpi.fnbRevenue30d)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="py-4">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.06em] text-[#9CA3AF]">
              <Gamepad2 className="h-3.5 w-3.5 text-[#10B981]" />
              SESI AKTIF SAAT INI
            </p>
            <p className="mt-2 font-mono text-2xl font-bold text-[#10B981] tabular-nums">
              {data.kpi.activeBookingsCount} Unit
            </p>
          </CardContent>
        </Card>

        <Card className={data.kpi.refundDueCount > 0 ? "border-t-2 border-t-[#F43F5E]" : ""}>
          <CardContent className="py-4">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.06em] text-[#9CA3AF]">
              <AlertTriangle className="h-3.5 w-3.5 text-[#F43F5E]" />
              ANTREAN REFUND
            </p>
            <p className="mt-2 font-mono text-2xl font-bold text-[#F43F5E] tabular-nums">
              {data.kpi.refundDueCount}
            </p>
            {data.kpi.refundDueCount > 0 && (
              <Link
                href="/admin/reports"
                className="mt-1 inline-block text-[11px] text-[#F5B800] hover:underline"
              >
                Proses di Laporan →
              </Link>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Alert Selisih Kas Shift */}
      {data.varianceAlerts.length > 0 && (
        <Card className="border-l-4 border-l-[#F43F5E]">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm uppercase text-[#F43F5E]">
              <AlertTriangle className="h-4 w-4" />
              Peringatan Selisih Kas Shift Terbaru
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2 text-xs">
            {data.varianceAlerts.map((a) => (
              <Badge key={a.id} variant="critical">
                {a.operatorName}: {formatRupiah(a.variance, { signed: true })}
              </Badge>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Recharts */}
      <AdminAnalyticsCharts peakHours={data.peakHours} dailyRevenue={data.dailyRevenue} />

      {/* Tabel Okupansi Unit */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base uppercase">Okupansi &amp; Pendapatan Per Unit (30 Hari)</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#232835] text-[11px] uppercase tracking-[0.06em] text-[#9CA3AF]">
                  <th className="py-2 pr-3">Unit</th>
                  <th className="py-2 pr-3">Konsol</th>
                  <th className="py-2 pr-3 text-right">Total Sesi</th>
                  <th className="py-2 pr-3 text-right">Total Jam</th>
                  <th className="py-2 text-right">Est. Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#232835]">
                {data.occupancyTable.map((row) => (
                  <tr key={row.code}>
                    <td className="py-2.5 pr-3 font-mono font-bold text-[#F4F6FA]">
                      {row.code}{" "}
                      <span className="font-sans font-normal text-[#9CA3AF]">({row.name})</span>
                    </td>
                    <td className="py-2.5 pr-3">
                      <Badge variant="neutral">{row.consoleType}</Badge>
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono tabular-nums">{row.sessions}</td>
                    <td className="py-2.5 pr-3 text-right font-mono tabular-nums">{row.hours} jam</td>
                    <td className="py-2.5 text-right font-mono font-semibold text-[#F5B800] tabular-nums">
                      {formatRupiah(row.revenue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
