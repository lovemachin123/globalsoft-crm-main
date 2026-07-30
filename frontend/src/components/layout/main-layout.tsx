"use client";
import { useState } from "react";
import { Sidebar } from "./sidebar";
import { Header } from "./header";
import { MobileDrawer, BottomNav } from "./mobile-nav";
import { ReactNode } from "react";

export function MainLayout({ children }: { children: ReactNode }) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <div className="flex min-h-screen" style={{ background: "var(--color-app-bg)" }}>
      {/* 데스크톱 사이드바 */}
      <div className="hidden lg:block">
        <Sidebar />
      </div>

      {/* 모바일 드로어 */}
      <MobileDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />

      <div className="flex-1 flex flex-col min-w-0">
        <Header onMenuClick={() => setDrawerOpen(true)} />
        <main className="flex-1 p-3 sm:p-5 lg:p-7 pb-20 lg:pb-7">{children}</main>
      </div>

      {/* 모바일 하단 네비게이션 */}
      <BottomNav onMenuClick={() => setDrawerOpen(true)} />
    </div>
  );
}
