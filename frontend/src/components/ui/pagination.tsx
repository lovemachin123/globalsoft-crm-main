"use client";
import { cn } from "@/lib/utils";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  className?: string;
}

export function Pagination({ page, totalPages, onPageChange, className }: PaginationProps) {
  if (totalPages <= 1) return null;

  const pages: (number | string)[] = [];
  for (let i = 1; i <= totalPages; i++) {
    if (i === 1 || i === totalPages || (i >= page - 1 && i <= page + 1)) {
      pages.push(i);
    } else if (pages[pages.length - 1] !== "...") {
      pages.push("...");
    }
  }

  return (
    <div className={cn("flex items-center gap-1", className)}>
      <button
        onClick={() => onPageChange(page - 1)}
        disabled={page <= 1}
        className="p-1.5 rounded-md transition-colors disabled:opacity-30 disabled:pointer-events-none"
        style={{ color: "var(--color-icon-default)" }}
        onMouseEnter={(e) => { e.currentTarget.style.background = "var(--color-surface-hover)"; }}
        onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
      >
        <ChevronLeft className="w-4 h-4" />
      </button>
      {pages.map((p, i) =>
        typeof p === "string" ? (
          <span key={i} className="px-1.5" style={{ color: "var(--color-text-muted)" }}>...</span>
        ) : (
          <button
            key={i}
            onClick={() => onPageChange(p)}
            className="w-8 h-8 rounded-md text-[13px] font-medium transition-colors"
            style={{
              background: p === page ? "var(--color-primary)" : "transparent",
              color: p === page ? "#fff" : "var(--color-text-secondary)",
            }}
            onMouseEnter={(e) => { if (p !== page) e.currentTarget.style.background = "var(--color-surface-hover)"; }}
            onMouseLeave={(e) => { if (p !== page) e.currentTarget.style.background = "transparent"; }}
          >
            {p}
          </button>
        )
      )}
      <button
        onClick={() => onPageChange(page + 1)}
        disabled={page >= totalPages}
        className="p-1.5 rounded-md transition-colors disabled:opacity-30 disabled:pointer-events-none"
        style={{ color: "var(--color-icon-default)" }}
        onMouseEnter={(e) => { e.currentTarget.style.background = "var(--color-surface-hover)"; }}
        onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
      >
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );
}
