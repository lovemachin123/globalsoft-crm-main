"use client";
import { useEffect, useState, useCallback } from "react";
import { api } from "@/lib/api";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ExternalLink, Users, Star, MapPin, Briefcase, ChevronDown, ChevronUp } from "lucide-react";
import type { Prospect } from "@/types";

export default function ProspectsPage() {
  const [prospects, setProspects] = useState<Prospect[]>([]);
  const [loading, setLoading] = useState(true);
  const [converting, setConverting] = useState<number | null>(null);
  const [expanded, setExpanded] = useState<Set<number>>(new Set());

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const p = await api.get<Prospect[]>("/api/market/prospects");
      setProspects(p);
    } catch { /* noop */ }
    setLoading(false);
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const handleConvert = async (signalId: number) => {
    setConverting(signalId);
    try {
      await api.post(`/api/market/prospects/${signalId}/convert`);
      await loadData();
    } catch { /* noop */ }
    setConverting(null);
  };

  const toggleExpand = (idx: number) => {
    setExpanded(prev => {
      const next = new Set(prev);
      next.has(idx) ? next.delete(idx) : next.add(idx);
      return next;
    });
  };

  return (
    <div className="space-y-7 page-enter">
      <div>
        <h2 className="text-2xl font-bold tracking-tight" style={{ color: "var(--color-text-primary)" }}>잠재고객 발굴</h2>
        <p className="text-sm mt-1" style={{ color: "var(--color-text-muted)" }}>채용동향(잡코리아) 기반 Autodesk 관련 인력 채용 중인 미등록 기업</p>
      </div>

      {!loading && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <SummaryCard label="발굴됨" value={prospects.length} />
          <SummaryCard label="높은 신뢰도 (60+)" value={prospects.filter(p => p.confidence_score >= 60).length} />
          <SummaryCard label="잡플래닛 매칭" value={prospects.filter(p => p.jobplanet_url).length} />
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium uppercase tracking-wider" style={{ color: "var(--color-text-muted)" }}>
            미등록 기업 목록 — 항목 클릭 시 채용공고 원문 링크 확인
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)}
            </div>
          ) : prospects.length > 0 ? (
            <div className="space-y-2">
              {prospects.map((p, idx) => {
                const isOpen = expanded.has(idx);
                const firstPosting = p.postings?.[0];
                return (
                  <div key={idx} className="rounded-xl border transition-all"
                    style={{ borderColor: isOpen ? "var(--color-border-card)" : "var(--color-border-soft)", background: "var(--color-surface)" }}>

                    {/* 헤더 행 */}
                    <div className="flex items-center gap-3 p-4 cursor-pointer" onClick={() => toggleExpand(idx)}>
                      {/* 신뢰도 */}
                      <div className="flex-shrink-0 relative w-10 h-10">
                        <svg viewBox="0 0 36 36" className="w-10 h-10 -rotate-90">
                          <circle cx="18" cy="18" r="15" fill="none" stroke="var(--color-border-soft)" strokeWidth="3" />
                          <circle cx="18" cy="18" r="15" fill="none"
                            stroke={p.confidence_score >= 60 ? "#1e293b" : "#94a3b8"}
                            strokeWidth="3"
                            strokeDasharray={`${p.confidence_score * 0.942} 94.2`}
                            strokeLinecap="round"
                          />
                        </svg>
                        <span className="absolute inset-0 flex items-center justify-center text-[10px] font-bold" style={{ color: "var(--color-text-secondary)" }}>
                          {Math.round(p.confidence_score)}
                        </span>
                      </div>

                      {/* 회사명 + 요약 정보 */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold" style={{ color: "var(--color-text-primary)" }}>{p.company_name}</span>
                          {p.industry_hint && (
                            <span className="px-2 py-0.5 text-[10px] font-medium rounded-full" style={{ background: "var(--color-primary-light)", color: "var(--color-primary)" }}>{p.industry_hint}</span>
                          )}
                          {p.jobplanet_rating && (
                            <span className="flex items-center gap-0.5 text-[11px] font-semibold text-amber-500">
                              <Star className="w-3 h-3 fill-amber-400 text-amber-400" />{p.jobplanet_rating}점
                            </span>
                          )}
                          {p.employee_count && (
                            <span className="flex items-center gap-0.5 text-[11px]" style={{ color: "var(--color-text-muted)" }}>
                              <Users className="w-3 h-3" />{p.employee_count.toLocaleString()}명
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          {p.locations.slice(0, 2).map((loc, li) => (
                            <span key={li} className="flex items-center gap-0.5 text-[11px]" style={{ color: "var(--color-text-muted)" }}>
                              <MapPin className="w-3 h-3" />{loc}
                            </span>
                          ))}
                          <span className="text-[11px]" style={{ color: "var(--color-text-muted)" }}>채용공고 {p.postings_count}건</span>
                          {p.keywords.slice(0, 3).map((kw, ki) => (
                            <span key={ki} className="px-1.5 py-0.5 text-[10px] rounded" style={{ background: "var(--color-surface-nested)", color: "var(--color-text-tertiary)" }}>{kw}</span>
                          ))}
                        </div>
                      </div>

                      {/* 외부 링크 + 등록 버튼 */}
                      <div className="flex items-center gap-2 flex-shrink-0" onClick={e => e.stopPropagation()}>
                        {firstPosting?.url && (
                          <a href={firstPosting.url} target="_blank" rel="noopener noreferrer"
                            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-opacity hover:opacity-70"
                            style={{ background: "var(--color-surface-nested)", color: "var(--color-text-secondary)", border: "1px solid var(--color-border-soft)" }}>
                            <ExternalLink className="w-3 h-3" />잡코리아
                          </a>
                        )}
                        {p.jobplanet_url && (
                          <a href={p.jobplanet_url} target="_blank" rel="noopener noreferrer"
                            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-opacity hover:opacity-70"
                            style={{ background: "rgba(245,158,11,0.1)", color: "#d97706", border: "1px solid rgba(245,158,11,0.25)" }}>
                            <Star className="w-3 h-3" />잡플래닛
                          </a>
                        )}
                        {p.signal_id ? (
                          <Button variant="primary" size="sm" onClick={() => handleConvert(p.signal_id!)} disabled={converting === p.signal_id}>
                            {converting === p.signal_id ? "..." : "CRM 등록"}
                          </Button>
                        ) : (
                          <span className="text-[11px] px-3 py-1.5 rounded-lg" style={{ background: "var(--color-surface-nested)", color: "var(--color-text-muted)" }}>등록됨</span>
                        )}
                        <button onClick={e => { e.stopPropagation(); toggleExpand(idx); }}
                          className="p-1 rounded transition-opacity hover:opacity-70" style={{ color: "var(--color-text-muted)" }}>
                          {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {/* 펼침 — 채용공고 상세 */}
                    {isOpen && p.postings.length > 0 && (
                      <div className="px-4 pb-4">
                        <div className="rounded-lg overflow-hidden" style={{ border: "1px solid var(--color-border-soft)" }}>
                          <div className="px-3 py-2 flex items-center justify-between" style={{ background: "var(--color-surface-nested)", borderBottom: "1px solid var(--color-border-soft)" }}>
                            <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "var(--color-text-muted)" }}>
                              채용공고 원문 (출처: 잡코리아)
                            </p>
                            <span className="text-[10px]" style={{ color: "var(--color-text-muted)" }}>클릭 시 원문 이동</span>
                          </div>
                          {p.postings.map((posting, pi) => (
                            <a key={pi} href={posting.url} target="_blank" rel="noopener noreferrer"
                              className="flex items-start gap-3 px-3 py-3 transition-opacity hover:opacity-70 group block"
                              style={{ borderBottom: pi < p.postings.length - 1 ? "1px solid var(--color-border-soft)" : undefined, textDecoration: "none" }}>
                              <Briefcase className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" style={{ color: "var(--color-text-muted)" }} />
                              <div className="flex-1 min-w-0">
                                <p className="text-[12px] font-medium group-hover:underline" style={{ color: "var(--color-text-primary)" }}>{posting.title}</p>
                                <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                                  {posting.location && <span className="flex items-center gap-0.5 text-[10px]" style={{ color: "var(--color-text-muted)" }}><MapPin className="w-2.5 h-2.5" />{posting.location}</span>}
                                  {posting.career && <span className="text-[10px]" style={{ color: "var(--color-text-muted)" }}>{posting.career}</span>}
                                  <span className="px-1.5 py-0.5 text-[10px] rounded" style={{ background: "var(--color-primary-light)", color: "var(--color-primary)" }}>{posting.keyword}</span>
                                </div>
                              </div>
                              <ExternalLink className="w-3 h-3 flex-shrink-0 mt-0.5 opacity-30 group-hover:opacity-100 transition-opacity" style={{ color: "var(--color-primary)" }} />
                            </a>
                          ))}
                        </div>
                        <p className="text-[10px] mt-2" style={{ color: "var(--color-text-muted)" }}>
                          연락처·인사담당자 정보는 채용공고 원문 또는 잡플래닛 기업 페이지에서 확인하세요.
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="h-40 flex flex-col items-center justify-center" style={{ color: "var(--color-text-muted)" }}>
              <p className="text-sm">발견된 잠재고객이 없습니다</p>
              <p className="text-xs mt-1">시장 인텔리전스 페이지에서 채용동향 크롤링을 실행하세요</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function SummaryCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl p-5" style={{ border: "1px solid var(--color-border-card)", background: "var(--color-surface)" }}>
      <p className="text-xs font-medium uppercase tracking-wider" style={{ color: "var(--color-text-muted)" }}>{label}</p>
      <p className="text-3xl font-bold mt-1.5 tracking-tight font-numeric" style={{ color: "var(--color-text-primary)" }}>{value}</p>
    </div>
  );
}
