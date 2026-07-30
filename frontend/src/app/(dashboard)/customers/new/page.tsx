"use client";
import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card";
import { toast } from "@/components/ui/toast";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";

export default function NewCustomerPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    name: "", grade: "일반", industry: "", business_number: "",
    address: "", phone: "", email: "", website: "", notes: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const set = (k: string, v: string) => setForm({ ...form, [k]: v });

  function validate() {
    const e: Record<string, string> = {};
    if (!form.name.trim()) e.name = "고객명을 입력하세요.";
    if (!form.industry.trim()) e.industry = "업종을 입력하세요.";
    if (form.email && !/\S+@\S+\.\S+/.test(form.email)) e.email = "이메일 형식이 올바르지 않습니다.";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    try {
      const res = await api.post("/api/customers", form);
      toast.success("고객이 등록되었습니다.");
      router.push(`/customers/${res.id}`);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <Link href="/customers" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700 dark:hover:text-gray-300">
        <ArrowLeft className="w-4 h-4" /> 고객 목록
      </Link>
      <Card>
        <CardHeader><CardTitle>새 고객 등록</CardTitle></CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>고객명 *</Label>
                <Input value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="회사명" />
                {errors.name && <p className="text-xs text-red-500 mt-1">{errors.name}</p>}
              </div>
              <div>
                <Label>등급</Label>
                <Select value={form.grade} onChange={(e) => set("grade", e.target.value)}>
                  <option value="VIP">VIP</option>
                  <option value="일반">일반</option>
                  <option value="잠재">잠재</option>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>업종 *</Label>
                <Input value={form.industry} onChange={(e) => set("industry", e.target.value)} placeholder="제조, 건설, IT 등" />
                {errors.industry && <p className="text-xs text-red-500 mt-1">{errors.industry}</p>}
              </div>
              <div>
                <Label>사업자번호</Label>
                <Input value={form.business_number} onChange={(e) => set("business_number", e.target.value)} placeholder="000-00-00000" />
              </div>
            </div>
            <div>
              <Label>주소</Label>
              <Input value={form.address} onChange={(e) => set("address", e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>전화</Label>
                <Input value={form.phone} onChange={(e) => set("phone", e.target.value)} />
              </div>
              <div>
                <Label>이메일</Label>
                <Input type="email" value={form.email} onChange={(e) => set("email", e.target.value)} />
                {errors.email && <p className="text-xs text-red-500 mt-1">{errors.email}</p>}
              </div>
            </div>
            <div>
              <Label>웹사이트</Label>
              <Input value={form.website} onChange={(e) => set("website", e.target.value)} />
            </div>
            <div>
              <Label>메모</Label>
              <Textarea value={form.notes} onChange={(e) => set("notes", e.target.value)} rows={3} />
            </div>
          </CardContent>
          <CardFooter className="flex justify-end gap-3">
            <Link href="/customers"><Button type="button" variant="outline">취소</Button></Link>
            <Button type="submit" variant="accent" disabled={loading}>{loading ? "저장 중..." : "저장"}</Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
