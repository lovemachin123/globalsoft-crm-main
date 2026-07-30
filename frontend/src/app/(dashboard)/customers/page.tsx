"use client";
import { useState } from "react";
import Link from "next/link";
import { useApi } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Table, TableHeader, TableHead, TableBody, TableRow, TableCell } from "@/components/ui/table";
import { Pagination } from "@/components/ui/pagination";
import { TableSkeleton } from "@/components/ui/skeleton";
import { Plus, ArrowUpDown, ChevronRight } from "lucide-react";
import type { PaginatedResponse, Customer } from "@/types";

const gradeColors: Record<string, string> = { VIP: "purple", "일반": "blue", "잠재": "gray" };

export default function CustomersPage() {
  const [search, setSearch] = useState("");
  const [grade, setGrade] = useState("");
  const [industry, setIndustry] = useState("");
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState("name");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  const { data, loading, refetch } = useApi<PaginatedResponse<Customer>>(
    () => api.get("/api/customers", { search, grade, industry, page, size: 20, sort_by: sortBy, sort_dir: sortDir }),
    [search, grade, industry, page, sortBy, sortDir]
  );

  const toggleSort = (field: string) => {
    if (sortBy === field) setSortDir(sortDir === "asc" ? "desc" : "asc");
    else { setSortBy(field); setSortDir("asc"); }
  };

  const SortHeader = ({ field, children }: { field: string; children: React.ReactNode }) => (
    <button onClick={() => toggleSort(field)} className="flex items-center gap-1 hover:text-gray-700 dark:hover:text-gray-200">
      {children}
      <ArrowUpDown className="w-3 h-3" />
    </button>
  );

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl sm:text-2xl font-bold" style={{ color: "var(--color-text-primary)" }}>고객 관리</h2>
        <Link href="/customers/new">
          <Button variant="accent" className="text-sm sm:text-base"><Plus className="w-4 h-4" /> <span className="hidden sm:inline">새 고객</span></Button>
        </Link>
      </div>

      <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
        <SearchInput onSearch={setSearch} placeholder="고객명 검색..." className="w-full sm:w-64" />
        <div className="flex gap-2">
          <Select value={grade} onChange={(e) => { setGrade(e.target.value); setPage(1); }} className="flex-1 sm:w-32">
            <option value="">전체 등급</option>
            <option value="VIP">VIP</option>
            <option value="일반">일반</option>
            <option value="잠재">잠재</option>
          </Select>
          <Select value={industry} onChange={(e) => { setIndustry(e.target.value); setPage(1); }} className="flex-1 sm:w-40">
            <option value="">전체 업종</option>
            <option value="제조">제조</option>
            <option value="건설">건설</option>
            <option value="IT">IT</option>
            <option value="교육">교육</option>
            <option value="기타">기타</option>
          </Select>
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={8} cols={6} />
      ) : (
        <>
          {/* 모바일 카드 레이아웃 */}
          <div className="lg:hidden space-y-2">
            {data?.items.map((c) => (
              <Link key={c.id} href={`/customers/${c.id}`} className="mobile-list-item block">
                <div className="mobile-list-item-row">
                  <div>
                    <span className="text-[15px] font-semibold" style={{ color: "var(--color-primary)" }}>{c.name}</span>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge color={gradeColors[c.grade] || "gray"}>{c.grade}</Badge>
                      <span className="text-xs" style={{ color: "var(--color-text-tertiary)" }}>{c.industry}</span>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 flex-shrink-0" style={{ color: "var(--color-text-muted)" }} />
                </div>
                <div className="flex items-center gap-4 mt-1.5 text-xs" style={{ color: "var(--color-text-secondary)" }}>
                  {c.owner_name && <span>담당: {c.owner_name}</span>}
                  {c.churn_score != null && (
                    <span className={`font-bold ${c.churn_score > 60 ? "text-red-600" : c.churn_score > 30 ? "text-amber-600" : "text-green-600"}`}>
                      이탈위험 {c.churn_score?.toFixed(0)}
                    </span>
                  )}
                  {c.lead_score != null && (
                    <span className="font-bold text-blue-600">리드 {c.lead_score?.toFixed(0)}</span>
                  )}
                </div>
              </Link>
            ))}
            {data?.items.length === 0 && (
              <div className="text-center py-12" style={{ color: "var(--color-text-muted)" }}>검색 결과가 없습니다.</div>
            )}
          </div>

          {/* 데스크톱 테이블 */}
          <div className="hidden lg:block">
            <Table>
              <TableHeader>
                <tr>
                  <TableHead><SortHeader field="name">고객명</SortHeader></TableHead>
                  <TableHead>등급</TableHead>
                  <TableHead><SortHeader field="industry">업종</SortHeader></TableHead>
                  <TableHead>연락처</TableHead>
                  <TableHead>담당자</TableHead>
                  <TableHead>이탈위험</TableHead>
                  <TableHead>리드점수</TableHead>
                  <TableHead><SortHeader field="created_at">등록일</SortHeader></TableHead>
                </tr>
              </TableHeader>
              <TableBody>
                {data?.items.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>
                      <Link href={`/customers/${c.id}`} className="font-medium text-brand-blue dark:text-blue-400 hover:underline">{c.name}</Link>
                    </TableCell>
                    <TableCell><Badge color={gradeColors[c.grade] || "gray"}>{c.grade}</Badge></TableCell>
                    <TableCell>{c.industry}</TableCell>
                    <TableCell className="text-sm">{c.phone}</TableCell>
                    <TableCell>{c.owner_name}</TableCell>
                    <TableCell>
                      {c.churn_score != null && (
                        <span className={`text-xs font-bold ${c.churn_score > 60 ? "text-red-600" : c.churn_score > 30 ? "text-amber-600" : "text-green-600"}`}>
                          {c.churn_score?.toFixed(0)}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      {c.lead_score != null && (
                        <span className="text-xs font-bold text-blue-600">{c.lead_score?.toFixed(0)}</span>
                      )}
                    </TableCell>
                    <TableCell className="text-sm">{c.created_at?.slice(0, 10)}</TableCell>
                  </TableRow>
                ))}
                {data?.items.length === 0 && (
                  <TableRow><TableCell colSpan={8} className="text-center py-8 text-gray-400">검색 결과가 없습니다.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </div>
          <Pagination page={page} totalPages={data?.pages || 1} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}
