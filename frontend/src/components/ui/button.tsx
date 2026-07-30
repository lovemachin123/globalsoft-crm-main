import { forwardRef, ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const variants = {
  default:
    "text-white hover:opacity-90",
  primary:
    "text-white hover:opacity-90",
  secondary:
    "border hover:opacity-90",
  outline:
    "border bg-transparent hover:opacity-90",
  ghost:
    "bg-transparent hover:opacity-80",
  destructive:
    "text-white hover:opacity-90",
  accent:
    "text-white hover:opacity-90",
};

const sizes = {
  sm: "h-8 px-3 text-[13px] gap-1.5",
  md: "h-9 px-4 text-[13px] gap-2",
  lg: "h-11 px-5 text-sm gap-2",
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof variants;
  size?: keyof typeof sizes;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "md", style, ...props }, ref) => {
    const variantStyles: Record<string, React.CSSProperties> = {
      default: { background: "var(--color-primary)", color: "var(--color-text-inverse)" },
      primary: { background: "var(--color-text-primary)", color: "var(--color-text-inverse)" },
      secondary: {
        background: "var(--color-surface)",
        color: "var(--color-text-secondary)",
        borderColor: "var(--color-border-base)",
      },
      outline: {
        background: "transparent",
        color: "var(--color-text-secondary)",
        borderColor: "var(--color-border-base)",
      },
      ghost: {
        background: "transparent",
        color: "var(--color-text-secondary)",
      },
      destructive: { background: "var(--color-error)", color: "#fff" },
      accent: { background: "var(--color-accent)", color: "#fff" },
    };

    return (
      <button
        ref={ref}
        className={cn(
          "inline-flex items-center justify-center font-medium transition-all focus-ring disabled:opacity-50 disabled:pointer-events-none",
          variants[variant],
          sizes[size],
          className
        )}
        style={{
          borderRadius: "var(--radius-md)",
          ...variantStyles[variant],
          ...style,
        }}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";
