"use client";
import { useState } from "react";
import Link from "next/link";
import { useApi } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { SearchInput } from "@/components/ui/search-input";
import { Badge } from "@/components/ui/badge";
import { Table, TableHeader, TableHead, TableBody, TableRow, TableCell } from "@/components/ui/table";
import { Pagination } from "@/components/ui/pagination";
import { TableSkeleton } from "@/components/ui/skeleton";
import { ChevronRight } from "lucide-react";
import type { PaginatedResponse, Vendor } from "@/types";

const gradeColor: Record<string, string> = { "플래티넘": "purple", "골드": "orange", "실버": "gray", "일반": "blue" };

export default function VendorsPage() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const { data, loading } = useApi<PaginatedResponse<Vendor>>(
    () => api.get("/api/vendors", { search, page, size: 20 }),
    [search, page]
  );

  return (
    <div className="space-y-4 sm:space-y-6">
      <h2 className="text-xl sm:text-2xl font-bold" style={{ color: "var(--color-text-primary)" }}>벤더/제품 관리</h2>
      <SearchInput onSearch={setSearch} placeholder="벤더명 검색..." className="w-full sm:w-64" />

      {loading ? <TableSkeleton rows={6} cols={5} /> : (
        <>
          {/* 모바일 카드 레이아웃 */}
          <div className="lg:hidden space-y-2">
            {data?.items.map((v) => (
              <Link key={v.id} href={`/vendors/${v.id}`} className="mobile-list-item block">
                <div className="mobile-list-item-row">
                  <div>
                    <span className="text-[15px] font-semibold" style={{ color: "var(--color-primary)" }}>{v.name}</span>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge color={gradeColor[v.partner_grade] || "gray"}>{v.partner_grade}</Badge>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 flex-shrink-0" style={{ color: "var(--color-text-muted)" }} />
                </div>
                <div className="flex flex-col gap-0.5 mt-1.5 text-xs" style={{ color: "var(--color-text-secondary)" }}>
                  {v.contact_name && <span>담당: {v.contact_name}</span>}
                  {v.contact_email && <span>{v.contact_email}</span>}
                  {v.contact_phone && <span>{v.contact_phone}</span>}
                </div>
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
                  <TableHead>벤더명</TableHead>
                  <TableHead>파트너 등급</TableHead>
                  <TableHead>담당자</TableHead>
                  <TableHead>이메일</TableHead>
                  <TableHead>전화</TableHead>
                </tr>
              </TableHeader>
              <TableBody>
                {data?.items.map((v) => (
                  <TableRow key={v.id}>
                    <TableCell><Link href={`/vendors/${v.id}`} className="text-brand-blue dark:text-blue-400 hover:underline font-medium">{v.name}</Link></TableCell>
                    <TableCell><Badge color={gradeColor[v.partner_grade] || "gray"}>{v.partner_grade}</Badge></TableCell>
                    <TableCell>{v.contact_name}</TableCell>
                    <TableCell>{v.contact_email}</TableCell>
                    <TableCell>{v.contact_phone}</TableCell>
                  </TableRow>
                ))}
                {data?.items.length === 0 && (
                  <TableRow><TableCell colSpan={5} className="text-center py-8 text-gray-400">결과 없음</TableCell></TableRow>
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
