"use client";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useApi } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { formatCurrency, formatDate } from "@/lib/utils";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { ArrowLeft, ArrowRightLeft, ArrowUpCircle } from "lucide-react";
import type { License, Activity } from "@/types";

export default function LicenseDetailPage() {
  const { id } = useParams();
  const { data: license, loading } = useApi<License>(() => api.get(`/api/licenses/${id}`), [id]);
  const { data: history } = useApi<Activity[]>(() => api.get(`/api/licenses/${id}/history`), [id]);

  const handleTransfer = async () => {
    try { await api.post(`/api/licenses/${id}/transfer`); toast.success("이전 요청이 생성되었습니다."); }
    catch (e: any) { toast.error(e.message); }
  };

  if (loading) return <div className="space-y-4"><Skeleton className="h-8 w-48" /><Skeleton className="h-64 w-full" /></div>;
  if (!license) return <p className="text-gray-400">라이선스를 찾을 수 없습니다.</p>;

  const daysLeft = Math.max(0, Math.ceil((new Date(license.end_date).getTime() - Date.now()) / 86400000));
  const totalDays = Math.ceil((new Date(license.end_date).getTime() - new Date(license.start_date).getTime()) / 86400000);
  const pctUsed = totalDays > 0 ? ((totalDays - daysLeft) / totalDays) * 100 : 100;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/licenses" className="text-gray-400 hover:text-gray-600"><ArrowLeft className="w-5 h-5" /></Link>
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">{license.product_name}</h2>
        <Badge color={license.status === "활성" ? "green" : license.status === "만료" ? "red" : "gray"}>{license.status}</Badge>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>라이선스 정보</CardTitle></CardHeader>
          <CardContent>
            <dl className="grid grid-cols-2 gap-x-8 gap-y-4">
              {[
                ["고객", license.customer_name], ["제품", license.product_name], ["벤더", license.vendor_name],
                ["라이선스 키", license.license_key], ["유형", license.license_type], ["시트 수", String(license.seats)],
                ["시작일", formatDate(license.start_date)], ["만료일", formatDate(license.end_date)],
                ["구매 금액", formatCurrency(license.purchase_price)], ["연간 비용", formatCurrency(license.annual_fee)],
              ].map(([label, val]) => (
                <div key={label}>
                  <dt className="text-sm text-gray-500 dark:text-gray-400">{label}</dt>
                  <dd className="text-sm font-medium text-gray-900 dark:text-white mt-0.5">{val || "-"}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-6">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-gray-500">잔여 기간</span>
                <span className="text-sm font-medium">{daysLeft}일 남음</span>
              </div>
              <Progress value={pctUsed} color={daysLeft < 30 ? "bg-red-500" : daysLeft < 90 ? "bg-yellow-500" : "bg-green-500"} />
            </div>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardContent className="pt-6 space-y-3">
              <Button variant="outline" className="w-full" onClick={handleTransfer}>
                <ArrowRightLeft className="w-4 h-4" /> 라이선스 이전
              </Button>
              <Button variant="outline" className="w-full">
                <ArrowUpCircle className="w-4 h-4" /> 업그레이드 정보
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader><CardTitle>변경 이력</CardTitle></CardHeader>
        <CardContent>
          <div className="space-y-4">
            {history?.map((h) => (
              <div key={h.id} className="flex gap-4 items-start">
                <div className="w-2 h-2 rounded-full bg-brand-blue mt-2 flex-shrink-0" />
                <div>
                  <p className="text-sm text-gray-700 dark:text-gray-300">{h.description}</p>
                  <p className="text-xs text-gray-400 mt-1">{h.user_name} &middot; {formatDate(h.created_at)}</p>
                </div>
              </div>
            ))}
            {(!history || history.length === 0) && <p className="text-center text-gray-400 py-4">이력이 없습니다.</p>}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
