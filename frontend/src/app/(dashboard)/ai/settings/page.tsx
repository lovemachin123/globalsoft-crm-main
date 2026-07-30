"use client";
import { useState, useEffect } from "react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card";
import { toast } from "@/components/ui/toast";
import { ArrowLeft, CheckCircle, XCircle, Loader2 } from "lucide-react";
import Link from "next/link";

export default function AISettingsPage() {
  const [llmUrl, setLlmUrl] = useState("");
  const [modelName, setModelName] = useState("");
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<"success" | "fail" | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get("/api/ai/settings").then((data) => {
      setLlmUrl(data.llm_base_url || "");
      setModelName(data.llm_model || "");
    }).catch(() => {});
  }, []);

  const testConnection = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      await api.post("/api/ai/test-connection", { llm_base_url: llmUrl, llm_model: modelName });
      setTestResult("success");
      toast.success("연결 성공!");
    } catch {
      setTestResult("fail");
      toast.error("연결 실패. URL과 모델명을 확인하세요.");
    } finally { setTesting(false); }
  };

  const save = async () => {
    setSaving(true);
    try {
      await api.put("/api/ai/settings", { llm_base_url: llmUrl, llm_model: modelName });
      toast.success("설정이 저장되었습니다.");
    } catch (e: any) { toast.error(e.message); }
    finally { setSaving(false); }
  };

  return (
    <div className="max-w-lg mx-auto space-y-6">
      <Link href="/ai" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"><ArrowLeft className="w-4 h-4" /> AI 어시스턴트</Link>
      <Card>
        <CardHeader><CardTitle>AI / LLM 설정</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label>LLM 서버 URL</Label>
            <Input value={llmUrl} onChange={(e) => setLlmUrl(e.target.value)} placeholder="http://localhost:11434" />
          </div>
          <div>
            <Label>모델명</Label>
            <Input value={modelName} onChange={(e) => setModelName(e.target.value)} placeholder="llama3, gpt-4 등" />
          </div>
          <div className="flex items-center gap-3">
            <Button variant="outline" onClick={testConnection} disabled={testing || !llmUrl}>
              {testing ? <Loader2 className="w-4 h-4 animate-spin" /> : "연결 테스트"}
            </Button>
            {testResult === "success" && <span className="flex items-center gap-1 text-green-600 text-sm"><CheckCircle className="w-4 h-4" /> 성공</span>}
            {testResult === "fail" && <span className="flex items-center gap-1 text-red-600 text-sm"><XCircle className="w-4 h-4" /> 실패</span>}
          </div>
        </CardContent>
        <CardFooter className="flex justify-end">
          <Button variant="accent" onClick={save} disabled={saving}>{saving ? "저장 중..." : "저장"}</Button>
        </CardFooter>
      </Card>
    </div>
  );
}
