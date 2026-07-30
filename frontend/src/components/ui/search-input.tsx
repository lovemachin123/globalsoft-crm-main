"use client";
import { useState, useEffect } from "react";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useDebounce } from "@/hooks/use-debounce";

interface SearchInputProps {
  value?: string;
  onSearch: (value: string) => void;
  placeholder?: string;
  className?: string;
  delay?: number;
}

export function SearchInput({ value: initialValue = "", onSearch, placeholder = "검색...", className, delay = 300 }: SearchInputProps) {
  const [value, setValue] = useState(initialValue);
  const debounced = useDebounce(value, delay);

  useEffect(() => { onSearch(debounced); }, [debounced]);

  return (
    <div className={cn("relative", className)}>
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: "var(--color-icon-muted)" }} />
      <input
        type="text"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        className="w-full h-9 pl-9 pr-8 text-[13px] focus-ring transition-colors"
        style={{
          borderRadius: "var(--radius-md)",
          border: "1px solid var(--color-border-base)",
          background: "var(--color-surface)",
          color: "var(--color-text-primary)",
        }}
      />
      {value && (
        <button onClick={() => setValue("")} className="absolute right-2 top-1/2 -translate-y-1/2 transition-colors" style={{ color: "var(--color-icon-muted)" }}>
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}
