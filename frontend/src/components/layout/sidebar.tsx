"use client";
import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { api } from "@/lib/api";
import { getUser } from "@/lib/auth";
import {
  LayoutDashboard, Users, Key, Target, Headphones, Building2,
  Brain, BarChart3, Settings, ChevronLeft, ChevronRight, ChevronDown,
  Radar, UserPlus, Monitor, StickyNote, Sparkles, GitBranch, MessageSquare,
  FolderPlus, Star, Zap, Shield, Heart, Mail,
  Building, DollarSign, Package, ShoppingCart,
} from "lucide-react";

const iconMap: Record<string, any> = {
  LayoutDashboard, Users, Key, Target, Headphones, Building2,
  Brain, BarChart3, Settings, Radar, UserPlus, Monitor,
  StickyNote, Sparkles, GitBranch, MessageSquare,
  FolderPlus, Star, Zap, Shield, Heart, Mail,
  Building, DollarSign, Package, ShoppingCart,
};

interface NavItem {
  label: string;
  href: string;
  icon: any;
  children?: { label: string; href: string; icon: any }[];
}

const defaultNavItems: NavItem[] = [
  { label: "대시보드", href: "/", icon: LayoutDashboard },
  { label: "경영진", href: "/executive", icon: Monitor },
  {
    label: "GS 브레인", href: "/gs-brain", icon: Sparkles,
    children: [
      { label: "Chat-글로벌소프트", href: "/gs-brain", icon: MessageSquare },
      { label: "GS_LLM", href: "/gs-llm", icon: Monitor },
    ],
  },
  { label: "시장 인텔리전스", href: "/market", icon: Radar },
  { label: "잠재고객 발굴", href: "/prospects", icon: UserPlus },
  { label: "고객 관리", href: "/customers", icon: Users },
  { label: "라이선스", href: "/licenses", icon: Key },
  { label: "영업기회", href: "/opportunities", icon: Target },
  { label: "기술지원", href: "/tickets", icon: Headphones },
  { label: "벤더/제품", href: "/vendors", icon: Building2 },
  { label: "AI 어시스턴트", href: "/ai", icon: Brain },
  { label: "메모", href: "/memos", icon: StickyNote },
  { label: "쿼리 빌더", href: "/query-builder", icon: GitBranch },
  { label: "리포트", href: "/reports", icon: BarChart3 },
  { label: "관리자", href: "/admin", icon: Settings },
];

function configToNavItems(config: any[]): NavItem[] {
  return config.map((item: any) => ({
    label: item.label,
    href: item.href,
    icon: iconMap[item.icon] || LayoutDashboard,
    children: item.children?.map((child: any) => ({
      label: child.label,
      href: child.href,
      icon: iconMap[child.icon] || LayoutDashboard,
    })),
  }));
}

export function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const [expandedItems, setExpandedItems] = useState<Record<string, boolean>>({});
  const [navItems, setNavItems] = useState<NavItem[]>(defaultNavItems);
  const pathname = usePathname();

  useEffect(() => {
    const currentUser = getUser();
    const userRole = currentUser?.role || "user";

    const filterByPermissions = (items: NavItem[]): NavItem[] => {
      if (userRole === "admin") return items;
      if (currentUser?.allowed_menus) {
        try {
          const allowed: string[] = JSON.parse(currentUser.allowed_menus);
          return items.filter(item => allowed.includes(item.href));
        } catch { /* fall through */ }
      }
      const ADMIN_ONLY = ["/admin"];
      const USER_DEFAULT = ["/tickets", "/memos"];
      let filtered = items.filter(item => !ADMIN_ONLY.includes(item.href));
      if (userRole === "user") {
        filtered = filtered.filter(item => USER_DEFAULT.includes(item.href));
      }
      return filtered;
    };

    api.get("/api/admin/sidebar-config").then((data: any) => {
      if (data && Array.isArray(data) && data.length > 0) {
        setNavItems(filterByPermissions(configToNavItems(data)));
      } else {
        setNavItems(filterByPermissions(defaultNavItems));
      }
    }).catch(() => {
      setNavItems(filterByPermissions(defaultNavItems));
    });
  }, []);

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    if (href.includes("?")) return false;
    return pathname.startsWith(href);
  };

  const isChildActive = (href: string) => {
    if (href.includes("?tab=")) {
      const [path, query] = href.split("?");
      const tab = new URLSearchParams(query).get("tab");
      return pathname === path && typeof window !== "undefined" && new URLSearchParams(window.location.search).get("tab") === tab;
    }
    return pathname === href;
  };

  const toggleExpand = (href: string) => {
    setExpandedItems(prev => ({ ...prev, [href]: !prev[href] }));
  };

  const renderNavItem = (item: NavItem) => {
    const hasChildren = item.children && item.children.length > 0;
    const active = isActive(item.href);
    const expanded = expandedItems[item.href];

    if (hasChildren && !collapsed) {
      return (
        <div key={item.href}>
          <button
            onClick={() => toggleExpand(item.href)}
            className={cn(
              "w-full group relative flex items-center gap-2.5 px-2.5 py-[7px] text-[13px] font-medium transition-all duration-200"
            )}
            style={{
              borderRadius: "var(--radius-md)",
              color: active ? "var(--color-sidebar-text-active)" : "var(--color-sidebar-text)",
              background: active ? "var(--color-sidebar-active)" : "transparent",
            }}
            onMouseEnter={(e) => {
              if (!active) e.currentTarget.style.background = "var(--color-sidebar-hover)";
            }}
            onMouseLeave={(e) => {
              if (!active) e.currentTarget.style.background = "transparent";
            }}
          >
            {active && (
              <div
                className="absolute left-0 top-1/2 -translate-y-1/2 w-[2px] h-4 rounded-r-full"
                style={{ background: "var(--color-sidebar-accent)" }}
              />
            )}
            <item.icon
              className="w-[16px] h-[16px] flex-shrink-0"
              style={{ color: active ? "var(--color-sidebar-accent)" : "var(--color-sidebar-text)" }}
            />
            <span className="truncate flex-1 text-left">{item.label}</span>
            <ChevronRight
              className={cn("w-4 h-4 flex-shrink-0 transition-transform duration-200", expanded && "rotate-90")}
              style={{ color: "var(--color-sidebar-accent)" }}
            />
          </button>
          {expanded && (
            <div className="ml-4 mt-0.5 border-l border-white/10 pl-0">
              {item.children!.map((child) => {
                const childActive = isChildActive(child.href);
                return (
                  <Link
                    key={child.href}
                    href={child.href}
                    className="group relative flex items-center gap-2 pl-3 pr-2.5 py-[6px] text-[12px] font-medium transition-all duration-200"
                    style={{
                      borderRadius: "var(--radius-md)",
                      color: childActive ? "var(--color-sidebar-text-active)" : "var(--color-sidebar-text)",
                      background: childActive ? "var(--color-sidebar-active)" : "transparent",
                    }}
                    onMouseEnter={(e) => {
                      if (!childActive) e.currentTarget.style.background = "var(--color-sidebar-hover)";
                    }}
                    onMouseLeave={(e) => {
                      if (!childActive) e.currentTarget.style.background = "transparent";
                    }}
                  >
                    <child.icon
                      className="w-[14px] h-[14px] flex-shrink-0"
                      style={{ color: childActive ? "var(--color-sidebar-accent)" : "var(--color-sidebar-text)" }}
                    />
                    <span className="truncate">{child.label}</span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      );
    }

    return (
      <Link
        key={item.href}
        href={item.href}
        className={cn(
          "group relative flex items-center gap-2.5 px-2.5 py-[7px] text-[13px] font-medium transition-all duration-200",
          collapsed && "justify-center px-0"
        )}
        style={{
          borderRadius: "var(--radius-md)",
          color: active ? "var(--color-sidebar-text-active)" : "var(--color-sidebar-text)",
          background: active ? "var(--color-sidebar-active)" : "transparent",
        }}
        onMouseEnter={(e) => {
          if (!active) e.currentTarget.style.background = "var(--color-sidebar-hover)";
        }}
        onMouseLeave={(e) => {
          if (!active) e.currentTarget.style.background = "transparent";
        }}
      >
        {active && (
          <div
            className="absolute left-0 top-1/2 -translate-y-1/2 w-[2px] h-4 rounded-r-full"
            style={{ background: "var(--color-sidebar-accent)" }}
          />
        )}
        <item.icon
          className="w-[16px] h-[16px] flex-shrink-0"
          style={{ color: active ? "var(--color-sidebar-accent)" : "var(--color-sidebar-text)" }}
        />
        {!collapsed && <span className="truncate">{item.label}</span>}
      </Link>
    );
  };

  return (
    <aside
      className={cn(
        "h-screen sticky top-0 flex flex-col text-white transition-all duration-300",
        collapsed ? "w-[60px]" : "w-[220px]"
      )}
      style={{
        background: "var(--color-sidebar-bg)",
        borderRight: "1px solid var(--color-sidebar-border)",
      }}
    >
      {/* Logo */}
      <div className="flex items-center justify-center h-[3.25rem]" style={{ borderBottom: "1px solid var(--color-sidebar-border)" }}>
        <button
          onClick={() => {
            document.cookie.split(';').forEach(c => {
              document.cookie = c.trim().split('=')[0] + '=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/';
            });
            if (typeof caches !== 'undefined') caches.keys().then(k => k.forEach(n => caches.delete(n)));
            localStorage.clear();
            sessionStorage.clear();
            window.location.href = '/?t=' + Date.now();
          }}
          className="cursor-pointer flex items-center justify-center"
          title="캐시 초기화 및 새로고침"
        >
          <img
            src="/images/globalsoft-crm-logo-white.png"
            alt="GlobalSoft CRM"
            className={cn("w-auto opacity-90", collapsed ? "h-4" : "h-6")}
          />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 py-3 px-2.5 overflow-y-auto scrollbar-thin">
        <div className="space-y-[3px]">
          {navItems.map(renderNavItem)}
        </div>
      </nav>

      {/* Collapse */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="flex items-center justify-center h-10 transition-all"
        style={{
          borderTop: "1px solid var(--color-sidebar-border)",
          color: "var(--color-sidebar-text)",
        }}
        onMouseEnter={(e) => { e.currentTarget.style.background = "var(--color-sidebar-hover)"; }}
        onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
      >
        {collapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
      </button>
    </aside>
  );
}
