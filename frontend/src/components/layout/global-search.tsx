"use client";
import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Search, X, Building2, FileText, Handshake, HeadphonesIcon, Package, Users, Globe, Command } from "lucide-react";
import { api } from "@/lib/api";

interface SearchResult {
  entity_type: string;
  entity_id: number;
  title: string;
  subtitle: string;
  section: string;
  section_label: string;
  href: string;
  score: number;
}

const ENTITY_ICONS: Record<string, typeof Building2> = {
  customer: Building2,
  contact: Users,
  license: FileText,
  opportunity: Handshake,
  ticket: HeadphonesIcon,
  vendor: Package,
  product: Package,
  pws_account: Globe,
};

const SECTION_COLORS: Record<string, string> = {
  customers: "#3b82f6",
  licenses: "#8b5cf6",
  opportunities: "#f59e0b",
  tickets: "#ef4444",
  vendors: "#10b981",
  market: "#06b6d4",
};

export function GlobalSearch() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Keyboard shortcut: Ctrl+K or Cmd+K
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setOpen(true);
      }
      if (e.key === "Escape") {
        setOpen(false);
        setQuery("");
        setResults([]);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);

  const doSearch = useCallback(async (q: string) => {
    if (q.length < 1) { setResults([]); return; }
    setLoading(true);
    try {
      const data = await api.get("/api/search", { q });
      setResults(data as SearchResult[]);
      setSelected(0);
    } catch { setResults([]); }
    finally { setLoading(false); }
  }, []);

  const onInput = (val: string) => {
    setQuery(val);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => doSearch(val), 200);
  };

  const navigate = (r: SearchResult) => {
    setOpen(false);
    setQuery("");
    setResults([]);
    router.push(r.href);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setSelected(s => Math.min(s + 1, results.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setSelected(s => Math.max(s - 1, 0)); }
    else if (e.key === "Enter" && results[selected]) { navigate(results[selected]); }
  };

  // Group by section
  const grouped: Record<string, SearchResult[]> = {};
  results.forEach(r => {
    if (!grouped[r.section_label]) grouped[r.section_label] = [];
    grouped[r.section_label].push(r);
  });

  return (
    <>
      {/* Trigger button */}
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 px-3 py-1.5 rounded-lg transition-all"
        style={{
          background: "var(--color-surface-hover)",
          border: "1px solid var(--color-border-base)",
          minWidth: 220,
        }}
      >
        <Search className="w-3.5 h-3.5" style={{ color: "var(--color-text-muted)" }} />
        <span className="text-[12px]" style={{ color: "var(--color-text-muted)" }}>
          통합 검색...
        </span>
        <kbd className="ml-auto text-[10px] px-1.5 py-0.5 rounded font-mono"
          style={{ background: "var(--color-bg-secondary)", color: "var(--color-text-muted)", border: "1px solid var(--color-border-base)" }}>
          <Command className="w-2.5 h-2.5 inline -mt-0.5" />K
        </kbd>
      </button>

      {/* Modal overlay */}
      {open && (
        <div className="fixed inset-0 z-[9999] flex items-start justify-center pt-[15vh]"
          onClick={() => { setOpen(false); setQuery(""); setResults([]); }}>
          {/* Backdrop */}
          <div className="absolute inset-0" style={{ background: "rgba(0,0,0,0.5)", backdropFilter: "blur(4px)" }} />

          {/* Search panel */}
          <div
            className="relative w-full max-w-[600px] mx-4 rounded-2xl overflow-hidden"
            style={{
              background: "var(--color-surface)",
              border: "1px solid var(--color-border-base)",
              boxShadow: "0 25px 60px -12px rgba(0,0,0,0.4)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Input */}
            <div className="flex items-center gap-3 px-4 py-3" style={{ borderBottom: "1px solid var(--color-border-soft)" }}>
              <Search className="w-5 h-5 flex-shrink-0" style={{ color: "var(--color-primary)" }} />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => onInput(e.target.value)}
                onKeyDown={onKeyDown}
                placeholder="고객, 라이선스, 영업기회, 벤더, 제품 검색..."
                className="flex-1 bg-transparent outline-none text-[14px]"
                style={{ color: "var(--color-text-primary)" }}
              />
              {query && (
                <button onClick={() => { setQuery(""); setResults([]); inputRef.current?.focus(); }}>
                  <X className="w-4 h-4" style={{ color: "var(--color-text-muted)" }} />
                </button>
              )}
              <kbd className="text-[10px] px-1.5 py-0.5 rounded font-mono flex-shrink-0"
                style={{ background: "var(--color-bg-secondary)", color: "var(--color-text-muted)", border: "1px solid var(--color-border-base)" }}>
                ESC
              </kbd>
            </div>

            {/* Results */}
            <div className="max-h-[400px] overflow-y-auto">
              {loading && (
                <div className="flex items-center justify-center py-8">
                  <div className="w-5 h-5 border-2 border-t-transparent rounded-full animate-spin" style={{ borderColor: "var(--color-primary)", borderTopColor: "transparent" }} />
                </div>
              )}

              {!loading && query && results.length === 0 && (
                <div className="py-10 text-center">
                  <p className="text-[13px]" style={{ color: "var(--color-text-muted)" }}>검색 결과가 없습니다</p>
                </div>
              )}

              {!loading && Object.entries(grouped).map(([sectionLabel, items]) => {
                const sectionColor = SECTION_COLORS[items[0]?.section] || "#6b7280";
                return (
                  <div key={sectionLabel}>
                    <div className="px-4 py-2 sticky top-0" style={{ background: "var(--color-bg-secondary)" }}>
                      <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: sectionColor }}>
                        {sectionLabel}
                      </span>
                    </div>
                    {items.map((r) => {
                      const globalIdx = results.indexOf(r);
                      const Icon = ENTITY_ICONS[r.entity_type] || Building2;
                      const isSelected = globalIdx === selected;
                      return (
                        <button
                          key={`${r.entity_type}-${r.entity_id}`}
                          className="w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors"
                          style={{
                            background: isSelected ? "var(--color-primary-light)" : "transparent",
                          }}
                          onMouseEnter={() => setSelected(globalIdx)}
                          onClick={() => navigate(r)}
                        >
                          <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                            style={{ background: sectionColor + "18" }}>
                            <Icon className="w-4 h-4" style={{ color: sectionColor }} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-[13px] font-medium truncate" style={{ color: "var(--color-text-primary)" }}>
                              {highlightMatch(r.title, query)}
                            </p>
                            <p className="text-[11px] truncate" style={{ color: "var(--color-text-muted)" }}>
                              {r.subtitle}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            <span className="text-[10px] px-1.5 py-0.5 rounded-full"
                              style={{ background: sectionColor + "18", color: sectionColor }}>
                              {Math.round(r.score * 100)}%
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>

            {/* Footer hint */}
            {results.length > 0 && (
              <div className="px-4 py-2 flex items-center gap-4 text-[10px]"
                style={{ borderTop: "1px solid var(--color-border-soft)", color: "var(--color-text-muted)" }}>
                <span><kbd className="px-1 py-0.5 rounded font-mono" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border-base)" }}>Enter</kbd> 이동</span>
                <span><kbd className="px-1 py-0.5 rounded font-mono" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border-base)" }}>↑↓</kbd> 탐색</span>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

function highlightMatch(text: string, query: string): React.ReactNode {
  if (!query) return text;
  const idx = text.toLowerCase().indexOf(query.toLowerCase());
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <span style={{ color: "var(--color-primary)", fontWeight: 700 }}>{text.slice(idx, idx + query.length)}</span>
      {text.slice(idx + query.length)}
    </>
  );
}
