"use client";

export default function GSLLMPage() {
  return (
    <div className="-m-3 sm:-m-4 lg:-m-6 h-[calc(100vh-3rem)] flex flex-col">
      <div className="flex-1 overflow-hidden">
        <iframe
          src="/gs-llm-proxy"
          className="w-full h-full border-0"
          title="GS_LLM"
          allow="clipboard-read; clipboard-write"
        />
      </div>
    </div>
  );
}
