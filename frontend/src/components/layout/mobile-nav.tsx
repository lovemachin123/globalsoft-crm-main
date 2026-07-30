"use client";
import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { api } from "@/lib/api";
import { getUser } from "@/lib/auth";
import {
  LayoutDashboard, Users, Key, Target, Headphones, Building2,
  Brain, BarChart3, Settings, ChevronRight, X, Menu,
  Radar, UserPlus, Monitor, StickyNote, Sparkles, GitBranch, MessageSquare,
  FolderPlus, Star, Zap, Shield, Heart, Mail, Home,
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
  { label: "GS 브레인", href: "/gs-brain", icon: Sparkles, children: [
    { label: "Chat-글로벌소프트", href: "/gs-brain", icon: MessageSquare },
    { label: "GS_LLM", href: "/gs-llm", icon: Monitor },
  ]},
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
      label: child.label, href: child.href,
      icon: iconMap[child.icon] || LayoutDashboard,
    })),
  }));
}

// 모바일 드로어 사이드바
export function MobileDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [navItems, setNavItems] = useState<NavItem[]>(defaultNavItems);
  const [expandedItems, setExpandedItems] = useState<Record<string, boolean>>({});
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
      if (data && Array.isArray(data) && data.length > 0) setNavItems(filterByPermissions(configToNavItems(data)));
      else setNavItems(filterByPermissions(defaultNavItems));
    }).catch(() => setNavItems(filterByPermissions(defaultNavItems)));
  }, []);

  useEffect(() => { if (open) document.body.style.overflow = "hidden"; else document.body.style.overflow = ""; return () => { document.body.style.overflow = ""; }; }, [open]);

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    if (href.includes("?")) return false;
    return pathname.startsWith(href);
  };

  return (
    <>
      {/* 오버레이 */}
      <div
        className={cn(
          "fixed inset-0 z-50 transition-opacity duration-300",
          open ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        )}
        style={{ background: "rgba(0,0,0,0.5)", backdropFilter: "blur(2px)" }}
        onClick={onClose}
      />

      {/* 드로어 */}
      <aside
        className={cn(
          "fixed top-0 left-0 z-50 h-full w-[280px] flex flex-col transition-transform duration-300 ease-out shadow-2xl",
          open ? "translate-x-0" : "-translate-x-full"
        )}
        style={{ background: "var(--color-sidebar-bg)" }}
      >
        {/* 헤더 */}
        <div className="flex items-center justify-between h-14 px-4" style={{ borderBottom: "1px solid var(--color-sidebar-border)" }}>
          <img src="/images/globalsoft-crm-logo-white.png" alt="GlobalSoft CRM" className="h-6 w-auto opacity-90" />
          <button onClick={onClose} className="p-1.5 rounded-lg transition-colors" style={{ color: "var(--color-sidebar-text)" }}
            onMouseEnter={(e) => { e.currentTarget.style.background = "var(--color-sidebar-hover)"; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}>
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 네비게이션 */}
        <nav className="flex-1 py-3 px-3 overflow-y-auto overscroll-contain">
          <div className="space-y-0.5">
            {navItems.map((item) => {
              const active = isActive(item.href);
              const hasChildren = item.children && item.children.length > 0;
              const expanded = expandedItems[item.href];

              return (
                <div key={item.href}>
                  {hasChildren ? (
                    <button
                      onClick={() => setExpandedItems(prev => ({ ...prev, [item.href]: !prev[item.href] }))}
                      className="w-full flex items-center gap-3 px-3 py-2.5 text-[14px] font-medium rounded-lg transition-all active:scale-[0.98]"
                      style={{
                        color: active ? "var(--color-sidebar-text-active)" : "var(--color-sidebar-text)",
                        background: active ? "var(--color-sidebar-active)" : "transparent",
                      }}
                    >
                      <item.icon className="w-5 h-5 flex-shrink-0" style={{ color: active ? "var(--color-sidebar-accent)" : "var(--color-sidebar-text)" }} />
                      <span className="flex-1 text-left">{item.label}</span>
                      <ChevronRight className={cn("w-4 h-4 transition-transform duration-200", expanded && "rotate-90")} />
                    </button>
                  ) : (
                    <Link
                      href={item.href}
                      onClick={onClose}
                      className="flex items-center gap-3 px-3 py-2.5 text-[14px] font-medium rounded-lg transition-all active:scale-[0.98]"
                      style={{
                        color: active ? "var(--color-sidebar-text-active)" : "var(--color-sidebar-text)",
                        background: active ? "var(--color-sidebar-active)" : "transparent",
                      }}
                    >
                      <item.icon className="w-5 h-5 flex-shrink-0" style={{ color: active ? "var(--color-sidebar-accent)" : "var(--color-sidebar-text)" }} />
                      <span>{item.label}</span>
                    </Link>
                  )}
                  {hasChildren && expanded && (
                    <div className="ml-5 mt-1 mb-1 pl-3 border-l border-white/10 space-y-0.5">
                      {item.children!.map((child) => (
                        <Link key={child.href} href={child.href} onClick={onClose}
                          className="flex items-center gap-2.5 px-3 py-2 text-[13px] font-medium rounded-lg transition-all active:scale-[0.98]"
                          style={{ color: "var(--color-sidebar-text)" }}>
                          <child.icon className="w-4 h-4 flex-shrink-0" />
                          <span>{child.label}</span>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </nav>
      </aside>
    </>
  );
}

// 하단 네비게이션 바
const bottomNavItems = [
  { label: "홈", href: "/", icon: Home },
  { label: "고객", href: "/customers", icon: Users },
  { label: "영업", href: "/opportunities", icon: Target },
  { label: "기술지원", href: "/tickets", icon: Headphones },
  { label: "더보기", href: "#menu", icon: Menu },
];

export function BottomNav({ onMenuClick }: { onMenuClick: () => void }) {
  const pathname = usePathname();
  const [visibleItems, setVisibleItems] = useState(bottomNavItems);

  useEffect(() => {
    const btmUser = getUser();
    const btmRole = btmUser?.role || "user";
    if (btmRole === "admin") { setVisibleItems(bottomNavItems); return; }
    if (btmUser?.allowed_menus) {
      try {
        const allowed: string[] = JSON.parse(btmUser.allowed_menus);
        setVisibleItems(bottomNavItems.filter(item => allowed.includes(item.href) || item.href === "#menu"));
        return;
      } catch {}
    }
    if (btmRole === "manager") { setVisibleItems(bottomNavItems.filter(item => item.href !== "/admin")); return; }
    setVisibleItems(bottomNavItems.filter(item => ["/tickets", "#menu"].includes(item.href)));
  }, []);

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-40 lg:hidden flex items-center justify-around safe-bottom"
      style={{
        background: "var(--color-surface)",
        borderTop: "1px solid var(--color-border-base)",
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
      }}
    >
      {visibleItems.map((item) => {
        const isMenu = item.href === "#menu";
        const active = !isMenu && (item.href === "/" ? pathname === "/" : pathname.startsWith(item.href));

        return isMenu ? (
          <button
            key="menu"
            onClick={onMenuClick}
            className="flex flex-col items-center gap-0.5 py-2 px-3 min-w-[64px] transition-colors"
            style={{ color: "var(--color-text-muted)" }}
          >
            <Menu className="w-5 h-5" />
            <span className="text-[10px] font-medium">{item.label}</span>
          </button>
        ) : (
          <Link
            key={item.href}
            href={item.href}
            className="flex flex-col items-center gap-0.5 py-2 px-3 min-w-[64px] transition-colors"
            style={{ color: active ? "var(--color-primary)" : "var(--color-text-muted)" }}
          >
            <item.icon className="w-5 h-5" />
            <span className="text-[10px] font-medium">{item.label}</span>
            {active && <div className="absolute bottom-0 w-8 h-0.5 rounded-full" style={{ background: "var(--color-primary)" }} />}
          </Link>
        );
      })}
    </nav>
  );
}

// 햄버거 메뉴 버튼 (헤더용)
export function MobileMenuButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="lg:hidden p-2 -ml-2 rounded-lg transition-colors"
      style={{ color: "var(--color-text-primary)" }}
    >
      <Menu className="w-5 h-5" />
    </button>
  );
}
