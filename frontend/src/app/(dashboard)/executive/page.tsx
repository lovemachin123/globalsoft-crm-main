"use client";
import { useState } from "react";
import { useApi } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { formatCurrency, formatNumber } from "@/lib/utils";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, AreaChart, Area, PieChart, Pie, Cell, RadarChart,
  PolarGrid, PolarAngleAxis, Radar as RechartsRadar, ComposedChart,
} from "recharts";
import type { DashboardStats, DashboardMarketWidget } from "@/types";

const C = {
  bg: "#0f172a", card: "#1e293b", border: "#334155", text: "#f8fafc",
  muted: "#94a3b8", accent: "#f97316", blue: "#3b82f6", green: "#22c55e",
  red: "#ef4444", amber: "#f59e0b",
};

const darkTooltip = { background: C.card, border: `1px solid ${C.border}`, borderRadius: 8, color: C.text, fontSize: 12 };

interface RenewalItem { csn: string; name: string; renewal_counter: number; active_seats: number; risk_category: number; segment?: string; }
interface JpStats { total_companies: number; avg_rating: number; low_rating_count: number; high_rating_count: number; }
interface PwsStats { total_accounts: number; total_seats: number; avg_risk: number; risk_distribution: { category: string; count: number }[]; segment_distribution: { segment: string; count: number }[]; }

export default function ExecutiveDashboard() {
  const [period, setPeriod] = useState<"week" | "month" | "quarter">("month");

  const { data: stats } = useApi<DashboardStats>(() => api.get("/api/dashboard/kpi"), []);
  const { data: pipelineData } = useApi<{ stage: string; count: number; total_amount: number }[]>(() => api.get("/api/dashboard/pipeline-summary").catch(() => []), []);
  const { data: renewalCalendar } = useApi<{ month: string; count: number; total_value: number }[]>(() => api.get("/api/dashboard/renewal-calendar").catch(() => []), []);
  const { data: marketWidget } = useApi<DashboardMarketWidget>(() => api.get("/api/market/dashboard-widget").catch(() => null), []);
  const { data: renewals } = useApi<RenewalItem[]>(() => api.get("/api/market/partner/renewal-urgency").catch(() => []), []);
  const { data: jpStats } = useApi<JpStats>(() => api.get("/api/market/jobplanet/stats").catch(() => null), []);
  const { data: pwsStats } = useApi<PwsStats>(() => api.get("/api/market/pws/stats").catch(() => null), []);

  const urgentRenewals = (renewals || []).filter(r => r.renewal_counter <= 30);
  const warningRenewals = (renewals || []).filter(r => r.renewal_counter > 30 && r.renewal_counter <= 90);

  const crossAnalysisData = [
    { subject: "PWS 위험도", value: pwsStats ? Math.min(pwsStats.avg_risk * 20, 100) : 0 },
    { subject: "채용 활동", value: marketWidget?.today_new_postings ? Math.min(marketWidget.today_new_postings * 5, 100) : 0 },
    { subject: "경쟁사 위협", value: marketWidget?.competitor_alert_count ? Math.min(marketWidget.competitor_alert_count * 10, 100) : 0 },
    { subject: "평판", value: jpStats ? Math.min(jpStats.avg_rating * 20, 100) : 0 },
    { subject: "갱신 긴급도", value: urgentRenewals.length ? Math.min(urgentRenewals.length * 2, 100) : 0 },
  ];

  const riskPieData = pwsStats?.risk_distribution || [];
  const riskColors = ["#22c55e", "#84cc16", "#f59e0b", "#ef4444", "#991b1b"];

  return (
    <div className="min-h-screen bg-[#0f172a] text-white -m-3 sm:-m-5 lg:-m-7 p-5 sm:p-7 lg:p-8">
      <div className="max-w-[1600px] mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-orange-500 to-amber-600 flex items-center justify-center font-bold text-sm tracking-tight">GS</div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">경영진 대시보드</h1>
              <p className="text-xs text-slate-500 mt-0.5">4소스 교차 분석 / 실시간 인텔리전스</p>
            </div>
          </div>
          <div className="flex items-center gap-1 bg-slate-800 rounded-lg p-0.5">
            {(["week", "month", "quarter"] as const).map(p => (
              <button key={p} onClick={() => setPeriod(p)}
                className={`px-3 py-1.5 text-xs rounded-md transition-all ${period === p ? "bg-slate-700 text-white" : "text-slate-400 hover:text-slate-300"}`}>
                {p === "week" ? "1W" : p === "month" ? "1M" : "1Q"}
              </button>
            ))}
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-3 mb-6">
          {[
            { label: "총 매출", value: formatCurrency(stats?.total_revenue || 0), source: "profitability 테이블" },
            { label: "활성 라이선스", value: formatNumber(stats?.active_licenses || 0), source: "licenses 테이블 (status=active)" },
            { label: "PWS 계정", value: formatNumber(pwsStats?.total_accounts || 0) },
            { label: "미해결 티켓", value: formatNumber(stats?.open_tickets || 0), warn: (stats?.open_tickets || 0) > 10, source: "support_tickets 테이블" },
            { label: "긴급 갱신", value: String(urgentRenewals.length), warn: urgentRenewals.length > 0, source: "licenses 테이블" },
            { label: "경쟁사 알림", value: String(marketWidget?.competitor_alert_count || 0), warn: (marketWidget?.competitor_alert_count || 0) > 0 },
          ].map(kpi => (
            <div key={kpi.label} className="bg-slate-800/60 backdrop-blur rounded-xl p-4 border border-slate-700/50">
              <p className="text-[10px] uppercase tracking-widest text-slate-500 mb-2">{kpi.label}</p>
              <p className={`text-2xl font-bold ${kpi.warn ? "text-red-400" : "text-white"}`}>{kpi.value}</p>
              {"source" in kpi && kpi.source && <p className="text-[10px] text-gray-400 mt-1">출처: {(kpi as any).source}</p>}
              {"trend" in kpi && kpi.trend !== undefined && (
                <p className={`text-xs mt-1 ${(kpi as any).trend >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                  {(kpi as any).trend >= 0 ? "+" : ""}{(kpi as any).trend}%
                </p>
              )}
            </div>
          ))}
        </div>

        {/* Row 1: Cross-Analysis Radar + Pipeline + Revenue Trend */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-4">
          {/* Cross Analysis Radar */}
          <div className="bg-slate-800/60 backdrop-blur rounded-xl p-5 border border-slate-700/50">
            <h3 className="text-xs uppercase tracking-widest text-slate-500 mb-4">교차 소스 위협 레이더</h3>
            <div style={{ width: "100%", height: 240 }}>
              <ResponsiveContainer>
                <RadarChart data={crossAnalysisData} cx="50%" cy="50%" outerRadius="70%">
                  <PolarGrid stroke={C.border} />
                  <PolarAngleAxis dataKey="subject" tick={{ fill: C.muted, fontSize: 10 }} />
                  <RechartsRadar dataKey="value" stroke={C.accent} fill={C.accent} fillOpacity={0.15} strokeWidth={2} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Pipeline */}
          <div className="bg-slate-800/60 backdrop-blur rounded-xl p-5 border border-slate-700/50">
            <h3 className="text-xs uppercase tracking-widest text-slate-500 mb-4">영업 파이프라인</h3>
            <p className="text-[10px] text-gray-400 -mt-3 mb-3">출처: opportunities 테이블 (미수주)</p>
            <div style={{ width: "100%", height: 240 }}>
              <ResponsiveContainer>
                <BarChart data={pipelineData || []} layout="vertical" margin={{ left: 60 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={C.border} horizontal={false} />
                  <XAxis type="number" tick={{ fill: C.muted, fontSize: 10 }} tickFormatter={v => `${(v / 1000000).toFixed(0)}M`} />
                  <YAxis dataKey="stage" type="category" tick={{ fill: C.muted, fontSize: 10 }} width={55} />
                  <Tooltip contentStyle={darkTooltip} formatter={(v: number) => formatCurrency(v)} />
                  <Bar dataKey="total_amount" fill={C.accent} radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Renewal Calendar */}
          <div className="bg-slate-800/60 backdrop-blur rounded-xl p-5 border border-slate-700/50">
            <h3 className="text-xs uppercase tracking-widest text-slate-500 mb-4">갱신 캘린더</h3>
            <p className="text-[10px] text-gray-400 -mt-3 mb-3">출처: licenses 테이블</p>
            <div style={{ width: "100%", height: 240 }}>
              <ResponsiveContainer>
                <BarChart data={renewalCalendar || []} margin={{ top: 5, right: 5, bottom: 0, left: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={C.border} />
                  <XAxis dataKey="month" tick={{ fill: C.muted, fontSize: 10 }} tickFormatter={v => v.slice(5)} />
                  <YAxis tick={{ fill: C.muted, fontSize: 10 }} />
                  <Tooltip contentStyle={darkTooltip} formatter={(v: number) => `${v}건`} />
                  <Bar dataKey="count" fill={C.blue} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Row 2: Risk Distribution + Market Signal Trend + Reputation */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-4">
          {/* PWS Risk Distribution */}
          <div className="bg-slate-800/60 backdrop-blur rounded-xl p-5 border border-slate-700/50">
            <h3 className="text-xs uppercase tracking-widest text-slate-500 mb-4">PWS 위험 분포</h3>
            {riskPieData.length > 0 ? (
              <div className="flex items-center gap-4">
                <div style={{ width: 160, height: 160 }}>
                  <ResponsiveContainer>
                    <PieChart>
                      <Pie data={riskPieData} dataKey="count" nameKey="category" cx="50%" cy="50%" innerRadius={40} outerRadius={70} strokeWidth={0}>
                        {riskPieData.map((_, i) => <Cell key={i} fill={riskColors[i % riskColors.length]} />)}
                      </Pie>
                      <Tooltip contentStyle={darkTooltip} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-2">
                  {riskPieData.map((d, i) => (
                    <div key={d.category} className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full" style={{ background: riskColors[i % riskColors.length] }} />
                      <span className="text-xs text-slate-400">{d.category}</span>
                      <span className="text-xs font-medium text-white ml-auto">{d.count}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-center text-slate-600 py-8 text-sm">데이터 없음</p>
            )}
          </div>

          {/* Market Signal Trend */}
          <div className="bg-slate-800/60 backdrop-blur rounded-xl p-5 border border-slate-700/50">
            <h3 className="text-xs uppercase tracking-widest text-slate-500 mb-4">시장 시그널 추이</h3>
            <p className="text-[10px] text-gray-400 -mt-3 mb-3">출처: market_signals 테이블 (PWS/채용동향/기업평판 교차 분석)</p>
            {marketWidget?.weekly_trend && marketWidget.weekly_trend.length > 0 ? (
              <div style={{ width: "100%", height: 180 }}>
                <ResponsiveContainer>
                  <AreaChart data={marketWidget.weekly_trend} margin={{ top: 5, right: 5, bottom: 0, left: 5 }}>
                    <defs>
                      <linearGradient id="sigGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={C.amber} stopOpacity={0.2} />
                        <stop offset="100%" stopColor={C.amber} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="date" tick={{ fill: C.muted, fontSize: 9 }} tickFormatter={v => v.slice(5)} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: C.muted, fontSize: 9 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={darkTooltip} />
                    <Area type="monotone" dataKey="count" stroke={C.amber} strokeWidth={2} fill="url(#sigGrad)" dot={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="text-center text-slate-600 py-8 text-sm">시그널 데이터 없음</p>
            )}
          </div>

          {/* Jobplanet Reputation Summary */}
          <div className="bg-slate-800/60 backdrop-blur rounded-xl p-5 border border-slate-700/50">
            <h3 className="text-xs uppercase tracking-widest text-slate-500 mb-4">고객 평판 지수</h3>
            {jpStats ? (
              <div className="space-y-5">
                <div className="flex items-center justify-center gap-8">
                  <div className="text-center">
                    <p className="text-3xl font-bold text-white">{jpStats.avg_rating.toFixed(1)}</p>
                    <p className="text-[10px] text-slate-500 mt-1">평균 평점</p>
                  </div>
                  <div className="text-center">
                    <p className="text-3xl font-bold text-white">{jpStats.total_companies}</p>
                    <p className="text-[10px] text-slate-500 mt-1">기업 수</p>
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-400">높은 평점 (4.0+)</span>
                    <span className="text-xs font-medium text-emerald-400">{jpStats.high_rating_count}</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-700 overflow-hidden">
                    <div className="h-full rounded-full bg-emerald-500" style={{ width: `${jpStats.total_companies ? (jpStats.high_rating_count / jpStats.total_companies) * 100 : 0}%` }} />
                  </div>
                  <div className="flex items-center justify-between mt-2">
                    <span className="text-xs text-slate-400">낮은 평점 (3.0 미만)</span>
                    <span className="text-xs font-medium text-red-400">{jpStats.low_rating_count}</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-700 overflow-hidden">
                    <div className="h-full rounded-full bg-red-500" style={{ width: `${jpStats.total_companies ? (jpStats.low_rating_count / jpStats.total_companies) * 100 : 0}%` }} />
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-center text-slate-600 py-8 text-sm">데이터 없음</p>
            )}
          </div>
        </div>

        {/* Row 3: Renewal Urgency Timeline + Segment Breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
          {/* Renewal Urgency */}
          <div className="bg-slate-800/60 backdrop-blur rounded-xl p-5 border border-slate-700/50">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xs uppercase tracking-widest text-slate-500">갱신 긴급도</h3>
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1 text-[10px] text-red-400"><span className="w-1.5 h-1.5 rounded-full bg-red-500" /> 긴급 ({urgentRenewals.length})</span>
                <span className="flex items-center gap-1 text-[10px] text-amber-400"><span className="w-1.5 h-1.5 rounded-full bg-amber-500" /> 주의 ({warningRenewals.length})</span>
              </div>
            </div>
            <div className="space-y-1.5 max-h-[200px] overflow-y-auto scrollbar-thin">
              {urgentRenewals.slice(0, 15).map(r => (
                <div key={r.csn} className="flex items-center gap-3 px-3 py-2 rounded-lg bg-red-950/30 border border-red-900/30">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-500 flex-shrink-0" />
                  <span className="text-xs text-white flex-1 truncate">{r.name}</span>
                  <span className="text-[10px] text-slate-400">{r.active_seats} 시트</span>
                  <span className="text-xs font-bold text-red-400">{r.renewal_counter}d</span>
                </div>
              ))}
              {warningRenewals.slice(0, 5).map(r => (
                <div key={r.csn} className="flex items-center gap-3 px-3 py-2 rounded-lg bg-amber-950/20 border border-amber-900/20">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500 flex-shrink-0" />
                  <span className="text-xs text-white flex-1 truncate">{r.name}</span>
                  <span className="text-[10px] text-slate-400">{r.active_seats} 시트</span>
                  <span className="text-xs font-medium text-amber-400">{r.renewal_counter}d</span>
                </div>
              ))}
              {urgentRenewals.length === 0 && warningRenewals.length === 0 && (
                <p className="text-center text-slate-600 py-4 text-sm">긴급 갱신 없음</p>
              )}
            </div>
          </div>

          {/* Segment Breakdown */}
          <div className="bg-slate-800/60 backdrop-blur rounded-xl p-5 border border-slate-700/50">
            <h3 className="text-xs uppercase tracking-widest text-slate-500 mb-4">계정 세그먼트 분포</h3>
            {pwsStats?.segment_distribution && pwsStats.segment_distribution.length > 0 ? (
              <div style={{ width: "100%", height: 220 }}>
                <ResponsiveContainer>
                  <BarChart data={pwsStats.segment_distribution} margin={{ left: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={C.border} />
                    <XAxis dataKey="segment" tick={{ fill: C.muted, fontSize: 10 }} />
                    <YAxis tick={{ fill: C.muted, fontSize: 10 }} />
                    <Tooltip contentStyle={darkTooltip} />
                    <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                      {pwsStats.segment_distribution.map((_, i) => (
                        <Cell key={i} fill={["#3b82f6", "#6366f1", "#8b5cf6", "#a855f7", "#d946ef"][i % 5]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="text-center text-slate-600 py-8 text-sm">데이터 없음</p>
            )}
          </div>
        </div>

        {/* Row 4: Top Signal + Key Insights */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Recent Signals */}
          <div className="bg-slate-800/60 backdrop-blur rounded-xl p-5 border border-slate-700/50">
            <h3 className="text-xs uppercase tracking-widest text-slate-500 mb-4">최신 인텔리전스 시그널</h3>
            {marketWidget?.top_signal ? (
              <div className="space-y-3">
                <div className="p-3 rounded-lg bg-slate-900/50 border border-slate-700/50">
                  <div className="flex items-start gap-2">
                    <div className={`mt-0.5 w-2 h-2 rounded-full flex-shrink-0 ${marketWidget.top_signal.severity === "high" ? "bg-red-500" : "bg-amber-500"}`} />
                    <div>
                      <p className="text-xs text-white">{marketWidget.top_signal.title}</p>
                      <p className="text-[10px] text-slate-500 mt-1">{marketWidget.top_signal.severity === "high" ? "높음" : marketWidget.top_signal.severity === "medium" ? "보통" : "낮음"}</p>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-center text-slate-600 py-4 text-sm">시그널 없음</p>
            )}
          </div>

          {/* System Status */}
          <div className="bg-slate-800/60 backdrop-blur rounded-xl p-5 border border-slate-700/50">
            <h3 className="text-xs uppercase tracking-widest text-slate-500 mb-4">데이터 소스 상태</h3>
            <div className="space-y-3">
              {[
                { name: "PWS (Proware Sales)", status: (pwsStats?.total_accounts || 0) > 0, count: `${pwsStats?.total_accounts || 0} 계정` },
                { name: "채용동향 연동", status: (marketWidget?.today_new_postings || 0) >= 0, count: `${marketWidget?.today_new_postings || 0} 오늘` },
                { name: "기업평판 현황", status: (jpStats?.total_companies || 0) > 0, count: `${jpStats?.total_companies || 0} 기업` },
                { name: "파트너 센터 동기화", status: (renewals || []).length > 0, count: `${(renewals || []).length} 추적 중` },
              ].map(src => (
                <div key={src.name} className="flex items-center gap-3 px-3 py-2 rounded-lg bg-slate-900/40">
                  <div className={`w-2 h-2 rounded-full ${src.status ? "bg-emerald-500" : "bg-slate-600"}`} />
                  <span className="text-xs text-white flex-1">{src.name}</span>
                  <span className="text-[10px] text-slate-400">{src.count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
