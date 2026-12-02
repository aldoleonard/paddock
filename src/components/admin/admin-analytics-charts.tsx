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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface AdminAnalyticsChartsProps {
  peakHours: Array<{ hour: string; sessions: number }>;
  dailyRevenue: Array<{ date: string; rental: number; fnb: number }>;
}

export function AdminAnalyticsCharts({ peakHours, dailyRevenue }: AdminAnalyticsChartsProps) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm uppercase">Peak Hours (30 Hari Terakhir · WIB)</CardTitle>
        </CardHeader>
        <CardContent className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={peakHours}>
              <CartesianGrid stroke="#232835" strokeDasharray="3 3" />
              <XAxis dataKey="hour" stroke="#9CA3AF" tick={{ fontSize: 10 }} />
              <YAxis stroke="#9CA3AF" tick={{ fontSize: 10 }} allowDecimals={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#12141A",
                  border: "1px solid #232835",
                  borderRadius: 0,
                  fontSize: 12,
                }}
              />
              <Bar dataKey="sessions" name="Sesi" fill="#F5B800" radius={[0, 0, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm uppercase">
            Pendapatan 7 Hari: Sewa &amp; Paket vs Counter F&amp;B
          </CardTitle>
        </CardHeader>
        <CardContent className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={dailyRevenue}>
              <CartesianGrid stroke="#232835" strokeDasharray="3 3" />
              <XAxis dataKey="date" stroke="#9CA3AF" tick={{ fontSize: 10 }} />
              <YAxis stroke="#9CA3AF" tick={{ fontSize: 10 }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#12141A",
                  border: "1px solid #232835",
                  borderRadius: 0,
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="rental" name="Sewa/Checkout" stackId="rev" fill="#F5B800" />
              <Bar dataKey="fnb" name="Counter F&B" stackId="rev" fill="#10B981" />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}
