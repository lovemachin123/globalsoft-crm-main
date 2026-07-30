"use client";
import { useState, useEffect } from "react";
import { api } from "@/lib/api";
import { toast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, ShoppingCart, ArrowLeft, Trash2 } from "lucide-react";
import Link from "next/link";

interface PO { id: number; po_number: string; supplier: string; order_date: string; expected_date: string | null; status: string; total_amount: number; note: string; }

const statusColors: Record<string, string> = { "작성중": "gray", "제출": "blue", "승인": "green", "발주": "purple", "입고완료": "green", "취소": "red" };
const statusFlow = ["작성중", "제출", "승인", "발주", "입고완료"];

export default function PurchasePage() {
  const [orders, setOrders] = useState<PO[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ supplier: "", order_date: new Date().toISOString().slice(0, 10), expected_date: "", note: "", items: [{ item_name: "", quantity: 1, unit_price: 0 }] as any[] });

  const load = () => api.get<any>("/api/erp/purchase-orders").then((d: any) => setOrders(d.items || [])).catch(() => {});
  useEffect(() => { load(); }, []);

  const addItem = () => setForm({...form, items: [...form.items, { item_name: "", quantity: 1, unit_price: 0 }]});
  const removeItem = (idx: number) => setForm({...form, items: form.items.filter((_, i) => i !== idx)});
  const updateItem = (idx: number, key: string, val: any) => {
    const items = [...form.items];
    items[idx] = {...items[idx], [key]: val};
    setForm({...form, items});
  };

  const createPO = async () => {
    if (!form.supplier) { toast.error("공급업체를 입력하세요"); return; }
    await api.post("/api/erp/purchase-orders", form);
    toast.success("발주서 생성 완료"); setShowForm(false); load();
  };

  const updateStatus = async (id: number, status: string) => {
    await api.put(`/api/erp/purchase-orders/${id}/status`, { status });
    toast.success(`상태 변경: ${status}`); load();
  };

  const getNextStatus = (current: string) => {
    const idx = statusFlow.indexOf(current);
    return idx >= 0 && idx < statusFlow.length - 1 ? statusFlow[idx + 1] : null;
  };

  const total = form.items.reduce((s, i) => s + (i.quantity || 0) * (i.unit_price || 0), 0);

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/erp"><ArrowLeft className="w-5 h-5 cursor-pointer" style={{ color: "var(--color-text-muted)" }} /></Link>
          <h2 className="text-xl sm:text-2xl font-bold" style={{ color: "var(--color-text-primary)" }}>구매 / 발주</h2>
        </div>
        <Button variant="accent" onClick={() => setShowForm(!showForm)}><Plus className="w-4 h-4" /> <span className="hidden sm:inline">발주서 작성</span></Button>
      </div>

      {showForm && (
        <div className="rounded-xl p-4 space-y-4" style={{ background: "var(--color-card-bg)", border: "1px solid var(--color-border)" }}>
          <div className="text-sm font-semibold" style={{ color: "var(--color-text-primary)" }}>새 발주서</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <input placeholder="공급업체" value={form.supplier} onChange={e => setForm({...form, supplier: e.target.value})} className="px-3 py-2 rounded-lg text-sm col-span-2" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border)", color: "var(--color-text-primary)" }} />
            <input type="date" value={form.order_date} onChange={e => setForm({...form, order_date: e.target.value})} className="px-3 py-2 rounded-lg text-sm" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border)", color: "var(--color-text-primary)" }} />
            <input type="date" placeholder="납기예정일" value={form.expected_date} onChange={e => setForm({...form, expected_date: e.target.value})} className="px-3 py-2 rounded-lg text-sm" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border)", color: "var(--color-text-primary)" }} />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium" style={{ color: "var(--color-text-muted)" }}>품목 목록</span>
              <button onClick={addItem} className="text-xs text-blue-600 hover:underline">+ 품목 추가</button>
            </div>
            {form.items.map((item, idx) => (
              <div key={idx} className="flex gap-2 items-center">
                <input placeholder="품목명" value={item.item_name} onChange={e => updateItem(idx, "item_name", e.target.value)} className="flex-1 px-3 py-2 rounded-lg text-sm" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border)", color: "var(--color-text-primary)" }} />
                <input type="number" placeholder="수량" value={item.quantity || ""} onChange={e => updateItem(idx, "quantity", Number(e.target.value))} className="w-20 px-3 py-2 rounded-lg text-sm" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border)", color: "var(--color-text-primary)" }} />
                <input type="number" placeholder="단가" value={item.unit_price || ""} onChange={e => updateItem(idx, "unit_price", Number(e.target.value))} className="w-28 px-3 py-2 rounded-lg text-sm" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border)", color: "var(--color-text-primary)" }} />
                <span className="text-xs w-24 text-right" style={{ color: "var(--color-text-muted)" }}>₩{((item.quantity || 0) * (item.unit_price || 0)).toLocaleString()}</span>
                {form.items.length > 1 && <button onClick={() => removeItem(idx)}><Trash2 className="w-4 h-4 text-red-400" /></button>}
              </div>
            ))}
            <div className="text-right text-sm font-bold" style={{ color: "var(--color-text-primary)" }}>합계: ₩{total.toLocaleString()}</div>
          </div>
          <Button variant="accent" onClick={createPO}>발주서 생성</Button>
        </div>
      )}

      {/* 모바일 카드 */}
      <div className="lg:hidden space-y-2">
        {orders.map(o => (
          <div key={o.id} className="rounded-xl p-3" style={{ background: "var(--color-card-bg)", border: "1px solid var(--color-border)" }}>
            <div className="flex items-center justify-between">
              <div>
                <span className="font-mono text-xs" style={{ color: "var(--color-text-muted)" }}>{o.po_number}</span>
                <div className="font-semibold text-sm mt-0.5" style={{ color: "var(--color-text-primary)" }}>{o.supplier}</div>
              </div>
              <Badge color={statusColors[o.status] || "gray"}>{o.status}</Badge>
            </div>
            <div className="flex items-center justify-between mt-2">
              <span className="text-xs" style={{ color: "var(--color-text-muted)" }}>{o.order_date}</span>
              <span className="font-bold text-sm text-blue-600">₩{o.total_amount.toLocaleString()}</span>
            </div>
            {getNextStatus(o.status) && (
              <button onClick={() => updateStatus(o.id, getNextStatus(o.status)!)} className="mt-2 w-full py-1.5 text-xs rounded-lg text-white" style={{ background: "#3b82f6" }}>
                → {getNextStatus(o.status)}
              </button>
            )}
          </div>
        ))}
      </div>
      {/* 데스크톱 */}
      <div className="hidden lg:block rounded-xl overflow-hidden" style={{ border: "1px solid var(--color-border)" }}>
        <table className="w-full text-sm">
          <thead><tr style={{ background: "var(--color-bg-secondary)" }}>
            {["발주번호","공급업체","발주일","납기예정","금액","상태",""].map(h => <th key={h} className="px-4 py-3 text-left font-medium" style={{ color: "var(--color-text-muted)" }}>{h}</th>)}
          </tr></thead>
          <tbody>
            {orders.map(o => (
              <tr key={o.id} style={{ borderTop: "1px solid var(--color-border)" }}>
                <td className="px-4 py-3 font-mono text-xs" style={{ color: "var(--color-text-muted)" }}>{o.po_number}</td>
                <td className="px-4 py-3 font-semibold" style={{ color: "var(--color-text-primary)" }}>{o.supplier}</td>
                <td className="px-4 py-3 text-xs" style={{ color: "var(--color-text-muted)" }}>{o.order_date}</td>
                <td className="px-4 py-3 text-xs" style={{ color: "var(--color-text-muted)" }}>{o.expected_date || "-"}</td>
                <td className="px-4 py-3 font-bold text-blue-600">₩{o.total_amount.toLocaleString()}</td>
                <td className="px-4 py-3"><Badge color={statusColors[o.status] || "gray"}>{o.status}</Badge></td>
                <td className="px-4 py-3">
                  {getNextStatus(o.status) && (
                    <button onClick={() => updateStatus(o.id, getNextStatus(o.status)!)} className="text-xs text-blue-600 hover:underline">→ {getNextStatus(o.status)}</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {orders.length === 0 && <div className="text-center py-8" style={{ color: "var(--color-text-muted)" }}>발주 내역이 없습니다.</div>}
      </div>
    </div>
  );
}
