import { forwardRef, TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, style, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn("flex w-full px-3 py-2 text-[13px] placeholder:opacity-50 focus-ring min-h-[80px] disabled:opacity-50", className)}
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
Textarea.displayName = "Textarea";
