"use client";

import { useEffect, useState } from "react";

export default function GSLLMPage() {
  const [llmUrl, setLlmUrl] = useState("");

  useEffect(() => {
    const host = window.location.hostname;
    setLlmUrl(`http://${host}:3000`);
  }, []);

  return (
    <div className="-m-3 sm:-m-4 lg:-m-6 h-[calc(100vh-3rem)] flex flex-col">
      <div className="flex-1 overflow-hidden">
        {llmUrl && (
          <iframe
            src={llmUrl}
            className="w-full h-full border-0"
            title="GS_LLM"
            allow="clipboard-read; clipboard-write"
          />
        )}
      </div>
    </div>
  );
}
