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
import { Plus, ArrowUpDown } from "lucide-react";
import type { PaginatedResponse, Opportunity } from "@/types";

export default function OpportunityListPage() {
  const [search, setSearch] = useState("");
  const [stage, setStage] = useState("");
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState("created_at");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const { data, loading } = useApi<PaginatedResponse<Opportunity>>(
    () => api.get("/api/opportunities", { search, stage, page, size: 20, sort_by: sortBy, sort_dir: sortDir }),
    [search, stage, page, sortBy, sortDir]
  );

  const toggleSort = (f: string) => { if (sortBy === f) setSortDir(sortDir === "asc" ? "desc" : "asc"); else { setSortBy(f); setSortDir("asc"); } };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">영업기회 목록</h2>
        <div className="flex gap-2">
          <Link href="/opportunities"><Button variant="outline">칸반 보기</Button></Link>
          <Link href="/opportunities/new"><Button variant="accent"><Plus className="w-4 h-4" /> 새 영업기회</Button></Link>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <SearchInput onSearch={setSearch} placeholder="고객/제목 검색..." className="w-64" />
        <Select value={stage} onChange={(e) => { setStage(e.target.value); setPage(1); }} className="w-32">
          <option value="">전체 단계</option>
          {[["lead","리드"],["contact","컨택"],["proposal","제안"],["negotiation","협상"],["won","수주"],["renewal","갱신"]].map(([v,l]) => <option key={v} value={v}>{l}</option>)}
        </Select>
      </div>

      {loading ? <TableSkeleton rows={8} cols={7} /> : (
        <>
          <Table>
            <TableHeader>
              <tr>
                <TableHead>고객</TableHead>
                <TableHead>제목</TableHead>
                <TableHead>단계</TableHead>
                <TableHead><button onClick={() => toggleSort("amount")} className="flex items-center gap-1">금액 <ArrowUpDown className="w-3 h-3" /></button></TableHead>
                <TableHead>확률</TableHead>
                <TableHead>예상 마감</TableHead>
                <TableHead>담당자</TableHead>
              </tr>
            </TableHeader>
            <TableBody>
              {data?.items.map((o) => (
                <TableRow key={o.id}>
                  <TableCell>{o.customer_name}</TableCell>
                  <TableCell><Link href={`/opportunities/${o.id}`} className="text-brand-blue dark:text-blue-400 hover:underline font-medium">{o.title}</Link></TableCell>
                  <TableCell><Badge color="blue">{{lead:"리드",contact:"컨택",proposal:"제안",negotiation:"협상",won:"수주",renewal:"갱신"}[o.stage] || o.stage}</Badge></TableCell>
                  <TableCell>{formatCurrency(o.amount)}</TableCell>
                  <TableCell>{o.probability}%</TableCell>
                  <TableCell>{o.expected_close_date}</TableCell>
                  <TableCell>{o.owner_name}</TableCell>
                </TableRow>
              ))}
              {data?.items.length === 0 && (
                <TableRow><TableCell colSpan={7} className="text-center py-8 text-gray-400">결과 없음</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
          <Pagination page={page} totalPages={data?.pages || 1} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}
