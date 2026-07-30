import { cn } from "@/lib/utils";
import { HTMLAttributes } from "react";

const colorMap: Record<string, string> = {
  blue: "bg-blue-50 text-blue-700 ring-blue-600/10",
  green: "bg-emerald-50 text-emerald-700 ring-emerald-600/10",
  red: "bg-red-50 text-red-700 ring-red-600/10",
  yellow: "bg-amber-50 text-amber-700 ring-amber-600/10",
  orange: "bg-orange-50 text-orange-700 ring-orange-600/10",
  gray: "bg-gray-100 text-gray-600 ring-gray-500/10",
  purple: "bg-violet-50 text-violet-700 ring-violet-600/10",
};

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  color?: keyof typeof colorMap;
}

export function Badge({ className, color = "blue", ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset",
        colorMap[color] || colorMap.blue,
        className
      )}
      {...props}
    />
  );
}
