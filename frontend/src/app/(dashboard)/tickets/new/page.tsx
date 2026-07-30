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

export default function NewTicketPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const { data: customers } = useApi<Customer[]>(() => api.getItems<Customer>("/api/customers", { size: 1000 }), []);

  const [form, setForm] = useState({
    customer_id: "", title: "", description: "", priority: "보통", category: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (k: string, v: string) => setForm({ ...form, [k]: v });

  function validate() {
    const e: Record<string, string> = {};
    if (!form.customer_id) e.customer_id = "고객을 선택하세요.";
    if (!form.title.trim()) e.title = "제목을 입력하세요.";
    if (!form.description.trim()) e.description = "설명을 입력하세요.";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    try {
      const body = { ...form, customer_id: Number(form.customer_id) };
      const res = await api.post("/api/tickets", body);
      toast.success("티켓이 생성되었습니다.");
      router.push(`/tickets/${res.id}`);
    } catch (err: any) { toast.error(err.message); }
    finally { setLoading(false); }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <Link href="/tickets" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"><ArrowLeft className="w-4 h-4" /> 티켓 목록</Link>
      <Card>
        <CardHeader><CardTitle>새 티켓</CardTitle></CardHeader>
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
              <Input value={form.title} onChange={(e) => set("title", e.target.value)} />
              {errors.title && <p className="text-xs text-red-500 mt-1">{errors.title}</p>}
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>우선순위</Label>
                <Select value={form.priority} onChange={(e) => set("priority", e.target.value)}>
                  {["긴급", "높음", "보통", "낮음"].map((p) => <option key={p} value={p}>{p}</option>)}
                </Select>
              </div>
              <div>
                <Label>카테고리</Label>
                <Input value={form.category} onChange={(e) => set("category", e.target.value)} placeholder="설치, 라이선스, 오류 등" />
              </div>
            </div>
            <div>
              <Label>설명 *</Label>
              <Textarea value={form.description} onChange={(e) => set("description", e.target.value)} rows={5} />
              {errors.description && <p className="text-xs text-red-500 mt-1">{errors.description}</p>}
            </div>
          </CardContent>
          <CardFooter className="flex justify-end gap-3">
            <Link href="/tickets"><Button type="button" variant="outline">취소</Button></Link>
            <Button type="submit" variant="accent" disabled={loading}>{loading ? "저장 중..." : "저장"}</Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
