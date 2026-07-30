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
import type { Customer, Product } from "@/types";

export default function NewLicensePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const { data: customers } = useApi<Customer[]>(() => api.getItems<Customer>("/api/customers", { size: 1000 }), []);
  const { data: products } = useApi<Product[]>(() => api.getItems<Product>("/api/products", { size: 1000 }), []);

  const [form, setForm] = useState({
    customer_id: "", product_id: "", license_key: "", license_type: "구독",
    seats: "1", start_date: "", end_date: "", purchase_price: "", annual_fee: "", notes: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (k: string, v: string) => setForm({ ...form, [k]: v });

  function validate() {
    const e: Record<string, string> = {};
    if (!form.customer_id) e.customer_id = "고객을 선택하세요.";
    if (!form.product_id) e.product_id = "제품을 선택하세요.";
    if (!form.start_date) e.start_date = "시작일을 입력하세요.";
    if (!form.end_date) e.end_date = "만료일을 입력하세요.";
    if (form.start_date && form.end_date && form.start_date >= form.end_date) e.end_date = "만료일은 시작일 이후여야 합니다.";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    try {
      const body = { ...form, customer_id: Number(form.customer_id), product_id: Number(form.product_id), seats: Number(form.seats), purchase_price: Number(form.purchase_price) || 0, annual_fee: Number(form.annual_fee) || 0 };
      const res = await api.post("/api/licenses", body);
      toast.success("라이선스가 등록되었습니다.");
      router.push(`/licenses/${res.id}`);
    } catch (err: any) { toast.error(err.message); }
    finally { setLoading(false); }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <Link href="/licenses" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"><ArrowLeft className="w-4 h-4" /> 라이선스 목록</Link>
      <Card>
        <CardHeader><CardTitle>새 라이선스 등록</CardTitle></CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>고객 *</Label>
                <Select value={form.customer_id} onChange={(e) => set("customer_id", e.target.value)}>
                  <option value="">선택</option>
                  {customers?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
                {errors.customer_id && <p className="text-xs text-red-500 mt-1">{errors.customer_id}</p>}
              </div>
              <div>
                <Label>제품 *</Label>
                <Select value={form.product_id} onChange={(e) => set("product_id", e.target.value)}>
                  <option value="">선택</option>
                  {products?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </Select>
                {errors.product_id && <p className="text-xs text-red-500 mt-1">{errors.product_id}</p>}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div><Label>라이선스 키</Label><Input value={form.license_key} onChange={(e) => set("license_key", e.target.value)} /></div>
              <div>
                <Label>유형</Label>
                <Select value={form.license_type} onChange={(e) => set("license_type", e.target.value)}>
                  <option value="영구">영구</option><option value="구독">구독</option><option value="임시">임시</option>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div><Label>시트 수</Label><Input type="number" min="1" value={form.seats} onChange={(e) => set("seats", e.target.value)} /></div>
              <div><Label>시작일 *</Label><Input type="date" value={form.start_date} onChange={(e) => set("start_date", e.target.value)} />{errors.start_date && <p className="text-xs text-red-500 mt-1">{errors.start_date}</p>}</div>
              <div><Label>만료일 *</Label><Input type="date" value={form.end_date} onChange={(e) => set("end_date", e.target.value)} />{errors.end_date && <p className="text-xs text-red-500 mt-1">{errors.end_date}</p>}</div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div><Label>구매 금액</Label><Input type="number" value={form.purchase_price} onChange={(e) => set("purchase_price", e.target.value)} /></div>
              <div><Label>연간 비용</Label><Input type="number" value={form.annual_fee} onChange={(e) => set("annual_fee", e.target.value)} /></div>
            </div>
            <div><Label>메모</Label><Textarea value={form.notes} onChange={(e) => set("notes", e.target.value)} rows={3} /></div>
          </CardContent>
          <CardFooter className="flex justify-end gap-3">
            <Link href="/licenses"><Button type="button" variant="outline">취소</Button></Link>
            <Button type="submit" variant="accent" disabled={loading}>{loading ? "저장 중..." : "저장"}</Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
