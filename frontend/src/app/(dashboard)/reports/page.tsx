"use client";
import { useState } from "react";
import { useApi } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { formatCurrency } from "@/lib/utils";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Table, TableHeader, TableHead, TableBody, TableRow, TableCell } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { Download, Monitor, FileText, Loader2 } from "lucide-react";
import { getToken } from "@/lib/auth";

async function downloadReport(type: string, format: string, params: Record<string, any> = {}) {
  const token = getToken();
  const BASE_URL = process.env.NEXT_PUBLIC_API_URL || "";
  const resp = await fetch(`${BASE_URL}/api/reports/generate`, {
    method: "POST",
    headers: { "Authorization": `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ type, format, params }),
  });
  if (!resp.ok) throw new Error("보고서 생성 실패");
  const blob = await resp.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `globalsoft_${type}.${format}`;
  a.click();
  URL.revokeObjectURL(url);
}
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import Link from "next/link";

export default function ReportsPage() {
  const [revenuePeriod, setRevenuePeriod] = useState("monthly");
  const [generating, setGenerating] = useState<string | null>(null);

  const handleDownload = async (type: string, format: string) => {
    const key = `${type}-${format}`;
    setGenerating(key);
    try {
      await downloadReport(type, format);
      toast.success("보고서가 다운로드되었습니다.");
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setGenerating(null);
    }
  };

  const { data: customerProfit } = useApi<{ name: string; revenue: number; cost: number; profit: number }[]>(
    () => api.get("/api/reports/customer-profit"), []
  );
  const { data: vendorProfit } = useApi<{ name: string; revenue: number; margin: number }[]>(
    () => api.get("/api/reports/vendor-profit"), []
  );
  const { data: revenueTrend } = useApi<{ period: string; revenue: number }[]>(
    () => api.get("/api/reports/revenue-trend", { period: revenuePeriod }), [revenuePeriod]
  );
  const { data: renewalTrend } = useApi<{ period: string; rate: number }[]>(
    () => api.get("/api/reports/renewal-trend"), []
  );
  const { data: performerData } = useApi<{ name: string; revenue: number; deals: number; renewals: number }[]>(
    () => api.get("/api/reports/performer-ranking"), []
  );

  const exportExcel = async () => {
    try {
      const blob = await fetch(`/api/reports/export/excel`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      }).then((r) => r.blob());
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = "report.xlsx"; a.click();
      URL.revokeObjectURL(url);
      toast.success("다운로드 완료");
    } catch { toast.error("다운로드 실패"); }
  };

  const exportPdf = async () => {
    try {
      const blob = await fetch(`/api/reports/export/pdf`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      }).then((r) => r.blob());
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = "report.pdf"; a.click();
      URL.revokeObjectURL(url);
      toast.success("다운로드 완료");
    } catch { toast.error("다운로드 실패"); }
  };

  return (
    <div className="space-y-7">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold tracking-tight" style={{ color: "var(--color-text-primary)" }}>리포트</h2>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => handleDownload("monthly", "pptx")} disabled={!!generating}>
            {generating === "monthly-pptx" ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />} PPT
          </Button>
          <Button variant="outline" onClick={() => handleDownload("monthly", "pdf")} disabled={!!generating}>
            {generating === "monthly-pdf" ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />} PDF
          </Button>
          <Button variant="outline" onClick={exportExcel}><Download className="w-4 h-4" /> Excel</Button>
          <Button variant="outline" onClick={exportPdf}><Download className="w-4 h-4" /> PDF (표)</Button>
          <Link href="/executive"><Button variant="accent"><Monitor className="w-4 h-4" /> 경영진 대시보드</Button></Link>
        </div>
      </div>

      {/* Revenue Trend */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>매출 추이</CardTitle>
          <Select value={revenuePeriod} onChange={(e) => setRevenuePeriod(e.target.value)} className="w-32">
            <option value="monthly">월별</option>
            <option value="quarterly">분기별</option>
            <option value="yearly">연간</option>
          </Select>
        </CardHeader>
        <CardContent>
          {revenueTrend ? (
            <div style={{ width: "100%", height: 300 }}>
              <ResponsiveContainer>
                <LineChart data={revenueTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="period" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => `${(v / 1000000).toFixed(0)}M`} />
                  <Tooltip formatter={(v: number) => formatCurrency(v)} />
                  <Line type="monotone" dataKey="revenue" stroke="#1E3A8A" strokeWidth={2} dot={{ fill: "#1E3A8A" }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : <Skeleton className="h-72 w-full" />}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Customer Profitability */}
        <Card>
          <CardHeader><CardTitle>고객별 수익성</CardTitle></CardHeader>
          <CardContent>
            {customerProfit ? (
              <Table>
                <TableHeader>
                  <tr><TableHead>고객</TableHead><TableHead>매출</TableHead><TableHead>비용</TableHead><TableHead>이익</TableHead></tr>
                </TableHeader>
                <TableBody>
                  {customerProfit.slice(0, 10).map((c, i) => (
                    <TableRow key={i}>
                      <TableCell className="font-medium">{c.name}</TableCell>
                      <TableCell>{formatCurrency(c.revenue)}</TableCell>
                      <TableCell>{formatCurrency(c.cost)}</TableCell>
                      <TableCell className="font-semibold text-green-600">{formatCurrency(c.profit)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : <Skeleton className="h-60 w-full" />}
          </CardContent>
        </Card>

        {/* Vendor Profitability */}
        <Card>
          <CardHeader><CardTitle>벤더별 수익성</CardTitle></CardHeader>
          <CardContent>
            {vendorProfit ? (
              <div style={{ width: "100%", height: 280 }}>
                <ResponsiveContainer>
                  <BarChart data={vendorProfit}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip formatter={(v: number) => formatCurrency(v)} />
                    <Bar dataKey="revenue" fill="#1E3A8A" name="매출" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="margin" fill="#F97316" name="마진" radius={[4, 4, 0, 0]} />
                    <Legend />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : <Skeleton className="h-72 w-full" />}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Renewal Trend */}
        <Card>
          <CardHeader><CardTitle>갱신율 트렌드</CardTitle></CardHeader>
          <CardContent>
            {renewalTrend ? (
              <div style={{ width: "100%", height: 280 }}>
                <ResponsiveContainer>
                  <LineChart data={renewalTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis dataKey="period" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} unit="%" />
                    <Tooltip formatter={(v: number) => `${v}%`} />
                    <Line type="monotone" dataKey="rate" stroke="#10B981" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : <Skeleton className="h-72 w-full" />}
          </CardContent>
        </Card>

        {/* Performer Ranking */}
        <Card>
          <CardHeader><CardTitle>담당자별 성과</CardTitle></CardHeader>
          <CardContent>
            {performerData ? (
              <Table>
                <TableHeader>
                  <tr><TableHead>담당자</TableHead><TableHead>매출</TableHead><TableHead>딜 수</TableHead><TableHead>갱신 수</TableHead></tr>
                </TableHeader>
                <TableBody>
                  {performerData.map((p, i) => (
                    <TableRow key={i}>
                      <TableCell className="font-medium">{p.name}</TableCell>
                      <TableCell>{formatCurrency(p.revenue)}</TableCell>
                      <TableCell>{p.deals}</TableCell>
                      <TableCell>{p.renewals}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : <Skeleton className="h-60 w-full" />}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
