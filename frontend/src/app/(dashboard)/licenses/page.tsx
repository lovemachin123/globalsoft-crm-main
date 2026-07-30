"use client";
import { useState } from "react";
import Link from "next/link";
import { useApi } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { formatCurrency } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Table, TableHeader, TableHead, TableBody, TableRow, TableCell } from "@/components/ui/table";
import { Pagination } from "@/components/ui/pagination";
import { TableSkeleton } from "@/components/ui/skeleton";
import { Plus, ArrowUpDown, Calendar, ChevronRight } from "lucide-react";
import type { PaginatedResponse, License } from "@/types";

export default function LicensesPage() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [vendor, setVendor] = useState("");
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState("end_date");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  const { data, loading } = useApi<PaginatedResponse<License>>(
    () => api.get("/api/licenses", { search, status, vendor, page, size: 20, sort_by: sortBy, sort_dir: sortDir }),
    [search, status, vendor, page, sortBy, sortDir]
  );

  const toggleSort = (f: string) => { if (sortBy === f) setSortDir(sortDir === "asc" ? "desc" : "asc"); else { setSortBy(f); setSortDir("asc"); } };

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl sm:text-2xl font-bold" style={{ color: "var(--color-text-primary)" }}>라이선스 관리</h2>
        <div className="flex gap-2">
          <Link href="/licenses/calendar"><Button variant="outline" className="text-sm sm:text-base"><Calendar className="w-4 h-4" /> <span className="hidden sm:inline">캘린더</span></Button></Link>
          <Link href="/licenses/comparison"><Button variant="outline" className="hidden sm:inline-flex">CAD 비교</Button></Link>
          <Link href="/licenses/new"><Button variant="accent" className="text-sm sm:text-base"><Plus className="w-4 h-4" /> <span className="hidden sm:inline">새 라이선스</span></Button></Link>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
        <SearchInput onSearch={setSearch} placeholder="고객/제품 검색..." className="w-full sm:w-64" />
        <div className="flex gap-2">
          <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="flex-1 sm:w-32">
            <option value="">전체 상태</option>
            <option value="활성">활성</option>
            <option value="만료">만료</option>
            <option value="해지">해지</option>
          </Select>
          <Select value={vendor} onChange={(e) => { setVendor(e.target.value); setPage(1); }} className="flex-1 sm:w-40">
            <option value="">전체 벤더</option>
            <option value="Autodesk">Autodesk</option>
            <option value="ZWCAD">ZWCAD</option>
            <option value="BRICSCAD">BRICSCAD</option>
          </Select>
        </div>
      </div>

      {loading ? <TableSkeleton rows={8} cols={7} /> : (
        <>
          {/* 모바일 카드 레이아웃 */}
          <div className="lg:hidden space-y-2">
            {data?.items.map((l) => (
              <Link key={l.id} href={`/licenses/${l.id}`} className="mobile-list-item block">
                <div className="mobile-list-item-row">
                  <div>
                    <span className="text-[15px] font-semibold" style={{ color: "var(--color-primary)" }}>{l.product_name}</span>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge color={l.status === "활성" ? "green" : l.status === "만료" ? "red" : "gray"}>{l.status}</Badge>
                      <span className="text-xs" style={{ color: "var(--color-text-tertiary)" }}>{l.vendor_name}</span>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 flex-shrink-0" style={{ color: "var(--color-text-muted)" }} />
                </div>
                <div className="flex items-center gap-4 mt-1.5 text-xs" style={{ color: "var(--color-text-secondary)" }}>
                  <span>{l.customer_name}</span>
                  <span>{l.license_type}</span>
                  <span>만료: {l.end_date}</span>
                </div>
                {l.annual_fee != null && (
                  <div className="mt-1 text-xs font-semibold" style={{ color: "var(--color-primary)" }}>{formatCurrency(l.annual_fee)}</div>
                )}
              </Link>
            ))}
            {data?.items.length === 0 && (
              <div className="text-center py-12" style={{ color: "var(--color-text-muted)" }}>결과 없음</div>
            )}
          </div>

          {/* 데스크톱 테이블 */}
          <div className="hidden lg:block">
            <Table>
              <TableHeader>
                <tr>
                  <TableHead><button onClick={() => toggleSort("customer_name")} className="flex items-center gap-1">고객 <ArrowUpDown className="w-3 h-3" /></button></TableHead>
                  <TableHead>제품</TableHead>
                  <TableHead>벤더</TableHead>
                  <TableHead>유형</TableHead>
                  <TableHead><button onClick={() => toggleSort("end_date")} className="flex items-center gap-1">만료일 <ArrowUpDown className="w-3 h-3" /></button></TableHead>
                  <TableHead>상태</TableHead>
                  <TableHead>연간비용</TableHead>
                </tr>
              </TableHeader>
              <TableBody>
                {data?.items.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell className="font-medium">{l.customer_name}</TableCell>
                    <TableCell><Link href={`/licenses/${l.id}`} className="text-brand-blue dark:text-blue-400 hover:underline">{l.product_name}</Link></TableCell>
                    <TableCell>{l.vendor_name}</TableCell>
                    <TableCell>{l.license_type}</TableCell>
                    <TableCell>{l.end_date}</TableCell>
                    <TableCell><Badge color={l.status === "활성" ? "green" : l.status === "만료" ? "red" : "gray"}>{l.status}</Badge></TableCell>
                    <TableCell>{formatCurrency(l.annual_fee)}</TableCell>
                  </TableRow>
                ))}
                {data?.items.length === 0 && (
                  <TableRow><TableCell colSpan={7} className="text-center py-8 text-gray-400">결과 없음</TableCell></TableRow>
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
