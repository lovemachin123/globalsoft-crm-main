"use client";

import { useEffect, useRef } from "react";

interface ActivityTrackerOptions {
  page: string;
  feature?: string;
}

export function useActivityTracker({ page, feature }: ActivityTrackerOptions) {
  const sessionStartTime = useRef<number>(Date.now());
  const lastActivityTime = useRef<number>(Date.now());

  useEffect(() => {
    // 페이지 방문 기록
    const trackPageVisit = async () => {
      try {
        const userAgent = navigator.userAgent;
        const screenResolution = `${window.innerWidth}x${window.innerHeight}`;

        await fetch("/api/admin/logs/track", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "PAGE_VISIT",
            page,
            details: {
              user_agent: userAgent,
              screen_resolution: screenResolution,
              language: navigator.language,
            },
          }),
        }).catch(() => {});
      } catch {
        // 실패 무시
      }
    };

    trackPageVisit();

    // 페이지 언로드 시 세션 종료 기록
    const handleUnload = async () => {
      const sessionDuration = Math.round((Date.now() - sessionStartTime.current) / 1000);
      try {
        await fetch("/api/admin/logs/track", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "SESSION_END",
            page,
            details: {
              duration_sec: sessionDuration,
            },
          }),
        }).catch(() => {});
      } catch {
        // 실패 무시
      }
    };

    window.addEventListener("beforeunload", handleUnload);
    return () => {
      window.removeEventListener("beforeunload", handleUnload);
    };
  }, [page]);

  // 클릭 추적 함수
  const trackClick = (element: string) => {
    lastActivityTime.current = Date.now();
    fetch("/api/admin/logs/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "CLICK",
        page,
        details: {
          element,
          feature,
        },
      }),
    }).catch(() => {});
  };

  return { trackClick };
}
