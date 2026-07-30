"use client";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useApi } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { formatCurrency, formatDate } from "@/lib/utils";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableHeader, TableHead, TableBody, TableRow, TableCell } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import type { Vendor, Product, Customer } from "@/types";

const gradeColor: Record<string, string> = { "플래티넘": "purple", "골드": "orange", "실버": "gray", "일반": "blue" };

export default function VendorDetailPage() {
  const { id } = useParams();
  const { data: vendor, loading } = useApi<Vendor>(() => api.get(`/api/vendors/${id}`), [id]);
  const { data: products } = useApi<Product[]>(() => api.get(`/api/vendors/${id}/products`), [id]);
  const { data: pricingHistory } = useApi<{ date: string; price: number }[]>(() => api.get(`/api/vendors/${id}/pricing-history`), [id]);
  const { data: affectedCustomers } = useApi<Customer[]>(() => api.get(`/api/vendors/${id}/affected-customers`), [id]);

  if (loading) return <div className="space-y-4"><Skeleton className="h-8 w-48" /><Skeleton className="h-64 w-full" /></div>;
  if (!vendor) return <p className="text-gray-400">벤더를 찾을 수 없습니다.</p>;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/vendors" className="text-gray-400 hover:text-gray-600"><ArrowLeft className="w-5 h-5" /></Link>
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">{vendor.name}</h2>
        <Badge color={gradeColor[vendor.partner_grade] || "gray"}>{vendor.partner_grade}</Badge>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>벤더 정보</CardTitle></CardHeader>
          <CardContent>
            <dl className="grid grid-cols-2 gap-x-8 gap-y-4">
              {[
                ["담당자", vendor.contact_name], ["이메일", vendor.contact_email],
                ["전화", vendor.contact_phone], ["웹사이트", vendor.website],
                ["주소", vendor.address], ["등록일", formatDate(vendor.created_at)],
              ].map(([l, v]) => (
                <div key={l as string}>
                  <dt className="text-sm text-gray-500 dark:text-gray-400">{l}</dt>
                  <dd className="text-sm font-medium text-gray-900 dark:text-white mt-0.5">{v || "-"}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>가격 변동 추이</CardTitle></CardHeader>
          <CardContent>
            <div style={{ width: "100%", height: 200 }}>
              <ResponsiveContainer>
                <LineChart data={pricingHistory || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Line type="monotone" dataKey="price" stroke="#F97316" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>제품 카탈로그</CardTitle></CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {products?.map((p) => (
              <div key={p.id} className="border border-gray-200 dark:border-gray-700 rounded-lg p-4">
                <h4 className="font-semibold text-gray-900 dark:text-white">{p.name}</h4>
                <p className="text-sm text-gray-500 mt-1">{p.category}</p>
                <p className="text-lg font-bold text-brand-blue dark:text-blue-400 mt-2">{formatCurrency(p.base_price)}</p>
                <Badge color="blue" className="mt-2">{p.license_type}</Badge>
              </div>
            ))}
            {(!products || products.length === 0) && <p className="text-gray-400 col-span-3 text-center py-4">제품이 없습니다.</p>}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>가격 변경 시 영향 고객</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <tr><TableHead>고객명</TableHead><TableHead>등급</TableHead><TableHead>업종</TableHead></tr>
            </TableHeader>
            <TableBody>
              {affectedCustomers?.map((c) => (
                <TableRow key={c.id}>
                  <TableCell><Link href={`/customers/${c.id}`} className="text-brand-blue dark:text-blue-400 hover:underline">{c.name}</Link></TableCell>
                  <TableCell><Badge color={c.grade === "VIP" ? "purple" : "gray"}>{c.grade}</Badge></TableCell>
                  <TableCell>{c.industry}</TableCell>
                </TableRow>
              ))}
              {(!affectedCustomers || affectedCustomers.length === 0) && (
                <TableRow><TableCell colSpan={3} className="text-center py-4 text-gray-400">해당 없음</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
