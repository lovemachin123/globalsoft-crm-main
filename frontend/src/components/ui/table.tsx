import { cn } from "@/lib/utils";
import { HTMLAttributes, TdHTMLAttributes, ThHTMLAttributes } from "react";

export function Table({ className, ...props }: HTMLAttributes<HTMLTableElement>) {
  return (
    <div className="w-full overflow-x-auto">
      <table className={cn("w-full text-[13px]", className)} {...props} />
    </div>
  );
}

export function TableHeader({ className, style, ...props }: HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <thead
      className={cn("", className)}
      style={{ background: "var(--color-surface-nested)", ...style }}
      {...props}
    />
  );
}

export function TableHead({ className, style, ...props }: ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      className={cn("px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider", className)}
      style={{ color: "var(--color-text-tertiary)", borderBottom: "2px solid var(--color-border-base)", ...style }}
      {...props}
    />
  );
}

export function TableBody({ className, ...props }: HTMLAttributes<HTMLTableSectionElement>) {
  return <tbody className={cn("table-row-hover", className)} {...props} />;
}

export function TableRow({ className, style, ...props }: HTMLAttributes<HTMLTableRowElement>) {
  return (
    <tr
      className={cn("transition-colors", className)}
      style={{ borderBottom: "1px solid var(--color-border-soft)", ...style }}
      {...props}
    />
  );
}

export function TableCell({ className, style, ...props }: TdHTMLAttributes<HTMLTableCellElement>) {
  return (
    <td
      className={cn("px-4 py-3", className)}
      style={{ color: "var(--color-text-secondary)", ...style }}
      {...props}
    />
  );
}
