"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatRupiah } from "@/lib/money";

interface AdminAnalyticsChartsProps {
  peakHours: Array<{ hour: string; sessions: number }>;
  dailyRevenue: Array<{ date: string; rental: number; fnb: number }>;
}

function formatAxisIdr(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}jt`;
  if (value >= 1_000) return `${Math.round(value / 1_000)}rb`;
  return String(value);
}

export function AdminAnalyticsCharts({ peakHours, dailyRevenue }: AdminAnalyticsChartsProps) {
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <section className="bg-[#12141A] border border-[#262A36]">
        <div className="px-5 py-3.5 border-b border-[#1F232E] flex items-center justify-between gap-2">
          <h2 className="font-display text-xs sm:text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
            Peak Hours (30 Hari Terakhir)
          </h2>
          <span className="font-mono text-xs text-[#9CA3AF] shrink-0">WIB</span>
        </div>
        <div className="p-4 sm:p-5 h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={peakHours}>
              <CartesianGrid stroke="#1F232E" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="hour" stroke="#9CA3AF" tick={{ fontSize: 11 }} />
              <YAxis stroke="#9CA3AF" tick={{ fontSize: 11 }} allowDecimals={false} width={28} />
              <Tooltip
                cursor={{ fill: "#191C24" }}
                contentStyle={{
                  backgroundColor: "#0E1015",
                  border: "1px solid #3A4052",
                  borderRadius: 0,
                  fontSize: 12,
                  color: "#F3F4F6",
                }}
              />
              <Bar
                dataKey="sessions"
                name="Total Sesi"
                fill="#F5B800"
                radius={[0, 0, 0, 0]}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="bg-[#12141A] border border-[#262A36]">
        <div className="px-5 py-3.5 border-b border-[#1F232E] flex items-center justify-between gap-2">
          <h2 className="font-display text-xs sm:text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
            Pendapatan 7 Hari Terakhir
          </h2>
          <span className="text-xs text-[#9CA3AF] shrink-0">Sewa vs F&amp;B</span>
        </div>
        <div className="p-4 sm:p-5 h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={dailyRevenue}>
              <CartesianGrid stroke="#1F232E" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="date" stroke="#9CA3AF" tick={{ fontSize: 11 }} />
              <YAxis
                stroke="#9CA3AF"
                tick={{ fontSize: 11 }}
                tickFormatter={formatAxisIdr}
                width={44}
              />
              <Tooltip
                cursor={{ fill: "#191C24" }}
                formatter={(value: unknown) => formatRupiah(Number(value ?? 0))}
                contentStyle={{
                  backgroundColor: "#0E1015",
                  border: "1px solid #3A4052",
                  borderRadius: 0,
                  fontSize: 12,
                  color: "#F3F4F6",
                }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar
                dataKey="rental"
                name="Sewa & Paket"
                stackId="rev"
                fill="#F5B800"
                isAnimationActive={false}
              />
              <Bar
                dataKey="fnb"
                name="F&B"
                stackId="rev"
                fill="#38B764"
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}
