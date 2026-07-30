import { forwardRef, InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  ({ className, style, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        "flex h-9 w-full px-3 py-2 text-[13px] placeholder:opacity-50 focus-ring transition-colors disabled:opacity-50 disabled:cursor-not-allowed",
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
    />
  )
);
Input.displayName = "Input";
