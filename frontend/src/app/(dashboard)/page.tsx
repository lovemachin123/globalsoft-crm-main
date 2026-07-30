"use client";
import { useApi } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { formatCurrency, formatNumber } from "@/lib/utils";
import { StatCard, type TooltipInfo } from "@/components/ui/stat-card";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { DonutChart } from "@/components/ui/donut-chart";
import { CardSkeleton, Skeleton } from "@/components/ui/skeleton";
import { DollarSign, Key, Headphones, Target, AlertTriangle, Radar, RefreshCw, ArrowUpRight, TrendingUp, Users, Monitor, FileText, Zap } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area, PieChart, Pie, Cell } from "recharts";
import Link from "next/link";
import { InlineCrossLink } from "@/components/ui/cross-link";
import { getUser } from "@/lib/auth";
import type { DashboardStats, DashboardMarketWidget } from "@/types";

interface UpcomingRenewalItem { opp_id: number; customer_id?: number; customer_name: string; opp_num: string; end_date: string; total_qty: number; status: string; days_left: number; }
interface IndustryDistItem { industry: string; count: number; percentage: number; }
interface PipelineItem { stage: string; count: number; total_amount: number; }
interface TopAccountItem { account_id: number; customer_id?: number; customer_name: string; active_seats: number; subscription_count: number; risk_category: number; }
interface RiskCustomer { customer_id: number; customer_name: string; risk_score: number; reasons: string[]; }
interface RenewalCalendarItem { month: string; count: number; total_value: number; }

const STAGE_LABELS: Record<string, string> = { lead: "리드", contact: "접촉", proposal: "제안", negotiation: "협상", won: "수주", renewal: "갱신" };
const DEMAND_LABELS: Record<string, string> = { stable: "안정", rising: "상승", declining: "하락" };

const chartTooltipStyle = {
  background: "#ffffff",
  border: "1px solid #e2e8f0",
  borderRadius: 8,
  color: "#0f172a",
  fontSize: 12,
  padding: "8px 12px",
  boxShadow: "0 8px 20px -4px rgba(0,0,0,0.12)",
};

export default function DashboardPage() {
  const user = getUser();
  const isExecutive = user?.role === "admin" || user?.role === "manager";

  const { data: stats, loading: statsLoading } = useApi<DashboardStats>(
    () => api.get("/api/dashboard/kpi"), []
  );
  const { data: upcomingRenewals } = useApi<UpcomingRenewalItem[]>(
    () => api.get("/api/dashboard/upcoming-renewals").catch(() => []), []
  );
  const { data: industryDist } = useApi<IndustryDistItem[]>(
    () => api.get("/api/dashboard/industry-distribution").catch(() => []), []
  );
  const { data: pipelineData } = useApi<PipelineItem[]>(
    () => api.get("/api/dashboard/pipeline-summary").catch(() => []), []
  );
  const { data: topAccounts } = useApi<TopAccountItem[]>(
    () => api.get("/api/dashboard/top-accounts").catch(() => []), []
  );
  const { data: riskCustomers } = useApi<RiskCustomer[]>(
    () => api.get("/api/dashboard/risk-customers").catch(() => []), []
  );
  const { data: renewalCalendar } = useApi<RenewalCalendarItem[]>(
    () => api.get("/api/dashboard/renewal-calendar").catch(() => []), []
  );
  const { data: marketWidget } = useApi<DashboardMarketWidget>(
    () => api.get("/api/market/dashboard-widget").catch(() => null), []
  );
  const { data: nextActions } = useApi<{ actions: any[]; total: number }>(
    () => api.get("/api/dashboard/next-actions").catch(() => ({ actions: [], total: 0 })), []
  );
  const { data: sentimentDist } = useApi<{ positive: number; neutral: number; negative: number }>(
    () => api.get("/api/dashboard/sentiment-distribution").catch(() => ({ positive: 0, neutral: 0, negative: 0 })), []
  );

  const donutData = (industryDist || []).map(v => ({ name: v.industry, value: v.count }));
  const pipelineChartData = (pipelineData || []).map(p => ({
    ...p,
    stage: STAGE_LABELS[p.stage] || p.stage,
  }));

  return (
    <div className="space-y-7 page-enter">
      {/* Header */}
      <div className="flex items-end justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight" style={{ color: "var(--color-text-primary)" }}>대시보드</h2>
          <p className="text-[13px] mt-0.5" style={{ color: "var(--color-text-tertiary)" }}>비즈니스 핵심 지표 한눈에 보기</p>
        </div>
        <p className="text-[11px]" style={{ color: "var(--color-text-muted)" }}>
          마지막 업데이트: {new Date().toLocaleDateString("ko-KR", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
        </p>
      </div>

      {/* KPI Row */}
      <div className={`grid grid-cols-2 gap-3 sm:gap-4 ${isExecutive ? "sm:grid-cols-3 lg:grid-cols-5" : "sm:grid-cols-2 lg:grid-cols-4"}`}>
        {statsLoading ? (
          Array.from({ length: isExecutive ? 5 : 4 }).map((_, i) => <CardSkeleton key={i} />)
        ) : (
          <>
            {isExecutive && (
              <>
                <StatCard label="총 고객" value={formatNumber(stats?.total_customers || 0)} icon={Users}
                  tooltip={{ status: "real", source: "PWS 오토데스크 동기화", formula: "파트너 관리 최종고객 수", note: "PWS 동기화 시 자동 업데이트" }} />
                <StatCard label="활성 시트" value={formatNumber(stats?.total_seats || 0)} icon={Monitor}
                  tooltip={{ status: "real", source: "PWS 오토데스크 동기화", formula: "전체 고객 활성 시트 합계", note: "구독 중인 Autodesk 제품 시트 수" }} />
                <StatCard label="총 구독" value={formatNumber(stats?.total_subscriptions || 0)} icon={Key}
                  tooltip={{ status: "real", source: "PWS 오토데스크 동기화", formula: "전체 고객 구독 건수 합계", note: "Active 구독 기준" }} />
              </>
            )}
            {!isExecutive && (
              <StatCard label="시트 사용률" value={`${stats?.renewal_rate || 0}%`} icon={Monitor}
                tooltip={{ status: "real", source: "PWS 오토데스크 동기화", formula: "사용중 시트 / 구매 시트 x 100", note: "전체 시트 활용도" }} />
            )}
            <StatCard label="갱신 기회" value={formatNumber(stats?.renewal_opportunities || 0)} icon={RefreshCw}
              tooltip={{ status: "real", source: "PWS 오토데스크 동기화", formula: "Open 상태 갱신 기회 수", note: "Autodesk 파트너 갱신 기회" }} />
            <StatCard label="미처리 티켓" value={formatNumber(stats?.open_tickets || 0)} icon={Headphones}
              tooltip={{ status: "real", source: "tech_support_tickets", formula: "completed_date IS NULL 건수", note: "실제 기술지원 접수 데이터" }} />
            {!isExecutive && (
              <StatCard label="활성 라이선스" value={formatNumber(stats?.active_licenses || 0)} icon={Key}
                tooltip={{ status: "real", source: "PWS 오토데스크 동기화", formula: "구매된 시트 총수", note: "라이선스 구매 현황" }} />
            )}
          </>
        )}
      </div>

      {/* Next Best Actions */}
      {nextActions && nextActions.actions.length > 0 && (
        <Card className="border-l-4 border-l-emerald-500/30">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-900/20"><Zap className="w-4 h-4 text-emerald-500" /></div>
                긴급상황(담당자 확인 필수)
              </CardTitle>
              <span className="text-[11px]" style={{ color: "var(--color-text-muted)" }}>{nextActions.total}건</span>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-gray-50 dark:divide-gray-800">
              {nextActions.actions.slice(0, 5).map((a: any, i: number) => {
                const typeColor: Record<string, string> = {
                  renewal: "#3B82F6", churn_prevention: "#EF4444", cross_sell: "#10B981",
                  competitor_response: "#F59E0B", ticket_response: "#8B5CF6",
                };
                const typeLabel: Record<string, string> = {
                  renewal: "갱신", churn_prevention: "이탈방지", cross_sell: "크로스셀",
                  competitor_response: "경쟁대응", ticket_response: "티켓",
                };
                return (
                  <Link key={i} href={a.link || "#"} className="flex items-center gap-4 px-6 py-3 hover:bg-gray-50/50 dark:hover:bg-gray-800/30 transition-colors">
                    <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: typeColor[a.type] || "#6B7280" }} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-800 dark:text-gray-200 truncate">{a.title}</p>
                      <p className="text-[11px] text-gray-400 mt-0.5">{a.description}</p>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-medium" style={{ background: `${typeColor[a.type] || "#6B7280"}15`, color: typeColor[a.type] || "#6B7280" }}>
                      {typeLabel[a.type] || a.type}
                    </span>
                  </Link>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* 기술지원 처리 현황 */}
      {sentimentDist && (sentimentDist.positive + sentimentDist.negative > 0) && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm">기술지원 처리 현황</CardTitle>
              <span className="text-[10px]" style={{ color: "var(--color-text-muted)" }}>출처: tech_support_tickets</span>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-8">
              <div style={{ width: 120, height: 120 }}>
                <ResponsiveContainer>
                  <PieChart>
                    <Pie
                      data={[
                        { name: "처리완료", value: sentimentDist.positive },
                        { name: "미처리", value: sentimentDist.negative },
                      ]}
                      dataKey="value" innerRadius={30} outerRadius={50} paddingAngle={3} strokeWidth={0}
                    >
                      <Cell fill="#22c55e" />
                      <Cell fill="#f59e0b" />
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex gap-6">
                {[
                  { label: "처리완료", value: sentimentDist.positive, color: "#22c55e" },
                  { label: "미처리", value: sentimentDist.negative, color: "#f59e0b" },
                ].map(s => (
                  <div key={s.label} className="text-center">
                    <div className="w-3 h-3 rounded-full mx-auto mb-1" style={{ background: s.color }} />
                    <p className="text-lg font-bold" style={{ color: s.color }}>{s.value}</p>
                    <p className="text-[11px]" style={{ color: "var(--color-text-muted)" }}>{s.label}</p>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Row 2: Upcoming Renewals + Industry Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>갱신 임박 기회</CardTitle>
              <Link href="/opportunities" className="text-[11px] hover:opacity-70 flex items-center gap-0.5 transition-colors">
                전체 보기 <ArrowUpRight className="w-3 h-3" />
              </Link>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {upcomingRenewals ? (
              upcomingRenewals.length > 0 ? (
                <div className="divide-y divide-gray-50 dark:divide-gray-800">
                  {upcomingRenewals.slice(0, 5).map((r) => (
                    <div key={r.opp_id} className="flex items-center gap-4 px-6 py-3.5 hover:bg-gray-50/50 dark:hover:bg-gray-800/30 transition-colors">
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-[11px] font-bold ${
                        r.days_left <= 7 ? "bg-red-50 text-red-600 dark:bg-red-900/30 dark:text-red-400"
                        : r.days_left <= 30 ? "bg-amber-50 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400"
                        : "bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400"
                      }`}>
                        D-{r.days_left}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-800 dark:text-gray-200 truncate">
                          <InlineCrossLink href={r.customer_id ? `/customers/${r.customer_id}` : "/customers"}>{r.customer_name}</InlineCrossLink>
                        </p>
                        <p className="text-[11px] text-gray-400 mt-0.5">{r.opp_num}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-semibold text-gray-900 dark:text-white font-numeric">{formatNumber(r.total_qty)}시트</p>
                        <p className="text-[10px] text-gray-400 mt-0.5">{r.end_date}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState message="갱신 임박 기회 없음" />
              )
            ) : (
              <div className="px-6 py-4"><Skeleton className="h-40 w-full" /></div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>산업별 고객 분포</CardTitle>
              <span className="text-[10px] text-gray-300 dark:text-gray-600">출처: PWS 고객 데이터</span>
            </div>
          </CardHeader>
          <CardContent>
            {donutData.length > 0 ? (
              <DonutChart data={donutData} />
            ) : (
              <EmptyState message="데이터 없음" />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Row 3: Pipeline + Top Performers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>파이프라인 현황</CardTitle>
                <p className="text-[10px] text-gray-300 dark:text-gray-600 mt-1">출처: opportunities 테이블</p>
              </div>
              <Link href="/opportunities" className="text-[11px] hover:opacity-70 flex items-center gap-0.5 transition-colors">
                상세 보기 <ArrowUpRight className="w-3 h-3" />
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {pipelineChartData.length > 0 ? (
              <div style={{ width: "100%", height: 280 }}>
                <ResponsiveContainer>
                  <BarChart data={pipelineChartData} margin={{ top: 5, right: 5, bottom: 0, left: 5 }}>
                    <defs>
                      <linearGradient id="pipeGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#1E3A8A" />
                        <stop offset="100%" stopColor="#3B82F6" />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                    <XAxis dataKey="stage" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={chartTooltipStyle} formatter={(v: number, name: string) => [name === "count" ? `${v}건` : formatCurrency(v), name === "count" ? "건수" : "금액"]} />
                    <Bar dataKey="count" fill="url(#pipeGrad)" radius={[6, 6, 0, 0]} barSize={32} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <EmptyState message="데이터 없음" />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-emerald-500" /> {isExecutive ? "시트 수 TOP 고객" : "주요 고객"}
                </CardTitle>
                <p className="text-[10px] text-gray-300 dark:text-gray-600 mt-1">출처: PWS 계정 활성 시트 기준</p>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {topAccounts && topAccounts.length > 0 ? (
              <div className="space-y-3">
                {topAccounts.slice(0, 5).map((a, i) => {
                  const maxSeats = topAccounts[0]?.active_seats || 1;
                  return (
                    <div key={a.account_id} className="group">
                      <div className="flex items-center gap-3 mb-1.5">
                        <span className={`w-6 h-6 rounded-lg flex items-center justify-center text-[11px] font-bold ${
                          i === 0 ? "bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-sm shadow-orange-200"
                          : i === 1 ? "bg-gradient-to-br from-gray-300 to-gray-400 text-white"
                          : i === 2 ? "bg-gradient-to-br from-amber-600 to-amber-700 text-white"
                          : "bg-gray-100 dark:bg-gray-800 text-gray-500"
                        }`}>{i + 1}</span>
                        <span className="flex-1 text-sm text-gray-700 dark:text-gray-300 font-medium truncate">
                          <InlineCrossLink href={a.customer_id ? `/customers/${a.customer_id}` : "/customers"}>{a.customer_name}</InlineCrossLink>
                        </span>
                        {isExecutive && <span className="text-[11px] text-gray-400 font-numeric">{formatNumber(a.subscription_count)}구독</span>}
                        {isExecutive && <span className="text-sm font-bold text-gray-900 dark:text-white font-numeric">{formatNumber(a.active_seats)}시트</span>}
                      </div>
                      <div className="ml-9 h-1.5 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-brand-blue to-blue-400 transition-all duration-700"
                          style={{ width: `${(a.active_seats / maxSeats) * 100}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <EmptyState message="계정 데이터 없음" />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Row 4: Market Signal Widget */}
      {marketWidget && (
        <Card className="border-l-4 border-l-brand-blue/30">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-brand-blue/10"><Radar className="w-4 h-4 text-brand-blue" /></div>
                시장 시그널
              </CardTitle>
              <div className="flex items-center gap-3">
                <span className="text-[10px] text-gray-300 dark:text-gray-600">출처: market_signals (PWS/채용동향/기업평판 교차 분석)</span>
                <Link href="/market" className="text-[11px] hover:opacity-70 flex items-center gap-0.5 transition-colors">
                  상세 보기 <ArrowUpRight className="w-3 h-3" />
                </Link>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">
              <MetricBox label="오늘 신규 채용공고" value={String(marketWidget.today_new_postings)} />
              <MetricBox label="경쟁사 알림" value={String(marketWidget.competitor_alert_count)} warn={marketWidget.competitor_alert_count > 0} />
              <MetricBox label="수요 동향" value={DEMAND_LABELS[marketWidget.autodesk_demand_trend] || marketWidget.autodesk_demand_trend} />
            </div>
            {marketWidget.weekly_trend && marketWidget.weekly_trend.length > 0 && (
              <div style={{ width: "100%", height: 120 }}>
                <ResponsiveContainer>
                  <AreaChart data={marketWidget.weekly_trend} margin={{ top: 5, right: 5, bottom: 0, left: 5 }}>
                    <defs>
                      <linearGradient id="marketGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#1E3A8A" stopOpacity={0.12} />
                        <stop offset="100%" stopColor="#1E3A8A" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <Area type="monotone" dataKey="count" stroke="#1E3A8A" strokeWidth={2} fill="url(#marketGrad)" dot={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#94a3b8" }} axisLine={false} tickLine={false} tickFormatter={(v) => v.slice(5)} />
                    <Tooltip contentStyle={chartTooltipStyle} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
            {marketWidget.top_signal && (
              <Link href="/market" className="block mt-4 p-3.5 rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-800 hover:border-blue-300 transition-colors cursor-pointer">
                <div className="flex items-start gap-2.5">
                  <div className={`mt-0.5 w-2 h-2 rounded-full flex-shrink-0 ${
                    marketWidget.top_signal.severity === "high" ? "bg-red-500 animate-pulse-subtle" : "bg-amber-500"
                  }`} />
                  <div className="flex-1">
                    <p className="text-xs font-medium text-gray-700 dark:text-gray-300">{marketWidget.top_signal.title}</p>
                    <p className="text-[10px] text-gray-400 mt-0.5">
                      {marketWidget.top_signal.severity === "high" ? "높음" : marketWidget.top_signal.severity === "medium" ? "보통" : "낮음"}
                      {" · 클릭하여 상세 보기"}
                    </p>
                  </div>
                  <ArrowUpRight className="w-3.5 h-3.5 text-gray-300 flex-shrink-0" />
                </div>
              </Link>
            )}
          </CardContent>
        </Card>
      )}

      {/* Row 5: Risk Customers + Renewal Calendar */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-red-50 dark:bg-red-900/20"><AlertTriangle className="w-4 h-4 text-red-500" /></div>
                리스크 고객
              </CardTitle>
              <span className="text-[10px] text-gray-300 dark:text-gray-600">PWS 리스크 카테고리 + 시트 사용률 + 티켓</span>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {riskCustomers && riskCustomers.length > 0 ? (
              <div className="divide-y divide-gray-50 dark:divide-gray-800">
                {riskCustomers.slice(0, 5).map((c) => (
                  <div key={c.customer_id} className="flex items-center gap-4 px-6 py-3.5 hover:bg-gray-50/50 dark:hover:bg-gray-800/30 transition-colors">
                    {/* Risk Score Circle */}
                    <div className="relative w-10 h-10 flex-shrink-0">
                      <svg viewBox="0 0 36 36" className="w-10 h-10 -rotate-90">
                        <circle cx="18" cy="18" r="15" fill="none" stroke="#f1f5f9" strokeWidth="3" className="dark:stroke-gray-800" />
                        <circle
                          cx="18" cy="18" r="15" fill="none"
                          stroke={c.risk_score > 70 ? "#ef4444" : c.risk_score > 40 ? "#f59e0b" : "#22c55e"}
                          strokeWidth="3"
                          strokeDasharray={`${c.risk_score * 0.942} 94.2`}
                          strokeLinecap="round"
                        />
                      </svg>
                      <span className="absolute inset-0 flex items-center justify-center text-[10px] font-bold text-gray-600 dark:text-gray-400">{c.risk_score}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-800 dark:text-gray-200">
                        <InlineCrossLink href={`/customers/${c.customer_id}`}>{c.customer_name}</InlineCrossLink>
                      </p>
                      <p className="text-[11px] text-gray-400 mt-0.5 truncate">{c.reasons?.join(" · ")}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="px-6"><EmptyState message="리스크 고객 없음" /></div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>월별 갱신 캘린더</CardTitle>
                <p className="text-[10px] text-gray-300 dark:text-gray-600 mt-1">출처: PWS 기회 end_date 기준</p>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {renewalCalendar && renewalCalendar.length > 0 ? (
              <div style={{ width: "100%", height: 280 }}>
                <ResponsiveContainer>
                  <BarChart data={renewalCalendar} margin={{ top: 5, right: 5, bottom: 0, left: 5 }}>
                    <defs>
                      <linearGradient id="renewGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#3B82F6" />
                        <stop offset="100%" stopColor="#93C5FD" />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} tickFormatter={v => v.slice(5) + "월"} />
                    <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={chartTooltipStyle} formatter={(v: number, name: string) => [name === "count" ? `${v}건` : formatCurrency(v), name === "count" ? "건수" : "금액"]} />
                    <Bar dataKey="count" fill="url(#renewGrad)" radius={[6, 6, 0, 0]} barSize={24} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <EmptyState message="데이터 없음" />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function MetricBox({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="text-center p-4 rounded-xl" style={{ background: "var(--color-surface-nested)", border: "1px solid var(--color-border-soft)" }}>
      <p className="text-xl font-bold font-numeric" style={{ color: warn ? "var(--color-error)" : "var(--color-text-primary)" }}>{value}</p>
      <p className="text-[11px] mt-1 font-medium" style={{ color: "var(--color-text-tertiary)" }}>{label}</p>
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="h-32 flex items-center justify-center">
      <p className="text-[13px]" style={{ color: "var(--color-text-muted)" }}>{message}</p>
    </div>
  );
}
