"use client";
import { useState } from "react";
import { useApi } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { toast } from "@/components/ui/toast";
import {
  Brain, FileText, AlertTriangle, ShoppingCart, PieChart, Mail, Tag, BarChart3,
  Loader2, Settings, Radar, Heart, TrendingDown, Shield, Zap, MessageSquare, Search, Users, GitBranch, Cpu,
} from "lucide-react";
import Link from "next/link";
import type { Customer, AIResult } from "@/types";

interface SkillDef {
  id: string;
  title: string;
  desc: string;
  icon: any;
  needsCustomer?: boolean;
  needsContext?: boolean;
  needsTicketText?: boolean;
  needsMonth?: boolean;
  needsTextInput?: boolean;
  needsScenario?: boolean;
}

const iconMap: Record<string, any> = {
  FileText, AlertTriangle, ShoppingCart, PieChart, Mail, Tag, BarChart3,
  Radar, Heart, TrendingDown, Shield, Zap, MessageSquare, Search, Users, GitBranch, Cpu,
};

// 기존 9개 피처
const baseFeatures: SkillDef[] = [
  { id: "briefing", title: "고객 브리핑", desc: "선택한 고객에 대한 브리핑 카드 생성", icon: FileText, needsCustomer: true },
  { id: "renewal-script", title: "갱신 제안 스크립트", desc: "갱신 대상 고객에 대한 제안 스크립트", icon: FileText, needsCustomer: true },
  { id: "churn-risk", title: "이탈 리스크 분석", desc: "고객 이탈 가능성 0-100 점수 분석", icon: AlertTriangle, needsCustomer: true },
  { id: "cross-sell", title: "크로스셀 추천", desc: "추가 판매 가능 제품 추천", icon: ShoppingCart, needsCustomer: true },
  { id: "gap-analysis", title: "포트폴리오 갭 분석", desc: "고객의 소프트웨어 포트폴리오 갭 분석", icon: PieChart, needsCustomer: true },
  { id: "email", title: "영업 이메일 생성", desc: "고객에게 보낼 영업 이메일 초안", icon: Mail, needsCustomer: true, needsContext: true },
  { id: "classify-ticket", title: "티켓 자동 분류", desc: "티켓 내용으로 카테고리/우선순위 분류", icon: Tag, needsTicketText: true },
  { id: "monthly-report", title: "월간 리포트", desc: "선택 월의 영업 성과 리포트", icon: BarChart3, needsMonth: true },
  { id: "market-intelligence", title: "시장 인텔리전스 분석", desc: "4소스 크로스 분석 기반 시장 인사이트", icon: Brain, needsCustomer: false },
];

// 고도화 스킬 매핑
const advancedSkillMap: Record<string, Partial<SkillDef>> = {
  next_best_action: { id: "next-best-action", needsCustomer: false },
  insight_talk: { id: "insight-talk", needsContext: true },
  company_brain: { id: "company-brain", needsContext: true },
  report_engine: { id: "report-engine", needsCustomer: true },
  meeting_analyzer: { id: "meeting-analyzer", needsTextInput: true },
  digital_twin: { id: "digital-twin", needsCustomer: true, needsScenario: true },
};

export default function AIPage() {
  const [selectedFeature, setSelectedFeature] = useState<string | null>(null);
  const [customerId, setCustomerId] = useState("");
  const [context, setContext] = useState("");
  const [ticketText, setTicketText] = useState("");
  const [month, setMonth] = useState("");
  const [textInput, setTextInput] = useState("");
  const [scenario, setScenario] = useState("");
  const [result, setResult] = useState<AIResult | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  const { data: customers } = useApi<Customer[]>(() => api.getItems<Customer>("/api/customers", { size: 1000 }), []);
  const { data: enabledSkills } = useApi<any[]>(() => api.get("/api/admin/skills").then((skills: any[]) => skills.filter((s: any) => s.is_enabled && s.category === "active")), []);

  // 기존 9개 + 동적 고도화 스킬 합치기
  const features: SkillDef[] = [
    ...baseFeatures,
    ...(enabledSkills || []).filter((s: any) => advancedSkillMap[s.skill_key]).map((s: any) => {
      const mapping = advancedSkillMap[s.skill_key];
      return {
        id: mapping.id || s.skill_key,
        title: s.name,
        desc: s.description,
        icon: iconMap[s.icon] || Brain,
        ...mapping,
      } as SkillDef;
    }),
  ];

  const feature = features.find((f) => f.id === selectedFeature);

  const advancedEndpoints: Record<string, (body: any) => Promise<AIResult>> = {
    "next-best-action": () => api.get("/api/dashboard/next-actions"),
    "insight-talk": (b) => api.post("/api/ai/insight-talk", { question: b.context }),
    "company-brain": (b) => api.post("/api/ai/brain/search", { query: b.context }),
    "report-engine": (b) => api.post("/api/reports/generate", { type: "briefing", params: { customer_id: b.customer_id } }),
    "meeting-analyzer": (b) => api.post("/api/ai/meeting/analyze", { text: b.text }),
    "digital-twin": (b) => api.post("/api/ai/twin/simulate", { customer_id: b.customer_id, scenario: b.scenario }),
  };

  const runAI = async () => {
    if (!selectedFeature) return;
    if (feature?.needsCustomer && !customerId) {
      toast.error("고객을 선택하세요.");
      return;
    }
    setAiLoading(true);
    setResult(null);
    try {
      let res: AIResult;
      const advHandler = advancedEndpoints[selectedFeature];
      if (advHandler) {
        const rawRes = await advHandler({ customer_id: Number(customerId), context, text: textInput, scenario });
        if (rawRes && typeof rawRes === "object" && "content" in rawRes) {
          res = rawRes;
        } else {
          res = { content: typeof rawRes === "string" ? rawRes : JSON.stringify(rawRes, null, 2), model: "system" };
        }
      } else if (selectedFeature === "market-intelligence") {
        res = await api.post<AIResult>("/api/ai/market-intelligence", {});
      } else {
        const body: any = { feature: selectedFeature };
        if (customerId) body.customer_id = Number(customerId);
        if (context) body.context = context;
        if (ticketText) body.ticket_text = ticketText;
        if (month) body.month = month;
        res = await api.post<AIResult>("/api/ai/run", body);
      }
      setResult(res);
    } catch (e: any) { toast.error(e.message); }
    finally { setAiLoading(false); }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">AI 어시스턴트</h2>
        <Link href="/ai/settings"><Button variant="outline"><Settings className="w-4 h-4" /> 설정</Button></Link>
      </div>

      {/* 기존 그리드 카드 UI */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {features.map((f) => (
          <button
            key={f.id}
            onClick={() => { setSelectedFeature(f.id); setResult(null); }}
            className={`text-left p-4 rounded-xl border transition-all ${
              selectedFeature === f.id
                ? "border-brand-blue bg-blue-50 dark:bg-blue-900/20 dark:border-blue-500"
                : "border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:border-gray-300 dark:hover:border-gray-600"
            }`}
          >
            <f.icon className={`w-6 h-6 mb-2 ${selectedFeature === f.id ? "text-brand-blue dark:text-blue-400" : "text-gray-400"}`} />
            <h3 className="font-semibold text-sm text-gray-900 dark:text-white">{f.title}</h3>
            <p className="text-xs text-gray-500 mt-1">{f.desc}</p>
          </button>
        ))}
      </div>

      {feature && (
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Brain className="w-5 h-5 text-brand-blue" /> {feature.title}</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            {feature.needsCustomer && (
              <div>
                <Label>고객 선택</Label>
                <Select value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                  <option value="">선택하세요</option>
                  {customers?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              </div>
            )}
            {feature.needsContext && (
              <div>
                <Label>추가 컨텍스트</Label>
                <Textarea value={context} onChange={(e) => setContext(e.target.value)} placeholder="이메일 목적이나 배경 정보를 입력하세요..." rows={3} />
              </div>
            )}
            {feature.needsTicketText && (
              <div>
                <Label>티켓 내용</Label>
                <Textarea value={ticketText} onChange={(e) => setTicketText(e.target.value)} placeholder="분류할 티켓 내용을 붙여넣기 하세요..." rows={5} />
              </div>
            )}
            {feature.needsMonth && (
              <div>
                <Label>월 선택</Label>
                <input type="month" value={month} onChange={(e) => setMonth(e.target.value)}
                  className="flex h-10 w-full max-w-xs rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm" />
              </div>
            )}
            {feature.needsTextInput && (
              <div>
                <Label>텍스트 입력</Label>
                <Textarea value={textInput} onChange={(e) => setTextInput(e.target.value)} placeholder="분석할 텍스트를 입력하세요..." rows={8} />
              </div>
            )}
            {feature.needsScenario && (
              <div>
                <Label>시나리오</Label>
                <Textarea value={scenario} onChange={(e) => setScenario(e.target.value)} placeholder="예: 가격 10% 인상 시 반응, 경쟁사 전환 제안 시..." rows={3} />
              </div>
            )}
            <Button variant="accent" onClick={runAI} disabled={aiLoading}>
              {aiLoading ? <><Loader2 className="w-4 h-4 animate-spin" /> 분석 중...</> : "실행"}
            </Button>

            {aiLoading && <Skeleton className="h-40 w-full" />}

            {result && (
              <div className="mt-4 p-4 rounded-lg bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700">
                {selectedFeature === "churn-risk" && result.metadata?.risk_score !== undefined && (
                  <div className="mb-4 text-center">
                    <p className="text-sm text-gray-500 mb-2">이탈 리스크 점수</p>
                    <div className="text-5xl font-bold" style={{ color: result.metadata.risk_score > 70 ? "#EF4444" : result.metadata.risk_score > 40 ? "#F59E0B" : "#10B981" }}>
                      {result.metadata.risk_score}
                    </div>
                    <Progress value={result.metadata.risk_score} className="mt-3 max-w-xs mx-auto" color={result.metadata.risk_score > 70 ? "bg-red-500" : result.metadata.risk_score > 40 ? "bg-yellow-500" : "bg-green-500"} />
                  </div>
                )}
                <div className="prose prose-sm dark:prose-invert max-w-none whitespace-pre-wrap text-sm text-gray-700 dark:text-gray-300">
                  {result.content}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
