"use client";
import { useState, useCallback } from "react";
import Link from "next/link";
import { useApi } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { formatCurrency } from "@/lib/utils";
import { KanbanBoard, type KanbanColumn } from "@/components/ui/kanban-board";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { Plus, List, ChevronRight } from "lucide-react";
import type { Opportunity } from "@/types";
import { DropResult } from "@hello-pangea/dnd";

const STAGES = [
  { id: "lead", title: "리드", color: "#9CA3AF" },
  { id: "contact", title: "컨택", color: "#3B82F6" },
  { id: "proposal", title: "제안", color: "#F97316" },
  { id: "negotiation", title: "협상", color: "#8B5CF6" },
  { id: "won", title: "수주", color: "#10B981" },
  { id: "renewal", title: "갱신", color: "#06B6D4" },
];

const stageMap = Object.fromEntries(STAGES.map(s => [s.id, s]));

export default function OpportunitiesPage() {
  const { data: opportunities, loading, refetch } = useApi<Opportunity[]>(
    () => api.getItems<Opportunity>("/api/opportunities", { size: 500 }),
    []
  );

  const columns: KanbanColumn<Opportunity>[] = STAGES.map((s) => ({
    id: s.id,
    title: s.title,
    color: s.color,
    items: (opportunities || []).filter((o) => o.stage === s.id),
  }));

  const handleDragEnd = useCallback(async (result: DropResult) => {
    if (!result.destination) return;
    const { draggableId, destination } = result;
    const newStage = destination.droppableId;
    try {
      await api.patch(`/api/opportunities/${draggableId}`, { stage: newStage });
      toast.success(`단계가 '${newStage}'(으)로 변경되었습니다.`);
      refetch();
    } catch (e: any) { toast.error(e.message); }
  }, [refetch]);

  const renderCard = (opp: Opportunity) => (
    <Link href={`/opportunities/${opp.id}`}>
      <Card className="p-3 cursor-pointer hover:shadow-md transition-shadow">
        <p className="text-xs mb-1" style={{ color: "var(--color-text-muted)" }}>{opp.customer_name}</p>
        <p className="text-sm font-medium mb-2" style={{ color: "var(--color-text-primary)" }}>{opp.title}</p>
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold" style={{ color: "var(--color-primary)" }}>{formatCurrency(opp.amount)}</span>
          <Badge color={opp.probability >= 70 ? "green" : opp.probability >= 40 ? "yellow" : "gray"}>
            {opp.probability}%
          </Badge>
        </div>
        {opp.owner_name && (
          <div className="flex items-center gap-2 mt-2">
            <Avatar name={opp.owner_name} size="sm" />
            <span className="text-xs" style={{ color: "var(--color-text-muted)" }}>{opp.owner_name}</span>
          </div>
        )}
      </Card>
    </Link>
  );

  return (
    <div className="space-y-5 sm:space-y-7">
      <div className="flex items-center justify-between">
        <h2 className="text-xl sm:text-2xl font-bold" style={{ color: "var(--color-text-primary)" }}>영업기회</h2>
        <div className="flex gap-2">
          <Link href="/opportunities/list"><Button variant="outline" className="text-sm sm:text-base"><List className="w-4 h-4" /> <span className="hidden sm:inline">목록 보기</span></Button></Link>
          <Link href="/opportunities/new"><Button variant="accent" className="text-sm sm:text-base"><Plus className="w-4 h-4" /> <span className="hidden sm:inline">새 영업기회</span></Button></Link>
        </div>
      </div>

      {loading ? (
        <div className="flex gap-4">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-96 w-72 flex-shrink-0" />)}
        </div>
      ) : (
        <>
          {/* 모바일 카드 레이아웃 */}
          <div className="lg:hidden space-y-2">
            {(opportunities || []).map((opp) => (
              <Link key={opp.id} href={`/opportunities/${opp.id}`} className="mobile-list-item block">
                <div className="mobile-list-item-row">
                  <div>
                    <span className="text-[15px] font-semibold" style={{ color: "var(--color-primary)" }}>{opp.title}</span>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge color={stageMap[opp.stage]?.color === "#10B981" ? "green" : stageMap[opp.stage]?.color === "#F97316" ? "orange" : "blue"}>
                        {stageMap[opp.stage]?.title || opp.stage}
                      </Badge>
                      <Badge color={opp.probability >= 70 ? "green" : opp.probability >= 40 ? "yellow" : "gray"}>
                        {opp.probability}%
                      </Badge>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 flex-shrink-0" style={{ color: "var(--color-text-muted)" }} />
                </div>
                <div className="flex items-center gap-4 mt-1.5 text-xs" style={{ color: "var(--color-text-secondary)" }}>
                  <span>{opp.customer_name}</span>
                  <span className="font-semibold" style={{ color: "var(--color-primary)" }}>{formatCurrency(opp.amount)}</span>
                  {opp.owner_name && <span>담당: {opp.owner_name}</span>}
                </div>
              </Link>
            ))}
            {(opportunities || []).length === 0 && (
              <div className="text-center py-12" style={{ color: "var(--color-text-muted)" }}>영업기회가 없습니다.</div>
            )}
          </div>

          {/* 데스크톱 칸반 보드 */}
          <div className="hidden lg:block">
            <KanbanBoard
              columns={columns}
              onDragEnd={handleDragEnd}
              renderCard={renderCard}
              getItemId={(o) => String(o.id)}
            />
          </div>
        </>
      )}
    </div>
  );
}
