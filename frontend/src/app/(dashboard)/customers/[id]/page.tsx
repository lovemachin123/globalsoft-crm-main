"use client";
import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useApi } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Table, TableHeader, TableHead, TableBody, TableRow, TableCell } from "@/components/ui/table";
import { Dialog } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { ArrowLeft, Plus, Edit2, Trash2, UserMinus } from "lucide-react";
import { formatCurrency, formatDate, formatDateTime, formatNumber } from "@/lib/utils";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import type { Customer, Contact, License, Opportunity, Ticket, Activity, PwsAccountData, MarketSignal } from "@/types";

interface JobPostingItem { id: number; title: string; duty?: string; skills: string[]; keyword_matched?: string; crawled_at?: string; }
interface JobplanetData { company_name: string; overall_rating?: number; salary_satisfaction?: number; work_life_balance?: number; career_growth?: number; average_salary?: number; review_count: number; health_score: number; risk_factors: string[]; }

export default function CustomerDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [contactDialog, setContactDialog] = useState(false);
  const [editContact, setEditContact] = useState<Partial<Contact> | null>(null);

  const { data: customer, loading, refetch } = useApi<Customer>(() => api.get(`/api/customers/${id}`), [id]);
  const { data: contacts, refetch: refetchContacts } = useApi<Contact[]>(() => api.get(`/api/customers/${id}/contacts`), [id]);
  const { data: licenses } = useApi<License[]>(() => api.get(`/api/customers/${id}/licenses`), [id]);
  const { data: opportunities } = useApi<Opportunity[]>(() => api.get(`/api/customers/${id}/opportunities`), [id]);
  const { data: tickets } = useApi<Ticket[]>(() => api.get(`/api/customers/${id}/tickets`), [id]);
  const { data: activities } = useApi<Activity[]>(() => api.get(`/api/customers/${id}/activities`), [id]);
  const { data: pwsData } = useApi<PwsAccountData[]>(() => customer?.name ? api.get(`/api/market/pws/accounts?search=${encodeURIComponent(customer.name)}&limit=1`) : Promise.resolve([]), [customer?.name]);
  const { data: jobPostings } = useApi<JobPostingItem[]>(() => customer?.name ? api.get(`/api/market/postings?company=${encodeURIComponent(customer.name)}&limit=20`) : Promise.resolve([]), [customer?.name]);
  const { data: jpData } = useApi<JobplanetData | null>(() => id ? api.get(`/api/market/jobplanet/customer/${id}`).catch(() => null) : Promise.resolve(null), [id]);

  const [form, setForm] = useState<Partial<Customer>>({});
  const [contactForm, setContactForm] = useState({ name: "", title: "", department: "", email: "", phone: "", mobile: "", is_primary: false });
  const [noteText, setNoteText] = useState("");

  const startEdit = () => { setForm({ ...customer }); setEditing(true); };

  const saveCustomer = async () => {
    try {
      await api.put(`/api/customers/${id}`, form);
      toast.success("저장되었습니다.");
      setEditing(false);
      refetch();
    } catch (e: any) { toast.error(e.message); }
  };

  const openContactDialog = (c?: Contact) => {
    if (c) { setEditContact(c); setContactForm({ name: c.name, title: c.title, department: c.department, email: c.email, phone: c.phone, mobile: c.mobile, is_primary: c.is_primary }); }
    else { setEditContact(null); setContactForm({ name: "", title: "", department: "", email: "", phone: "", mobile: "", is_primary: false }); }
    setContactDialog(true);
  };

  const saveContact = async () => {
    if (!contactForm.name) { toast.error("이름을 입력하세요."); return; }
    try {
      if (editContact?.id) await api.put(`/api/contacts/${editContact.id}`, contactForm);
      else await api.post(`/api/customers/${id}/contacts`, contactForm);
      toast.success("저장되었습니다.");
      setContactDialog(false);
      refetchContacts();
    } catch (e: any) { toast.error(e.message); }
  };

  const deleteContact = async (cid: number) => {
    try { await api.delete(`/api/contacts/${cid}`); toast.success("삭제되었습니다."); refetchContacts(); }
    catch (e: any) { toast.error(e.message); }
  };

  const markDeparted = async (cid: number) => {
    try { await api.patch(`/api/contacts/${cid}`, { is_departed: true }); toast.success("퇴사 처리되었습니다."); refetchContacts(); }
    catch (e: any) { toast.error(e.message); }
  };

  const addNote = async () => {
    if (!noteText.trim()) return;
    try { await api.post(`/api/customers/${id}/notes`, { content: noteText }); toast.success("메모가 추가되었습니다."); setNoteText(""); }
    catch (e: any) { toast.error(e.message); }
  };

  if (loading) return <div className="space-y-4"><Skeleton className="h-8 w-48" /><Skeleton className="h-64 w-full" /></div>;
  if (!customer) return <p className="text-gray-400">고객을 찾을 수 없습니다.</p>;

  const gradeColor: Record<string, string> = { VIP: "purple", "일반": "blue", "잠재": "gray" };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/customers" className="text-gray-400 hover:text-gray-600"><ArrowLeft className="w-5 h-5" /></Link>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">{customer.name}</h2>
          <Badge color={gradeColor[customer.grade] || "gray"}>{customer.grade}</Badge>
        </div>
        {!editing && <Button variant="outline" onClick={startEdit}><Edit2 className="w-4 h-4" /> 수정</Button>}
      </div>

      <Tabs defaultValue="info">
        <TabsList>
          <TabsTrigger value="info">기본정보</TabsTrigger>
          <TabsTrigger value="contacts">담당자</TabsTrigger>
          <TabsTrigger value="licenses">라이선스</TabsTrigger>
          <TabsTrigger value="opportunities">영업기회</TabsTrigger>
          <TabsTrigger value="tickets">기술지원</TabsTrigger>
          <TabsTrigger value="timeline">타임라인</TabsTrigger>
          <TabsTrigger value="notes">메모</TabsTrigger>
          <TabsTrigger value="pws">PWS</TabsTrigger>
          <TabsTrigger value="hiring">채용동향</TabsTrigger>
          <TabsTrigger value="reputation">기업평판</TabsTrigger>
        </TabsList>

        <TabsContent value="info">
          <Card>
            <CardContent className="pt-6">
              {editing ? (
                <div className="space-y-4 max-w-2xl">
                  <div className="grid grid-cols-2 gap-4">
                    <div><Label>고객명</Label><Input value={form.name || ""} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
                    <div><Label>등급</Label>
                      <Select value={form.grade || ""} onChange={(e) => setForm({ ...form, grade: e.target.value as any })}>
                        <option value="VIP">VIP</option><option value="일반">일반</option><option value="잠재">잠재</option>
                      </Select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div><Label>업종</Label><Input value={form.industry || ""} onChange={(e) => setForm({ ...form, industry: e.target.value })} /></div>
                    <div><Label>사업자번호</Label><Input value={form.business_number || ""} onChange={(e) => setForm({ ...form, business_number: e.target.value })} /></div>
                  </div>
                  <div><Label>주소</Label><Input value={form.address || ""} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
                  <div className="grid grid-cols-2 gap-4">
                    <div><Label>전화</Label><Input value={form.phone || ""} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
                    <div><Label>이메일</Label><Input value={form.email || ""} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
                  </div>
                  <div><Label>웹사이트</Label><Input value={form.website || ""} onChange={(e) => setForm({ ...form, website: e.target.value })} /></div>
                  <div><Label>메모</Label><Textarea value={form.notes || ""} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
                  <div className="flex gap-3">
                    <Button variant="accent" onClick={saveCustomer}>저장</Button>
                    <Button variant="outline" onClick={() => setEditing(false)}>취소</Button>
                  </div>
                </div>
              ) : (
                <dl className="grid grid-cols-2 gap-x-8 gap-y-4 max-w-2xl">
                  {[
                    ["고객명", customer.name], ["등급", customer.grade], ["업종", customer.industry],
                    ["사업자번호", customer.business_number], ["주소", customer.address], ["전화", customer.phone],
                    ["이메일", customer.email], ["웹사이트", customer.website], ["담당자", customer.owner_name],
                    ["등록일", formatDate(customer.created_at)],
                  ].map(([label, val]) => (
                    <div key={label as string}>
                      <dt className="text-sm text-gray-500 dark:text-gray-400">{label}</dt>
                      <dd className="text-sm font-medium text-gray-900 dark:text-white mt-0.5">{val || "-"}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="contacts">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>담당자 목록</CardTitle>
              <Button size="sm" variant="accent" onClick={() => openContactDialog()}><Plus className="w-4 h-4" /> 추가</Button>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <tr><TableHead>이름</TableHead><TableHead>직위</TableHead><TableHead>부서</TableHead><TableHead>이메일</TableHead><TableHead>전화</TableHead><TableHead>상태</TableHead><TableHead></TableHead></tr>
                </TableHeader>
                <TableBody>
                  {contacts?.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="font-medium">{c.name} {c.is_primary && <Badge color="orange" className="ml-1">주</Badge>}</TableCell>
                      <TableCell>{c.title}</TableCell>
                      <TableCell>{c.department}</TableCell>
                      <TableCell>{c.email}</TableCell>
                      <TableCell>{c.phone}</TableCell>
                      <TableCell>{c.is_departed ? <Badge color="red">퇴사</Badge> : <Badge color="green">재직</Badge>}</TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <button onClick={() => openContactDialog(c)} className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"><Edit2 className="w-4 h-4 text-gray-400" /></button>
                          {!c.is_departed && <button onClick={() => markDeparted(c.id)} className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"><UserMinus className="w-4 h-4 text-yellow-500" /></button>}
                          <button onClick={() => deleteContact(c.id)} className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"><Trash2 className="w-4 h-4 text-red-400" /></button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  {(!contacts || contacts.length === 0) && (
                    <TableRow><TableCell colSpan={7} className="text-center py-4 text-gray-400">담당자가 없습니다.</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
          <Dialog open={contactDialog} onClose={() => setContactDialog(false)} title={editContact ? "담당자 수정" : "담당자 추가"}>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div><Label>이름 *</Label><Input value={contactForm.name} onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })} /></div>
                <div><Label>직위</Label><Input value={contactForm.title} onChange={(e) => setContactForm({ ...contactForm, title: e.target.value })} /></div>
              </div>
              <div><Label>부서</Label><Input value={contactForm.department} onChange={(e) => setContactForm({ ...contactForm, department: e.target.value })} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>이메일</Label><Input value={contactForm.email} onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })} /></div>
                <div><Label>전화</Label><Input value={contactForm.phone} onChange={(e) => setContactForm({ ...contactForm, phone: e.target.value })} /></div>
              </div>
              <div><Label>모바일</Label><Input value={contactForm.mobile} onChange={(e) => setContactForm({ ...contactForm, mobile: e.target.value })} /></div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={contactForm.is_primary} onChange={(e) => setContactForm({ ...contactForm, is_primary: e.target.checked })} className="rounded border-gray-300" />
                주 담당자
              </label>
              <div className="flex justify-end gap-3 pt-2">
                <Button variant="outline" onClick={() => setContactDialog(false)}>취소</Button>
                <Button variant="accent" onClick={saveContact}>저장</Button>
              </div>
            </div>
          </Dialog>
        </TabsContent>

        <TabsContent value="licenses">
          <Card>
            <CardContent className="pt-6">
              <Table>
                <TableHeader>
                  <tr><TableHead>제품</TableHead><TableHead>벤더</TableHead><TableHead>유형</TableHead><TableHead>시작일</TableHead><TableHead>만료일</TableHead><TableHead>상태</TableHead><TableHead>금액</TableHead></tr>
                </TableHeader>
                <TableBody>
                  {licenses?.map((l) => (
                    <TableRow key={l.id}>
                      <TableCell><Link href={`/licenses/${l.id}`} className="text-brand-blue dark:text-blue-400 hover:underline font-medium">{l.product_name}</Link></TableCell>
                      <TableCell>{l.vendor_name}</TableCell>
                      <TableCell>{l.license_type}</TableCell>
                      <TableCell>{l.start_date}</TableCell>
                      <TableCell>{l.end_date}</TableCell>
                      <TableCell><Badge color={l.status === "활성" ? "green" : l.status === "만료" ? "red" : "gray"}>{l.status}</Badge></TableCell>
                      <TableCell>{formatCurrency(l.annual_fee)}</TableCell>
                    </TableRow>
                  ))}
                  {(!licenses || licenses.length === 0) && (
                    <TableRow><TableCell colSpan={7} className="text-center py-4 text-gray-400">라이선스가 없습니다.</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="opportunities">
          <Card>
            <CardContent className="pt-6">
              <Table>
                <TableHeader>
                  <tr><TableHead>제목</TableHead><TableHead>단계</TableHead><TableHead>금액</TableHead><TableHead>확률</TableHead><TableHead>예상 마감</TableHead><TableHead>담당자</TableHead></tr>
                </TableHeader>
                <TableBody>
                  {opportunities?.map((o) => (
                    <TableRow key={o.id}>
                      <TableCell><Link href={`/opportunities/${o.id}`} className="text-brand-blue dark:text-blue-400 hover:underline font-medium">{o.title}</Link></TableCell>
                      <TableCell><Badge color="blue">{o.stage}</Badge></TableCell>
                      <TableCell>{formatCurrency(o.amount)}</TableCell>
                      <TableCell>{o.probability}%</TableCell>
                      <TableCell>{o.expected_close_date}</TableCell>
                      <TableCell>{o.owner_name}</TableCell>
                    </TableRow>
                  ))}
                  {(!opportunities || opportunities.length === 0) && (
                    <TableRow><TableCell colSpan={6} className="text-center py-4 text-gray-400">영업기회가 없습니다.</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="tickets">
          <Card>
            <CardContent className="pt-6">
              <Table>
                <TableHeader>
                  <tr><TableHead>제목</TableHead><TableHead>우선순위</TableHead><TableHead>상태</TableHead><TableHead>담당자</TableHead><TableHead>생성일</TableHead></tr>
                </TableHeader>
                <TableBody>
                  {tickets?.map((t) => (
                    <TableRow key={t.id}>
                      <TableCell><Link href={`/tickets/${t.id}`} className="text-brand-blue dark:text-blue-400 hover:underline font-medium">{t.title}</Link></TableCell>
                      <TableCell><Badge color={t.priority === "긴급" ? "red" : t.priority === "높음" ? "orange" : t.priority === "보통" ? "yellow" : "gray"}>{t.priority}</Badge></TableCell>
                      <TableCell><Badge color={t.status === "해결" ? "green" : t.status === "진행중" ? "blue" : "gray"}>{t.status}</Badge></TableCell>
                      <TableCell>{t.assignee_name}</TableCell>
                      <TableCell>{formatDate(t.created_at)}</TableCell>
                    </TableRow>
                  ))}
                  {(!tickets || tickets.length === 0) && (
                    <TableRow><TableCell colSpan={5} className="text-center py-4 text-gray-400">티켓이 없습니다.</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="timeline">
          <Card>
            <CardContent className="pt-6">
              <div className="space-y-4">
                {activities?.map((a) => (
                  <div key={a.id} className="flex gap-4 items-start">
                    <div className="w-2 h-2 rounded-full bg-brand-blue mt-2 flex-shrink-0" />
                    <div>
                      <p className="text-sm text-gray-700 dark:text-gray-300">{a.description}</p>
                      <p className="text-xs text-gray-400 mt-1">{a.user_name} &middot; {formatDateTime(a.created_at)}</p>
                    </div>
                  </div>
                ))}
                {(!activities || activities.length === 0) && (
                  <p className="text-center text-gray-400 py-4">활동 내역이 없습니다.</p>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notes">
          <Card>
            <CardContent className="pt-6 space-y-4">
              <div className="flex gap-3">
                <Textarea value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="메모를 입력하세요..." className="flex-1" />
                <Button variant="accent" onClick={addNote} className="self-end">추가</Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="pws">
          <Card>
            <CardHeader><CardTitle>PWS 계정 데이터</CardTitle></CardHeader>
            <CardContent>
              {pwsData && pwsData.length > 0 ? (() => {
                const p = pwsData[0];
                return (
                  <div className="space-y-6">
                    <dl className="grid grid-cols-3 gap-x-8 gap-y-4">
                      {[
                        ["CSN", p.csn], ["세그먼트", p.segment], ["활성 시트", p.active_seats],
                        ["총 시트", p.seats_purchased], ["위험 등급", p.risk_category], ["갱신 카운터", `${p.renewal_counter ?? "-"}일`],
                        ["영업 담당", p.owner], ["지역", p.city], ["구/군", p.county],
                      ].map(([label, val]) => (
                        <div key={label as string}>
                          <dt className="text-xs uppercase tracking-wider text-gray-500">{label}</dt>
                          <dd className="text-sm font-semibold text-gray-900 dark:text-white mt-0.5">{val ?? "-"}</dd>
                        </div>
                      ))}
                    </dl>
                    {p.renewal_counter !== undefined && p.renewal_counter <= 30 && (
                      <div className="rounded-lg border border-red-200 bg-red-50 dark:bg-red-900/20 dark:border-red-800 p-3">
                        <p className="text-sm font-medium text-red-700 dark:text-red-400">갱신까지 {p.renewal_counter}일 남음 - 즉시 조치 필요</p>
                      </div>
                    )}
                  </div>
                );
              })() : (
                <p className="text-center text-gray-400 py-8">PWS 데이터가 없습니다.</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="hiring">
          <Card>
            <CardHeader><CardTitle>채용 동향</CardTitle></CardHeader>
            <CardContent>
              {jobPostings && jobPostings.length > 0 ? (
                <div className="space-y-3">
                  {jobPostings.map((jp) => (
                    <div key={jp.id} className="flex items-start justify-between p-3 rounded-lg border border-gray-100 dark:border-gray-800">
                      <div className="space-y-1">
                        <p className="text-sm font-medium text-gray-900 dark:text-white">{jp.title}</p>
                        {jp.duty && <p className="text-xs text-gray-500">{jp.duty}</p>}
                        <div className="flex gap-1.5 flex-wrap">
                          {jp.skills?.map((s) => (
                            <span key={s} className="px-1.5 py-0.5 text-[10px] rounded bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400">{s}</span>
                          ))}
                          {jp.keyword_matched && (
                            <span className="px-1.5 py-0.5 text-[10px] rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 font-medium">{jp.keyword_matched}</span>
                          )}
                        </div>
                      </div>
                      <span className="text-[10px] text-gray-400 whitespace-nowrap ml-4">{jp.crawled_at ? formatDate(jp.crawled_at) : ""}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-center text-gray-400 py-8">채용 공고 데이터가 없습니다.</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="reputation">
          <Card>
            <CardHeader><CardTitle>기업평판 분석</CardTitle></CardHeader>
            <CardContent>
              {jpData ? (
                <div className="space-y-6">
                  <div className="flex items-center gap-6">
                    <div className="text-center">
                      <div className="text-4xl font-bold text-gray-900 dark:text-white">{jpData.overall_rating?.toFixed(1) ?? "-"}</div>
                      <div className="text-xs text-gray-500 mt-1">종합 평점</div>
                    </div>
                    <div className="text-center">
                      <div className="text-4xl font-bold" style={{ color: jpData.health_score >= 70 ? "#334155" : jpData.health_score >= 40 ? "#92400e" : "#991b1b" }}>{jpData.health_score}</div>
                      <div className="text-xs text-gray-500 mt-1">건강 점수</div>
                    </div>
                    <div className="text-center">
                      <div className="text-4xl font-bold text-gray-900 dark:text-white">{jpData.review_count}</div>
                      <div className="text-xs text-gray-500 mt-1">리뷰 수</div>
                    </div>
                  </div>
                  {(() => {
                    const metrics = [
                      { name: "급여 만족도", value: jpData.salary_satisfaction },
                      { name: "워라밸", value: jpData.work_life_balance },
                      { name: "성장 가능성", value: jpData.career_growth },
                    ].filter(m => m.value != null);
                    return metrics.length > 0 ? (
                      <div className="h-48">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={metrics} layout="vertical" margin={{ left: 80 }}>
                            <XAxis type="number" domain={[0, 5]} tick={{ fontSize: 11, fill: "#64748b" }} />
                            <YAxis dataKey="name" type="category" tick={{ fontSize: 11, fill: "#64748b" }} width={75} />
                            <Tooltip contentStyle={{ background: "#1e293b", border: "none", borderRadius: 8, color: "#f1f5f9", fontSize: 12 }} />
                            <Bar dataKey="value" fill="#475569" radius={[0, 4, 4, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    ) : null;
                  })()}
                  {jpData.risk_factors?.length > 0 && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 dark:bg-amber-900/20 dark:border-amber-800 p-3">
                      <p className="text-xs uppercase tracking-wider text-amber-700 dark:text-amber-400 font-medium mb-1">위험 요인</p>
                      <ul className="space-y-1">
                        {jpData.risk_factors.map((f) => <li key={f} className="text-sm text-amber-800 dark:text-amber-300">- {f}</li>)}
                      </ul>
                    </div>
                  )}
                  {jpData.average_salary && (
                    <div>
                      <span className="text-xs text-gray-500">평균 연봉: </span>
                      <span className="text-sm font-medium text-gray-900 dark:text-white">{formatNumber(jpData.average_salary)}만원</span>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-center text-gray-400 py-8">기업평판 데이터가 없습니다.</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
