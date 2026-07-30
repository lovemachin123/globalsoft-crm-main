"use client";
import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/api";
import { useApi } from "@/hooks/use-api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card";
import { toast } from "@/components/ui/toast";
import { ArrowLeft } from "lucide-react";
import type { Customer } from "@/types";

export default function NewOpportunityPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const { data: customers } = useApi<Customer[]>(() => api.getItems<Customer>("/api/customers", { size: 1000 }), []);

  const [form, setForm] = useState({
    customer_id: "", title: "", stage: "lead", amount: "", probability: "10",
    expected_close_date: "", description: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (k: string, v: string) => setForm({ ...form, [k]: v });

  function validate() {
    const e: Record<string, string> = {};
    if (!form.customer_id) e.customer_id = "고객을 선택하세요.";
    if (!form.title.trim()) e.title = "제목을 입력하세요.";
    if (form.amount === "" || form.amount === undefined || form.amount === null) e.amount = "금액을 입력하세요.";
    const prob = Number(form.probability);
    if (isNaN(prob) || prob < 0 || prob > 100) e.probability = "확률은 0~100 사이여야 합니다.";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    try {
      const body = { ...form, customer_id: Number(form.customer_id), amount: Number(form.amount), probability: Number(form.probability) };
      const res = await api.post("/api/opportunities", body);
      toast.success("영업기회가 등록되었습니다.");
      router.push(`/opportunities/${res.id}`);
    } catch (err: any) { toast.error(err.message); }
    finally { setLoading(false); }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <Link href="/opportunities" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"><ArrowLeft className="w-4 h-4" /> 영업기회</Link>
      <Card>
        <CardHeader><CardTitle>새 영업기회</CardTitle></CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4">
            <div>
              <Label>고객 *</Label>
              <Select value={form.customer_id} onChange={(e) => set("customer_id", e.target.value)}>
                <option value="">선택</option>
                {customers?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
              {errors.customer_id && <p className="text-xs text-red-500 mt-1">{errors.customer_id}</p>}
            </div>
            <div>
              <Label>제목 *</Label>
              <Input value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="영업기회 제목" />
              {errors.title && <p className="text-xs text-red-500 mt-1">{errors.title}</p>}
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div>
                <Label>단계</Label>
                <Select value={form.stage} onChange={(e) => set("stage", e.target.value)}>
                  {[["lead","리드"],["contact","컨택"],["proposal","제안"],["negotiation","협상"],["won","수주"],["renewal","갱신"]].map(([v,l]) => <option key={v} value={v}>{l}</option>)}
                </Select>
              </div>
              <div>
                <Label>금액 *</Label>
                <Input type="number" value={form.amount} onChange={(e) => set("amount", e.target.value)} />
                {errors.amount && <p className="text-xs text-red-500 mt-1">{errors.amount}</p>}
              </div>
              <div>
                <Label>확률 (%)</Label>
                <Input type="number" min="0" max="100" value={form.probability} onChange={(e) => set("probability", e.target.value)} />
                {errors.probability && <p className="text-xs text-red-500 mt-1">{errors.probability}</p>}
              </div>
            </div>
            <div>
              <Label>예상 마감일</Label>
              <Input type="date" value={form.expected_close_date} onChange={(e) => set("expected_close_date", e.target.value)} />
            </div>
            <div><Label>설명</Label><Textarea value={form.description} onChange={(e) => set("description", e.target.value)} rows={3} /></div>
          </CardContent>
          <CardFooter className="flex justify-end gap-3">
            <Link href="/opportunities"><Button type="button" variant="outline">취소</Button></Link>
            <Button type="submit" variant="accent" disabled={loading}>{loading ? "저장 중..." : "저장"}</Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
