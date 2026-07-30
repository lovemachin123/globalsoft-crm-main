"use client";
import { useEffect, useState, useCallback, useRef } from "react";
import { api } from "@/lib/api";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog } from "@/components/ui/dialog";
import { ChevronLeft, ChevronRight as ChevronRightIcon, X, Sparkles } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, AreaChart, Area } from "recharts";

interface Ticket {
  id: number; company_name: string | null; sales_rep: string | null;
  category: string | null; product_name: string | null; description: string | null;
  created_date: string | null; completed_date: string | null; checklist_count: number;
  sentiment_score: number | null; sentiment_label: string | null;
}
interface Stats {
  total_tickets: number; avg_resolution_days: number | null;
  by_category: { name: string; count: number }[];
  by_product: { name: string; count: number }[];
  by_sales_rep: { name: string; count: number }[];
  by_month: { month: string; count: number }[];
}
interface Filters { company_names: string[]; sales_reps: string[]; categories: string[]; product_names: string[]; }
interface Suggestion { text: string; type: string; score: number; }

const tooltipStyle = { background: "rgba(15,23,42,0.95)", border: "none", borderRadius: 10, color: "#f8fafc", fontSize: 12, padding: "8px 12px" };
const PIE_COLORS = ["#1E3A8A", "#F97316", "#10B981", "#8B5CF6", "#EC4899", "#06B6D4"];
const TYPE_LABELS: Record<string, string> = { company: "업체", product: "제품", category: "카테고리", keyword: "키워드" };
const TYPE_COLORS: Record<string, string> = {
  company: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  product: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
  category: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400",
  keyword: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
};

export default function TicketsPage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<Stats | null>(null);
  const [filters, setFilters] = useState<Filters | null>(null);

  const [fCompany, setFCompany] = useState("");
  const [fRep, setFRep] = useState("");
  const [fCategory, setFCategory] = useState("");
  const [fProduct, setFProduct] = useState("");
  const [fSearch, setFSearch] = useState("");
  const [fDateFrom, setFDateFrom] = useState("");
  const [fDateTo, setFDateTo] = useState("");

  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [suggestQuery, setSuggestQuery] = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [showSuggest, setShowSuggest] = useState(false);
  const suggestRef = useRef<HTMLDivElement>(null);
  const suggestTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadTickets = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, any> = { page, page_size: pageSize };
      if (fCompany) params.company_name = fCompany;
      if (fRep) params.sales_rep = fRep;
      if (fCategory) params.category = fCategory;
      if (fProduct) params.product_name = fProduct;
      if (fSearch) params.search = fSearch;
      if (fDateFrom) params.date_from = fDateFrom;
      if (fDateTo) params.date_to = fDateTo;
      const res = await api.get<{ items: Ticket[]; total: number }>("/api/tech-support/tickets", params);
      setTickets(res.items);
      setTotal(res.total);
    } catch { /* noop */ }
    setLoading(false);
  }, [page, fCompany, fRep, fCategory, fProduct, fSearch, fDateFrom, fDateTo]);

  useEffect(() => { loadTickets(); }, [loadTickets]);
  useEffect(() => {
    api.get<Stats>("/api/tech-support/stats").then(setStats).catch(() => {});
    api.get<Filters>("/api/tech-support/filters").then(setFilters).catch(() => {});
  }, []);

  // 자동완성 debounce
  useEffect(() => {
    if (suggestTimeout.current) clearTimeout(suggestTimeout.current);
    if (!suggestQuery || suggestQuery.length < 1) { setSuggestions([]); return; }
    suggestTimeout.current = setTimeout(async () => {
      try {
        const res = await api.get<{ suggestions: Suggestion[] }>("/api/tech-support/suggest", { q: suggestQuery });
        setSuggestions(res.suggestions);
        setShowSuggest(true);
      } catch { setSuggestions([]); }
    }, 150);
    return () => { if (suggestTimeout.current) clearTimeout(suggestTimeout.current); };
  }, [suggestQuery]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (suggestRef.current && !suggestRef.current.contains(e.target as Node)) setShowSuggest(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const handleSuggestSelect = (s: Suggestion) => {
    if (s.type === "company") setFCompany(s.text);
    else if (s.type === "product") setFProduct(s.text);
    else if (s.type === "category") setFCategory(s.text);
    else setFSearch(s.text);
    setSuggestQuery(""); setShowSuggest(false); setPage(1);
  };

  const clearFilters = () => {
    setFCompany(""); setFRep(""); setFCategory(""); setFProduct("");
    setFSearch(""); setFDateFrom(""); setFDateTo(""); setSuggestQuery(""); setPage(1);
  };

  const hasFilter = fCompany || fRep || fCategory || fProduct || fSearch || fDateFrom || fDateTo;
  const totalPages = Math.ceil(total / pageSize);
  const fmtDate = (d: string | null) => d ? d.slice(0, 10) : "-";
  const selectCls = "text-xs rounded-lg px-2.5 py-2 focus:outline-none";
  const selectStyle: Record<string, string> = { border: "1px solid var(--color-border-base)", background: "var(--color-surface)", color: "var(--color-text-secondary)" };

  return (
    <div className="space-y-5 sm:space-y-7 page-enter">
      <div className="flex items-end justify-between">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight" style={{ color: "var(--color-text-primary)" }}>기술지원 이력조회</h2>
          <p className="text-sm mt-0.5" style={{ color: "var(--color-text-muted)" }}>총 {stats?.total_tickets?.toLocaleString() || 0}건 · 평균 해결 {stats?.avg_resolution_days || "-"}일</p>
        </div>
      </div>

      {/* Charts */}
      {stats && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-xs uppercase tracking-widest " style={{ color: "var(--color-text-muted)" }}>카테고리별 분포</CardTitle></CardHeader>
            <CardContent className="pt-0">
              <div style={{ width: "100%", height: 200 }}>
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={stats.by_category} dataKey="count" nameKey="name" cx="50%" cy="50%" innerRadius={45} outerRadius={75} paddingAngle={3} strokeWidth={0}>
                      {stats.by_category.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex flex-wrap gap-2 mt-1">
                {stats.by_category.map((c, i) => (
                  <span key={c.name} className="flex items-center gap-1 text-[10px]" style={{ color: "var(--color-text-muted)" }}>
                    <span className="w-2 h-2 rounded-full" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />{c.name} ({c.count})
                  </span>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-xs uppercase tracking-widest " style={{ color: "var(--color-text-muted)" }}>제품별 분포</CardTitle></CardHeader>
            <CardContent className="pt-0">
              <div style={{ width: "100%", height: 220 }}>
                <ResponsiveContainer>
                  <BarChart data={stats.by_product.slice(0, 6)} layout="vertical" margin={{ left: 60 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 10, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: "#475569" }} axisLine={false} tickLine={false} width={55} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar dataKey="count" fill="#1E3A8A" radius={[0, 4, 4, 0]} barSize={14} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-xs uppercase tracking-widest " style={{ color: "var(--color-text-muted)" }}>담당자별 처리량</CardTitle></CardHeader>
            <CardContent className="pt-0">
              <div style={{ width: "100%", height: 220 }}>
                <ResponsiveContainer>
                  <BarChart data={stats.by_sales_rep.slice(0, 8)} layout="vertical" margin={{ left: 50 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 10, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: "#475569" }} axisLine={false} tickLine={false} width={45} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar dataKey="count" fill="#F97316" radius={[0, 4, 4, 0]} barSize={14} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-xs uppercase tracking-widest " style={{ color: "var(--color-text-muted)" }}>월별 추이</CardTitle></CardHeader>
            <CardContent className="pt-0">
              <div style={{ width: "100%", height: 220 }}>
                <ResponsiveContainer>
                  <AreaChart data={stats.by_month} margin={{ top: 10, right: 5, bottom: 0, left: 5 }}>
                    <defs>
                      <linearGradient id="tsGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#3B82F6" stopOpacity={0.15} />
                        <stop offset="100%" stopColor="#3B82F6" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 10, fill: "#94a3b8" }} axisLine={false} tickLine={false} tickFormatter={v => v.slice(5) + "월"} />
                    <YAxis tick={{ fontSize: 10, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => [`${v}건`, "처리량"]} />
                    <Area type="monotone" dataKey="count" stroke="#3B82F6" strokeWidth={2} fill="url(#tsGrad)" dot={{ r: 3, fill: "#3B82F6" }} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Smart Search + Filters */}
      <Card>
        <CardContent className="py-4">
          <div className="space-y-3">
            <div className="relative" ref={suggestRef}>
              <div className="relative">
                <Sparkles className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-brand-blue/60" />
                <input
                  type="text" value={suggestQuery}
                  onChange={e => setSuggestQuery(e.target.value)}
                  onFocus={() => suggestions.length > 0 && setShowSuggest(true)}
                  onKeyDown={e => { if (e.key === "Enter") { setFSearch(suggestQuery); setShowSuggest(false); setPage(1); } }}
                  placeholder="지능형 검색 — 업체명, 제품, 키워드 입력 (오타/부분 일치 지원)"
                  className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl focus:outline-none transition-all"
                  style={{ border: "1px solid var(--color-border-base)", background: "var(--color-surface-nested)", color: "var(--color-text-secondary)" }}
                />
              </div>
              {showSuggest && suggestions.length > 0 && (
                <div className="absolute z-50 top-full mt-1.5 w-full rounded-xl overflow-hidden"
                  style={{ background: "var(--color-surface)", border: "1px solid var(--color-border-base)", boxShadow: "var(--shadow-float)" }}>
                  {suggestions.map((s, i) => (
                    <button key={i} onClick={() => handleSuggestSelect(s)}
                      className="w-full flex items-center gap-3 px-4 py-2.5 transition-colors text-left hover:opacity-80"
                      style={{ background: "var(--color-surface)" }}>
                      <span className={`px-1.5 py-0.5 text-[10px] font-medium rounded ${TYPE_COLORS[s.type] || "bg-gray-100 text-gray-600"}`}>
                        {TYPE_LABELS[s.type] || s.type}
                      </span>
                      <span className="text-sm flex-1" style={{ color: "var(--color-text-primary)" }}>{s.text}</span>
                      <span className="text-[10px] font-mono" style={{ color: "var(--color-text-muted)" }}>{(s.score * 100).toFixed(0)}%</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2">
              <select value={fCompany} onChange={e => { setFCompany(e.target.value); setPage(1); }} className={selectCls} style={selectStyle}>
                <option value="">전체 업체</option>
                {(filters?.company_names || []).map(c => <option key={c} value={c}>{c}</option>)}
              </select>
              <select value={fRep} onChange={e => { setFRep(e.target.value); setPage(1); }} className={selectCls} style={selectStyle}>
                <option value="">전체 담당자</option>
                {(filters?.sales_reps || []).map(r => <option key={r} value={r}>{r}</option>)}
              </select>
              <select value={fCategory} onChange={e => { setFCategory(e.target.value); setPage(1); }} className={selectCls} style={selectStyle}>
                <option value="">전체 카테고리</option>
                {(filters?.categories || []).map(c => <option key={c} value={c}>{c}</option>)}
              </select>
              <select value={fProduct} onChange={e => { setFProduct(e.target.value); setPage(1); }} className={selectCls} style={selectStyle}>
                <option value="">전체 제품</option>
                {(filters?.product_names || []).map(p => <option key={p} value={p}>{p}</option>)}
              </select>
              <input type="date" value={fDateFrom} onChange={e => { setFDateFrom(e.target.value); setPage(1); }} className={selectCls} style={selectStyle} />
              <input type="date" value={fDateTo} onChange={e => { setFDateTo(e.target.value); setPage(1); }} className={selectCls} style={selectStyle} />
              {hasFilter && (
                <button onClick={clearFilters} className="flex items-center justify-center gap-1 text-xs text-red-500 hover:text-red-600 transition-colors">
                  <X className="w-3.5 h-3.5" /> 초기화
                </button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Ticket Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm">검색결과 <span className="text-brand-blue font-mono ml-1">{total.toLocaleString()}</span>건</CardTitle>
            <div className="flex items-center gap-2">
              <span className="text-xs" style={{ color: "var(--color-text-muted)" }}>{page} / {totalPages || 1} 페이지</span>
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1} className="p-1.5 rounded-lg disabled:opacity-30 transition-colors">
                <ChevronLeft className="w-4 h-4" style={{ color: "var(--color-text-muted)" }} />
              </button>
              <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="p-1.5 rounded-lg disabled:opacity-30 transition-colors">
                <ChevronRightIcon className="w-4 h-4" style={{ color: "var(--color-text-muted)" }} />
              </button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-6 space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-14 rounded-lg" />)}</div>
          ) : tickets.length > 0 ? (
            <>
              {/* 모바일 카드 레이아웃 */}
              <div className="lg:hidden space-y-2 p-3">
                {tickets.map(t => (
                  <div key={t.id} onClick={() => setSelectedTicket(t)} className="mobile-list-item block cursor-pointer">
                    <div className="mobile-list-item-row">
                      <div>
                        <span className="text-[15px] font-semibold" style={{ color: "var(--color-primary)" }}>{t.company_name || "-"}</span>
                        <div className="flex items-center gap-2 mt-1">
                          {t.category && <span className="inline-block px-2 py-0.5 text-[10px] font-medium rounded-full " style={{ background: "var(--color-surface-nested)", color: "var(--color-text-tertiary)" }}>{t.category}</span>}
                          {t.sentiment_label && (
                            <span className={`inline-block px-1.5 py-0.5 text-[10px] font-bold rounded ${
                              t.sentiment_label === "negative" ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
                              : t.sentiment_label === "positive" ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                              : "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400"
                            }`}>
                              {t.sentiment_label === "negative" ? "부정" : t.sentiment_label === "positive" ? "긍정" : "중립"}
                            </span>
                          )}
                        </div>
                      </div>
                      <ChevronRightIcon className="w-4 h-4 flex-shrink-0" style={{ color: "var(--color-text-muted)" }} />
                    </div>
                    <div className="flex items-center gap-4 mt-1.5 text-xs" style={{ color: "var(--color-text-secondary)" }}>
                      {t.product_name && <span>{t.product_name}</span>}
                      {t.sales_rep && <span>담당: {t.sales_rep}</span>}
                      <span>{fmtDate(t.created_date)}</span>
                    </div>
                    {t.description && (
                      <p className="mt-1 text-xs truncate" style={{ color: "var(--color-text-tertiary)" }}>{t.description.split("\n")[0]}</p>
                    )}
                  </div>
                ))}
              </div>

              {/* 데스크톱 테이블 */}
              <div className="hidden lg:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr style={{ background: "var(--color-surface-nested)", borderBottom: "2px solid var(--color-border-base)" }}>
                      <th className="text-left px-4 py-3 text-[11px] font-semibold uppercase tracking-wider w-[140px]" style={{ color: "var(--color-text-tertiary)" }}>업체명</th>
                      <th className="text-left px-4 py-3 text-[11px] font-semibold uppercase tracking-wider w-[80px]" style={{ color: "var(--color-text-tertiary)" }}>담당자</th>
                      <th className="text-left px-4 py-3 text-[11px] font-semibold uppercase tracking-wider w-[130px]" style={{ color: "var(--color-text-tertiary)" }}>카테고리</th>
                      <th className="text-left px-4 py-3 text-[11px] font-semibold uppercase tracking-wider w-[100px]" style={{ color: "var(--color-text-tertiary)" }}>제품</th>
                      <th className="text-left px-4 py-3 text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--color-text-tertiary)" }}>설명</th>
                      <th className="text-left px-4 py-3 text-[11px] font-semibold uppercase tracking-wider w-[90px]" style={{ color: "var(--color-text-tertiary)" }}>접수일</th>
                      <th className="text-left px-4 py-3 text-[11px] font-semibold uppercase tracking-wider w-[70px]" style={{ color: "var(--color-text-tertiary)" }}>감정</th>
                      <th className="text-left px-4 py-3 text-[11px] font-semibold uppercase tracking-wider w-[90px]" style={{ color: "var(--color-text-tertiary)" }}>완료일</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tickets.map(t => (
                      <tr key={t.id} onClick={() => setSelectedTicket(t)} className="transition-colors cursor-pointer" style={{ borderBottom: "1px solid var(--color-border-soft)" }}>
                        <td className="px-4 py-3 font-medium truncate max-w-[140px]" style={{ color: "var(--color-text-primary)" }}>{t.company_name || "-"}</td>
                        <td className="px-4 py-3" style={{ color: "var(--color-text-secondary)" }}>{t.sales_rep || "-"}</td>
                        <td className="px-4 py-3">
                          {t.category && <span className="inline-block px-2 py-0.5 text-[10px] font-medium rounded-full" style={{ background: "var(--color-surface-nested)", color: "var(--color-text-tertiary)" }}>{t.category}</span>}
                        </td>
                        <td className="px-4 py-3" style={{ color: "var(--color-text-secondary)" }}>{t.product_name || "-"}</td>
                        <td className="px-4 py-3 truncate max-w-[300px]" style={{ color: "var(--color-text-muted)" }}>{t.description?.split("\n")[0] || "-"}</td>
                        <td className="px-4 py-3 font-mono text-xs" style={{ color: "var(--color-text-muted)" }}>{fmtDate(t.created_date)}</td>
                        <td className="px-4 py-3">
                          {t.sentiment_label && (
                            <span className={`inline-block px-1.5 py-0.5 text-[10px] font-bold rounded ${
                              t.sentiment_label === "negative" ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
                              : t.sentiment_label === "positive" ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                              : "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400"
                            }`}>
                              {t.sentiment_label === "negative" ? "부정" : t.sentiment_label === "positive" ? "긍정" : "중립"}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs" style={{ color: "var(--color-text-muted)" }}>{fmtDate(t.completed_date)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <div className="h-40 flex items-center justify-center text-sm" style={{ color: "var(--color-text-muted)" }}>검색 결과가 없습니다</div>
          )}
        </CardContent>
      </Card>

      {/* Ticket Detail Dialog */}
      <Dialog open={!!selectedTicket} onClose={() => setSelectedTicket(null)} title="기술지원 상세">
        {selectedTicket && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider" style={{ color: "var(--color-text-muted)" }}>업체명</p>
                <p className="text-sm font-semibold mt-0.5" style={{ color: "var(--color-text-primary)" }}>{selectedTicket.company_name || "-"}</p>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider" style={{ color: "var(--color-text-muted)" }}>담당자</p>
                <p className="text-sm mt-0.5" style={{ color: "var(--color-text-primary)" }}>{selectedTicket.sales_rep || "-"}</p>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider" style={{ color: "var(--color-text-muted)" }}>카테고리</p>
                <p className="text-sm mt-0.5" style={{ color: "var(--color-text-primary)" }}>{selectedTicket.category || "-"}</p>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider" style={{ color: "var(--color-text-muted)" }}>제품</p>
                <p className="text-sm mt-0.5" style={{ color: "var(--color-text-primary)" }}>{selectedTicket.product_name || "-"}</p>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider" style={{ color: "var(--color-text-muted)" }}>접수일</p>
                <p className="text-sm font-mono mt-0.5" style={{ color: "var(--color-text-primary)" }}>{fmtDate(selectedTicket.created_date)}</p>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider" style={{ color: "var(--color-text-muted)" }}>완료일</p>
                <p className="text-sm font-mono mt-0.5" style={{ color: "var(--color-text-primary)" }}>{fmtDate(selectedTicket.completed_date)}</p>
              </div>
            </div>
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider mb-1.5" style={{ color: "var(--color-text-muted)" }}>지원 내용</p>
              <div
                className="text-sm leading-relaxed whitespace-pre-wrap rounded-lg p-3 max-h-[400px] overflow-y-auto"
                style={{
                  color: "var(--color-text-secondary)",
                  background: "var(--color-surface-nested)",
                  border: "1px solid var(--color-border-soft)",
                }}
              >
                {selectedTicket.description || "-"}
              </div>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
