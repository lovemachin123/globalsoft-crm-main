"use client";
import { useApi } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { formatCurrency, formatNumber } from "@/lib/utils";
import { DollarSign, Key, Headphones, Target } from "lucide-react";
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from "recharts";
/* eslint-disable @typescript-eslint/no-unused-vars */
import type { DashboardStats } from "@/types";

const COLORS = ["#1E3A8A", "#F97316", "#10B981", "#8B5CF6", "#EC4899"];

export default function ExecutiveReportPage() {
  const { data: stats } = useApi<DashboardStats>(() => api.get("/api/dashboard/kpi"), []);
  const { data: vendorRevenue } = useApi<{ vendor_name: string; revenue: number; percentage: number }[]>(() => api.get("/api/dashboard/vendor-revenue").catch(() => []), []);
  const { data: pipelineData } = useApi<{ stage: string; count: number; total_amount: number }[]>(() => api.get("/api/dashboard/pipeline-summary").catch(() => []), []);
  const { data: renewalTrend } = useApi<{ period: string; rate: number }[]>(() => api.get("/api/reports/renewal-trend"), []);

  const kpis = [
    { label: "총 매출", value: formatCurrency(stats?.total_revenue || 0), icon: DollarSign, color: "text-blue-400" },
    { label: "활성 라이선스", value: formatNumber(stats?.active_licenses || 0), icon: Key, color: "text-green-400" },
    { label: "미해결 티켓", value: formatNumber(stats?.open_tickets || 0), icon: Headphones, color: "text-yellow-400" },
    { label: "파이프라인", value: formatCurrency(stats?.pipeline_value || 0), icon: Target, color: "text-purple-400" },
  ];

  return (
    <div className="min-h-screen bg-gray-950 text-white p-8">
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center gap-4 mb-10">
          <div className="w-10 h-10 rounded-lg bg-brand-orange flex items-center justify-center font-bold">GS</div>
          <h1 className="text-3xl font-bold">경영진 리포트</h1>
        </div>

        <div className="grid grid-cols-4 gap-6 mb-10">
          {kpis.map((k) => (
            <div key={k.label} className="bg-gray-900 rounded-2xl p-6 border border-gray-800">
              <k.icon className={`w-8 h-8 ${k.color} mb-3`} />
              <p className="text-gray-400 text-sm">{k.label}</p>
              <p className="text-3xl font-bold mt-1">{k.value}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-6 mb-6">
          <div className="bg-gray-900 rounded-2xl p-6 border border-gray-800">
            <h2 className="text-lg font-semibold mb-4">갱신율</h2>
            <div className="flex items-center justify-center" style={{ height: 300 }}>
              <div className="text-center">
                <p className="text-6xl font-bold text-emerald-400">{stats?.renewal_rate || 0}%</p>
                <p className="text-gray-400 mt-2">현재 갱신율</p>
              </div>
            </div>
          </div>

          <div className="bg-gray-900 rounded-2xl p-6 border border-gray-800">
            <h2 className="text-lg font-semibold mb-4">벤더별 매출</h2>
            <div style={{ height: 300 }}>
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={(vendorRevenue || []).map(v => ({ name: v.vendor_name, value: v.revenue }))} cx="50%" cy="50%" innerRadius={70} outerRadius={110} dataKey="value" paddingAngle={3}>
                    {(vendorRevenue || []).map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip contentStyle={{ background: "#111827", border: "1px solid #374151", borderRadius: 8 }} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-6">
          <div className="bg-gray-900 rounded-2xl p-6 border border-gray-800">
            <h2 className="text-lg font-semibold mb-4">파이프라인 현황</h2>
            <div style={{ height: 300 }}>
              <ResponsiveContainer>
                <BarChart data={pipelineData || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                  <XAxis dataKey="stage" tick={{ fill: "#9CA3AF", fontSize: 12 }} />
                  <YAxis tick={{ fill: "#9CA3AF", fontSize: 12 }} />
                  <Tooltip contentStyle={{ background: "#111827", border: "1px solid #374151", borderRadius: 8 }} />
                  <Bar dataKey="total_amount" fill="#F97316" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-gray-900 rounded-2xl p-6 border border-gray-800">
            <h2 className="text-lg font-semibold mb-4">갱신율 추이</h2>
            <div style={{ height: 300 }}>
              <ResponsiveContainer>
                <LineChart data={renewalTrend || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                  <XAxis dataKey="period" tick={{ fill: "#9CA3AF", fontSize: 12 }} />
                  <YAxis tick={{ fill: "#9CA3AF", fontSize: 12 }} unit="%" />
                  <Tooltip contentStyle={{ background: "#111827", border: "1px solid #374151", borderRadius: 8 }} />
                  <Line type="monotone" dataKey="rate" stroke="#10B981" strokeWidth={3} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
