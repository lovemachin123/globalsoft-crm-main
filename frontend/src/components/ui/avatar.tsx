import { cn } from "@/lib/utils";

interface AvatarProps {
  name: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const sizeMap = {
  sm: "w-7 h-7 text-[10px]",
  md: "w-9 h-9 text-[11px]",
  lg: "w-11 h-11 text-[13px]",
};

const palette = [
  ["#2563eb", "#eff6ff"],
  ["#059669", "#ecfdf5"],
  ["#7c3aed", "#f5f3ff"],
  ["#dc2626", "#fef2f2"],
  ["#d97706", "#fffbeb"],
  ["#0891b2", "#ecfeff"],
  ["#4f46e5", "#eef2ff"],
  ["#be185d", "#fdf2f8"],
];

export function Avatar({ name, size = "md", className }: AvatarProps) {
  const initials = name.slice(0, 2);
  const idx = name.charCodeAt(0) % palette.length;
  const [bg, ] = palette[idx];
  return (
    <div
      className={cn("rounded-full flex items-center justify-center font-semibold", sizeMap[size], className)}
      style={{ background: bg, color: "#fff" }}
    >
      {initials}
    </div>
  );
}
