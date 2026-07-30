"use client";
import { cn } from "@/lib/utils";
import { useState, useRef, useEffect, ReactNode } from "react";

interface DropdownMenuProps {
  trigger: ReactNode;
  children: ReactNode;
  align?: "left" | "right";
  className?: string;
}

export function DropdownMenu({ trigger, children, align = "right", className }: DropdownMenuProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <div onClick={() => setOpen(!open)}>{trigger}</div>
      {open && (
        <div
          className={cn(
            "absolute z-50 mt-1.5 min-w-[180px] py-1 animate-fade-in",
            align === "right" ? "right-0" : "left-0",
            className
          )}
          style={{
            borderRadius: "var(--radius-lg)",
            border: "1px solid var(--color-border-base)",
            background: "var(--color-surface)",
            boxShadow: "var(--shadow-float)",
          }}
        >
          <div onClick={() => setOpen(false)}>{children}</div>
        </div>
      )}
    </div>
  );
}

export function DropdownItem({ className, style, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className={cn("w-full text-left px-3.5 py-2 text-[13px] transition-colors", className)}
      style={{
        color: "var(--color-text-secondary)",
        ...style,
      }}
      onMouseEnter={(e) => { e.currentTarget.style.background = "var(--color-surface-hover)"; }}
      onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
      {...props}
    />
  );
}
