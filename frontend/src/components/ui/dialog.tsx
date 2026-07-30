"use client";
import { cn } from "@/lib/utils";
import { HTMLAttributes, useEffect } from "react";
import { X } from "lucide-react";

interface DialogProps extends HTMLAttributes<HTMLDivElement> {
  open: boolean;
  onClose: () => void;
  title?: string;
  maxWidth?: string;
}

export function Dialog({ open, onClose, title, maxWidth = "max-w-lg", children, className }: DialogProps) {
  useEffect(() => {
    if (open) document.body.style.overflow = "hidden";
    else document.body.style.overflow = "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center animate-fade-in">
      <div className="fixed inset-0 bg-black/30 backdrop-blur-[2px]" onClick={onClose} />
      <div
        className={cn("relative z-10 w-full mx-4 animate-fade-in-up", maxWidth, className)}
        style={{
          borderRadius: "var(--radius-xl)",
          background: "var(--color-surface)",
          border: "1px solid var(--color-border-base)",
          boxShadow: "var(--shadow-xl)",
        }}
      >
        {title && (
          <div className="flex items-center justify-between px-6 py-4" style={{ borderBottom: "1px solid var(--color-border-soft)" }}>
            <h2 className="text-[15px] font-semibold" style={{ color: "var(--color-text-primary)" }}>{title}</h2>
            <button
              onClick={onClose}
              className="p-1 rounded-md transition-colors hover:opacity-70"
              style={{ color: "var(--color-icon-muted)" }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        <div className="px-6 py-5">{children}</div>
      </div>
    </div>
  );
}
