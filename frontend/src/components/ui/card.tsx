import { cn } from "@/lib/utils";
import { HTMLAttributes } from "react";

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("card-surface card-hover overflow-hidden", className)}
      style={{ background: "var(--color-surface)", borderColor: "var(--color-border-card)", boxShadow: "var(--shadow-card)", borderRadius: "var(--radius-xl)" }}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("px-6 py-[18px]", className)}
      style={{ borderBottom: "1px solid var(--color-border-soft)" }}
      {...props}
    />
  );
}

export function CardTitle({ className, ...props }: HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3
      className={cn("text-[14px] font-semibold tracking-[-0.01em] leading-snug", className)}
      style={{ color: "var(--color-text-primary)" }}
      {...props}
    />
  );
}

export function CardContent({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("px-6 py-5", className)} {...props} />;
}

export function CardFooter({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("px-6 py-3.5", className)}
      style={{ borderTop: "1px solid var(--color-border-soft)", background: "var(--color-surface-nested)" }}
      {...props}
    />
  );
}
