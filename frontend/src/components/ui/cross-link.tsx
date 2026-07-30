"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink, Building2, Briefcase, Star, Database, Search, ChevronRight, Link2 } from "lucide-react";
import { api } from "@/lib/api";

interface CrossLinkItem {
  type: string;
  label: string;
  href: string;
  icon?: string;
  external?: boolean;
}

const ICON_MAP: Record<string, typeof Building2> = {
  building: Building2,
  briefcase: Briefcase,
  star: Star,
  database: Database,
  search: Search,
};

let _crosslinkEnabled: boolean | null = null;
let _crosslinkPromise: Promise<boolean> | null = null;

export function useCrossLinkEnabled() {
  const [enabled, setEnabled] = useState(_crosslinkEnabled ?? true);
  useEffect(() => {
    if (_crosslinkEnabled !== null) { setEnabled(_crosslinkEnabled); return; }
    if (!_crosslinkPromise) {
      _crosslinkPromise = api.get("/api/admin/module-settings")
        .then((d: Record<string, boolean>) => {
          _crosslinkEnabled = d.crosslink !== false;
          return _crosslinkEnabled;
        })
        .catch(() => { _crosslinkEnabled = true; return true; });
    }
    _crosslinkPromise.then(setEnabled);
  }, []);
  return enabled;
}

export function resetCrossLinkCache() { _crosslinkEnabled = null; _crosslinkPromise = null; }

export function CrossLinkList({ links }: { links: CrossLinkItem[] }) {
  const enabled = useCrossLinkEnabled();
  if (!enabled || !links || links.length === 0) return null;

  return (
    <div className="space-y-1 mt-3 pt-3" style={{ borderTop: "1px solid var(--color-border-soft)" }}>
      <div className="flex items-center gap-1.5 mb-2">
        <Link2 className="w-3 h-3" style={{ color: "var(--color-text-muted)" }} />
        <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "var(--color-text-muted)" }}>관련 링크</span>
      </div>
      {links.map((link, i) => {
        const Icon = ICON_MAP[link.icon || ""] || ChevronRight;
        const sectionColor = link.type === "customer" ? "#3b82f6"
          : link.type === "external" ? "#10b981"
          : link.type === "pws" ? "#06b6d4"
          : "#6b7280";

        if (link.external) {
          return (
            <a
              key={i}
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[12px] transition-colors hover:opacity-80"
              style={{ background: sectionColor + "10", color: sectionColor }}
            >
              <Icon className="w-3.5 h-3.5 flex-shrink-0" />
              <span className="flex-1 min-w-0 truncate">{link.label}</span>
              <ExternalLink className="w-3 h-3 flex-shrink-0 opacity-50" />
            </a>
          );
        }

        return (
          <Link
            key={i}
            href={link.href}
            className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[12px] transition-colors hover:opacity-80"
            style={{ background: sectionColor + "10", color: sectionColor }}
          >
            <Icon className="w-3.5 h-3.5 flex-shrink-0" />
            <span className="flex-1 min-w-0 truncate">{link.label}</span>
            <ChevronRight className="w-3 h-3 flex-shrink-0 opacity-50" />
          </Link>
        );
      })}
    </div>
  );
}

export function InlineCrossLink({ href, children, external }: { href: string; children: React.ReactNode; external?: boolean }) {
  const enabled = useCrossLinkEnabled();
  if (!enabled) return <>{children}</>;

  if (external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer"
        className="inline-flex items-center gap-0.5 font-medium transition-colors"
        style={{ color: "var(--color-primary)", borderBottom: "1px dashed var(--color-primary)" }}>
        {children}
        <ExternalLink className="w-3 h-3 opacity-60" />
      </a>
    );
  }

  return (
    <Link href={href}
      className="inline-flex items-center gap-0.5 font-medium transition-colors"
      style={{ color: "var(--color-primary)", borderBottom: "1px dashed var(--color-primary)" }}>
      {children}
      <ChevronRight className="w-3 h-3 opacity-60" />
    </Link>
  );
}
