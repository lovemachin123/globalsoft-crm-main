"use client";
import { useState, useEffect } from "react";
import { api } from "@/lib/api";
import { toast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SearchInput } from "@/components/ui/search-input";
import { Plus, DollarSign, TrendingUp, TrendingDown, ArrowLeft } from "lucide-react";
import Link from "next/link";

interface Account { id: number; code: string; name: string; account_type: string; balance: number; }
interface Txn { id: number; date: string; transaction_type: string; account_id: number; amount: number; description: string; reference: string; }

const typeColors: Record<string, string> = { "자산": "blue", "부채": "red", "자본": "purple", "수익": "green", "비용": "gray" };
const txnColors: Record<string, string> = { "수입": "green", "지출": "red", "이체": "blue" };

export default function FinancePage() {
  const [tab, setTab] = useState<"accounts" | "transactions">("accounts");
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [txns, setTxns] = useState<Txn[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [showTxnForm, setShowTxnForm] = useState(false);
  const [form, setForm] = useState({ code: "", name: "", account_type: "자산", balance: 0, description: "" });
  const [txnForm, setTxnForm] = useState({ date: new Date().toISOString().slice(0, 10), transaction_type: "수입", account_id: 0, amount: 0, description: "", reference: "" });

  const loadAccounts = () => api.get("/api/erp/accounts").then(setAccounts).catch(() => {});
  const loadTxns = () => api.get<any>("/api/erp/transactions").then((d: any) => setTxns(d.items || [])).catch(() => {});

  useEffect(() => { loadAccounts(); loadTxns(); }, []);

  const createAccount = async () => {
    await api.post("/api/erp/accounts", form);
    toast.success("계정 생성 완료");
    setShowForm(false); setForm({ code: "", name: "", account_type: "자산", balance: 0, description: "" });
    loadAccounts();
  };

  const createTxn = async () => {
    if (!txnForm.account_id) { toast.error("계정을 선택하세요"); return; }
    await api.post("/api/erp/transactions", txnForm);
    toast.success("거래 등록 완료");
    setShowTxnForm(false); loadTxns(); loadAccounts();
  };

  const totalAssets = accounts.filter(a => a.account_type === "자산").reduce((s, a) => s + a.balance, 0);
  const totalLiab = accounts.filter(a => a.account_type === "부채").reduce((s, a) => s + a.balance, 0);

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/erp"><ArrowLeft className="w-5 h-5 cursor-pointer" style={{ color: "var(--color-text-muted)" }} /></Link>
        <h2 className="text-xl sm:text-2xl font-bold" style={{ color: "var(--color-text-primary)" }}>회계 / 재무</h2>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-4">
        {[
          { label: "총 자산", value: `₩${totalAssets.toLocaleString()}`, icon: TrendingUp, color: "#3b82f6" },
          { label: "총 부채", value: `₩${totalLiab.toLocaleString()}`, icon: TrendingDown, color: "#ef4444" },
          { label: "순자산", value: `₩${(totalAssets - totalLiab).toLocaleString()}`, icon: DollarSign, color: "#10b981" },
        ].map((k) => (
          <div key={k.label} className="rounded-xl p-3 sm:p-4" style={{ background: "var(--color-card-bg)", border: "1px solid var(--color-border)" }}>
            <div className="flex items-center gap-2 mb-1"><k.icon className="w-4 h-4" style={{ color: k.color }} /><span className="text-xs" style={{ color: "var(--color-text-muted)" }}>{k.label}</span></div>
            <div className="text-base sm:text-lg font-bold" style={{ color: "var(--color-text-primary)" }}>{k.value}</div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 rounded-lg" style={{ background: "var(--color-bg-secondary)" }}>
        {(["accounts", "transactions"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${tab === t ? "shadow-sm" : ""}`}
            style={{ background: tab === t ? "var(--color-card-bg)" : "transparent", color: tab === t ? "var(--color-text-primary)" : "var(--color-text-muted)" }}>
            {t === "accounts" ? "계정 목록" : "거래 내역"}
          </button>
        ))}
      </div>

      {tab === "accounts" && (
        <>
          <div className="flex justify-end">
            <Button variant="accent" onClick={() => setShowForm(!showForm)}><Plus className="w-4 h-4" /> 계정 추가</Button>
          </div>
          {showForm && (
            <div className="rounded-xl p-4 space-y-3" style={{ background: "var(--color-card-bg)", border: "1px solid var(--color-border)" }}>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <input placeholder="계정코드" value={form.code} onChange={e => setForm({...form, code: e.target.value})} className="px-3 py-2 rounded-lg text-sm" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border)", color: "var(--color-text-primary)" }} />
                <input placeholder="계정명" value={form.name} onChange={e => setForm({...form, name: e.target.value})} className="px-3 py-2 rounded-lg text-sm" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border)", color: "var(--color-text-primary)" }} />
                <select value={form.account_type} onChange={e => setForm({...form, account_type: e.target.value})} className="px-3 py-2 rounded-lg text-sm" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border)", color: "var(--color-text-primary)" }}>
                  {["자산","부채","자본","수익","비용"].map(t => <option key={t} value={t}>{t}</option>)}
                </select>
                <input type="number" placeholder="초기 잔액" value={form.balance} onChange={e => setForm({...form, balance: Number(e.target.value)})} className="px-3 py-2 rounded-lg text-sm" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border)", color: "var(--color-text-primary)" }} />
              </div>
              <Button variant="accent" onClick={createAccount}>저장</Button>
            </div>
          )}
          <div className="space-y-2">
            {accounts.map(a => (
              <div key={a.id} className="rounded-xl p-3 sm:p-4 flex items-center justify-between" style={{ background: "var(--color-card-bg)", border: "1px solid var(--color-border)" }}>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono" style={{ color: "var(--color-text-muted)" }}>{a.code}</span>
                    <span className="font-semibold text-sm" style={{ color: "var(--color-text-primary)" }}>{a.name}</span>
                    <Badge color={typeColors[a.account_type] || "gray"}>{a.account_type}</Badge>
                  </div>
                </div>
                <span className={`font-bold text-sm ${a.balance >= 0 ? "text-blue-600" : "text-red-600"}`}>₩{a.balance.toLocaleString()}</span>
              </div>
            ))}
            {accounts.length === 0 && <div className="text-center py-8" style={{ color: "var(--color-text-muted)" }}>등록된 계정이 없습니다.</div>}
          </div>
        </>
      )}

      {tab === "transactions" && (
        <>
          <div className="flex justify-end">
            <Button variant="accent" onClick={() => setShowTxnForm(!showTxnForm)}><Plus className="w-4 h-4" /> 거래 등록</Button>
          </div>
          {showTxnForm && (
            <div className="rounded-xl p-4 space-y-3" style={{ background: "var(--color-card-bg)", border: "1px solid var(--color-border)" }}>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <input type="date" value={txnForm.date} onChange={e => setTxnForm({...txnForm, date: e.target.value})} className="px-3 py-2 rounded-lg text-sm" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border)", color: "var(--color-text-primary)" }} />
                <select value={txnForm.transaction_type} onChange={e => setTxnForm({...txnForm, transaction_type: e.target.value})} className="px-3 py-2 rounded-lg text-sm" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border)", color: "var(--color-text-primary)" }}>
                  {["수입","지출","이체"].map(t => <option key={t} value={t}>{t}</option>)}
                </select>
                <select value={txnForm.account_id} onChange={e => setTxnForm({...txnForm, account_id: Number(e.target.value)})} className="px-3 py-2 rounded-lg text-sm" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border)", color: "var(--color-text-primary)" }}>
                  <option value={0}>계정 선택</option>
                  {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
                <input type="number" placeholder="금액" value={txnForm.amount || ""} onChange={e => setTxnForm({...txnForm, amount: Number(e.target.value)})} className="px-3 py-2 rounded-lg text-sm" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border)", color: "var(--color-text-primary)" }} />
                <input placeholder="설명" value={txnForm.description} onChange={e => setTxnForm({...txnForm, description: e.target.value})} className="px-3 py-2 rounded-lg text-sm col-span-2" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border)", color: "var(--color-text-primary)" }} />
              </div>
              <Button variant="accent" onClick={createTxn}>등록</Button>
            </div>
          )}
          <div className="space-y-2">
            {txns.map(t => (
              <div key={t.id} className="rounded-xl p-3 sm:p-4 flex items-center justify-between" style={{ background: "var(--color-card-bg)", border: "1px solid var(--color-border)" }}>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs" style={{ color: "var(--color-text-muted)" }}>{t.date}</span>
                    <Badge color={txnColors[t.transaction_type] || "gray"}>{t.transaction_type}</Badge>
                    <span className="text-sm" style={{ color: "var(--color-text-primary)" }}>{t.description}</span>
                  </div>
                </div>
                <span className={`font-bold text-sm ${t.transaction_type === "수입" ? "text-green-600" : "text-red-600"}`}>
                  {t.transaction_type === "수입" ? "+" : "-"}₩{t.amount.toLocaleString()}
                </span>
              </div>
            ))}
            {txns.length === 0 && <div className="text-center py-8" style={{ color: "var(--color-text-muted)" }}>거래 내역이 없습니다.</div>}
          </div>
        </>
      )}
    </div>
  );
}
