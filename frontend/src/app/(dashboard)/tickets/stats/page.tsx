"use client";
import { useApi } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { StatCard } from "@/components/ui/stat-card";
import { DonutChart } from "@/components/ui/donut-chart";
import { Skeleton } from "@/components/ui/skeleton";
import { Headphones, Clock, CheckCircle, TrendingUp } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from "recharts";

interface TicketStats {
  total_open: number;
  avg_resolution_hours: number;
  sla_compliance_rate: number;
  csat_average: number;
  by_status: { name: string; value: number }[];
  by_priority: { name: string; value: number }[];
  monthly_trend: { month: string; created: number; resolved: number }[];
}

export default function TicketStatsPage() {
  const { data, loading } = useApi<TicketStats>(() => api.get("/api/tickets/stats"), []);

  if (loading) return <div className="grid grid-cols-4 gap-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-32" />)}</div>;

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-gray-900 dark:text-white">티켓 통계</h2>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="미해결 티켓" value={String(data?.total_open || 0)} icon={Headphones} />
        <StatCard label="평균 해결 시간" value={`${data?.avg_resolution_hours || 0}시간`} icon={Clock} />
        <StatCard label="SLA 준수율" value={`${data?.sla_compliance_rate || 0}%`} icon={CheckCircle} />
        <StatCard label="평균 만족도" value={`${data?.csat_average || 0}/5`} icon={TrendingUp} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle>상태별 분포</CardTitle></CardHeader>
          <CardContent>
            <DonutChart data={data?.by_status || []} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>우선순위별 분포</CardTitle></CardHeader>
          <CardContent>
            <DonutChart data={data?.by_priority || []} />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>월별 추이</CardTitle></CardHeader>
        <CardContent>
          <div style={{ width: "100%", height: 320 }}>
            <ResponsiveContainer>
              <BarChart data={data?.monthly_trend || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="created" fill="#1E3A8A" name="생성" radius={[4, 4, 0, 0]} />
                <Bar dataKey="resolved" fill="#10B981" name="해결" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
