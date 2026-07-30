"use client";
import { useState, useEffect } from "react";
import { api } from "@/lib/api";
import { toast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SearchInput } from "@/components/ui/search-input";
import { Plus, Users, Calendar, Clock, ArrowLeft, Check, X } from "lucide-react";
import Link from "next/link";

interface Employee { id: number; emp_number: string; name: string; department: string; position: string; email: string; phone: string; hire_date: string; status: string; salary: number; }
interface LeaveReq { id: number; employee_id: number; leave_type: string; start_date: string; end_date: string; days: number; reason: string; status: string; }

const deptColors: Record<string, string> = { "개발팀": "blue", "영업팀": "green", "기술지원팀": "purple", "경영지원팀": "gray", "디자인팀": "pink" };
const statusColors: Record<string, string> = { "재직": "green", "휴직": "yellow", "퇴직": "red" };
const leaveStatusColors: Record<string, string> = { "대기": "yellow", "승인": "green", "반려": "red" };

export default function HrPage() {
  const [tab, setTab] = useState<"employees" | "leaves">("employees");
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [leaves, setLeaves] = useState<LeaveReq[]>([]);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ emp_number: "", name: "", department: "개발팀", position: "", email: "", phone: "", hire_date: new Date().toISOString().slice(0, 10), salary: 0 });
  const [showLeaveForm, setShowLeaveForm] = useState(false);
  const [leaveForm, setLeaveForm] = useState({ employee_id: 0, leave_type: "연차", start_date: "", end_date: "", days: 1, reason: "" });

  const loadEmployees = () => api.get<Employee[]>("/api/erp/employees", { search }).then(setEmployees).catch(() => {});
  const loadLeaves = () => api.get<LeaveReq[]>("/api/erp/leaves").then(setLeaves).catch(() => {});

  useEffect(() => { loadEmployees(); loadLeaves(); }, [search]);

  const createEmployee = async () => {
    await api.post("/api/erp/employees", form);
    toast.success("직원 등록 완료");
    setShowForm(false); loadEmployees();
  };

  const createLeave = async () => {
    if (!leaveForm.employee_id) { toast.error("직원을 선택하세요"); return; }
    await api.post("/api/erp/leaves", leaveForm);
    toast.success("휴가 신청 완료");
    setShowLeaveForm(false); loadLeaves();
  };

  const approveLeave = async (id: number, action: string) => {
    await api.put(`/api/erp/leaves/${id}/approve`, { action });
    toast.success(`${action} 완료`);
    loadLeaves();
  };

  const empMap = Object.fromEntries(employees.map(e => [e.id, e.name]));

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/erp"><ArrowLeft className="w-5 h-5 cursor-pointer" style={{ color: "var(--color-text-muted)" }} /></Link>
        <h2 className="text-xl sm:text-2xl font-bold" style={{ color: "var(--color-text-primary)" }}>인사관리</h2>
      </div>

      <div className="flex gap-1 p-1 rounded-lg" style={{ background: "var(--color-bg-secondary)" }}>
        {(["employees", "leaves"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${tab === t ? "shadow-sm" : ""}`}
            style={{ background: tab === t ? "var(--color-card-bg)" : "transparent", color: tab === t ? "var(--color-text-primary)" : "var(--color-text-muted)" }}>
            {t === "employees" ? "직원 목록" : "휴가 관리"}
          </button>
        ))}
      </div>

      {tab === "employees" && (
        <>
          <div className="flex flex-col sm:flex-row gap-2 justify-between">
            <SearchInput onSearch={setSearch} placeholder="직원명 검색..." className="w-full sm:w-64" />
            <Button variant="accent" onClick={() => setShowForm(!showForm)}><Plus className="w-4 h-4" /> 직원 등록</Button>
          </div>
          {showForm && (
            <div className="rounded-xl p-4 space-y-3" style={{ background: "var(--color-card-bg)", border: "1px solid var(--color-border)" }}>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <input placeholder="사번" value={form.emp_number} onChange={e => setForm({...form, emp_number: e.target.value})} className="px-3 py-2 rounded-lg text-sm" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border)", color: "var(--color-text-primary)" }} />
                <input placeholder="이름" value={form.name} onChange={e => setForm({...form, name: e.target.value})} className="px-3 py-2 rounded-lg text-sm" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border)", color: "var(--color-text-primary)" }} />
                <select value={form.department} onChange={e => setForm({...form, department: e.target.value})} className="px-3 py-2 rounded-lg text-sm" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border)", color: "var(--color-text-primary)" }}>
                  {["개발팀","영업팀","기술지원팀","경영지원팀","디자인팀"].map(d => <option key={d} value={d}>{d}</option>)}
                </select>
                <input placeholder="직위" value={form.position} onChange={e => setForm({...form, position: e.target.value})} className="px-3 py-2 rounded-lg text-sm" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border)", color: "var(--color-text-primary)" }} />
                <input placeholder="이메일" value={form.email} onChange={e => setForm({...form, email: e.target.value})} className="px-3 py-2 rounded-lg text-sm" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border)", color: "var(--color-text-primary)" }} />
                <input placeholder="전화번호" value={form.phone} onChange={e => setForm({...form, phone: e.target.value})} className="px-3 py-2 rounded-lg text-sm" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border)", color: "var(--color-text-primary)" }} />
                <input type="date" value={form.hire_date} onChange={e => setForm({...form, hire_date: e.target.value})} className="px-3 py-2 rounded-lg text-sm" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border)", color: "var(--color-text-primary)" }} />
                <input type="number" placeholder="급여" value={form.salary || ""} onChange={e => setForm({...form, salary: Number(e.target.value)})} className="px-3 py-2 rounded-lg text-sm" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border)", color: "var(--color-text-primary)" }} />
              </div>
              <Button variant="accent" onClick={createEmployee}>저장</Button>
            </div>
          )}

          {/* 모바일 카드 */}
          <div className="lg:hidden space-y-2">
            {employees.map(e => (
              <div key={e.id} className="mobile-list-item rounded-xl p-3" style={{ background: "var(--color-card-bg)", border: "1px solid var(--color-border)" }}>
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-semibold text-sm" style={{ color: "var(--color-text-primary)" }}>{e.name}</span>
                    <span className="text-xs ml-2" style={{ color: "var(--color-text-muted)" }}>{e.emp_number}</span>
                  </div>
                  <Badge color={statusColors[e.status] || "gray"}>{e.status}</Badge>
                </div>
                <div className="flex items-center gap-3 mt-1.5 text-xs" style={{ color: "var(--color-text-secondary)" }}>
                  <Badge color={deptColors[e.department] || "gray"}>{e.department}</Badge>
                  <span>{e.position}</span>
                  {e.hire_date && <span>입사: {e.hire_date}</span>}
                </div>
              </div>
            ))}
          </div>
          {/* 데스크톱 테이블 */}
          <div className="hidden lg:block rounded-xl overflow-hidden" style={{ border: "1px solid var(--color-border)" }}>
            <table className="w-full text-sm">
              <thead><tr style={{ background: "var(--color-bg-secondary)" }}>
                {["사번","이름","부서","직위","이메일","입사일","상태"].map(h => <th key={h} className="px-4 py-3 text-left font-medium" style={{ color: "var(--color-text-muted)" }}>{h}</th>)}
              </tr></thead>
              <tbody>
                {employees.map(e => (
                  <tr key={e.id} style={{ borderTop: "1px solid var(--color-border)" }}>
                    <td className="px-4 py-3 font-mono text-xs" style={{ color: "var(--color-text-muted)" }}>{e.emp_number}</td>
                    <td className="px-4 py-3 font-semibold" style={{ color: "var(--color-text-primary)" }}>{e.name}</td>
                    <td className="px-4 py-3"><Badge color={deptColors[e.department] || "gray"}>{e.department}</Badge></td>
                    <td className="px-4 py-3" style={{ color: "var(--color-text-secondary)" }}>{e.position}</td>
                    <td className="px-4 py-3 text-xs" style={{ color: "var(--color-text-muted)" }}>{e.email}</td>
                    <td className="px-4 py-3 text-xs" style={{ color: "var(--color-text-muted)" }}>{e.hire_date}</td>
                    <td className="px-4 py-3"><Badge color={statusColors[e.status] || "gray"}>{e.status}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {employees.length === 0 && <div className="text-center py-8" style={{ color: "var(--color-text-muted)" }}>등록된 직원이 없습니다.</div>}
          </div>
        </>
      )}

      {tab === "leaves" && (
        <>
          <div className="flex justify-end">
            <Button variant="accent" onClick={() => setShowLeaveForm(!showLeaveForm)}><Plus className="w-4 h-4" /> 휴가 신청</Button>
          </div>
          {showLeaveForm && (
            <div className="rounded-xl p-4 space-y-3" style={{ background: "var(--color-card-bg)", border: "1px solid var(--color-border)" }}>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <select value={leaveForm.employee_id} onChange={e => setLeaveForm({...leaveForm, employee_id: Number(e.target.value)})} className="px-3 py-2 rounded-lg text-sm" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border)", color: "var(--color-text-primary)" }}>
                  <option value={0}>직원 선택</option>
                  {employees.map(e => <option key={e.id} value={e.id}>{e.name} ({e.emp_number})</option>)}
                </select>
                <select value={leaveForm.leave_type} onChange={e => setLeaveForm({...leaveForm, leave_type: e.target.value})} className="px-3 py-2 rounded-lg text-sm" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border)", color: "var(--color-text-primary)" }}>
                  {["연차","반차","병가","경조","공가"].map(t => <option key={t} value={t}>{t}</option>)}
                </select>
                <input type="number" placeholder="일수" value={leaveForm.days} onChange={e => setLeaveForm({...leaveForm, days: Number(e.target.value)})} className="px-3 py-2 rounded-lg text-sm" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border)", color: "var(--color-text-primary)" }} />
                <input type="date" value={leaveForm.start_date} onChange={e => setLeaveForm({...leaveForm, start_date: e.target.value})} className="px-3 py-2 rounded-lg text-sm" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border)", color: "var(--color-text-primary)" }} />
                <input type="date" value={leaveForm.end_date} onChange={e => setLeaveForm({...leaveForm, end_date: e.target.value})} className="px-3 py-2 rounded-lg text-sm" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border)", color: "var(--color-text-primary)" }} />
                <input placeholder="사유" value={leaveForm.reason} onChange={e => setLeaveForm({...leaveForm, reason: e.target.value})} className="px-3 py-2 rounded-lg text-sm" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border)", color: "var(--color-text-primary)" }} />
              </div>
              <Button variant="accent" onClick={createLeave}>신청</Button>
            </div>
          )}
          <div className="space-y-2">
            {leaves.map(l => (
              <div key={l.id} className="rounded-xl p-3 sm:p-4 flex items-center justify-between" style={{ background: "var(--color-card-bg)", border: "1px solid var(--color-border)" }}>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-sm" style={{ color: "var(--color-text-primary)" }}>{empMap[l.employee_id] || `#${l.employee_id}`}</span>
                    <Badge color="blue">{l.leave_type}</Badge>
                    <Badge color={leaveStatusColors[l.status] || "gray"}>{l.status}</Badge>
                  </div>
                  <div className="text-xs mt-1" style={{ color: "var(--color-text-muted)" }}>{l.start_date} ~ {l.end_date} ({l.days}일) {l.reason && `| ${l.reason}`}</div>
                </div>
                {l.status === "대기" && (
                  <div className="flex gap-1">
                    <button onClick={() => approveLeave(l.id, "승인")} className="p-2 rounded-lg hover:bg-green-100"><Check className="w-4 h-4 text-green-600" /></button>
                    <button onClick={() => approveLeave(l.id, "반려")} className="p-2 rounded-lg hover:bg-red-100"><X className="w-4 h-4 text-red-600" /></button>
                  </div>
                )}
              </div>
            ))}
            {leaves.length === 0 && <div className="text-center py-8" style={{ color: "var(--color-text-muted)" }}>휴가 신청 내역이 없습니다.</div>}
          </div>
        </>
      )}
    </div>
  );
}
