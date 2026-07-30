"use client";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useApi } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/utils";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { ArrowLeft, FileText } from "lucide-react";
import type { Opportunity, Activity } from "@/types";
import { cn } from "@/lib/utils";

const STAGES = ["lead", "contact", "proposal", "negotiation", "won", "renewal"];
const STAGE_KR: Record<string, string> = { lead: "리드", contact: "컨택", proposal: "제안", negotiation: "협상", won: "수주", renewal: "갱신" };

export default function OpportunityDetailPage() {
  const { id } = useParams();
  const { data: opp, loading, refetch } = useApi<Opportunity>(() => api.get(`/api/opportunities/${id}`), [id]);
  const { data: activities } = useApi<Activity[]>(() => api.get(`/api/opportunities/${id}/activities`), [id]);

  const generateQuote = async () => {
    try { await api.post(`/api/opportunities/${id}/quote`); toast.success("견적서가 생성되었습니다."); }
    catch (e: any) { toast.error(e.message); }
  };

  if (loading) return <div className="space-y-4"><Skeleton className="h-8 w-48" /><Skeleton className="h-64 w-full" /></div>;
  if (!opp) return <p className="text-gray-400">영업기회를 찾을 수 없습니다.</p>;

  const stageIdx = STAGES.indexOf(opp.stage);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/opportunities" className="text-gray-400 hover:text-gray-600"><ArrowLeft className="w-5 h-5" /></Link>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">{opp.title}</h2>
          <Badge color="blue">{STAGE_KR[opp.stage] || opp.stage}</Badge>
        </div>
        <Button variant="accent" onClick={generateQuote}><FileText className="w-4 h-4" /> 견적서 생성</Button>
      </div>

      {/* Stage progression */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center gap-1">
            {STAGES.map((s, i) => (
              <div key={s} className="flex-1">
                <div className={cn(
                  "h-2 rounded-full",
                  i <= stageIdx ? "bg-brand-blue" : "bg-gray-200 dark:bg-gray-700"
                )} />
                <p className={cn(
                  "text-xs mt-1 text-center",
                  i <= stageIdx ? "text-brand-blue font-medium" : "text-gray-400"
                )}>{STAGE_KR[s] || s}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>상세 정보</CardTitle></CardHeader>
          <CardContent>
            <dl className="grid grid-cols-2 gap-x-8 gap-y-4">
              {[
                ["고객", opp.customer_name], ["금액", formatCurrency(opp.amount)],
                ["확률", `${opp.probability}%`], ["예상 마감", opp.expected_close_date],
                ["담당자", opp.owner_name], ["생성일", formatDate(opp.created_at)],
              ].map(([label, val]) => (
                <div key={label as string}>
                  <dt className="text-sm text-gray-500 dark:text-gray-400">{label}</dt>
                  <dd className="text-sm font-medium text-gray-900 dark:text-white mt-0.5">{val || "-"}</dd>
                </div>
              ))}
            </dl>
            {opp.description && (
              <div className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-700">
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">설명</p>
                <p className="text-sm text-gray-700 dark:text-gray-300">{opp.description}</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>활동 로그</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-4">
              {activities?.map((a) => (
                <div key={a.id} className="flex gap-3 items-start">
                  <div className="w-2 h-2 rounded-full bg-brand-orange mt-2 flex-shrink-0" />
                  <div>
                    <p className="text-sm text-gray-700 dark:text-gray-300">{a.description}</p>
                    <p className="text-xs text-gray-400 mt-0.5">{formatDateTime(a.created_at)}</p>
                  </div>
                </div>
              ))}
              {(!activities || activities.length === 0) && <p className="text-sm text-gray-400">활동 내역이 없습니다.</p>}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
