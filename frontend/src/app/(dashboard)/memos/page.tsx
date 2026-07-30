"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { api } from "@/lib/api";
import { getToken } from "@/lib/auth";
import { toast } from "@/components/ui/toast";
import { Plus, Archive, ArchiveRestore, Trash2, Palette, GripVertical } from "lucide-react";

// ── Types ──

interface MemoData {
  id: number;
  board_id: string;
  content: string;
  pos_x: number;
  pos_y: number;
  width: number;
  height: number;
  z_index: number;
  color: string;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

const COLORS = [
  { id: "yellow", bg: "#FEF9C3", border: "#FDE047", header: "#FACC15" },
  { id: "blue",   bg: "#DBEAFE", border: "#93C5FD", header: "#60A5FA" },
  { id: "green",  bg: "#DCFCE7", border: "#86EFAC", header: "#4ADE80" },
  { id: "pink",   bg: "#FCE7F3", border: "#F9A8D4", header: "#F472B6" },
  { id: "purple", bg: "#EDE9FE", border: "#C4B5FD", header: "#A78BFA" },
  { id: "orange", bg: "#FFF7ED", border: "#FDBA74", header: "#FB923C" },
  { id: "white",  bg: "#FFFFFF", border: "#E2E8F0", header: "#CBD5E1" },
];

function getColorSet(colorId: string) {
  return COLORS.find((c) => c.id === colorId) || COLORS[0];
}

// ── Main Page ──

export default function MemosPage() {
  const [memos, setMemos] = useState<MemoData[]>([]);
  const [showArchived, setShowArchived] = useState(false);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [colorPickerId, setColorPickerId] = useState<number | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const maxZRef = useRef(1);
  // Track which memo is being edited to skip WS overwrites
  const editingIdRef = useRef<number | null>(null);

  useEffect(() => { editingIdRef.current = editingId; }, [editingId]);

  // ── Load memos ──
  const loadMemos = useCallback(async () => {
    try {
      const data = await api.get<MemoData[]>("/api/memos", { board_id: "default", include_archived: showArchived });
      setMemos(data);
      const maxZ = data.reduce((m: number, n: MemoData) => Math.max(m, n.z_index), 0);
      maxZRef.current = maxZ;
    } catch {
      toast.error("메모를 불러올 수 없습니다");
    } finally {
      setLoading(false);
    }
  }, [showArchived]);

  useEffect(() => { loadMemos(); }, [loadMemos]);

  // ── WebSocket ──
  useEffect(() => {
    const token = getToken();
    if (!token) return;

    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${proto}//${window.location.host}/api/memos/ws/default?token=${token}`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === "memo_created") {
          setMemos((prev) => {
            if (prev.some((m) => m.id === msg.memo.id)) return prev;
            return [...prev, msg.memo];
          });
          maxZRef.current = Math.max(maxZRef.current, msg.memo.z_index);
        } else if (msg.type === "memo_updated") {
          // IMPORTANT: Skip overwriting the memo currently being edited locally
          const currentlyEditing = editingIdRef.current;
          setMemos((prev) =>
            prev.map((m) => {
              if (m.id !== msg.memo.id) return m;
              if (m.id === currentlyEditing) {
                // Only update non-content fields while editing
                return { ...m, pos_x: msg.memo.pos_x, pos_y: msg.memo.pos_y, width: msg.memo.width, height: msg.memo.height, z_index: msg.memo.z_index, color: msg.memo.color, is_archived: msg.memo.is_archived, updated_at: msg.memo.updated_at };
              }
              return msg.memo;
            })
          );
        } else if (msg.type === "memo_deleted") {
          setMemos((prev) => prev.filter((m) => m.id !== msg.memo_id));
        } else if (msg.type === "memo_move" || msg.type === "memo_resize") {
          setMemos((prev) =>
            prev.map((m) => (m.id === msg.id ? { ...m, ...msg.data } : m))
          );
        }
      } catch {}
    };

    ws.onclose = () => {
      setTimeout(() => {
        if (wsRef.current === ws) wsRef.current = null;
      }, 3000);
    };

    return () => { ws.close(); };
  }, []);

  // ── Create memo ──
  const createMemo = async () => {
    const board = boardRef.current;
    const scrollX = board?.scrollLeft || 0;
    const scrollY = board?.scrollTop || 0;
    const cx = scrollX + (board?.clientWidth || 800) / 2 - 120 + Math.random() * 80 - 40;
    const cy = scrollY + (board?.clientHeight || 600) / 2 - 100 + Math.random() * 60 - 30;
    const colorIdx = Math.floor(Math.random() * (COLORS.length - 1));
    try {
      await api.post("/api/memos?board_id=default", {
        content: "",
        pos_x: Math.max(20, cx),
        pos_y: Math.max(20, cy),
        width: 240,
        height: 200,
        color: COLORS[colorIdx].id,
      });
    } catch (e: any) {
      toast.error(e?.message || "메모 생성 실패");
    }
  };

  // ── Update memo on server (no local state update — caller handles that) ──
  const saveMemo = async (id: number, data: Partial<MemoData>) => {
    try {
      await api.patch(`/api/memos/${id}`, data);
    } catch {}
  };

  // ── Delete memo ──
  const deleteMemo = async (id: number) => {
    try {
      await api.delete(`/api/memos/${id}`);
    } catch {}
  };

  // ── Bring to front ──
  const bringToFront = (id: number) => {
    maxZRef.current += 1;
    const newZ = maxZRef.current;
    setMemos((prev) => prev.map((m) => (m.id === id ? { ...m, z_index: newZ } : m)));
    saveMemo(id, { z_index: newZ });
  };

  // ── WS broadcast helper ──
  const wsBroadcast = (type: string, id: number, data: Record<string, number>) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type, id, data }));
    }
  };

  const activeMemos = memos.filter((m) => showArchived || !m.is_archived);

  return (
    <div className="h-[calc(100vh-48px)] flex flex-col page-enter -m-3 sm:-m-5 lg:-m-7">
      {/* Toolbar */}
      <div
        className="flex items-center justify-between px-5 py-2.5 flex-shrink-0"
        style={{ borderBottom: "1px solid var(--color-border-soft)", background: "var(--color-surface)" }}
      >
        <div className="flex items-center gap-3">
          <h2 className="text-[15px] font-semibold" style={{ color: "var(--color-text-primary)" }}>메모 보드</h2>
          <span className="text-[11px] px-2 py-0.5 rounded-full" style={{ background: "var(--color-primary-light)", color: "var(--color-primary)" }}>
            {activeMemos.length}개
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowArchived(!showArchived)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium rounded-md transition-colors"
            style={{
              color: showArchived ? "var(--color-primary)" : "var(--color-text-tertiary)",
              background: showArchived ? "var(--color-primary-light)" : "transparent",
              border: "1px solid var(--color-border-base)",
            }}
          >
            <ArchiveRestore className="w-3.5 h-3.5" />
            보관함
          </button>
          <button
            onClick={createMemo}
            className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium rounded-md text-white transition-colors"
            style={{ background: "var(--color-primary)" }}
          >
            <Plus className="w-3.5 h-3.5" />
            새 메모
          </button>
        </div>
      </div>

      {/* Privacy notice */}
      <div className="px-5 py-1.5 text-[11px] flex-shrink-0" style={{ color: "var(--color-text-muted)", background: "var(--color-surface-nested)", borderBottom: "1px solid var(--color-border-soft)" }}>
        모든 메모는 익명으로 공유됩니다. 작성자 정보는 다른 사용자에게 표시되지 않습니다.
      </div>

      {/* Board canvas */}
      <div
        ref={boardRef}
        className="flex-1 overflow-auto relative"
        style={{ background: "var(--color-app-bg)" }}
        onClick={(e) => {
          if (e.target === e.currentTarget || (e.target as HTMLElement).dataset.board) {
            setSelectedId(null);
            setEditingId(null);
            setColorPickerId(null);
          }
        }}
      >
        {/* Grid pattern */}
        <div
          className="absolute inset-0 pointer-events-none"
          data-board="true"
          style={{
            backgroundImage: "radial-gradient(circle, var(--color-border-soft) 1px, transparent 1px)",
            backgroundSize: "24px 24px",
            minWidth: "3000px",
            minHeight: "2000px",
          }}
        />

        {/* Empty state */}
        {!loading && activeMemos.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="text-center">
              <div className="w-16 h-16 mx-auto mb-4 rounded-2xl flex items-center justify-center" style={{ background: "var(--color-primary-light)" }}>
                <Plus className="w-7 h-7" style={{ color: "var(--color-primary)" }} />
              </div>
              <p className="text-[15px] font-medium" style={{ color: "var(--color-text-secondary)" }}>
                {showArchived ? "보관된 메모가 없습니다" : "아직 메모가 없습니다"}
              </p>
              <p className="text-[12px] mt-1" style={{ color: "var(--color-text-muted)" }}>
                상단의 &ldquo;새 메모&rdquo; 버튼을 눌러 시작하세요
              </p>
            </div>
          </div>
        )}

        {/* Memo cards */}
        <div className="relative" style={{ minWidth: "3000px", minHeight: "2000px" }}>
          {activeMemos.map((memo) => (
            <StickyNote
              key={memo.id}
              memo={memo}
              isSelected={selectedId === memo.id}
              isEditing={editingId === memo.id}
              showColorPicker={colorPickerId === memo.id}
              onSelect={() => { setSelectedId(memo.id); setColorPickerId(null); bringToFront(memo.id); }}
              onStartEdit={() => setEditingId(memo.id)}
              onStopEdit={(finalContent) => {
                // Save content to server only when editing ends
                setEditingId(null);
                if (finalContent !== undefined) {
                  setMemos((prev) => prev.map((m) => (m.id === memo.id ? { ...m, content: finalContent } : m)));
                  saveMemo(memo.id, { content: finalContent });
                }
              }}
              onToggleColorPicker={() => setColorPickerId(colorPickerId === memo.id ? null : memo.id)}
              onColorChange={(color) => {
                setMemos((prev) => prev.map((m) => (m.id === memo.id ? { ...m, color } : m)));
                saveMemo(memo.id, { color });
              }}
              onMove={(x, y) => {
                setMemos((prev) => prev.map((m) => (m.id === memo.id ? { ...m, pos_x: x, pos_y: y } : m)));
                wsBroadcast("memo_move", memo.id, { pos_x: x, pos_y: y });
              }}
              onMoveEnd={(x, y) => saveMemo(memo.id, { pos_x: x, pos_y: y })}
              onResize={(w, h) => {
                setMemos((prev) => prev.map((m) => (m.id === memo.id ? { ...m, width: w, height: h } : m)));
                wsBroadcast("memo_resize", memo.id, { width: w, height: h });
              }}
              onResizeEnd={(w, h) => saveMemo(memo.id, { width: w, height: h })}
              onArchive={() => {
                const next = !memo.is_archived;
                setMemos((prev) => prev.map((m) => (m.id === memo.id ? { ...m, is_archived: next } : m)));
                saveMemo(memo.id, { is_archived: next });
              }}
              onDelete={() => deleteMemo(memo.id)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

// ── StickyNote component ──

interface StickyNoteProps {
  memo: MemoData;
  isSelected: boolean;
  isEditing: boolean;
  showColorPicker: boolean;
  onSelect: () => void;
  onStartEdit: () => void;
  onStopEdit: (finalContent?: string) => void;
  onToggleColorPicker: () => void;
  onColorChange: (color: string) => void;
  onMove: (x: number, y: number) => void;
  onMoveEnd: (x: number, y: number) => void;
  onResize: (w: number, h: number) => void;
  onResizeEnd: (w: number, h: number) => void;
  onArchive: () => void;
  onDelete: () => void;
}

function StickyNote({
  memo, isSelected, isEditing, showColorPicker,
  onSelect, onStartEdit, onStopEdit, onToggleColorPicker, onColorChange,
  onMove, onMoveEnd, onResize, onResizeEnd, onArchive, onDelete,
}: StickyNoteProps) {
  const colors = getColorSet(memo.color);
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const resizeRef = useRef<{ startX: number; startY: number; origW: number; origH: number } | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // LOCAL content state — only used while editing, prevents server overwrites
  const [localContent, setLocalContent] = useState(memo.content);

  // Sync local content when memo.content changes from outside (but NOT while editing)
  useEffect(() => {
    if (!isEditing) {
      setLocalContent(memo.content);
    }
  }, [memo.content, isEditing]);

  // Auto-focus textarea when entering edit mode
  useEffect(() => {
    if (isEditing && textareaRef.current) {
      textareaRef.current.focus();
      const len = textareaRef.current.value.length;
      textareaRef.current.setSelectionRange(len, len);
    }
  }, [isEditing]);

  // Drag handling
  const onDragStart = (e: React.MouseEvent) => {
    if (isEditing) return;
    e.preventDefault();
    onSelect();
    dragRef.current = { startX: e.clientX, startY: e.clientY, origX: memo.pos_x, origY: memo.pos_y };

    const onMouseMove = (ev: MouseEvent) => {
      if (!dragRef.current) return;
      const dx = ev.clientX - dragRef.current.startX;
      const dy = ev.clientY - dragRef.current.startY;
      onMove(Math.max(0, dragRef.current.origX + dx), Math.max(0, dragRef.current.origY + dy));
    };
    const onMouseUp = (ev: MouseEvent) => {
      if (dragRef.current) {
        const dx = ev.clientX - dragRef.current.startX;
        const dy = ev.clientY - dragRef.current.startY;
        onMoveEnd(Math.max(0, dragRef.current.origX + dx), Math.max(0, dragRef.current.origY + dy));
      }
      dragRef.current = null;
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  };

  // Resize handling
  const onResizeStart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onSelect();
    resizeRef.current = { startX: e.clientX, startY: e.clientY, origW: memo.width, origH: memo.height };

    const onMouseMove = (ev: MouseEvent) => {
      if (!resizeRef.current) return;
      const dx = ev.clientX - resizeRef.current.startX;
      const dy = ev.clientY - resizeRef.current.startY;
      onResize(Math.max(120, Math.min(800, resizeRef.current.origW + dx)), Math.max(100, Math.min(800, resizeRef.current.origH + dy)));
    };
    const onMouseUp = (ev: MouseEvent) => {
      if (resizeRef.current) {
        const dx = ev.clientX - resizeRef.current.startX;
        const dy = ev.clientY - resizeRef.current.startY;
        onResizeEnd(Math.max(120, Math.min(800, resizeRef.current.origW + dx)), Math.max(100, Math.min(800, resizeRef.current.origH + dy)));
      }
      resizeRef.current = null;
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  };

  const timeLabel = memo.updated_at
    ? new Date(memo.updated_at).toLocaleDateString("ko-KR", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })
    : "";

  return (
    <div
      className="absolute group"
      style={{
        left: memo.pos_x,
        top: memo.pos_y,
        width: memo.width,
        height: memo.height,
        zIndex: memo.z_index,
        opacity: memo.is_archived ? 0.5 : 1,
      }}
    >
      <div
        className="w-full h-full flex flex-col transition-shadow duration-200"
        style={{
          background: colors.bg,
          border: `1px solid ${isSelected ? colors.header : colors.border}`,
          borderRadius: "10px",
          boxShadow: isSelected
            ? `0 8px 24px -4px rgba(0,0,0,0.12), 0 0 0 2px ${colors.header}40`
            : "0 2px 8px -2px rgba(0,0,0,0.08), 0 1px 3px -1px rgba(0,0,0,0.05)",
        }}
      >
        {/* Header bar — drag handle */}
        <div
          className="flex items-center justify-between px-3 py-1.5 cursor-move select-none flex-shrink-0"
          style={{
            borderBottom: `1px solid ${colors.border}`,
            borderRadius: "10px 10px 0 0",
            background: `${colors.header}18`,
          }}
          onMouseDown={onDragStart}
        >
          <div className="flex items-center gap-1">
            <GripVertical className="w-3 h-3 opacity-30" />
            <span className="text-[10px] font-medium opacity-40">익명 메모</span>
          </div>

          <div className={`flex items-center gap-0.5 transition-opacity ${isSelected ? "opacity-100" : "opacity-0 group-hover:opacity-100"}`}>
            <button
              onClick={(e) => { e.stopPropagation(); onToggleColorPicker(); }}
              className="p-1 rounded hover:bg-black/5 transition-colors"
              title="색상 변경"
            >
              <Palette className="w-3 h-3 opacity-50" />
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); onArchive(); }}
              className="p-1 rounded hover:bg-black/5 transition-colors"
              title={memo.is_archived ? "복원" : "보관"}
            >
              <Archive className="w-3 h-3 opacity-50" />
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); onDelete(); }}
              className="p-1 rounded hover:bg-red-100 transition-colors"
              title="삭제"
            >
              <Trash2 className="w-3 h-3 opacity-50 hover:opacity-100 hover:text-red-500" />
            </button>
          </div>
        </div>

        {/* Color picker */}
        {showColorPicker && (
          <div
            className="absolute top-9 right-2 z-10 flex gap-1.5 p-2 rounded-lg"
            style={{
              background: "var(--color-surface)",
              border: "1px solid var(--color-border-base)",
              boxShadow: "var(--shadow-float)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {COLORS.map((c) => (
              <button
                key={c.id}
                onClick={() => { onColorChange(c.id); onToggleColorPicker(); }}
                className="w-6 h-6 rounded-full transition-transform hover:scale-110"
                style={{
                  background: c.bg,
                  border: `2px solid ${memo.color === c.id ? c.header : c.border}`,
                }}
              />
            ))}
          </div>
        )}

        {/* Content area */}
        <div
          className="flex-1 overflow-hidden cursor-text"
          onClick={() => { onSelect(); if (!isEditing) onStartEdit(); }}
        >
          {isEditing ? (
            <textarea
              ref={textareaRef}
              value={localContent}
              onChange={(e) => setLocalContent(e.target.value)}
              onBlur={() => onStopEdit(localContent)}
              className="w-full h-full resize-none border-none outline-none text-[13px] leading-relaxed"
              style={{
                background: "transparent",
                color: "#1a1a1a",
                padding: "10px 12px",
              }}
              maxLength={5000}
              placeholder="여기에 메모를 작성하세요..."
            />
          ) : (
            <div
              className="w-full h-full overflow-auto text-[13px] leading-relaxed whitespace-pre-wrap break-words"
              style={{
                color: memo.content ? "#1a1a1a" : "#999",
                padding: "10px 12px",
              }}
            >
              {memo.content || "클릭하여 메모 작성..."}
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          className="flex items-center justify-between px-3 py-1 flex-shrink-0 select-none"
          style={{ borderTop: `1px solid ${colors.border}40` }}
        >
          <span className="text-[9px] opacity-30">{timeLabel}</span>
        </div>

        {/* Resize handle */}
        <div
          className="absolute bottom-0 right-0 w-4 h-4 cursor-se-resize"
          onMouseDown={onResizeStart}
          style={{ borderRadius: "0 0 10px 0" }}
        >
          <svg className="absolute bottom-1 right-1 opacity-20" width="8" height="8" viewBox="0 0 8 8">
            <path d="M8 0L8 8L0 8Z" fill="currentColor" />
          </svg>
        </div>
      </div>
    </div>
  );
}
