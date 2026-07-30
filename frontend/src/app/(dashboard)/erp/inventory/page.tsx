"use client";
import { useState, useEffect } from "react";
import { api } from "@/lib/api";
import { toast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SearchInput } from "@/components/ui/search-input";
import { Plus, Package, AlertTriangle, ArrowLeft, ArrowDown, ArrowUp } from "lucide-react";
import Link from "next/link";

interface Item { id: number; code: string; name: string; category: string; quantity: number; unit: string; unit_price: number; min_stock: number; location: string; supplier: string; total_value: number; is_low: boolean; }

const catColors: Record<string, string> = { "원자재": "blue", "완제품": "green", "소모품": "gray", "장비": "purple" };

export default function InventoryPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [search, setSearch] = useState("");
  const [showLow, setShowLow] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [showTxn, setShowTxn] = useState(false);
  const [form, setForm] = useState({ code: "", name: "", category: "소모품", quantity: 0, unit: "개", unit_price: 0, min_stock: 0, location: "", supplier: "" });
  const [txnForm, setTxnForm] = useState({ item_id: 0, transaction_type: "입고", quantity: 0, reference: "", note: "" });

  const load = () => api.get<Item[]>("/api/erp/inventory", { search, low_stock: showLow }).then(setItems).catch(() => {});
  useEffect(() => { load(); }, [search, showLow]);

  const createItem = async () => {
    await api.post("/api/erp/inventory", form);
    toast.success("품목 등록 완료"); setShowForm(false); load();
  };

  const createTxn = async () => {
    if (!txnForm.item_id) { toast.error("품목을 선택하세요"); return; }
    await api.post("/api/erp/inventory/transaction", txnForm);
    toast.success("처리 완료"); setShowTxn(false); load();
  };

  const totalValue = items.reduce((s, i) => s + i.total_value, 0);
  const lowCount = items.filter(i => i.is_low).length;

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/erp"><ArrowLeft className="w-5 h-5 cursor-pointer" style={{ color: "var(--color-text-muted)" }} /></Link>
        <h2 className="text-xl sm:text-2xl font-bold" style={{ color: "var(--color-text-primary)" }}>재고 / 자재 관리</h2>
      </div>

      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        <div className="rounded-xl p-3 sm:p-4" style={{ background: "var(--color-card-bg)", border: "1px solid var(--color-border)" }}>
          <div className="text-xs mb-1" style={{ color: "var(--color-text-muted)" }}>총 품목</div>
          <div className="text-lg font-bold" style={{ color: "var(--color-text-primary)" }}>{items.length}</div>
        </div>
        <div className="rounded-xl p-3 sm:p-4" style={{ background: "var(--color-card-bg)", border: "1px solid var(--color-border)" }}>
          <div className="text-xs mb-1" style={{ color: "var(--color-text-muted)" }}>재고 가치</div>
          <div className="text-lg font-bold text-blue-600">₩{totalValue.toLocaleString()}</div>
        </div>
        <div className="rounded-xl p-3 sm:p-4 cursor-pointer" style={{ background: "var(--color-card-bg)", border: `1px solid ${lowCount > 0 ? "#ef4444" : "var(--color-border)"}` }} onClick={() => setShowLow(!showLow)}>
          <div className="text-xs mb-1 flex items-center gap-1" style={{ color: lowCount > 0 ? "#ef4444" : "var(--color-text-muted)" }}>
            <AlertTriangle className="w-3 h-3" /> 부족 재고
          </div>
          <div className={`text-lg font-bold ${lowCount > 0 ? "text-red-600" : ""}`} style={{ color: lowCount === 0 ? "var(--color-text-primary)" : undefined }}>{lowCount}</div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-2 justify-between">
        <SearchInput onSearch={setSearch} placeholder="품목명 검색..." className="w-full sm:w-64" />
        <div className="flex gap-2">
          <Button variant="accent" onClick={() => setShowTxn(!showTxn)}><ArrowDown className="w-4 h-4" /> 입출고</Button>
          <Button variant="accent" onClick={() => setShowForm(!showForm)}><Plus className="w-4 h-4" /> 품목 등록</Button>
        </div>
      </div>

      {showForm && (
        <div className="rounded-xl p-4 space-y-3" style={{ background: "var(--color-card-bg)", border: "1px solid var(--color-border)" }}>
          <div className="text-sm font-semibold mb-2" style={{ color: "var(--color-text-primary)" }}>새 품목 등록</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { key: "code", label: "품목코드", type: "text" },
              { key: "name", label: "품목명", type: "text" },
              { key: "unit", label: "단위", type: "text" },
              { key: "location", label: "보관위치", type: "text" },
              { key: "supplier", label: "공급업체", type: "text" },
            ].map(f => <input key={f.key} placeholder={f.label} value={(form as any)[f.key]} onChange={e => setForm({...form, [f.key]: e.target.value})} className="px-3 py-2 rounded-lg text-sm" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border)", color: "var(--color-text-primary)" }} />)}
            <select value={form.category} onChange={e => setForm({...form, category: e.target.value})} className="px-3 py-2 rounded-lg text-sm" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border)", color: "var(--color-text-primary)" }}>
              {["원자재","완제품","소모품","장비"].map(c => <option key={c} value={c}>{c}</option>)}
            </select>
            <input type="number" placeholder="초기수량" value={form.quantity || ""} onChange={e => setForm({...form, quantity: Number(e.target.value)})} className="px-3 py-2 rounded-lg text-sm" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border)", color: "var(--color-text-primary)" }} />
            <input type="number" placeholder="최소재고" value={form.min_stock || ""} onChange={e => setForm({...form, min_stock: Number(e.target.value)})} className="px-3 py-2 rounded-lg text-sm" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border)", color: "var(--color-text-primary)" }} />
          </div>
          <Button variant="accent" onClick={createItem}>저장</Button>
        </div>
      )}

      {showTxn && (
        <div className="rounded-xl p-4 space-y-3" style={{ background: "var(--color-card-bg)", border: "1px solid var(--color-border)" }}>
          <div className="text-sm font-semibold mb-2" style={{ color: "var(--color-text-primary)" }}>입출고 처리</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <select value={txnForm.item_id} onChange={e => setTxnForm({...txnForm, item_id: Number(e.target.value)})} className="px-3 py-2 rounded-lg text-sm col-span-2" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border)", color: "var(--color-text-primary)" }}>
              <option value={0}>품목 선택</option>
              {items.map(i => <option key={i.id} value={i.id}>{i.name} (현재: {i.quantity}{i.unit})</option>)}
            </select>
            <select value={txnForm.transaction_type} onChange={e => setTxnForm({...txnForm, transaction_type: e.target.value})} className="px-3 py-2 rounded-lg text-sm" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border)", color: "var(--color-text-primary)" }}>
              {["입고","출고","조정"].map(t => <option key={t} value={t}>{t}</option>)}
            </select>
            <input type="number" placeholder="수량" value={txnForm.quantity || ""} onChange={e => setTxnForm({...txnForm, quantity: Number(e.target.value)})} className="px-3 py-2 rounded-lg text-sm" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border)", color: "var(--color-text-primary)" }} />
          </div>
          <Button variant="accent" onClick={createTxn}>처리</Button>
        </div>
      )}

      {/* 모바일 카드 */}
      <div className="lg:hidden space-y-2">
        {items.map(i => (
          <div key={i.id} className="rounded-xl p-3" style={{ background: "var(--color-card-bg)", border: `1px solid ${i.is_low ? "#fca5a5" : "var(--color-border)"}` }}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-sm" style={{ color: "var(--color-text-primary)" }}>{i.name}</span>
                <Badge color={catColors[i.category] || "gray"}>{i.category}</Badge>
              </div>
              {i.is_low && <AlertTriangle className="w-4 h-4 text-red-500" />}
            </div>
            <div className="flex items-center justify-between mt-2 text-xs" style={{ color: "var(--color-text-muted)" }}>
              <span>재고: <b className={i.is_low ? "text-red-600" : ""} style={{ color: i.is_low ? undefined : "var(--color-text-primary)" }}>{i.quantity}{i.unit}</b></span>
              <span>₩{i.total_value.toLocaleString()}</span>
            </div>
          </div>
        ))}
      </div>
      {/* 데스크톱 */}
      <div className="hidden lg:block rounded-xl overflow-hidden" style={{ border: "1px solid var(--color-border)" }}>
        <table className="w-full text-sm">
          <thead><tr style={{ background: "var(--color-bg-secondary)" }}>
            {["코드","품목명","분류","재고","단위","단가","재고가치","최소재고","위치",""].map(h => <th key={h} className="px-4 py-3 text-left font-medium" style={{ color: "var(--color-text-muted)" }}>{h}</th>)}
          </tr></thead>
          <tbody>
            {items.map(i => (
              <tr key={i.id} style={{ borderTop: "1px solid var(--color-border)", background: i.is_low ? "#fef2f210" : undefined }}>
                <td className="px-4 py-3 font-mono text-xs" style={{ color: "var(--color-text-muted)" }}>{i.code}</td>
                <td className="px-4 py-3 font-semibold" style={{ color: "var(--color-text-primary)" }}>{i.name}</td>
                <td className="px-4 py-3"><Badge color={catColors[i.category] || "gray"}>{i.category}</Badge></td>
                <td className={`px-4 py-3 font-bold ${i.is_low ? "text-red-600" : ""}`} style={{ color: i.is_low ? undefined : "var(--color-text-primary)" }}>{i.quantity}</td>
                <td className="px-4 py-3" style={{ color: "var(--color-text-muted)" }}>{i.unit}</td>
                <td className="px-4 py-3" style={{ color: "var(--color-text-muted)" }}>₩{i.unit_price.toLocaleString()}</td>
                <td className="px-4 py-3 font-medium text-blue-600">₩{i.total_value.toLocaleString()}</td>
                <td className="px-4 py-3" style={{ color: "var(--color-text-muted)" }}>{i.min_stock}</td>
                <td className="px-4 py-3 text-xs" style={{ color: "var(--color-text-muted)" }}>{i.location}</td>
                <td className="px-4 py-3">{i.is_low && <AlertTriangle className="w-4 h-4 text-red-500" />}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {items.length === 0 && <div className="text-center py-8" style={{ color: "var(--color-text-muted)" }}>등록된 품목이 없습니다.</div>}
      </div>
    </div>
  );
}
