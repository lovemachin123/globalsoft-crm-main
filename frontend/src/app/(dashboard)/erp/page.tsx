"use client";
import { useState } from "react";

const ERP_URL = "/gs-erp-proxy/";

export default function ErpPage() {
  const [loading, setLoading] = useState(true);

  return (
    <div className="h-[calc(100vh-64px)] flex flex-col">
      <div className="flex items-center justify-between px-4 py-2" style={{ borderBottom: "1px solid var(--color-border)" }}>
        <h2 className="text-lg font-bold" style={{ color: "var(--color-text-primary)" }}>GlobalSoft ERP</h2>
        <a
          href={ERP_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs px-3 py-1.5 rounded-lg transition-colors hover:opacity-80"
          style={{ background: "var(--color-primary-light)", color: "var(--color-primary)" }}
        >
          새 탭에서 열기
        </a>
      </div>
      {loading && (
        <div className="flex items-center justify-center py-12" style={{ color: "var(--color-text-muted)" }}>
          <div className="animate-spin w-6 h-6 border-2 border-current border-t-transparent rounded-full mr-3" />
          ERP 로딩 중...
        </div>
      )}
      <iframe
        src={ERP_URL}
        className="flex-1 w-full border-0"
        style={{ display: loading ? "none" : "block" }}
        onLoad={() => setLoading(false)}
        allow="clipboard-read; clipboard-write"
      />
    </div>
  );
}
