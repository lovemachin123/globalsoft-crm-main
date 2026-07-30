"use client";
import { useEffect, useState, useCallback } from "react";
import { api } from "@/lib/api";
import { formatNumber } from "@/lib/utils";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { CrossLinkList, InlineCrossLink, useCrossLinkEnabled } from "@/components/ui/cross-link";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, AreaChart, Area, Treemap,
} from "recharts";
import { ChevronDown, ChevronUp, Loader2, ExternalLink, UserPlus, Check } from "lucide-react";
import Link from "next/link";
import type { MarketOverview, PwsStats, MarketSignal } from "@/types";

interface JobplanetStats { total_companies: number; avg_rating: number; low_rating_count: number; matched_to_crm: number; }
interface RenewalUrgency { csn: string; name: string; renewal_counter: number; risk_category: number; active_seats: number; owner: string; urgency: string; industry: string; }

const RISK_LABELS: Record<number, string> = { "-1": "N/A", 0: "안전", 1: "주의", 2: "위험" };
const RISK_COLORS: Record<number, string> = { "-1": "#94a3b8", 0: "#10b981", 1: "#f59e0b", 2: "#ef4444" };
const INDUSTRY_LABELS: Record<string, string> = { MFG: "제조", AEC: "AEC (건축/엔지니어링)", OTH: "기타", "M&E": "M&E (미디어/엔터)", EDU: "교육", etc: "기타" };
const CHART_PALETTE = ["#1e293b", "#334155", "#475569", "#64748b", "#94a3b8", "#cbd5e1", "#e2e8f0", "#0f172a"];

export default function MarketPage() {
  const [overview, setOverview] = useState<MarketOverview | null>(null);
  const [pwsStats, setPwsStats] = useState<PwsStats | null>(null);
  const [signals, setSignals] = useState<MarketSignal[]>([]);
  const [jpStats, setJpStats] = useState<JobplanetStats | null>(null);
  const [urgency, setUrgency] = useState<RenewalUrgency[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [generatingJp, setGeneratingJp] = useState(false);
  const [generatingAlerts, setGeneratingAlerts] = useState(false);
  const [competitorNews, setCompetitorNews] = useState<any[]>([]);
  const [crawling, setCrawling] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [ov, ps, sg, jp, ug, news] = await Promise.all([
        api.get<MarketOverview>("/api/market/overview").catch(() => null),
        api.get<PwsStats>("/api/market/pws/stats").catch(() => null),
        api.get<MarketSignal[]>("/api/market/signals", { size: 10 }).catch(() => []),
        api.get<JobplanetStats>("/api/market/jobplanet/stats").catch(() => null),
        api.get<RenewalUrgency[]>("/api/market/partner/renewal-urgency").catch(() => []),
        api.get("/api/market/news").catch(() => []),
      ]);
      setOverview(ov);
      setPwsStats(ps);
      setSignals(sg);
      setJpStats(jp);
      setUrgency(ug);
      setCompetitorNews(news || []);
    } catch { /* noop */ }
    setLoading(false);
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const handleImport = async () => {
    setImporting(true);
    try {
      await api.post("/api/market/pws/import", {});
      await loadData();
    } catch { /* noop */ }
    setImporting(false);
  };

  const handleSync = async () => {
    setSyncing(true);
    try {
      await api.post("/api/market/crawl");
      await loadData();
    } catch { /* noop */ }
    setSyncing(false);
  };

  const riskData = pwsStats ? Object.entries(pwsStats.by_risk).map(([k, v]) => ({
    name: RISK_LABELS[Number(k)] || k,
    value: v,
    fill: RISK_COLORS[Number(k)] || "#94a3b8",
  })) : [];

  const industryData = pwsStats ? Object.entries(pwsStats.by_industry).map(([k, v]) => ({
    name: INDUSTRY_LABELS[k] || k,
    value: v,
  })).sort((a, b) => b.value - a.value) : [];

  const ownerData = pwsStats ? Object.entries(pwsStats.by_owner).map(([k, v]) => ({
    name: k,
    accounts: v,
  })).slice(0, 8) : [];

  const handleNewsCrawl = async () => {
    setCrawling(true);
    try {
      const r = await api.post("/api/market/news/crawl");
      await loadData();
    } catch { /* noop */ }
    setCrawling(false);
  };

  const competitorData = overview?.competitor_ratio || [];
  const topHiring = overview?.top_hiring_companies || [];

  return (
    <div className="space-y-6 page-enter">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">시장 인텔리전스</h2>
          <p className="text-sm text-gray-500 mt-1">PWS + 채용동향 + 기업평판</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={handleImport} disabled={importing}>
            {importing ? "가져오는 중..." : "PWS 가져오기"}
          </Button>
          <Button variant="secondary" size="sm" onClick={async () => { setGeneratingJp(true); try { await api.post("/api/market/jobplanet/generate-sample"); await loadData(); } catch {} setGeneratingJp(false); }} disabled={generatingJp}>
            {generatingJp ? "생성 중..." : "기업평판 데이터"}
          </Button>
          <Button variant="secondary" size="sm" onClick={async () => { setGeneratingAlerts(true); try { await api.post("/api/market/partner/generate-alerts"); await loadData(); } catch {} setGeneratingAlerts(false); }} disabled={generatingAlerts}>
            {generatingAlerts ? "..." : "갱신 알림"}
          </Button>
          <Button variant="primary" size="sm" onClick={handleSync} disabled={syncing}>
            {syncing ? "동기화 중..." : "채용동향 동기화"}
          </Button>
        </div>
      </div>

      {/* KPI Row */}
      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <KpiCard label="PWS 계정" value={formatNumber(pwsStats?.total_accounts || 0)} sub={`${formatNumber(pwsStats?.total_seats || 0)} 시트`} />
          <KpiCard label="활성 기회" value={formatNumber(pwsStats?.total_opportunities || 0)} />
          <KpiCard label="Autodesk 수요" value={formatNumber(overview?.autodesk_postings || 0)} sub="채용공고" accent />
          <KpiCard label="경쟁사 활동" value={formatNumber(overview?.competitor_postings || 0)} sub="채용공고" warn={overview?.competitor_postings ? overview.competitor_postings > 0 : false} />
          <KpiCard label="신규 잠재고객" value={formatNumber(overview?.new_prospects || 0)} sub={`${overview?.signals_unread || 0} 미확인 시그널`} />
        </div>
      )}

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card>
          <CardHeader><CardTitle className="text-sm font-medium uppercase tracking-wider text-gray-500">위험 분포</CardTitle></CardHeader>
          <CardContent>
            {riskData.length > 0 ? (
              <div style={{ width: "100%", height: 240 }}>
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={riskData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={55} outerRadius={90} paddingAngle={2} strokeWidth={0}>
                      {riskData.map((d, i) => <Cell key={i} fill={d.fill} />)}
                    </Pie>
                    <Tooltip contentStyle={{ background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: 8, color: "#0f172a", fontSize: 13, boxShadow: "0 8px 20px -4px rgba(0,0,0,0.12)" }} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="flex justify-center gap-4 -mt-2">
                  {riskData.map((d) => (
                    <div key={d.name} className="flex items-center gap-1.5 text-xs text-gray-500">
                      <span className="w-2 h-2 rounded-full" style={{ background: d.fill }} />
                      {d.name} ({d.value})
                    </div>
                  ))}
                </div>
              </div>
            ) : <Skeleton className="h-60" />}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-sm font-medium uppercase tracking-wider text-gray-500">산업별 분포</CardTitle></CardHeader>
          <CardContent>
            {industryData.length > 0 ? (
              <div style={{ width: "100%", height: 260 }}>
                <ResponsiveContainer>
                  <BarChart data={industryData} layout="vertical" margin={{ left: 70 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="name" tick={{ fontSize: 12, fill: "#475569" }} axisLine={false} tickLine={false} width={65} />
                    <Tooltip contentStyle={{ background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: 8, color: "#0f172a", fontSize: 13, boxShadow: "0 8px 20px -4px rgba(0,0,0,0.12)" }} />
                    <Bar dataKey="value" fill="#1e293b" radius={[0, 4, 4, 0]} barSize={18} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : <Skeleton className="h-60" />}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-sm font-medium uppercase tracking-wider text-gray-500">담당자별 포트폴리오</CardTitle></CardHeader>
          <CardContent>
            {ownerData.length > 0 ? (
              <div style={{ width: "100%", height: 260 }}>
                <ResponsiveContainer>
                  <BarChart data={ownerData} layout="vertical" margin={{ left: 50 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="name" tick={{ fontSize: 12, fill: "#475569" }} axisLine={false} tickLine={false} width={45} />
                    <Tooltip contentStyle={{ background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: 8, color: "#0f172a", fontSize: 13, boxShadow: "0 8px 20px -4px rgba(0,0,0,0.12)" }} />
                    <Bar dataKey="accounts" fill="#334155" radius={[0, 4, 4, 0]} barSize={18} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : <Skeleton className="h-60" />}
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 2: Competitor + Top Hiring */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle className="text-sm font-medium uppercase tracking-wider text-gray-500">Autodesk vs 경쟁사</CardTitle></CardHeader>
          <CardContent>
            {competitorData.length > 0 ? (
              <div style={{ width: "100%", height: 300 }}>
                <ResponsiveContainer>
                  <BarChart data={competitorData} margin={{ bottom: 40 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#475569" }} angle={-35} textAnchor="end" axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{ background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: 8, color: "#0f172a", fontSize: 13, boxShadow: "0 8px 20px -4px rgba(0,0,0,0.12)" }}
                      formatter={(v: number, name: string, props: any) => [`${v} (${props.payload.percentage}%)`, "채용공고"]}
                    />
                    <Bar dataKey="count" radius={[4, 4, 0, 0]} barSize={28}>
                      {competitorData.map((d, i) => (
                        <Cell key={i} fill={CHART_PALETTE[i % CHART_PALETTE.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-60 flex items-center justify-center text-sm text-gray-400">경쟁사 분석을 보려면 채용동향 동기화를 실행하세요</div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-sm font-medium uppercase tracking-wider text-gray-500">Autodesk 스킬 채용 상위 기업</CardTitle></CardHeader>
          <CardContent>
            {topHiring.length > 0 ? (
              <div className="space-y-2.5">
                {topHiring.map((h, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <span className="w-5 text-xs font-mono text-gray-400 text-right">{String(i + 1).padStart(2, "0")}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <InlineCrossLink href={`https://www.jobkorea.co.kr/Search/?stext=${encodeURIComponent(h.company)}`} external>
                          <span className="text-sm font-medium truncate">{h.company}</span>
                        </InlineCrossLink>
                        <span className="text-xs text-gray-400">{h.count} 채용공고</span>
                      </div>
                      <div className="mt-1 h-1 rounded-full bg-gray-100 dark:bg-gray-700 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gray-800 dark:bg-gray-300 transition-all duration-700"
                          style={{ width: `${Math.min((h.count / (topHiring[0]?.count || 1)) * 100, 100)}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="h-60 flex items-center justify-center text-sm text-gray-400">데이터 없음</div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Signals */}
      <Card>
        <CardHeader><CardTitle className="text-sm font-medium uppercase tracking-wider text-gray-500">최근 시그널</CardTitle><p className="text-[10px] text-gray-400">출처: market_signals 테이블 (PWS/채용동향/기업평판 교차 분석) · 클릭하여 상세 보기</p></CardHeader>
        <CardContent>
          {signals.length > 0 ? (
            <div className="space-y-2">
              {signals.map((s) => <SignalRow key={s.id} signal={s} />)}
            </div>
          ) : (
            <div className="h-32 flex items-center justify-center text-sm text-gray-400">시그널이 없습니다. 채용동향 동기화를 실행하여 시장 시그널을 생성하세요.</div>
          )}
        </CardContent>
      </Card>

      {/* Row: Jobplanet + Renewal Urgency */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Jobplanet Overview */}
        <Card>
          <CardHeader><CardTitle className="text-sm font-medium uppercase tracking-wider text-gray-500">기업평판 현황</CardTitle></CardHeader>
          <CardContent>
            {jpStats && jpStats.total_companies > 0 ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="text-center p-4 rounded-lg bg-gray-50 dark:bg-gray-800/50">
                    <p className="text-3xl font-bold text-gray-900 dark:text-white">{jpStats.avg_rating}</p>
                    <p className="text-xs text-gray-400 mt-1">평균 평점 / 5.0</p>
                  </div>
                  <div className="text-center p-4 rounded-lg bg-gray-50 dark:bg-gray-800/50">
                    <p className="text-3xl font-bold text-gray-900 dark:text-white">{jpStats.total_companies}</p>
                    <p className="text-xs text-gray-400 mt-1">추적 기업 수</p>
                  </div>
                </div>
                <div className="flex items-center justify-between p-3 rounded-lg border border-gray-100 dark:border-gray-700">
                  <span className="text-sm text-gray-600 dark:text-gray-400">낮은 평점 (3.0 미만)</span>
                  <span className={`text-sm font-bold ${jpStats.low_rating_count > 0 ? "text-red-600" : "text-gray-900 dark:text-white"}`}>{jpStats.low_rating_count}</span>
                </div>
                <div className="flex items-center justify-between p-3 rounded-lg border border-gray-100 dark:border-gray-700">
                  <span className="text-sm text-gray-600 dark:text-gray-400">CRM 매칭됨</span>
                  <span className="text-sm font-bold text-gray-900 dark:text-white">{jpStats.matched_to_crm}</span>
                </div>
                {/* Rating bar visualization */}
                <div className="pt-2">
                  <div className="flex items-end gap-0.5 h-12">
                    {[1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5].map((r) => {
                      const isAvg = Math.abs(r - jpStats.avg_rating) < 0.3;
                      return (
                        <div key={r} className="flex-1 flex flex-col items-center gap-1">
                          <div
                            className={`w-full rounded-sm transition-all ${isAvg ? "bg-gray-900 dark:bg-white" : "bg-gray-200 dark:bg-gray-700"}`}
                            style={{ height: `${isAvg ? 100 : Math.max(20, (1 - Math.abs(r - jpStats.avg_rating) / 3) * 100)}%` }}
                          />
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex justify-between mt-1 text-[10px] text-gray-400">
                    <span>1.0</span><span>3.0</span><span>5.0</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="h-40 flex items-center justify-center text-sm text-gray-400">"기업평판 데이터" 버튼을 클릭하여 샘플 데이터를 생성하세요</div>
            )}
          </CardContent>
        </Card>

        {/* Renewal Urgency */}
        <Card>
          <CardHeader><CardTitle className="text-sm font-medium uppercase tracking-wider text-gray-500">갱신 긴급도</CardTitle></CardHeader>
          <CardContent>
            {urgency.length > 0 ? (
              <div className="space-y-1.5">
                {urgency.filter(u => u.urgency !== "normal").slice(0, 12).map((u, i) => (
                  <div key={i} className="flex items-center gap-3 p-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                    <div className={`w-1.5 h-8 rounded-full flex-shrink-0 ${
                      u.urgency === "critical" ? "bg-red-500" : u.urgency === "high" ? "bg-amber-500" : "bg-gray-300"
                    }`} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-800 dark:text-gray-200 truncate">
                        <InlineCrossLink href={`https://www.jobkorea.co.kr/Search/?stext=${encodeURIComponent(u.name)}`} external>{u.name}</InlineCrossLink>
                      </p>
                      <p className="text-xs text-gray-400">{u.owner || "미배정"} / {u.active_seats} 시트</p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className={`text-sm font-bold tabular-nums ${
                        u.urgency === "critical" ? "text-red-600" : u.urgency === "high" ? "text-amber-600" : "text-gray-600"
                      }`}>D-{u.renewal_counter}</p>
                      <p className="text-[10px] text-gray-400 uppercase">{u.urgency === "critical" ? "긴급" : u.urgency === "high" ? "높음" : u.urgency === "normal" ? "보통" : u.urgency}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="h-40 flex items-center justify-center text-sm text-gray-400">"갱신 알림" 버튼을 클릭하여 긴급도 데이터를 생성하세요</div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Competitor News */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-medium uppercase tracking-wider text-gray-500">경쟁사 뉴스</CardTitle>
            <Button variant="outline" onClick={handleNewsCrawl} disabled={crawling} className="text-xs h-8 gap-1.5">
              {crawling ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
              {crawling ? "크롤링 중..." : "뉴스 크롤링"}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {competitorNews.length > 0 ? (
            <div className="space-y-2">
              {competitorNews.slice(0, 10).map((n: any) => (
                <div key={n.id} className="flex items-start gap-3 p-3 rounded-lg border border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                  <div className="w-2 h-2 rounded-full mt-1.5 flex-shrink-0" style={{ background: n.severity === "high" ? "#ef4444" : "#f59e0b" }} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-800 dark:text-gray-200 line-clamp-1">{n.title}</p>
                    <p className="text-[11px] text-gray-400 mt-0.5 line-clamp-2">{n.description}</p>
                    <div className="flex items-center gap-2 mt-1">
                      {(n.related_keywords || []).map((kw: string) => (
                        <span key={kw} className="text-[10px] px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-800 text-gray-500">{kw}</span>
                      ))}
                      <span className="text-[10px] text-gray-300">{n.created_at ? new Date(n.created_at).toLocaleDateString("ko-KR") : ""}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="h-32 flex items-center justify-center text-sm text-gray-400">뉴스가 없습니다. "뉴스 크롤링" 버튼을 클릭하세요.</div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

interface SignalContact {
  name?: string;
  dept?: string;
  phone?: string;
  mobile?: string;
  email?: string;
}
interface SignalPostingDetail {
  title: string;
  url: string;
  location?: string;
  career?: string;
  salary?: string;
  employment_type?: string;
  contact?: SignalContact;
}
interface SignalDetail {
  id: number;
  signal_type: string;
  severity: string;
  title: string;
  description?: string;
  company_name?: string;
  customer_id?: number;
  related_keywords: string[];
  is_read: boolean;
  is_actioned: boolean;
  created_at?: string;
  links: { type: string; label: string; href: string; icon?: string; external?: boolean }[];
  jobplanet?: { rating?: number; salary?: number; review_count?: number };
  pws?: { csn: string; risk: number; seats: number; owner?: string };
  contacts?: SignalContact[];
  postings?: SignalPostingDetail[];
  company_info?: { type?: string; employee_count?: string; established?: string; homepage?: string };
}

function SignalRow({ signal }: { signal: MarketSignal }) {
  const [expanded, setExpanded] = useState(false);
  const [detail, setDetail] = useState<SignalDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [converting, setConverting] = useState(false);
  const [converted, setConverted] = useState(false);
  const crosslinkEnabled = useCrossLinkEnabled();

  const handleConvertProspect = async () => {
    if (converting || converted) return;
    setConverting(true);
    try {
      const res = await api.post(`/api/market/prospects/${signal.id}/convert`);
      setConverted(true);
      if (detail) setDetail({ ...detail, customer_id: res.customer_id, is_actioned: true });
    } catch { /* noop */ }
    setConverting(false);
  };

  const toggle = async () => {
    if (expanded) { setExpanded(false); return; }
    setExpanded(true);
    if (!detail) {
      setLoading(true);
      try {
        const d = await api.get(`/api/market/signals/${signal.id}/detail`);
        setDetail(d);
      } catch { /* noop */ }
      setLoading(false);
    }
  };

  const SIGNAL_TYPE_LABELS: Record<string, string> = {
    new_prospect: "잠재고객 발굴",
    churn_risk: "이탈 위험",
    competitor_threat: "경쟁사 위협",
    cross_sell: "크로스셀 기회",
  };
  const SEVERITY_STYLES: Record<string, { bg: string; dot: string; label: string }> = {
    high: { bg: "#fef2f2", dot: "#ef4444", label: "높음" },
    medium: { bg: "#fffbeb", dot: "#f59e0b", label: "보통" },
    low: { bg: "#f8fafc", dot: "#94a3b8", label: "낮음" },
  };
  const sev = SEVERITY_STYLES[signal.severity] || SEVERITY_STYLES.low;

  return (
    <div
      className="rounded-xl border transition-all"
      style={{
        borderColor: expanded ? "var(--color-primary)" : signal.is_read ? "var(--color-border-soft)" : "var(--color-border-base)",
        background: expanded ? "var(--color-primary-light)" : signal.is_read ? "transparent" : "var(--color-surface)",
      }}
    >
      <button
        onClick={toggle}
        className="w-full flex items-start gap-3 p-3.5 text-left"
      >
        <div className="mt-1 w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: sev.dot }} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded" style={{ background: sev.dot + "18", color: sev.dot }}>
              {SIGNAL_TYPE_LABELS[signal.signal_type] || signal.signal_type}
            </span>
            <span className="text-[10px] px-1.5 py-0.5 rounded" style={{ background: "var(--color-bg-secondary)", color: "var(--color-text-muted)" }}>
              {sev.label}
            </span>
            {!signal.is_read && (
              <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
            )}
          </div>
          <p className="text-[13px] font-medium mt-1.5" style={{ color: "var(--color-text-primary)" }}>{signal.title}</p>
          {!expanded && signal.description && (
            <p className="text-[11px] mt-0.5 line-clamp-1" style={{ color: "var(--color-text-muted)" }}>{signal.description}</p>
          )}
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <span className="text-[11px]" style={{ color: "var(--color-text-muted)" }}>
            {new Date(signal.created_at).toLocaleDateString("ko-KR")}
          </span>
          {expanded ? <ChevronUp className="w-4 h-4" style={{ color: "var(--color-text-muted)" }} /> : <ChevronDown className="w-4 h-4" style={{ color: "var(--color-text-muted)" }} />}
        </div>
      </button>

      {expanded && (
        <div className="px-3.5 pb-3.5 pt-0">
          {loading ? (
            <div className="flex items-center justify-center py-4">
              <Loader2 className="w-4 h-4 animate-spin" style={{ color: "var(--color-primary)" }} />
            </div>
          ) : detail ? (
            <div className="space-y-3">
              {/* Description */}
              {detail.description && (
                <div className="p-3 rounded-lg text-[12px] leading-relaxed" style={{ background: "var(--color-surface)", color: "var(--color-text-secondary)" }}>
                  {detail.description}
                </div>
              )}

              {/* Company info row */}
              <div className="flex flex-wrap gap-3">
                {detail.company_name && (
                  <div className="px-3 py-2 rounded-lg text-[12px]" style={{ background: "var(--color-bg-secondary)" }}>
                    <span style={{ color: "var(--color-text-muted)" }}>기업: </span>
                    <span className="font-medium" style={{ color: "var(--color-text-primary)" }}>{detail.company_name}</span>
                  </div>
                )}
                {detail.pws && (
                  <div className="px-3 py-2 rounded-lg text-[12px]" style={{ background: "var(--color-bg-secondary)" }}>
                    <span style={{ color: "var(--color-text-muted)" }}>PWS: </span>
                    <span className="font-medium" style={{ color: "var(--color-text-primary)" }}>
                      CSN {detail.pws.csn} · {detail.pws.seats}시트 · 위험등급 {detail.pws.risk}
                    </span>
                  </div>
                )}
                {detail.jobplanet && detail.jobplanet.rating && (
                  <div className="px-3 py-2 rounded-lg text-[12px]" style={{ background: "var(--color-bg-secondary)" }}>
                    <span style={{ color: "var(--color-text-muted)" }}>잡플래닛: </span>
                    <span className="font-medium" style={{ color: "var(--color-text-primary)" }}>
                      {detail.jobplanet.rating}/5.0 · 리뷰 {detail.jobplanet.review_count}건
                    </span>
                  </div>
                )}
                {detail.related_keywords.length > 0 && (
                  <div className="px-3 py-2 rounded-lg text-[12px]" style={{ background: "var(--color-bg-secondary)" }}>
                    <span style={{ color: "var(--color-text-muted)" }}>키워드: </span>
                    {detail.related_keywords.map((kw, i) => (
                      <span key={i} className="font-medium" style={{ color: "var(--color-primary)" }}>
                        {i > 0 && ", "}{kw}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Contacts */}
              {detail.contacts && detail.contacts.length > 0 && (
                <div className="space-y-2">
                  <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "var(--color-text-muted)" }}>인사담당자</span>
                  {detail.contacts.map((c, i) => (
                    <div key={i} className="p-3 rounded-lg grid grid-cols-2 sm:grid-cols-4 gap-2 text-[12px]" style={{ background: "var(--color-surface)", border: "1px solid var(--color-border-soft)" }}>
                      {c.name && <div><span style={{ color: "var(--color-text-muted)" }}>담당자 </span><span className="font-semibold" style={{ color: "var(--color-text-primary)" }}>{c.name}{c.dept ? ` (${c.dept})` : ""}</span></div>}
                      {c.phone && <div><span style={{ color: "var(--color-text-muted)" }}>전화 </span><a href={`tel:${c.phone}`} className="font-semibold" style={{ color: "var(--color-primary)" }}>{c.phone}</a></div>}
                      {c.mobile && <div><span style={{ color: "var(--color-text-muted)" }}>휴대폰 </span><a href={`tel:${c.mobile}`} className="font-semibold" style={{ color: "var(--color-primary)" }}>{c.mobile}</a></div>}
                      {c.email && <div><span style={{ color: "var(--color-text-muted)" }}>이메일 </span><a href={`mailto:${c.email}`} className="font-semibold" style={{ color: "var(--color-primary)" }}>{c.email}</a></div>}
                    </div>
                  ))}
                </div>
              )}

              {/* Company info */}
              {detail.company_info && (
                <div className="flex flex-wrap gap-2">
                  {detail.company_info.type && (
                    <span className="px-2.5 py-1 rounded-lg text-[11px]" style={{ background: "var(--color-bg-secondary)", color: "var(--color-text-secondary)" }}>
                      기업형태: {detail.company_info.type}
                    </span>
                  )}
                  {detail.company_info.employee_count && (
                    <span className="px-2.5 py-1 rounded-lg text-[11px]" style={{ background: "var(--color-bg-secondary)", color: "var(--color-text-secondary)" }}>
                      사원수: {detail.company_info.employee_count}
                    </span>
                  )}
                  {detail.company_info.established && (
                    <span className="px-2.5 py-1 rounded-lg text-[11px]" style={{ background: "var(--color-bg-secondary)", color: "var(--color-text-secondary)" }}>
                      설립: {detail.company_info.established}
                    </span>
                  )}
                </div>
              )}

              {/* Prospect convert button */}
              {detail.signal_type === "new_prospect" && !detail.customer_id && (
                <button
                  onClick={handleConvertProspect}
                  disabled={converting || converted}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-lg text-[12px] font-semibold transition-all"
                  style={{
                    background: converted ? "var(--color-success, #10b981)" : "var(--color-primary)",
                    color: "#fff",
                    opacity: converting ? 0.6 : 1,
                  }}
                >
                  {converted ? <Check className="w-3.5 h-3.5" /> : converting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UserPlus className="w-3.5 h-3.5" />}
                  {converted ? "잠재고객 등록 완료" : converting ? "등록 중..." : `"${detail.company_name}" 잠재고객으로 등록`}
                </button>
              )}
              {detail.customer_id && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-lg text-[12px]" style={{ background: "var(--color-bg-secondary)" }}>
                  <Check className="w-3.5 h-3.5" style={{ color: "var(--color-success, #10b981)" }} />
                  <span style={{ color: "var(--color-text-secondary)" }}>CRM 고객으로 등록됨</span>
                  <InlineCrossLink href={`/customers/${detail.customer_id}`}>고객 상세 보기</InlineCrossLink>
                </div>
              )}

              {/* Posting details */}
              {detail.postings && detail.postings.length > 0 && (
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "var(--color-text-muted)" }}>채용공고 상세</span>
                  {detail.postings.map((p, i) => (
                    <a key={i} href={p.url} target="_blank" rel="noopener noreferrer"
                      className="flex items-center gap-3 p-2.5 rounded-lg transition-colors hover:opacity-80"
                      style={{ background: "var(--color-surface)", border: "1px solid var(--color-border-soft)" }}>
                      <div className="flex-1 min-w-0">
                        <p className="text-[12px] font-medium truncate" style={{ color: "var(--color-text-primary)" }}>{p.title}</p>
                        <div className="flex flex-wrap gap-2 mt-1 text-[10px]" style={{ color: "var(--color-text-muted)" }}>
                          {p.location && <span>{p.location}</span>}
                          {p.career && <span>· {p.career}</span>}
                          {p.salary && <span>· {p.salary}</span>}
                          {p.employment_type && <span>· {p.employment_type}</span>}
                        </div>
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 flex-shrink-0" style={{ color: "var(--color-text-muted)" }} />
                    </a>
                  ))}
                </div>
              )}

              {/* Cross-links */}
              {crosslinkEnabled && detail.links.length > 0 && (
                <CrossLinkList links={detail.links} />
              )}
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}

function KpiCard({ label, value, sub, accent, warn }: { label: string; value: string; sub?: string; accent?: boolean; warn?: boolean }) {
  return (
    <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-5">
      <p className="text-xs font-medium uppercase tracking-wider text-gray-400">{label}</p>
      <p className={`text-2xl font-bold mt-1.5 tracking-tight ${
        warn ? "text-red-600 dark:text-red-400" : accent ? "text-gray-900 dark:text-white" : "text-gray-900 dark:text-white"
      }`}>{value}</p>
      {sub && <p className="text-xs text-gray-400 mt-1">{sub}</p>}
    </div>
  );
}
