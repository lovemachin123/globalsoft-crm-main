import { forwardRef, SelectHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, style, ...props }, ref) => (
    <select
      ref={ref}
      className={cn(
        "flex h-9 w-full px-3 py-2 text-[13px] focus-ring transition-colors disabled:opacity-50",
        className
      )}
      style={{
        borderRadius: "var(--radius-md)",
        border: "1px solid var(--color-border-base)",
        background: "var(--color-surface)",
        color: "var(--color-text-primary)",
        ...style,
      }}
      {...props}
    >
      {children}
    </select>
  )
);
Select.displayName = "Select";
