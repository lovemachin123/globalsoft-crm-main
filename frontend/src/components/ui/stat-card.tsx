"use client";
import { cn } from "@/lib/utils";
import { TrendingUp, TrendingDown, LucideIcon, Info } from "lucide-react";
import { useState } from "react";

export type DataStatus = "real" | "estimated" | "fake";
export interface TooltipInfo {
  source: string;
  formula?: string;
  status: DataStatus;
  note?: string;
  needed?: string;
}

interface StatCardProps {
  label: string;
  value: string;
  trend?: number;
  icon: LucideIcon;
  source?: string;
  tooltip?: TooltipInfo;
  className?: string;
}

const STATUS: Record<DataStatus, { label: string; color: string }> = {
  real:      { label: "실제 데이터", color: "#22c55e" },
  estimated: { label: "추정 데이터", color: "#f59e0b" },
  fake:      { label: "샘플 데이터", color: "#ef4444" },
};

export function StatCard({ label, value, trend, icon: Icon, source, tooltip, className }: StatCardProps) {
  const [show, setShow] = useState(false);
  const sc = tooltip ? STATUS[tooltip.status] : null;

  return (
    <div
      className={cn("group relative card-hover", className)}
      style={{
        background: "var(--color-surface)",
        border: "1px solid var(--color-border-card)",
        borderRadius: "var(--radius-xl)",
        boxShadow: "var(--shadow-card)",
        padding: "20px 22px",
        overflow: "visible",
      }}
    >
      <div className="absolute top-0 left-0 right-0 h-[2px] opacity-0 group-hover:opacity-100 transition-opacity duration-300"
        style={{ background: "linear-gradient(90deg, var(--color-primary) 0%, transparent 100%)", borderRadius: "var(--radius-xl) var(--radius-xl) 0 0" }}
      />
      <div className="flex items-start justify-between">
        <div className="space-y-2 flex-1 min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-widest" style={{ color: "var(--color-text-tertiary)" }}>{label}</p>
          <div className="flex items-end gap-1.5">
            <p className="text-[24px] font-bold tracking-tight font-numeric leading-none" style={{ color: "var(--color-text-primary)" }}>{value}</p>
            {tooltip && (
              <div className="relative mb-0.5 flex-shrink-0" onMouseEnter={() => setShow(true)} onMouseLeave={() => setShow(false)}>
                <Info className="w-3.5 h-3.5 cursor-help transition-colors" style={{ color: show ? sc?.color : "var(--color-text-muted)" }} />
                {show && (
                  <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 z-[9999] rounded-xl p-3"
                    style={{ background: "rgba(15,23,42,0.97)", border: "1px solid rgba(255,255,255,0.08)", boxShadow: "0 20px 40px -8px rgba(0,0,0,0.6)" }}>
                    <div className="flex items-center gap-1.5 mb-2.5">
                      <span className="w-1.5 h-1.5 rounded-full" style={{ background: sc?.color }} />
                      <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: sc?.color }}>{sc?.label}</span>
                    </div>
                    <div className="mb-2">
                      <p className="text-[9px] font-bold uppercase tracking-widest mb-0.5" style={{ color: "rgba(255,255,255,0.3)" }}>출처</p>
                      <p className="text-[11px] leading-relaxed" style={{ color: "rgba(255,255,255,0.85)" }}>{tooltip.source}</p>
                    </div>
                    {tooltip.formula && (
                      <div className="mb-2 p-2 rounded-lg" style={{ background: "rgba(255,255,255,0.05)" }}>
                        <p className="text-[9px] font-bold uppercase tracking-widest mb-0.5" style={{ color: "rgba(255,255,255,0.3)" }}>계산 방법</p>
                        <p className="text-[11px] leading-relaxed" style={{ color: "rgba(255,255,255,0.7)", fontFamily: "monospace", whiteSpace: "pre-wrap" }}>{tooltip.formula}</p>
                      </div>
                    )}
                    {tooltip.note && (
                      <p className="text-[11px] leading-relaxed mb-2" style={{ color: "rgba(255,255,255,0.5)" }}>{tooltip.note}</p>
                    )}
                    {tooltip.needed && (
                      <div className="mt-2 pt-2" style={{ borderTop: "1px solid rgba(255,255,255,0.08)" }}>
                        <p className="text-[9px] font-bold uppercase tracking-widest mb-0.5" style={{ color: "#f59e0b" }}>추가 필요 자료</p>
                        <p className="text-[11px] leading-relaxed" style={{ color: "rgba(245,158,11,0.85)" }}>{tooltip.needed}</p>
                      </div>
                    )}
                    <div className="absolute top-full left-1/2 -translate-x-1/2 w-0 h-0"
                      style={{ borderLeft: "5px solid transparent", borderRight: "5px solid transparent", borderTop: "5px solid rgba(15,23,42,0.97)" }} />
                  </div>
                )}
              </div>
            )}
          </div>
          {trend !== undefined && (
            <div className={cn("flex items-center gap-1 text-[12px] font-medium", trend >= 0 ? "text-emerald-600" : "text-red-500")}>
              {trend >= 0 ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
              <span>{Math.abs(trend)}%</span>
              <span className="font-normal ml-0.5" style={{ color: "var(--color-text-muted)" }}>전월 대비</span>
            </div>
          )}
        </div>
        <div className="p-2.5 flex-shrink-0" style={{ borderRadius: "var(--radius-lg)", background: "var(--color-primary-light)" }}>
          <Icon className="w-[18px] h-[18px]" style={{ color: "var(--color-primary)" }} />
        </div>
      </div>
      {source && (
        <p className="text-[10px] mt-3 pt-2" style={{ color: "var(--color-text-muted)", borderTop: "1px solid var(--color-border-soft)" }}>{source}</p>
      )}
    </div>
  );
}
