import { ArrowUpRight, BarChart3, Gamepad2 } from "lucide-react";
import Link from "next/link";
import { AdminAnalyticsCharts } from "@/components/admin/admin-analytics-charts";
import { VarianceAlertsCard } from "@/components/admin/variance-alerts-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth";
import { formatRupiah } from "@/lib/money";
import { getAdminDashboardAnalytics } from "@/server/services/analytics.service";

export default async function AdminDashboardPage() {
  await requireRole(["ADMIN"]);
  const data = await getAdminDashboardAnalytics();
  const maxRevenue = Math.max(1, ...data.occupancyTable.map((r) => r.revenue));
  const total30d = Math.max(1, data.kpi.revenue30d);
  const rentalPct = Math.round((data.kpi.rentalRevenue30d / total30d) * 100);
  const fnbPct = data.kpi.revenue30d > 0 ? 100 - rentalPct : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-[-0.01em] text-[#F3F4F6]">
            Dashboard Analytics
          </h1>
          <p className="text-sm text-[#9CA3AF]">
            Ringkasan omzet, jam sibuk, okupansi per unit, dan peringatan operasional.
          </p>
        </div>

        <Link href="/admin/reports" className="w-full sm:w-auto shrink-0">
          <Button variant="primary" size="default" className="w-full sm:w-auto">
            <BarChart3 className="h-4 w-4" aria-hidden="true" />
            <span>Laporan &amp; Ekspor CSV</span>
          </Button>
        </Link>
      </div>

      {/* PRIORITAS 1: Peringatan Operasional Kritis (Hanya tampil jika ada selisih kas shift) */}
      <VarianceAlertsCard items={data.varianceAlerts} />

      {/* PRIORITAS 2: Summary Strip (Konsisten 1:1 dengan Shift Kasir & Paket Jam) */}
      <section className="bg-[#12141A] border border-[#262A36] grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#1F232E]">
        {/* Metrik 1: Omzet 30 Hari */}
        <div className="p-5 flex flex-col justify-between gap-2">
          <p className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
            Omzet 30 Hari
          </p>
          <p className="font-mono text-xl xl:text-2xl font-bold tracking-[-0.02em] text-[#F3F4F6] tabular-nums leading-none whitespace-nowrap">
            {formatRupiah(data.kpi.revenue30d)}
          </p>
          <div className="flex items-center gap-3 text-xs text-[#9CA3AF]">
            <span>
              Sewa{" "}
              <strong className="font-mono text-[#D1D5DB] tabular-nums">
                {data.kpi.revenue30d > 0 ? `${rentalPct}%` : "0%"}
              </strong>
            </span>
            <span>
              F&amp;B <strong className="font-mono text-[#38B764] tabular-nums">{fnbPct}%</strong>
            </span>
          </div>
        </div>

        {/* Metrik 2: Omzet Hari Ini */}
        <div className="p-5 flex flex-col justify-between gap-2">
          <p className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
            Omzet Hari Ini
          </p>
          <p className="font-mono text-xl xl:text-2xl font-bold tracking-[-0.02em] text-[#F5B800] tabular-nums leading-none whitespace-nowrap">
            {formatRupiah(data.kpi.revenueToday)}
          </p>
          <p className="text-xs text-[#9CA3AF] truncate">
            {data.kpi.openTabFnbActive > 0 ? (
              <>
                Open-tab F&amp;B{" "}
                <strong className="font-mono text-[#D1D5DB] tabular-nums">
                  {formatRupiah(data.kpi.openTabFnbActive)}
                </strong>
              </>
            ) : (
              <>
                F&amp;B lunas 30h{" "}
                <strong className="font-mono text-[#D1D5DB] tabular-nums">
                  {formatRupiah(data.kpi.fnbRevenue30d)}
                </strong>
              </>
            )}
          </p>
        </div>

        {/* Metrik 3: Sesi Aktif */}
        <div className="p-5 flex flex-col justify-between gap-2">
          <p className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
            Sesi Aktif
          </p>
          <p className="font-mono text-2xl sm:text-[26px] font-bold tracking-[-0.02em] text-[#38B764] tabular-nums leading-none">
            {data.kpi.activeBookingsCount} Unit
          </p>
          <Link
            href="/operator"
            className="inline-flex items-center gap-1.5 font-display text-xs font-bold uppercase tracking-[0.05em] text-[#D1D5DB] hover:text-[#F5B800] transition-colors w-fit"
          >
            <span>Buka Control Board</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {/* Metrik 4: Antrean Refund */}
        <div className="p-5 flex flex-col justify-between gap-2">
          <p className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
            Antrean Refund
          </p>
          <div className="flex items-baseline gap-2.5">
            <p
              className={`font-mono text-2xl sm:text-[26px] font-bold tracking-[-0.02em] tabular-nums leading-none ${
                data.kpi.refundDueCount > 0 ? "text-[#F87171]" : "text-[#F3F4F6]"
              }`}
            >
              {data.kpi.refundDueCount}
            </p>
            <span className="text-xs text-[#9CA3AF]">
              {data.kpi.refundDueCount > 0 ? "perlu diproses" : "semua beres"}
            </span>
          </div>
          <Link
            href="/admin/reports?tab=refunds"
            className={`inline-flex items-center gap-1.5 font-display text-xs font-bold uppercase tracking-[0.05em] transition-colors w-fit ${
              data.kpi.refundDueCount > 0
                ? "text-[#F87171] hover:text-[#FCA5A5]"
                : "text-[#D1D5DB] hover:text-[#F5B800]"
            }`}
          >
            <span>Lihat Antrean</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* PRIORITAS 3: Grafik Tren Jam Sibuk & Pendapatan 7 Hari */}
      <AdminAnalyticsCharts peakHours={data.peakHours} dailyRevenue={data.dailyRevenue} />

      {/* Okupansi & Pendapatan Per Unit (Desktop Table + Mobile Cards, 0 nested cards) */}
      <section className="bg-[#12141A] border border-[#262A36]">
        <div className="px-5 py-4 border-b border-[#1F232E] flex items-center justify-between gap-2">
          <h2 className="font-display text-xs sm:text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
            Okupansi &amp; Pendapatan Per Unit (30 Hari)
          </h2>
          <span className="font-mono text-xs text-[#9CA3AF] tabular-nums shrink-0">
            {data.occupancyTable.length} unit
          </span>
        </div>

        {data.occupancyTable.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-2.5">
            <div className="mx-auto h-10 w-10 border border-[#262A36] bg-[#0E1015] flex items-center justify-center">
              <Gamepad2 className="h-4 w-4 text-[#9CA3AF]" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h3 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                Data Okupansi Belum Tersedia
              </h3>
              <p className="mx-auto max-w-sm text-xs text-[#9CA3AF] leading-relaxed">
                Statistik okupansi dan pendapatan per unit akan muncul setelah ada sesi selesai.
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="bg-[#0E1015] border-b border-[#262A36] font-display text-xs uppercase tracking-[0.06em] text-[#9CA3AF]">
                    <th className="py-3 pl-5 pr-4">Unit</th>
                    <th className="py-3 px-4">Konsol</th>
                    <th className="py-3 px-4 text-right">Total Sesi</th>
                    <th className="py-3 px-4 text-right">Total Jam</th>
                    <th className="py-3 pl-4 pr-5 text-right">Est. Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1F232E]">
                  {data.occupancyTable.map((row) => {
                    const pct = Math.round((row.revenue / maxRevenue) * 100);
                    return (
                      <tr key={row.code} className="hover:bg-[#191C24] transition-colors">
                        <td className="py-3.5 pl-5 pr-4">
                          <span className="font-display font-bold uppercase text-[#F3F4F6]">
                            {row.code}
                          </span>{" "}
                          <span className="text-[#9CA3AF]">({row.name})</span>
                        </td>
                        <td className="py-3.5 px-4">
                          <Badge variant="neutral">{row.consoleType}</Badge>
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono text-[#D1D5DB] tabular-nums">
                          {row.sessions}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono text-[#D1D5DB] tabular-nums">
                          {row.hours} jam
                        </td>
                        <td className="py-3.5 pl-4 pr-5 text-right">
                          <div className="inline-flex flex-col items-end gap-1 min-w-[120px]">
                            <span className="font-mono font-bold text-[#F5B800] tabular-nums">
                              {formatRupiah(row.revenue)}
                            </span>
                            <div className="h-1 w-24 bg-[#090A0D] overflow-hidden">
                              <div className="h-full bg-[#F5B800]" style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-[#1F232E]">
              {data.occupancyTable.map((row) => {
                const pct = Math.round((row.revenue / maxRevenue) * 100);
                return (
                  <div key={row.code} className="p-4 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-display font-bold text-sm uppercase text-[#F3F4F6]">
                          {row.code}
                        </span>
                        <Badge variant="neutral">{row.consoleType}</Badge>
                      </div>
                      <span className="font-mono font-bold text-sm text-[#F5B800] tabular-nums shrink-0">
                        {formatRupiah(row.revenue)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3 text-[#9CA3AF]">
                      <span className="truncate">{row.name}</span>
                      <span className="flex items-center gap-3 font-mono tabular-nums shrink-0">
                        <span>{row.sessions} sesi</span>
                        <span>{row.hours} jam</span>
                      </span>
                    </div>
                    <div className="h-1 w-full bg-[#090A0D] overflow-hidden">
                      <div className="h-full bg-[#F5B800]" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
