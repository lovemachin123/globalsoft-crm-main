"use client";
import { usePathname, useRouter } from "next/navigation";
import { Bell, LogOut, User, Settings, ChevronRight, Palette } from "lucide-react";
import { GlobalSearch } from "./global-search";
import { MobileMenuButton } from "./mobile-nav";
import { Avatar } from "@/components/ui/avatar";
import { DropdownMenu, DropdownItem } from "@/components/ui/dropdown-menu";
import { getUser, logout } from "@/lib/auth";
import { useState, useEffect } from "react";

const breadcrumbMap: Record<string, string> = {
  "/": "대시보드",
  "/executive": "경영진",
  "/market": "시장 인텔리전스",
  "/prospects": "잠재고객 발굴",
  "/customers": "고객 관리",
  "/licenses": "라이선스",
  "/opportunities": "영업기회",
  "/tickets": "기술지원",
  "/vendors": "벤더/제품",
  "/ai": "AI 어시스턴트",
  "/memos": "메모",
  "/reports": "리포트",
  "/admin": "관리자",
};

export function Header({ onMenuClick }: { onMenuClick?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<{ name: string; email: string } | null>(null);
  useEffect(() => {
    setUser(getUser());
  }, []);

  const segments = pathname.split("/").filter(Boolean);
  const basePath = segments.length > 0 ? `/${segments[0]}` : "/";
  const breadcrumb = breadcrumbMap[basePath] || segments[0] || "대시보드";

  return (
    <header
      className="h-[3.25rem] flex items-center justify-between px-3 sm:px-5 lg:px-7 sticky top-0 z-30 glass"
      style={{
        background: "var(--color-header-bg)",
        borderBottom: "1px solid var(--color-header-border)",
      }}
    >
      <div className="flex items-center gap-1.5 text-[13px] min-w-0">
        {onMenuClick && <MobileMenuButton onClick={onMenuClick} />}
        <span className="hidden sm:inline" style={{ color: "var(--color-text-muted)" }}>GlobalSoft</span>
        <ChevronRight className="hidden sm:block w-3 h-3 flex-shrink-0" style={{ color: "var(--color-text-muted)" }} />
        <span className="font-medium truncate" style={{ color: "var(--color-text-primary)" }}>{breadcrumb}</span>
        {segments.length > 1 && (
          <>
            <ChevronRight className="w-3 h-3 flex-shrink-0 hidden sm:block" style={{ color: "var(--color-text-muted)" }} />
            <span className="hidden sm:inline truncate" style={{ color: "var(--color-text-tertiary)" }}>{segments.slice(1).join(" / ")}</span>
          </>
        )}
      </div>

      <div className="flex items-center gap-1.5 sm:gap-3">
        <div className="hidden sm:block">
          <GlobalSearch />
        </div>
        <button
          className="relative p-2 rounded-md transition-colors"
          style={{ color: "var(--color-icon-muted)" }}
          onMouseEnter={(e) => { e.currentTarget.style.background = "var(--color-surface-hover)"; }}
          onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
        >
          <Bell className="w-4 h-4" />
          <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full" style={{ background: "var(--color-accent)" }} />
        </button>

        <button
          onClick={() => router.push("/admin?tab=theme")}
          className="hidden sm:block p-2 rounded-md transition-colors"
          style={{ color: "var(--color-icon-muted)" }}
          onMouseEnter={(e) => { e.currentTarget.style.background = "var(--color-surface-hover)"; }}
          onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
          title="테마 설정"
        >
          <Palette className="w-4 h-4" />
        </button>

        <div className="w-px h-5 mx-0.5 hidden sm:block" style={{ background: "var(--color-border-base)" }} />

        <DropdownMenu
          trigger={
            <button
              className="flex items-center gap-2 py-1 px-1.5 sm:px-2 rounded-md transition-colors"
              onMouseEnter={(e) => { e.currentTarget.style.background = "var(--color-surface-hover)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
            >
              <Avatar name={user?.name || "사용자"} size="sm" />
              <div className="hidden md:flex flex-col items-start">
                <span className="text-[12px] font-medium leading-tight" style={{ color: "var(--color-text-primary)" }}>
                  {user?.name || "사용자"}
                </span>
                <span className="text-[10px] leading-tight" style={{ color: "var(--color-text-muted)" }}>
                  {user?.email || ""}
                </span>
              </div>
            </button>
          }
        >
          <DropdownItem onClick={() => router.push("/admin")}>
            <div className="flex items-center gap-2"><User className="w-3.5 h-3.5" /> 프로필</div>
          </DropdownItem>
          <DropdownItem onClick={() => router.push("/admin?tab=theme")}>
            <div className="flex items-center gap-2"><Palette className="w-3.5 h-3.5" /> 테마 설정</div>
          </DropdownItem>
          <DropdownItem onClick={() => router.push("/admin")}>
            <div className="flex items-center gap-2"><Settings className="w-3.5 h-3.5" /> 설정</div>
          </DropdownItem>
          <hr style={{ borderColor: "var(--color-border-soft)", margin: "4px 0" }} />
          <DropdownItem onClick={logout} style={{ color: "var(--color-error)" }}>
            <div className="flex items-center gap-2"><LogOut className="w-3.5 h-3.5" /> 로그아웃</div>
          </DropdownItem>
        </DropdownMenu>
      </div>
    </header>
  );
}
