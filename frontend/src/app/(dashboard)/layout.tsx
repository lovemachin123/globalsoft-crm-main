"use client";
import dynamic from "next/dynamic";

const MainLayout = dynamic(() => import("@/components/layout/main-layout").then(m => m.MainLayout), {
  ssr: false,
});

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return <MainLayout>{children}</MainLayout>;
}
