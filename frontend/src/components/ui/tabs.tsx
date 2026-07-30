"use client";
import { cn } from "@/lib/utils";
import { useState, ReactNode, createContext, useContext } from "react";

interface TabsContextType { active: string; setActive: (v: string) => void; }
const TabsContext = createContext<TabsContextType>({ active: "", setActive: () => {} });

export function Tabs({ defaultValue, children, className }: { defaultValue: string; children: ReactNode; className?: string }) {
  const [active, setActive] = useState(defaultValue);
  return <TabsContext.Provider value={{ active, setActive }}><div className={className}>{children}</div></TabsContext.Provider>;
}

export function TabsList({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn("flex gap-0", className)}
      style={{ borderBottom: "1px solid var(--color-border-base)" }}
    >
      {children}
    </div>
  );
}

export function TabsTrigger({ value, children, className }: { value: string; children: ReactNode; className?: string }) {
  const { active, setActive } = useContext(TabsContext);
  const isActive = active === value;
  return (
    <button
      onClick={() => setActive(value)}
      className={cn("px-4 py-2.5 text-[13px] font-medium border-b-2 -mb-px transition-colors", className)}
      style={{
        borderColor: isActive ? "var(--color-primary)" : "transparent",
        color: isActive ? "var(--color-primary)" : "var(--color-text-tertiary)",
      }}
    >
      {children}
    </button>
  );
}

export function TabsContent({ value, children, className }: { value: string; children: ReactNode; className?: string }) {
  const { active } = useContext(TabsContext);
  if (active !== value) return null;
  return <div className={cn("py-4 animate-fade-in", className)}>{children}</div>;
}
