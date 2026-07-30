"use client";
import { useState, useRef, useEffect, useCallback } from "react";
import { api } from "@/lib/api";
import { toast } from "@/components/ui/toast";
import {
  Send, Brain, Loader2, Trash2, Monitor, Upload, X, FileText, ChevronLeft, ChevronRight,
} from "lucide-react";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

interface UploadedFile {
  id: string;
  name: string;
  size: number;
  status: "uploading" | "ready" | "error";
}

const LLM_HOST = typeof window !== "undefined" ? `http://${window.location.hostname}:3000` : "";

export default function GSBrainPage() {
  return <GSBrainContent />;
}

function GSBrainContent() {
  const [tab, setTab] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [ragOpen, setRagOpen] = useState(true);
  const [webuiToken, setWebuiToken] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const filesRef = useRef<UploadedFile[]>([]);

  useEffect(() => { filesRef.current = files; }, [files]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlTab = params.get("tab");
    const stored = sessionStorage.getItem("gs-brain-tab");
    if (urlTab) setTab(urlTab);
    else if (stored) { setTab(stored); sessionStorage.removeItem("gs-brain-tab"); }
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Open WebUI 토큰 획득
  useEffect(() => {
    const stored = sessionStorage.getItem("webui-token");
    if (stored) { setWebuiToken(stored); return; }
  }, []);

  // 페이지 이탈 시 업로드 파일 삭제
  useEffect(() => {
    const cleanup = () => {
      const token = sessionStorage.getItem("webui-token");
      if (!token) return;
      filesRef.current.forEach((f) => {
        if (f.status === "ready") {
          navigator.sendBeacon(
            `${LLM_HOST}/api/v1/files/${f.id}/delete-beacon`,
            ""
          );
          // fallback: fetch
          fetch(`${LLM_HOST}/api/v1/files/${f.id}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${token}` },
            keepalive: true,
          }).catch(() => {});
        }
      });
    };
    window.addEventListener("beforeunload", cleanup);
    return () => {
      cleanup();
      window.removeEventListener("beforeunload", cleanup);
    };
  }, []);

  const loginWebUI = async () => {
    try {
      const res = await fetch(`${LLM_HOST}/api/v1/auths/signin`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "jwkim@globalsoft.co.kr", password: "qh4652tjr!" }),
      });
      const data = await res.json();
      if (data.token) {
        setWebuiToken(data.token);
        sessionStorage.setItem("webui-token", data.token);
        return data.token;
      }
    } catch { /* ignore */ }
    return null;
  };

  const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

  const uploadFile = async (file: File) => {
    if (file.size > MAX_FILE_SIZE) {
      toast.error(`${file.name}: 5MB 이하 파일만 업로드 가능합니다.`);
      return;
    }
    let token = webuiToken;
    if (!token) token = await loginWebUI();
    if (!token) { toast.error("LLM 서버 인증 실패"); return; }

    const tempFile: UploadedFile = {
      id: `temp-${Date.now()}`,
      name: file.name,
      size: file.size,
      status: "uploading",
    };
    setFiles((prev) => [...prev, tempFile]);

    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`${LLM_HOST}/api/v1/files/`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await res.json();
      if (data.id) {
        setFiles((prev) =>
          prev.map((f) => f.id === tempFile.id ? { ...f, id: data.id, status: "ready" } : f)
        );
        toast.success(`${file.name} 업로드 완료`);
      } else {
        setFiles((prev) => prev.map((f) => f.id === tempFile.id ? { ...f, status: "error" } : f));
        toast.error("업로드 실패");
      }
    } catch {
      setFiles((prev) => prev.map((f) => f.id === tempFile.id ? { ...f, status: "error" } : f));
      toast.error("업로드 실패");
    }
  };

  const deleteFile = async (fileId: string) => {
    const token = webuiToken || (await loginWebUI());
    if (!token) return;
    try {
      await fetch(`${LLM_HOST}/api/v1/files/${fileId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch { /* ignore */ }
    setFiles((prev) => prev.filter((f) => f.id !== fileId));
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files;
    if (!selected) return;
    Array.from(selected).forEach(uploadFile);
    e.target.value = "";
  };

  const sendMessage = useCallback(async () => {
    const text = input.trim();
    if (!text || chatLoading) return;

    // RAG 파일 컨텍스트 추가
    let enrichedText = text;
    const readyFiles = files.filter((f) => f.status === "ready");
    if (readyFiles.length > 0) {
      const fileRefs = readyFiles.map((f) => `#${f.name}`).join(" ");
      enrichedText = `${text}\n\n[참조 문서: ${fileRefs}]`;
    }

    const userMsg: ChatMessage = { role: "user", content: text };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInput("");
    setChatLoading(true);

    try {
      // RAG 파일이 있으면 파일 내용을 읽어서 컨텍스트에 포함
      let fileContext = "";
      if (readyFiles.length > 0) {
        const token = webuiToken || (await loginWebUI());
        if (token) {
          for (const f of readyFiles) {
            try {
              const res = await fetch(`${LLM_HOST}/api/v1/files/${f.id}/content`, {
                headers: { Authorization: `Bearer ${token}` },
              });
              const content = await res.text();
              if (content) {
                fileContext += `\n\n[문서: ${f.name}]\n${content.slice(0, 30000)}`;
              }
            } catch { /* ignore */ }
          }
        }
      }

      const chatMessages = newMessages.map((m) => ({
        role: m.role,
        content: m.role === "user" && m === userMsg && fileContext
          ? `${m.content}\n\n--- 업로드된 문서 내용 ---${fileContext}`
          : m.content,
      }));

      const res = await api.post<{ content: string; model: string }>("/api/ai/chat", {
        messages: chatMessages,
      });
      setMessages([...newMessages, { role: "assistant", content: res.content }]);
    } catch (e: any) {
      toast.error(e.message);
      setMessages([...newMessages, { role: "assistant", content: "오류가 발생했습니다. 다시 시도해주세요." }]);
    } finally {
      setChatLoading(false);
    }
  }, [input, messages, chatLoading, files, webuiToken]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes}B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`;
    return `${(bytes / 1024 / 1024).toFixed(1)}MB`;
  };

  if (tab === "gs-llm") {
    const llmUrl = typeof window !== "undefined" ? `http://${window.location.hostname}:3000` : "";
    return (
      <div className="-m-3 sm:-m-4 lg:-m-6 h-[calc(100vh-3rem)] flex flex-col">
        <div className="flex-1 overflow-hidden">
          <iframe src={llmUrl} className="w-full h-full border-0" title="GS_LLM" allow="clipboard-read; clipboard-write" />
        </div>
      </div>
    );
  }

  return (
    <div className="-m-3 sm:-m-5 lg:-m-7 h-[calc(100vh-3.25rem)] flex">
      {/* Main Chat */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {messages.length === 0 && (
            <div className="flex flex-col items-center justify-center h-full text-gray-400">
              <Brain className="w-12 h-12 mb-3 opacity-30" />
              <p className="text-base font-semibold">CRM 내부 데이터만 간단한 확인이 가능합니다.</p>
              <p className="text-xs mt-2 text-gray-400">현재 페이지를 벗어나면 절대로 다시 복구가 안됩니다. (참고 바랍니다)</p>
              {files.length > 0 && (
                <p className="text-xs mt-1 text-blue-500">{files.filter(f => f.status === "ready").length}개 문서가 참조됩니다.</p>
              )}
            </div>
          )}
          {messages.map((msg, i) => (
            <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[75%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.role === "user"
                    ? "bg-blue-600 text-white rounded-br-md"
                    : "bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-200 rounded-bl-md"
                }`}
              >
                {msg.content}
              </div>
            </div>
          ))}
          {chatLoading && (
            <div className="flex justify-start">
              <div className="bg-gray-100 dark:bg-gray-800 px-4 py-3 rounded-2xl rounded-bl-md">
                <div className="flex gap-1">
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                </div>
              </div>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        {/* Input */}
        <div className="px-4 pt-2 pb-6 flex-shrink-0">
          <div className="flex items-end gap-2 max-w-3xl mx-auto bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-600 shadow-lg px-3 py-2">
            {messages.length > 0 && (
              <button
                onClick={() => setMessages([])}
                className="p-2 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors flex-shrink-0 mb-0.5"
                title="대화 초기화"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={() => setRagOpen(!ragOpen)}
              className={`p-2 rounded-lg transition-colors flex-shrink-0 mb-0.5 ${
                files.length > 0 ? "text-blue-500 bg-blue-50 dark:bg-blue-900/20" : "text-gray-400 hover:text-gray-600 hover:bg-gray-100 dark:hover:bg-gray-800"
              }`}
              title="문서 RAG"
            >
              <FileText className="w-4 h-4" />
              {files.filter(f => f.status === "ready").length > 0 && (
                <span className="absolute -mt-6 ml-2 text-[10px] bg-blue-500 text-white rounded-full w-4 h-4 flex items-center justify-center">
                  {files.filter(f => f.status === "ready").length}
                </span>
              )}
            </button>
            <div className="flex-1 relative">
              <textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={files.length > 0 ? `${files.filter(f=>f.status==="ready").length}개 문서 참조 중 - 메시지를 입력하세요...` : "메시지를 입력하세요... (Shift+Enter: 줄바꿈)"}
                rows={1}
                className="w-full resize-none rounded-xl border-0 bg-transparent px-2 py-1.5 pr-10 text-sm focus:outline-none dark:text-white"
                style={{ maxHeight: "120px" }}
              />
              <button
                onClick={sendMessage}
                disabled={!input.trim() || chatLoading}
                className="absolute right-2 bottom-1.5 p-1.5 rounded-lg bg-blue-600 text-white disabled:opacity-30 disabled:cursor-not-allowed hover:bg-blue-700 transition-colors"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Right Sidebar - RAG */}
      {ragOpen && (
        <div
          className="w-[280px] flex-shrink-0 flex flex-col border-l border-gray-200 dark:border-gray-700"
          style={{ background: "var(--color-card-bg, #fff)" }}
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 dark:border-gray-700">
            <span className="text-sm font-semibold text-gray-700 dark:text-gray-200">RAG 문서</span>
            <button onClick={() => setRagOpen(false)} className="text-gray-400 hover:text-gray-600">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 flex flex-col justify-center">
            <div className="p-3">
              <input ref={fileInputRef} type="file" multiple accept=".pdf,.txt,.docx,.csv,.md,.json,.xlsx" className="hidden" onChange={handleFileSelect} />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border-2 border-dashed border-gray-300 dark:border-gray-600 text-sm text-gray-500 hover:border-blue-400 hover:text-blue-500 hover:bg-blue-50/50 dark:hover:bg-blue-900/10 transition-all"
              >
                <Upload className="w-4 h-4" />
                파일 업로드
              </button>
              <p className="text-[10px] text-gray-400 mt-1.5 text-center">PDF, TXT, DOCX, CSV, MD, JSON, XLSX (5MB)</p>
            </div>

            <div className="overflow-y-auto px-3 space-y-1.5 max-h-[300px]">
            {files.map((f) => (
              <div
                key={f.id}
                className="flex items-center gap-2 px-2.5 py-2 rounded-lg bg-gray-50 dark:bg-gray-800/50 group"
              >
                <FileText className={`w-4 h-4 flex-shrink-0 ${f.status === "ready" ? "text-blue-500" : f.status === "uploading" ? "text-yellow-500" : "text-red-400"}`} />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-gray-700 dark:text-gray-300 truncate">{f.name}</p>
                  <p className="text-[10px] text-gray-400">
                    {f.status === "uploading" ? "업로드 중..." : f.status === "error" ? "오류" : formatSize(f.size)}
                  </p>
                </div>
                <button
                  onClick={() => deleteFile(f.id)}
                  className="opacity-0 group-hover:opacity-100 text-gray-400 hover:text-red-500 transition-all"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          {files.length > 0 && (
            <div className="p-3 border-t border-gray-200 dark:border-gray-700">
              <p className="text-[10px] text-gray-400 text-center">
                페이지 이탈 시 모든 문서가 자동 삭제됩니다
              </p>
            </div>
          )}
          </div>
        </div>
      )}
    </div>
  );
}
