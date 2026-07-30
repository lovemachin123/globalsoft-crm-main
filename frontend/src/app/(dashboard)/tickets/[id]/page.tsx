"use client";
import { useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useApi } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { formatDateTime } from "@/lib/utils";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Avatar } from "@/components/ui/avatar";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { ArrowLeft, CheckCircle, Clock, Star } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Ticket, TicketComment } from "@/types";

const priorityColor: Record<string, string> = { "긴급": "red", "높음": "orange", "보통": "yellow", "낮음": "gray" };
const statusColor: Record<string, string> = { "대기": "gray", "진행중": "blue", "해결": "green", "종료": "purple" };

export default function TicketDetailPage() {
  const { id } = useParams();
  const { data: ticket, loading, refetch } = useApi<Ticket>(() => api.get(`/api/tickets/${id}`), [id]);
  const { data: comments, refetch: refetchComments } = useApi<TicketComment[]>(() => api.get(`/api/tickets/${id}/comments`), [id]);
  const [commentText, setCommentText] = useState("");
  const [isInternal, setIsInternal] = useState(false);
  const [csatRating, setCsatRating] = useState(0);

  const addComment = async () => {
    if (!commentText.trim()) { toast.error("내용을 입력하세요."); return; }
    try {
      await api.post(`/api/tickets/${id}/comments`, { content: commentText, is_internal: isInternal });
      toast.success("댓글이 추가되었습니다.");
      setCommentText("");
      refetchComments();
    } catch (e: any) { toast.error(e.message); }
  };

  const resolveTicket = async () => {
    try { await api.patch(`/api/tickets/${id}`, { status: "해결" }); toast.success("티켓이 해결 처리되었습니다."); refetch(); }
    catch (e: any) { toast.error(e.message); }
  };

  const submitCsat = async (score: number) => {
    try { await api.patch(`/api/tickets/${id}`, { csat_score: score }); setCsatRating(score); toast.success("평가가 저장되었습니다."); refetch(); }
    catch (e: any) { toast.error(e.message); }
  };

  if (loading) return <div className="space-y-4"><Skeleton className="h-8 w-48" /><Skeleton className="h-64 w-full" /></div>;
  if (!ticket) return <p className="text-gray-400">티켓을 찾을 수 없습니다.</p>;

  const slaRemain = new Date(ticket.sla_deadline).getTime() - Date.now();
  const slaHours = Math.floor(slaRemain / 3600000);
  const slaMinutes = Math.floor((slaRemain % 3600000) / 60000);
  const slaExpired = slaRemain < 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/tickets" className="text-gray-400 hover:text-gray-600"><ArrowLeft className="w-5 h-5" /></Link>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">{ticket.title}</h2>
          <Badge color={priorityColor[ticket.priority]}>{ticket.priority}</Badge>
          <Badge color={statusColor[ticket.status]}>{ticket.status}</Badge>
        </div>
        {ticket.status !== "해결" && ticket.status !== "종료" && (
          <Button variant="accent" onClick={resolveTicket}><CheckCircle className="w-4 h-4" /> 해결 처리</Button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader><CardTitle>티켓 정보</CardTitle></CardHeader>
            <CardContent>
              <dl className="grid grid-cols-2 gap-x-8 gap-y-4">
                {[
                  ["고객", ticket.customer_name], ["카테고리", ticket.category],
                  ["담당자", ticket.assignee_name], ["생성일", formatDateTime(ticket.created_at)],
                  ["해결일", ticket.resolved_at ? formatDateTime(ticket.resolved_at) : "-"],
                ].map(([label, val]) => (
                  <div key={label as string}>
                    <dt className="text-sm text-gray-500 dark:text-gray-400">{label}</dt>
                    <dd className="text-sm font-medium text-gray-900 dark:text-white mt-0.5">{val}</dd>
                  </div>
                ))}
              </dl>
              {ticket.description && (
                <div className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-700">
                  <p className="text-sm text-gray-500 mb-1">설명</p>
                  <p className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap">{ticket.description}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Comments */}
          <Card>
            <CardHeader><CardTitle>댓글</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              {comments?.map((c) => (
                <div key={c.id} className={cn("p-4 rounded-lg", c.is_internal ? "bg-yellow-50 dark:bg-yellow-900/10 border border-yellow-200 dark:border-yellow-800" : "bg-gray-50 dark:bg-gray-900/30")}>
                  <div className="flex items-center gap-2 mb-2">
                    <Avatar name={c.author_name || "사용자"} size="sm" />
                    <span className="text-sm font-medium text-gray-900 dark:text-white">{c.author_name}</span>
                    {c.is_internal && <Badge color="yellow">내부</Badge>}
                    <span className="text-xs text-gray-400 ml-auto">{formatDateTime(c.created_at)}</span>
                  </div>
                  <p className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap">{c.content}</p>
                </div>
              ))}
              {(!comments || comments.length === 0) && <p className="text-sm text-gray-400 text-center py-4">댓글이 없습니다.</p>}

              <div className="border-t border-gray-100 dark:border-gray-700 pt-4 space-y-3">
                <Textarea value={commentText} onChange={(e) => setCommentText(e.target.value)} placeholder="댓글을 입력하세요..." rows={3} />
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                    <Checkbox checked={isInternal} onChange={(e) => setIsInternal(e.target.checked)} />
                    내부 메모
                  </label>
                  <Button variant="accent" size="sm" onClick={addComment}>댓글 추가</Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          {/* SLA Timer */}
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-2 mb-3">
                <Clock className={cn("w-5 h-5", slaExpired ? "text-red-500" : "text-green-500")} />
                <span className="font-semibold text-gray-900 dark:text-white">SLA 타이머</span>
              </div>
              <div className={cn("text-3xl font-bold", slaExpired ? "text-red-500" : slaHours < 4 ? "text-yellow-500" : "text-green-500")}>
                {slaExpired ? "초과" : `${slaHours}시간 ${slaMinutes}분`}
              </div>
              <p className="text-xs text-gray-400 mt-1">마감: {formatDateTime(ticket.sla_deadline)}</p>
            </CardContent>
          </Card>

          {/* CSAT */}
          {(ticket.status === "해결" || ticket.status === "종료") && (
            <Card>
              <CardContent className="pt-6">
                <p className="font-semibold text-gray-900 dark:text-white mb-3">고객 만족도</p>
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <button key={s} onClick={() => submitCsat(s)} className="p-1">
                      <Star className={cn("w-8 h-8", (ticket.csat_score || csatRating) >= s ? "text-yellow-400 fill-yellow-400" : "text-gray-300")} />
                    </button>
                  ))}
                </div>
                {ticket.csat_score && <p className="text-sm text-gray-500 mt-2">{ticket.csat_score}/5점</p>}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
