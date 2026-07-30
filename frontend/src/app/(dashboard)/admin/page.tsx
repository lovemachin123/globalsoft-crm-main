"use client";
import { useState, useEffect } from "react";
import { useApi } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { Table, TableHeader, TableHead, TableBody, TableRow, TableCell } from "@/components/ui/table";
import { SearchInput } from "@/components/ui/search-input";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { Plus, Edit2, Trash2, Check, Star, TestTube, Loader2, X, ChevronDown, RefreshCw, ExternalLink, Link2, Shield, AlertTriangle, GripVertical, FolderPlus, Menu, BarChart3, Globe, MousePointer2, LogIn, FileDiff, AlertCircle, ShieldCheck, Lock, GitBranch, Download, PieChart } from "lucide-react";
import { useAppTheme } from "@/components/layout/theme-provider";
import { themes, ThemeId } from "@/lib/themes";
import type { User } from "@/types";

const modules = [
  { key: "dashboard", label: "대시보드" },
  { key: "customers", label: "고객 관리" },
  { key: "licenses", label: "라이선스" },
  { key: "opportunities", label: "영업기회" },
  { key: "tickets", label: "기술지원" },
  { key: "vendors", label: "벤더/제품" },
  { key: "ai", label: "AI 어시스턴트" },
  { key: "reports", label: "리포트" },
  { key: "admin", label: "관리자" },
  { key: "crosslink", label: "크로스링크 (상호 링크)" },
];

export default function AdminPage() {
  // URL에서 tab 파라미터 확인
  const [defaultTab, setDefaultTab] = useState("users");
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tab = params.get("tab");
    if (tab) setDefaultTab(tab);
  }, []);

  return (
    <div className="space-y-5 page-enter">
      <h2 className="text-xl font-bold" style={{ color: "var(--color-text-primary)" }}>관리자 설정</h2>
      <Tabs defaultValue={defaultTab} key={defaultTab}>
        <TabsList>
          <TabsTrigger value="users">사용자 관리</TabsTrigger>
          <TabsTrigger value="modules">기능 설정</TabsTrigger>
          <TabsTrigger value="notifications">알림 설정</TabsTrigger>
          <TabsTrigger value="llm">LLM 설정</TabsTrigger>
          <TabsTrigger value="autodesk">Autodesk API</TabsTrigger>
          <TabsTrigger value="skills">스킬 관리</TabsTrigger>
          <TabsTrigger value="theme">테마 설정</TabsTrigger>
          <TabsTrigger value="security">보안 알림</TabsTrigger>
          <TabsTrigger value="sidebar">사이드바 관리</TabsTrigger>
          <TabsTrigger value="logs">로그데이터</TabsTrigger>
        </TabsList>

        <TabsContent value="security"><SecurityAlerts /></TabsContent>
        <TabsContent value="users"><UserManagement /></TabsContent>
        <TabsContent value="modules"><ModuleSettings /><BrainDbToggle /></TabsContent>
        <TabsContent value="notifications"><NotificationSettings /></TabsContent>
        <TabsContent value="llm"><LLMSettings /></TabsContent>
        <TabsContent value="autodesk"><AutodeskAPISettings /></TabsContent>
        <TabsContent value="skills"><SkillManagement /></TabsContent>
        <TabsContent value="theme"><ThemeSettings /></TabsContent>
        <TabsContent value="sidebar"><SidebarManagement /></TabsContent>
        <TabsContent value="logs"><SystemLogs /></TabsContent>
      </Tabs>
    </div>
  );
}

function ThemeSettings() {
  const { theme, setTheme } = useAppTheme();
  const [selected, setSelected] = useState<ThemeId>(theme);

  return (
    <Card>
      <CardContent className="py-6">
        <div className="space-y-5">
          <div>
            <h3 className="text-[15px] font-semibold" style={{ color: "var(--color-text-primary)" }}>테마 선택</h3>
            <p className="text-[13px] mt-1" style={{ color: "var(--color-text-tertiary)" }}>
              인터페이스 테마를 변경합니다. 저장 후 즉시 적용됩니다.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {themes.map((t) => (
              <button
                key={t.id}
                onClick={() => setSelected(t.id)}
                className="relative text-left p-4 rounded-xl border-2 transition-all"
                style={{
                  borderColor: selected === t.id ? "var(--color-primary)" : "var(--color-border-base)",
                  background: selected === t.id ? "var(--color-primary-light)" : "var(--color-surface)",
                }}
              >
                {selected === t.id && (
                  <div className="absolute top-3 right-3 w-5 h-5 rounded-full flex items-center justify-center" style={{ background: "var(--color-primary)" }}>
                    <Check className="w-3 h-3 text-white" />
                  </div>
                )}
                {/* Preview swatch */}
                <div className="flex gap-1.5 mb-3">
                  <div className="w-8 h-8 rounded-lg" style={{ background: t.preview.bg, border: "1px solid rgba(0,0,0,0.08)" }} />
                  <div className="w-8 h-8 rounded-lg" style={{ background: t.preview.surface, border: "1px solid rgba(0,0,0,0.08)" }} />
                  <div className="w-8 h-8 rounded-lg" style={{ background: t.preview.accent }} />
                </div>
                <p className="text-[14px] font-semibold" style={{ color: "var(--color-text-primary)" }}>{t.name}</p>
                <p className="text-[12px] mt-0.5" style={{ color: "var(--color-text-tertiary)" }}>{t.description}</p>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 pt-2">
            <Button
              onClick={() => {
                setTheme(selected);
                toast.success("테마가 변경되었습니다.");
              }}
              disabled={selected === theme}
            >
              저장
            </Button>
            {selected !== theme && (
              <span className="text-[12px]" style={{ color: "var(--color-text-tertiary)" }}>변경사항이 있습니다</span>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

interface MenuDef { href: string; label: string; icon: string; description: string; children?: { href: string; label: string; icon: string }[]; }
interface CustomRole { name: string; allowed_menus: string[]; }

function UserManagement() {
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [permDialogOpen, setPermDialogOpen] = useState(false);
  const [bulkPermOpen, setBulkPermOpen] = useState(false);
  const [roleDialogOpen, setRoleDialogOpen] = useState(false);
  const [editUser, setEditUser] = useState<User | null>(null);
  const [form, setForm] = useState({ name: "", email: "", role: "user", password: "", password_confirm: "", custom_role: "" });
  const [changePassword, setChangePassword] = useState(false);
  const [permMenus, setPermMenus] = useState<string[]>([]);
  const [bulkPermMenus, setBulkPermMenus] = useState<string[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [bulkRole, setBulkRole] = useState("");
  const [bulkLoading, setBulkLoading] = useState(false);
  const [menuDefs, setMenuDefs] = useState<MenuDef[]>([]);
  const [customRoles, setCustomRoles] = useState<CustomRole[]>([]);
  const [newRoleName, setNewRoleName] = useState("");
  const [newRoleMenus, setNewRoleMenus] = useState<string[]>([]);
  const [tooltip, setTooltip] = useState<{ text: string; x: number; y: number } | null>(null);

  const { data, loading, refetch } = useApi<User[]>(() => api.get("/api/admin/users"), []);

  useEffect(() => {
    api.get<MenuDef[]>("/api/admin/menu-definitions").then(setMenuDefs).catch(() => {});
    api.get<CustomRole[]>("/api/admin/custom-roles").then(setCustomRoles).catch(() => {});
  }, []);

  const filtered = (data || []).filter(u => !search || u.name.includes(search) || u.email.includes(search));

  const toggleSelect = (id: number) => {
    setSelectedIds(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  };
  const toggleAll = () => {
    if (selectedIds.size === filtered.length) setSelectedIds(new Set());
    else setSelectedIds(new Set(filtered.map(u => u.id)));
  };

  const bulkChangeRole = async () => {
    if (!bulkRole || selectedIds.size === 0) return;
    setBulkLoading(true);
    try {
      await Promise.all(Array.from(selectedIds).map(id => api.put(`/api/admin/users/${id}`, { role: bulkRole })));
      toast.success(`${selectedIds.size}명 역할 변경 완료`); setSelectedIds(new Set()); setBulkRole(""); refetch();
    } catch (e: any) { toast.error(e.message); }
    setBulkLoading(false);
  };

  const toggleUserActive = async (userId: number, currentActive: boolean) => {
    try { await api.put(`/api/admin/users/${userId}`, { is_active: !currentActive }); toast.success(!currentActive ? "활성화 완료" : "비활성화 완료"); refetch(); }
    catch (e: any) { toast.error(e.message); }
  };

  const bulkToggleActive = async (active: boolean) => {
    if (selectedIds.size === 0) return;
    setBulkLoading(true);
    try {
      await Promise.all(Array.from(selectedIds).map(id => api.put(`/api/admin/users/${id}`, { is_active: active })));
      toast.success(`${selectedIds.size}명 ${active ? "활성화" : "비활성화"} 완료`); setSelectedIds(new Set()); refetch();
    } catch (e: any) { toast.error(e.message); }
    setBulkLoading(false);
  };

  const openDialog = (u?: User) => {
    if (u) { setEditUser(u); setForm({ name: u.name, email: u.email, role: u.role, password: "", password_confirm: "", custom_role: u.custom_role || "" }); setChangePassword(false); }
    else { setEditUser(null); setForm({ name: "", email: "", role: "user", password: "", password_confirm: "", custom_role: "" }); setChangePassword(false); }
    setDialogOpen(true);
  };

  const openPermDialog = (u: User) => {
    setEditUser(u);
    try { setPermMenus(u.allowed_menus ? JSON.parse(u.allowed_menus) : []); } catch { setPermMenus([]); }
    setPermDialogOpen(true);
  };

  const savePerms = async () => {
    if (!editUser) return;
    try {
      await api.put(`/api/admin/users/${editUser.id}`, { allowed_menus: JSON.stringify(permMenus) });
      toast.success("권한 저장 완료"); setPermDialogOpen(false); refetch();
    } catch (e: any) { toast.error(e.message); }
  };

  const saveBulkPerms = async () => {
    if (selectedIds.size === 0) return;
    setBulkLoading(true);
    try {
      await api.put("/api/admin/users/bulk-permissions", { user_ids: Array.from(selectedIds), allowed_menus: JSON.stringify(bulkPermMenus) });
      toast.success(`${selectedIds.size}명 권한 일괄 적용 완료`); setBulkPermOpen(false); setSelectedIds(new Set()); refetch();
    } catch (e: any) { toast.error(e.message); }
    setBulkLoading(false);
  };

  const applyRole = (menus: string[], setter: (v: string[]) => void) => (roleName: string) => {
    const role = customRoles.find(r => r.name === roleName);
    if (role) setter([...role.allowed_menus]);
  };

  const saveCustomRole = async () => {
    if (!newRoleName) { toast.error("역할 이름을 입력하세요"); return; }
    const updated = [...customRoles.filter(r => r.name !== newRoleName), { name: newRoleName, allowed_menus: newRoleMenus }];
    try {
      await api.put("/api/admin/custom-roles", updated);
      setCustomRoles(updated); toast.success(`역할 '${newRoleName}' 저장 완료`); setNewRoleName(""); setNewRoleMenus([]);
    } catch (e: any) { toast.error(e.message); }
  };

  const deleteCustomRole = async (name: string) => {
    const updated = customRoles.filter(r => r.name !== name);
    try { await api.put("/api/admin/custom-roles", updated); setCustomRoles(updated); toast.success("삭제 완료"); }
    catch (e: any) { toast.error(e.message); }
  };

  const save = async () => {
    if (!form.name || !form.email) { toast.error("이름과 이메일을 입력하세요."); return; }
    try {
      if (editUser) {
        const payload: Record<string, string> = { name: form.name, email: form.email, role: form.role };
        if (changePassword) {
          if (!form.password) { toast.error("비밀번호를 입력하세요."); return; }
          if (form.password.length < 6) { toast.error("비밀번호는 최소 6자 이상이어야 합니다."); return; }
          if (form.password !== form.password_confirm) { toast.error("비밀번호가 일치하지 않습니다."); return; }
          payload.password = form.password;
        }
        if (form.custom_role) payload.custom_role = form.custom_role;
        await api.put(`/api/admin/users/${editUser.id}`, payload);
      } else {
        if (!form.password) { toast.error("비밀번호를 입력하세요."); return; }
        if (form.password !== form.password_confirm) { toast.error("비밀번호가 일치하지 않습니다."); return; }
        await api.post("/api/admin/users", form);
      }
      toast.success("저장되었습니다."); setDialogOpen(false); refetch();
    } catch (e: any) { toast.error(e.message); }
  };

  const deleteUser = async (id: number) => {
    try { await api.delete(`/api/admin/users/${id}`); toast.success("삭제되었습니다."); refetch(); }
    catch (e: any) { toast.error(e.message); }
  };

  const roleLabel: Record<string, string> = { admin: "관리자", manager: "매니저", user: "사용자" };

  const toggleMenu = (href: string, list: string[], setter: (v: string[]) => void) => {
    setter(list.includes(href) ? list.filter(h => h !== href) : [...list, href]);
  };

  const selectAllMenus = (setter: (v: string[]) => void) => setter(menuDefs.map(m => m.href));
  const clearAllMenus = (setter: (v: string[]) => void) => setter([]);

  const showTooltip = (e: React.MouseEvent, text: string) => {
    if (!text) return;
    setTooltip({ text, x: e.clientX + 12, y: e.clientY - 10 });
  };
  const hideTooltip = () => setTooltip(null);

  const getUserPermCount = (u: User) => {
    try { return u.allowed_menus ? JSON.parse(u.allowed_menus).length : 0; } catch { return 0; }
  };

  // ── 메뉴 체크박스 렌더러 ──
  const renderMenuCheckboxes = (selected: string[], setter: (v: string[]) => void) => (
    <div className="space-y-1 max-h-[300px] overflow-y-auto">
      <div className="flex gap-2 mb-3">
        <button onClick={() => selectAllMenus(setter)} className="text-xs text-blue-600 hover:underline">전체 선택</button>
        <button onClick={() => clearAllMenus(setter)} className="text-xs text-red-500 hover:underline">전체 해제</button>
        {customRoles.length > 0 && (
          <select onChange={e => { if (e.target.value) applyRole(selected, setter)(e.target.value); e.target.value = ""; }} className="text-xs px-2 py-1 rounded" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border)", color: "var(--color-text-primary)" }}>
            <option value="">역할 템플릿 적용...</option>
            {customRoles.map(r => <option key={r.name} value={r.name}>{r.name} ({r.allowed_menus.length}개)</option>)}
          </select>
        )}
      </div>
      {menuDefs.map(m => (
        <label key={m.href}
          className="flex items-center gap-2.5 px-3 py-2 rounded-lg cursor-pointer transition-colors hover:bg-gray-50 dark:hover:bg-gray-800"
          style={{ background: selected.includes(m.href) ? "var(--color-primary-light)" : "transparent" }}
          onMouseEnter={e => showTooltip(e, m.description)}
          onMouseMove={e => showTooltip(e, m.description)}
          onMouseLeave={hideTooltip}
        >
          <input type="checkbox" checked={selected.includes(m.href)} onChange={() => toggleMenu(m.href, selected, setter)} className="rounded w-4 h-4 accent-blue-600" />
          <span className="text-sm font-medium" style={{ color: "var(--color-text-primary)" }}>{m.label}</span>
          <span className="text-[10px] ml-auto font-mono" style={{ color: "var(--color-text-muted)" }}>{m.href}</span>
        </label>
      ))}
    </div>
  );

  return (
    <>
      {/* 글로벌 툴팁 */}
      {tooltip && (
        <div className="fixed z-[9999] px-3 py-2 rounded-lg shadow-lg text-xs max-w-[280px] pointer-events-none"
          style={{ left: tooltip.x, top: tooltip.y, background: "#1e293b", color: "#e2e8f0" }}>
          {tooltip.text}
        </div>
      )}

      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 mb-4">
        <SearchInput onSearch={setSearch} placeholder="이름/이메일 검색..." className="w-full sm:w-64" />
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setRoleDialogOpen(true)} className="text-xs"><Shield className="w-4 h-4" /> 역할 관리</Button>
          <Button variant="accent" onClick={() => openDialog()}><Plus className="w-4 h-4" /> 사용자 추가</Button>
        </div>
      </div>

      {selectedIds.size > 0 && (
        <div className="flex flex-wrap items-center gap-3 mb-4 p-3 rounded-xl" style={{ background: "var(--color-primary-light)", border: "1px solid var(--color-primary)" }}>
          <span className="text-[13px] font-semibold" style={{ color: "var(--color-primary)" }}>{selectedIds.size}명 선택</span>
          <div className="flex flex-wrap items-center gap-2 ml-auto">
            <Select value={bulkRole} onChange={(e) => setBulkRole(e.target.value)} className="w-28 h-8 text-xs">
              <option value="">역할 선택</option>
              <option value="admin">관리자</option>
              <option value="manager">매니저</option>
              <option value="user">사용자</option>
            </Select>
            <Button variant="outline" onClick={bulkChangeRole} disabled={!bulkRole || bulkLoading} className="h-8 text-xs">역할 변경</Button>
            <Button variant="outline" onClick={() => { setBulkPermMenus([]); setBulkPermOpen(true); }} className="h-8 text-xs"><Shield className="w-3 h-3" /> 일괄 권한</Button>
            <Button variant="outline" onClick={() => bulkToggleActive(true)} disabled={bulkLoading} className="h-8 text-xs">활성화</Button>
            <Button variant="outline" onClick={() => bulkToggleActive(false)} disabled={bulkLoading} className="h-8 text-xs">비활성화</Button>
            <button onClick={() => setSelectedIds(new Set())} className="p-1 rounded hover:bg-gray-200 dark:hover:bg-gray-600"><X className="w-4 h-4" style={{ color: "var(--color-text-muted)" }} /></button>
          </div>
        </div>
      )}

      {loading ? <Skeleton className="h-64 w-full" /> : (
        <Table>
          <TableHeader>
            <tr>
              <TableHead className="w-10"><input type="checkbox" checked={filtered.length > 0 && selectedIds.size === filtered.length} onChange={toggleAll} className="rounded" /></TableHead>
              <TableHead>이름</TableHead><TableHead>이메일</TableHead><TableHead>역할</TableHead><TableHead>권한</TableHead><TableHead>상태</TableHead><TableHead></TableHead>
            </tr>
          </TableHeader>
          <TableBody>
            {filtered.map((u) => (
              <TableRow key={u.id} className={selectedIds.has(u.id) ? "bg-blue-50 dark:bg-blue-900/10" : ""}>
                <TableCell><input type="checkbox" checked={selectedIds.has(u.id)} onChange={() => toggleSelect(u.id)} className="rounded" /></TableCell>
                <TableCell className="font-medium">{u.name}
                  {u.custom_role && <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded-full" style={{ background: "var(--color-primary-light)", color: "var(--color-primary)" }}>{u.custom_role}</span>}
                </TableCell>
                <TableCell className="text-sm">{u.email}</TableCell>
                <TableCell><Badge color={u.role === "admin" ? "purple" : u.role === "manager" ? "blue" : "gray"}>{roleLabel[u.role] || u.role}</Badge></TableCell>
                <TableCell>
                  <button onClick={() => openPermDialog(u)}
                    className="flex items-center gap-1 text-xs px-2 py-1 rounded-md transition-colors hover:bg-blue-50 dark:hover:bg-blue-900/20"
                    style={{ color: getUserPermCount(u) > 0 ? "var(--color-primary)" : "var(--color-text-muted)" }}
                    onMouseEnter={e => {
                      const count = getUserPermCount(u);
                      showTooltip(e, count > 0 ? `${count}개 메뉴 접근 가능 (클릭하여 편집)` : "권한 미설정 (역할 기본값 적용 중, 클릭하여 편집)");
                    }}
                    onMouseMove={e => {
                      const count = getUserPermCount(u);
                      showTooltip(e, count > 0 ? `${count}개 메뉴 접근 가능` : "권한 미설정 (역할 기본값)");
                    }}
                    onMouseLeave={hideTooltip}
                  >
                    <Shield className="w-3.5 h-3.5" />
                    {getUserPermCount(u) > 0 ? `${getUserPermCount(u)}개` : "기본"}
                  </button>
                </TableCell>
                <TableCell>
                  <button onClick={() => toggleUserActive(u.id, u.is_active)}
                    className="flex items-center gap-1.5 cursor-pointer"
                    onMouseEnter={e => showTooltip(e, u.is_active ? "클릭하여 비활성화 (로그인 차단)" : "클릭하여 활성화 (로그인 허용)")}
                    onMouseMove={e => showTooltip(e, u.is_active ? "클릭: 비활성화" : "클릭: 활성화")}
                    onMouseLeave={hideTooltip}
                  >
                    <div className={`rounded-full relative transition-colors ${u.is_active ? "bg-emerald-500" : "bg-gray-300"}`} style={{ width: 36, height: 20 }}>
                      <span className={`absolute top-[3px] w-[14px] h-[14px] rounded-full bg-white shadow transition-transform ${u.is_active ? "left-[19px]" : "left-[3px]"}`} />
                    </div>
                    <span className={`text-xs font-medium ${u.is_active ? "text-emerald-600" : "text-gray-400"}`}>{u.is_active ? "활성" : "비활성"}</span>
                  </button>
                </TableCell>
                <TableCell>
                  <div className="flex gap-1">
                    <button onClick={() => openDialog(u)} className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"
                      onMouseEnter={e => showTooltip(e, "사용자 정보 수정")} onMouseLeave={hideTooltip}><Edit2 className="w-4 h-4 text-gray-400" /></button>
                    <button onClick={() => openPermDialog(u)} className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"
                      onMouseEnter={e => showTooltip(e, "메뉴 접근 권한 설정")} onMouseLeave={hideTooltip}><Shield className="w-4 h-4 text-blue-400" /></button>
                    <button onClick={() => deleteUser(u.id)} className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"
                      onMouseEnter={e => showTooltip(e, "사용자 삭제")} onMouseLeave={hideTooltip}><Trash2 className="w-4 h-4 text-red-400" /></button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      {/* 사용자 추가/수정 다이얼로그 */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} title={editUser ? "사용자 수정" : "사용자 추가"}>
        <div className="space-y-3">
          <div><Label>이름</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div><Label>이메일</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <div>
            <Label>시스템 역할</Label>
            <Select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              <option value="admin">관리자</option>
              <option value="manager">매니저</option>
              <option value="user">사용자</option>
            </Select>
          </div>
          <div>
            <Label>커스텀 역할 (표시용)</Label>
            <Input value={form.custom_role} onChange={(e) => setForm({ ...form, custom_role: e.target.value })} placeholder="예: 영업팀장, 기술지원 담당..." />
          </div>
          {editUser ? (
            <div className="space-y-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={changePassword} onChange={(e) => { setChangePassword(e.target.checked); if (!e.target.checked) setForm({ ...form, password: "", password_confirm: "" }); }} className="rounded" />
                <span className="text-sm font-medium" style={{ color: "var(--color-text-primary)" }}>비밀번호 변경</span>
              </label>
              {changePassword && (
                <div className="space-y-2 pl-6">
                  <div><Label>새 비밀번호</Label><Input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="최소 6자" /></div>
                  <div><Label>비밀번호 확인</Label><Input type="password" value={form.password_confirm} onChange={(e) => setForm({ ...form, password_confirm: e.target.value })} placeholder="비밀번호 재입력" /></div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <div><Label>비밀번호</Label><Input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="최소 6자" /></div>
              <div><Label>비밀번호 확인</Label><Input type="password" value={form.password_confirm} onChange={(e) => setForm({ ...form, password_confirm: e.target.value })} placeholder="비밀번호 재입력" /></div>
            </div>
          )}
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => setDialogOpen(false)}>취소</Button>
            <Button variant="accent" onClick={save}>저장</Button>
          </div>
        </div>
      </Dialog>

      {/* 개별 권한 설정 다이얼로그 */}
      <Dialog open={permDialogOpen} onClose={() => setPermDialogOpen(false)} title={`권한 설정 — ${editUser?.name || ""}`}>
        <div className="space-y-4">
          <p className="text-xs" style={{ color: "var(--color-text-muted)" }}>이 사용자가 접근할 수 있는 메뉴를 선택하세요. 선택하지 않으면 역할 기본값이 적용됩니다.</p>
          {renderMenuCheckboxes(permMenus, setPermMenus)}
          <div className="text-xs" style={{ color: "var(--color-text-muted)" }}>선택됨: {permMenus.length}개 메뉴</div>
          <div className="flex justify-between pt-2">
            <button onClick={() => { setPermMenus([]); }} className="text-xs text-amber-600 hover:underline">기본값으로 초기화</button>
            <div className="flex gap-3">
              <Button variant="outline" onClick={() => setPermDialogOpen(false)}>취소</Button>
              <Button variant="accent" onClick={savePerms}>저장</Button>
            </div>
          </div>
        </div>
      </Dialog>

      {/* 일괄 권한 설정 다이얼로그 */}
      <Dialog open={bulkPermOpen} onClose={() => setBulkPermOpen(false)} title={`일괄 권한 설정 (${selectedIds.size}명)`}>
        <div className="space-y-4">
          <p className="text-xs" style={{ color: "var(--color-text-muted)" }}>선택한 {selectedIds.size}명에게 동일한 메뉴 접근 권한을 일괄 적용합니다.</p>
          {renderMenuCheckboxes(bulkPermMenus, setBulkPermMenus)}
          <div className="text-xs" style={{ color: "var(--color-text-muted)" }}>선택됨: {bulkPermMenus.length}개 메뉴</div>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => setBulkPermOpen(false)}>취소</Button>
            <Button variant="accent" onClick={saveBulkPerms} disabled={bulkLoading}>일괄 적용</Button>
          </div>
        </div>
      </Dialog>

      {/* 커스텀 역할 관리 다이얼로그 */}
      <Dialog open={roleDialogOpen} onClose={() => setRoleDialogOpen(false)} title="역할 템플릿 관리">
        <div className="space-y-4">
          <p className="text-xs" style={{ color: "var(--color-text-muted)" }}>자주 사용하는 권한 조합을 역할 템플릿으로 저장하세요. 사용자 권한 설정 시 빠르게 적용할 수 있습니다.</p>

          {customRoles.length > 0 && (
            <div className="space-y-2">
              <div className="text-sm font-semibold" style={{ color: "var(--color-text-primary)" }}>등록된 역할</div>
              {customRoles.map(r => (
                <div key={r.name} className="flex items-center justify-between p-3 rounded-lg" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border)" }}>
                  <div>
                    <span className="text-sm font-medium" style={{ color: "var(--color-text-primary)" }}>{r.name}</span>
                    <span className="text-xs ml-2" style={{ color: "var(--color-text-muted)" }}>{r.allowed_menus.length}개 메뉴</span>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {r.allowed_menus.map(href => {
                        const md = menuDefs.find(m => m.href === href);
                        return <span key={href} className="text-[10px] px-1.5 py-0.5 rounded" style={{ background: "var(--color-primary-light)", color: "var(--color-primary)" }}>{md?.label || href}</span>;
                      })}
                    </div>
                  </div>
                  <button onClick={() => deleteCustomRole(r.name)} className="p-1 hover:bg-red-50 rounded"><Trash2 className="w-4 h-4 text-red-400" /></button>
                </div>
              ))}
            </div>
          )}

          <div className="border-t pt-4" style={{ borderColor: "var(--color-border)" }}>
            <div className="text-sm font-semibold mb-3" style={{ color: "var(--color-text-primary)" }}>새 역할 추가</div>
            <Input value={newRoleName} onChange={e => setNewRoleName(e.target.value)} placeholder="역할 이름 (예: 영업팀, 기술지원 리더...)" className="mb-3" />
            {renderMenuCheckboxes(newRoleMenus, setNewRoleMenus)}
            <div className="flex justify-end gap-3 pt-3">
              <Button variant="accent" onClick={saveCustomRole} disabled={!newRoleName}>역할 저장</Button>
            </div>
          </div>
        </div>
      </Dialog>
    </>
  );
}

function ModuleSettings() {
  const [settings, setSettings] = useState<Record<string, boolean>>({});
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    api.get("/api/admin/module-settings").then((data) => { setSettings(data); setLoaded(true); }).catch(() => setLoaded(true));
  }, []);

  const toggle = async (key: string) => {
    const updated = { ...settings, [key]: !settings[key] };
    setSettings(updated);
    try { await api.put("/api/admin/module-settings", updated); toast.success("저장되었습니다."); }
    catch (e: any) { toast.error(e.message); setSettings(settings); }
  };

  return (
    <Card>
      <CardContent className="pt-6">
        <div className="space-y-4 max-w-md">
          {modules.map((m) => (
            <div key={m.key} className="flex items-center justify-between py-2">
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{m.label}</span>
              <button
                onClick={() => toggle(m.key)}
                className={`relative w-11 h-6 rounded-full transition-colors ${settings[m.key] !== false ? "bg-brand-blue" : "bg-gray-300 dark:bg-gray-600"}`}
              >
                <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${settings[m.key] !== false ? "translate-x-5" : ""}`} />
              </button>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function BrainDbToggle() {
  const [enabled, setEnabled] = useState(true);

  useEffect(() => {
    api.get("/api/admin/brain-db-search").then((d: any) => setEnabled(d.enabled !== false)).catch(() => {});
  }, []);

  const toggle = async () => {
    const next = !enabled;
    setEnabled(next);
    try { await api.put("/api/admin/brain-db-search", { enabled: next }); toast.success("저장되었습니다."); }
    catch { setEnabled(!next); }
  };

  return (
    <Card className="mt-4">
      <CardContent className="pt-6">
        <h3 className="text-sm font-semibold mb-3 text-gray-800 dark:text-gray-200">GS-Brain 검색 설정</h3>
        <div className="flex items-center justify-between py-2 max-w-md">
          <div>
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">DB 확장 검색</span>
            <p className="text-xs text-gray-500 mt-0.5">담당자, 이메일, PWS 계정 등 DB 정보 검색 허용</p>
          </div>
          <button
            onClick={toggle}
            className={`relative w-11 h-6 rounded-full transition-colors ${enabled ? "bg-brand-blue" : "bg-gray-300 dark:bg-gray-600"}`}
          >
            <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${enabled ? "translate-x-5" : ""}`} />
          </button>
        </div>
      </CardContent>
    </Card>
  );
}

function NotificationSettings() {
  const [prefs, setPrefs] = useState<Record<string, boolean>>({ license_expiry: true, ticket_assigned: true, deal_won: true, sla_warning: true });

  useEffect(() => {
    api.get("/api/admin/notification-settings").then(setPrefs).catch(() => {});
  }, []);

  const toggle = async (key: string) => {
    const updated = { ...prefs, [key]: !prefs[key] };
    setPrefs(updated);
    try { await api.put("/api/admin/notification-settings", updated); toast.success("저장되었습니다."); }
    catch { setPrefs(prefs); }
  };

  const items = [
    { key: "license_expiry", label: "라이선스 만료 알림" },
    { key: "ticket_assigned", label: "티켓 배정 알림" },
    { key: "deal_won", label: "딜 수주 알림" },
    { key: "sla_warning", label: "SLA 경고 알림" },
  ];

  return (
    <Card>
      <CardContent className="pt-6">
        <div className="space-y-4 max-w-md">
          {items.map((item) => (
            <div key={item.key} className="flex items-center justify-between py-2">
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{item.label}</span>
              <button
                onClick={() => toggle(item.key)}
                className={`relative w-11 h-6 rounded-full transition-colors ${prefs[item.key] ? "bg-brand-blue" : "bg-gray-300 dark:bg-gray-600"}`}
              >
                <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${prefs[item.key] ? "translate-x-5" : ""}`} />
              </button>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

interface LlmProviderData {
  id: number;
  name: string;
  provider_type: string;
  api_base_url: string;
  api_key_set: boolean;
  model: string;
  is_active: boolean;
  is_default: boolean;
}

interface PresetProvider {
  name: string;
  provider_type: string;
  api_base_url: string;
  model: string;
  models: string[];
}

function LLMSettings() {
  const [llmUrl, setLlmUrl] = useState("");
  const [modelName, setModelName] = useState("");
  const [saving, setSaving] = useState(false);
  const [providers, setProviders] = useState<LlmProviderData[]>([]);
  const [presets, setPresets] = useState<PresetProvider[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState({ name: "", provider_type: "", api_base_url: "", api_key: "", model: "" });
  const [testing, setTesting] = useState<number | null>(null);
  const [testResult, setTestResult] = useState<{ id: number; ok: boolean; msg: string } | null>(null);

  const loadProviders = () => {
    api.get("/api/ai/providers").then(setProviders).catch(() => {});
  };

  useEffect(() => {
    api.get("/api/ai/settings").then((d) => { setLlmUrl(d.llm_base_url || ""); setModelName(d.llm_model || ""); }).catch(() => {});
    loadProviders();
    api.get("/api/ai/providers/presets").then(setPresets).catch(() => {});
  }, []);

  const saveLocal = async () => {
    setSaving(true);
    try { await api.put("/api/ai/settings", { llm_base_url: llmUrl, llm_model: modelName }); toast.success("저장되었습니다."); }
    catch (e: any) { toast.error(e.message); }
    finally { setSaving(false); }
  };

  const getPresetModels = (providerType: string, baseUrl: string): string[] => {
    const p = presets.find(pp => pp.provider_type === providerType || pp.api_base_url === baseUrl);
    return p?.models || [];
  };

  const openAdd = (preset?: PresetProvider) => {
    if (preset) {
      setForm({ name: preset.name, provider_type: preset.provider_type, api_base_url: preset.api_base_url, api_key: "", model: preset.model });
    } else {
      setForm({ name: "", provider_type: "openai", api_base_url: "", api_key: "", model: "" });
    }
    setEditId(null);
    setShowAdd(true);
  };

  const openEdit = (p: LlmProviderData) => {
    setForm({ name: p.name, provider_type: p.provider_type, api_base_url: p.api_base_url, api_key: "", model: p.model });
    setEditId(p.id);
    setShowAdd(true);
  };

  const saveProvider = async () => {
    if (!form.name || !form.api_base_url || !form.model) { toast.error("필수 항목을 입력하세요."); return; }
    try {
      if (editId) {
        const payload: Record<string, any> = { name: form.name, provider_type: form.provider_type, api_base_url: form.api_base_url, model: form.model };
        if (form.api_key) payload.api_key = form.api_key;
        await api.put(`/api/ai/providers/${editId}`, payload);
      } else {
        await api.post("/api/ai/providers", form);
      }
      toast.success("저장되었습니다.");
      setShowAdd(false);
      loadProviders();
    } catch (e: any) { toast.error(e.message); }
  };

  const deleteProvider = async (id: number) => {
    try { await api.delete(`/api/ai/providers/${id}`); toast.success("삭제되었습니다."); loadProviders(); }
    catch (e: any) { toast.error(e.message); }
  };

  const setDefault = async (id: number) => {
    try { await api.post(`/api/ai/providers/${id}/set-default`); toast.success("기본 LLM으로 설정되었습니다."); loadProviders(); }
    catch (e: any) { toast.error(e.message); }
  };

  const testProvider = async (id: number) => {
    setTesting(id);
    setTestResult(null);
    try {
      const r = await api.post(`/api/ai/providers/${id}/test`);
      setTestResult({ id, ok: r.success, msg: r.success ? r.response : r.error });
    } catch (e: any) { setTestResult({ id, ok: false, msg: e.message }); }
    finally { setTesting(null); }
  };

  const toggleActive = async (p: LlmProviderData) => {
    try { await api.put(`/api/ai/providers/${p.id}`, { is_active: !p.is_active }); loadProviders(); }
    catch (e: any) { toast.error(e.message); }
  };

  const providerIcon: Record<string, string> = {
    openai: "GPT", google: "G", anthropic: "C", perplexity: "P", deepseek: "DS", moonshot: "K",
  };

  const existingTypes = new Set(providers.map(p => p.api_base_url));

  const modelOptions = getPresetModels(form.provider_type, form.api_base_url);

  return (
    <div className="space-y-6">
      {/* Local LLM */}
      <Card>
        <CardContent className="pt-6 space-y-4 max-w-lg">
          <h3 className="text-[15px] font-semibold" style={{ color: "var(--color-text-primary)" }}>로컬 LLM (Ollama)</h3>
          <div><Label>LLM 서버 URL</Label><Input value={llmUrl} onChange={(e) => setLlmUrl(e.target.value)} placeholder="http://localhost:11434" /></div>
          <div><Label>모델명</Label><Input value={modelName} onChange={(e) => setModelName(e.target.value)} placeholder="llama3" /></div>
          <Button variant="accent" onClick={saveLocal} disabled={saving}>{saving ? "저장 중..." : "저장"}</Button>
        </CardContent>
      </Card>

      {/* Commercial LLM Providers */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-[15px] font-semibold" style={{ color: "var(--color-text-primary)" }}>상용 LLM API</h3>
              <p className="text-[12px] mt-0.5" style={{ color: "var(--color-text-tertiary)" }}>API 키를 등록하면 CRM AI 기능에서 사용됩니다</p>
            </div>
            <div className="relative group">
              <Button variant="accent" onClick={() => setShowAdd(!showAdd)} className="gap-1.5">
                <Plus className="w-4 h-4" /> 추가
              </Button>
            </div>
          </div>

          {/* Preset quick-add buttons */}
          {!showAdd && (
            <div className="flex flex-wrap gap-2 mb-5">
              {presets.filter(p => !existingTypes.has(p.api_base_url)).map((p) => (
                <button
                  key={p.name}
                  onClick={() => openAdd(p)}
                  className="px-3 py-1.5 text-[12px] font-medium rounded-lg border transition-colors hover:border-blue-400"
                  style={{ borderColor: "var(--color-border-base)", color: "var(--color-text-secondary)", background: "var(--color-surface)" }}
                >
                  + {p.name}
                </button>
              ))}
            </div>
          )}

          {/* Add/Edit form */}
          {showAdd && (
            <div className="mb-5 p-4 rounded-xl" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border-base)" }}>
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-[13px] font-semibold" style={{ color: "var(--color-text-primary)" }}>{editId ? "LLM 수정" : "LLM 추가"}</h4>
                <button onClick={() => setShowAdd(false)}><X className="w-4 h-4" style={{ color: "var(--color-text-muted)" }} /></button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>이름</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="OpenAI" /></div>
                <div>
                  <Label>Provider 유형</Label>
                  <Select value={form.provider_type} onChange={(e) => setForm({ ...form, provider_type: e.target.value })}>
                    <option value="openai">OpenAI 호환</option>
                    <option value="anthropic">Anthropic</option>
                    <option value="google">Google</option>
                  </Select>
                </div>
                <div className="col-span-2"><Label>API Base URL</Label><Input value={form.api_base_url} onChange={(e) => setForm({ ...form, api_base_url: e.target.value })} placeholder="https://api.openai.com/v1" /></div>
                <div className="col-span-2"><Label>API Key</Label><Input type="password" value={form.api_key} onChange={(e) => setForm({ ...form, api_key: e.target.value })} placeholder={editId ? "(변경 시 입력)" : "sk-..."} /></div>
                <div className="col-span-2">
                  <Label>모델</Label>
                  {modelOptions.length > 0 ? (
                    <Select value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })}>
                      {modelOptions.map((m) => <option key={m} value={m}>{m}</option>)}
                    </Select>
                  ) : (
                    <Input value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} placeholder="모델명 입력" />
                  )}
                </div>
              </div>
              <div className="flex justify-end gap-2 mt-4">
                <Button variant="outline" onClick={() => setShowAdd(false)}>취소</Button>
                <Button variant="accent" onClick={saveProvider}>저장</Button>
              </div>
            </div>
          )}

          {/* Provider list */}
          <div className="space-y-3">
            {providers.map((p) => (
              <div
                key={p.id}
                className="flex items-center gap-4 p-4 rounded-xl transition-all"
                style={{
                  background: "var(--color-surface)",
                  border: p.is_default ? "2px solid var(--color-primary)" : "1px solid var(--color-border-base)",
                }}
              >
                <div className="w-10 h-10 rounded-lg flex items-center justify-center text-[11px] font-bold"
                  style={{ background: p.is_active ? "var(--color-primary-light)" : "var(--color-bg-secondary)", color: p.is_active ? "var(--color-primary)" : "var(--color-text-muted)" }}>
                  {providerIcon[p.provider_type] || p.name.slice(0, 2).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-semibold" style={{ color: "var(--color-text-primary)" }}>{p.name}</span>
                    {p.is_default && <Badge color="blue">기본</Badge>}
                    <Badge color={p.is_active ? "green" : "gray"}>{p.is_active ? "활성" : "비활성"}</Badge>
                    {p.api_key_set && <Badge color="green">키 등록됨</Badge>}
                  </div>
                  <p className="text-[11px] mt-0.5" style={{ color: "var(--color-text-muted)" }}>{p.model} · {p.api_base_url}</p>
                  {testResult?.id === p.id && (
                    <p className={`text-[11px] mt-1 ${testResult.ok ? "text-emerald-600" : "text-red-500"}`}>
                      {testResult.ok ? "연결 성공: " : "연결 실패: "}{testResult.msg.slice(0, 100)}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <button onClick={() => testProvider(p.id)} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700" title="연결 테스트">
                    {testing === p.id ? <Loader2 className="w-4 h-4 animate-spin" style={{ color: "var(--color-text-muted)" }} /> : <TestTube className="w-4 h-4" style={{ color: "var(--color-text-muted)" }} />}
                  </button>
                  <button onClick={() => setDefault(p.id)} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700" title="기본으로 설정">
                    <Star className={`w-4 h-4 ${p.is_default ? "fill-yellow-400 text-yellow-400" : ""}`} style={p.is_default ? {} : { color: "var(--color-text-muted)" }} />
                  </button>
                  <button onClick={() => toggleActive(p)} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700" title={p.is_active ? "비활성화" : "활성화"}>
                    <div className={`w-8 h-4.5 rounded-full relative transition-colors ${p.is_active ? "bg-emerald-500" : "bg-gray-300"}`} style={{ width: 32, height: 18 }}>
                      <span className={`absolute top-0.5 w-3.5 h-3.5 rounded-full bg-white shadow transition-transform ${p.is_active ? "left-[15px]" : "left-0.5"}`} style={{ width: 14, height: 14 }} />
                    </div>
                  </button>
                  <button onClick={() => openEdit(p)} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"><Edit2 className="w-4 h-4" style={{ color: "var(--color-text-muted)" }} /></button>
                  <button onClick={() => deleteProvider(p.id)} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"><Trash2 className="w-4 h-4 text-red-400" /></button>
                </div>
              </div>
            ))}
            {providers.length === 0 && (
              <p className="text-center py-8 text-[13px]" style={{ color: "var(--color-text-muted)" }}>등록된 상용 LLM이 없습니다. 위의 버튼으로 추가하세요.</p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function AutodeskAPISettings() {
  const [status, setStatus] = useState<{ configured: boolean; authenticated: boolean; partner_csn: string; token_expires: string | null; sync_schedule?: string; last_sync?: string; next_sync?: string; sync_method?: string } | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState<any>(null);
  const [authorizing, setAuthorizing] = useState(false);

  const loadStatus = () => {
    api.get("/api/autodesk/status").then(setStatus).catch(() => {});
  };

  useEffect(() => { loadStatus(); }, []);

  const handleGetToken = async () => {
    setAuthorizing(true);
    try {
      const r = await api.post("/api/autodesk/token");
      if (r.status === "success") {
        toast.success(`PWS 토큰 발급 성공 (만료: ${r.expires_in}초)`);
        loadStatus();
      } else {
        toast.error(`실패: ${r.fault?.faultstring || r.message || JSON.stringify(r)}`);
      }
    } catch (e: any) { toast.error(e.message); }
    setAuthorizing(false);
  };

  const handleSync = async () => {
    setSyncing(true);
    setSyncResult(null);
    try {
      const r = await api.post("/api/autodesk/sync");
      setSyncResult(r);
      if (r.error) toast.error(`동기화 실패: ${r.error}`);
      else toast.success(`동기화 완료: ${r.accounts_created + r.accounts_updated}건 처리`);
    } catch (e: any) { toast.error(e.message); }
    setSyncing(false);
    loadStatus();
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-[15px] font-semibold" style={{ color: "var(--color-text-primary)" }}>Autodesk Partner Center API</h3>
              <p className="text-[12px] mt-0.5" style={{ color: "var(--color-text-tertiary)" }}>PWS 거래처/구독/기회 데이터를 자동 동기화합니다</p>
            </div>
          </div>

          {/* 연결 상태 */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            <div className="p-4 rounded-xl" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border-soft)" }}>
              <p className="text-[11px] font-medium uppercase tracking-wider" style={{ color: "var(--color-text-muted)" }}>설정 상태</p>
              <p className="text-[15px] font-bold mt-1" style={{ color: status?.configured ? "var(--color-success, #10b981)" : "var(--color-error, #ef4444)" }}>
                {status?.configured ? "설정 완료" : "미설정"}
              </p>
            </div>
            <div className="p-4 rounded-xl" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border-soft)" }}>
              <p className="text-[11px] font-medium uppercase tracking-wider" style={{ color: "var(--color-text-muted)" }}>인증 상태</p>
              <p className="text-[15px] font-bold mt-1" style={{ color: status?.authenticated ? "var(--color-success, #10b981)" : "var(--color-text-muted)" }}>
                {status?.authenticated ? "인증됨" : "미인증"}
              </p>
              {status?.token_expires && status.authenticated && (
                <p className="text-[10px] mt-0.5" style={{ color: "var(--color-text-muted)" }}>
                  만료: {new Date(status.token_expires).toLocaleString("ko-KR")}
                </p>
              )}
            </div>
            <div className="p-4 rounded-xl" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border-soft)" }}>
              <p className="text-[11px] font-medium uppercase tracking-wider" style={{ color: "var(--color-text-muted)" }}>파트너 CSN</p>
              <p className="text-[15px] font-bold mt-1 font-mono" style={{ color: "var(--color-text-primary)" }}>
                {status?.partner_csn || "-"}
              </p>
            </div>
          </div>

          {/* 동기화 스케줄 */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            <div className="p-4 rounded-xl" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border-soft)" }}>
              <p className="text-[11px] font-medium uppercase tracking-wider" style={{ color: "var(--color-text-muted)" }}>동기화 빈도</p>
              <p className="text-[13px] font-bold mt-1" style={{ color: "var(--color-text-primary)" }}>
                {status?.sync_schedule || "미설정"}
              </p>
            </div>
            <div className="p-4 rounded-xl" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border-soft)" }}>
              <p className="text-[11px] font-medium uppercase tracking-wider" style={{ color: "var(--color-text-muted)" }}>마지막 동기화</p>
              <p className="text-[13px] font-bold mt-1" style={{ color: "var(--color-text-primary)" }}>
                {status?.last_sync ? new Date(status.last_sync).toLocaleString("ko-KR") : "없음"}
              </p>
            </div>
            <div className="p-4 rounded-xl" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border-soft)" }}>
              <p className="text-[11px] font-medium uppercase tracking-wider" style={{ color: "var(--color-text-muted)" }}>다음 동기화</p>
              <p className="text-[13px] font-bold mt-1" style={{ color: "var(--color-text-primary)" }}>
                {status?.next_sync ? new Date(status.next_sync).toLocaleString("ko-KR") : "-"}
              </p>
            </div>
          </div>

          {/* 액션 버튼 */}
          <div className="flex flex-wrap gap-3 mb-6">
            <Button variant="outline" onClick={handleGetToken} disabled={authorizing} className="gap-1.5">
              <Link2 className="w-3.5 h-3.5" />
              {authorizing ? "..." : "PWS 토큰 발급"}
            </Button>
            <Button variant="accent" onClick={handleSync} disabled={syncing} className="gap-1.5">
              {syncing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              {syncing ? "동기화 중..." : "전체 동기화 실행"}
            </Button>
          </div>

          {/* 동기화 결과 */}
          {syncResult && (
            <div className="p-4 rounded-xl text-[12px]" style={{
              background: syncResult.error ? "rgba(239,68,68,0.08)" : "rgba(16,185,129,0.08)",
              border: `1px solid ${syncResult.error ? "rgba(239,68,68,0.2)" : "rgba(16,185,129,0.2)"}`,
            }}>
              {syncResult.error ? (
                <div>
                  <p className="font-semibold text-red-600">동기화 실패</p>
                  <p className="mt-1" style={{ color: "var(--color-text-secondary)" }}>{syncResult.error}</p>
                  {syncResult.authorize_url && (
                    <a href={syncResult.authorize_url} target="_blank" rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 mt-2 text-blue-600 hover:underline">
                      Autodesk 로그인 필요 <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div><span style={{ color: "var(--color-text-muted)" }}>신규 계정</span><p className="font-bold text-emerald-600">{syncResult.accounts_created}</p></div>
                  <div><span style={{ color: "var(--color-text-muted)" }}>업데이트 계정</span><p className="font-bold" style={{ color: "var(--color-text-primary)" }}>{syncResult.accounts_updated}</p></div>
                  <div><span style={{ color: "var(--color-text-muted)" }}>신규 기회</span><p className="font-bold text-emerald-600">{syncResult.opportunities_created}</p></div>
                  <div><span style={{ color: "var(--color-text-muted)" }}>업데이트 기회</span><p className="font-bold" style={{ color: "var(--color-text-primary)" }}>{syncResult.opportunities_updated}</p></div>
                  {syncResult.sync_method && <div className="col-span-4"><span style={{ color: "var(--color-text-muted)" }}>동기화 방법: {syncResult.sync_method}</span></div>}
                  {syncResult.errors > 0 && <div className="col-span-4"><span className="text-red-500">오류 {syncResult.errors}건</span></div>}
                </div>
              )}
            </div>
          )}

          {/* 설명 */}
          <div className="mt-6 p-4 rounded-xl" style={{ background: "var(--color-bg-secondary)" }}>
            <h4 className="text-[12px] font-semibold mb-2" style={{ color: "var(--color-text-primary)" }}>연동 가이드</h4>
            <ul className="space-y-1.5 text-[11px]" style={{ color: "var(--color-text-secondary)" }}>
              <li>1. <strong>PWS 토큰 발급</strong>: HMAC 서명 인증으로 Enterprise API 토큰을 자동 발급합니다.</li>
              <li>2. <strong>전체 동기화</strong>: 토큰 발급 후 동기화를 실행하면 거래처/구독/기회 데이터가 CRM에 자동 반영됩니다.</li>
              <li>3. 동기화된 데이터는 <strong>PWS 거래처</strong>와 <strong>CRM 고객</strong>에 자동 매칭됩니다.</li>
              <li>4. API 키 관리: <a href="https://partner.developer.autodesk.com/prd/companies/globalsoft/apps" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">Partner Developer Portal</a></li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

interface SkillData {
  id: number;
  skill_key: string;
  name: string;
  description: string;
  category: string;
  is_enabled: boolean;
  config: Record<string, any>;
  icon: string;
  color: string;
  sort_order: number;
}

function SkillManagement() {
  const { data: skills, loading, refetch } = useApi<SkillData[]>(
    () => api.get("/api/admin/skills"),
    []
  );
  const [configOpen, setConfigOpen] = useState<string | null>(null);
  const [configJson, setConfigJson] = useState("");

  const toggle = async (key: string) => {
    try {
      await api.put(`/api/admin/skills/${key}/toggle`);
      refetch();
    } catch (e: any) { toast.error(e.message); }
  };

  const openConfig = (s: SkillData) => {
    setConfigOpen(s.skill_key);
    setConfigJson(JSON.stringify(s.config || {}, null, 2));
  };

  const saveConfig = async () => {
    if (!configOpen) return;
    try {
      const parsed = JSON.parse(configJson);
      await api.put(`/api/admin/skills/${configOpen}/config`, parsed);
      toast.success("설정 저장됨");
      setConfigOpen(null);
      refetch();
    } catch (e: any) { toast.error(e.message); }
  };

  const initSkills = async () => {
    try {
      await api.post("/api/admin/skills/init");
      toast.success("스킬 초기화 완료");
      refetch();
    } catch (e: any) { toast.error(e.message); }
  };

  const passive = (skills || []).filter(s => s.category === "passive");
  const active = (skills || []).filter(s => s.category === "active");

  const renderGroup = (title: string, items: SkillData[]) => (
    <div className="mb-6">
      <h4 className="text-[13px] font-semibold mb-3 uppercase tracking-wider" style={{ color: "var(--color-text-muted)" }}>{title}</h4>
      <div className="space-y-2">
        {items.map(s => (
          <div key={s.skill_key} className="flex items-center justify-between p-3 rounded-xl" style={{ background: "var(--color-surface)", border: "1px solid var(--color-border-base)" }}>
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: `${s.color}15` }}>
                <div className="w-3 h-3 rounded-full" style={{ background: s.color }} />
              </div>
              <div>
                <span className="text-[13px] font-semibold" style={{ color: "var(--color-text-primary)" }}>{s.name}</span>
                <p className="text-[11px]" style={{ color: "var(--color-text-muted)" }}>{s.description}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => openConfig(s)}
                className="px-2 py-1 text-[11px] rounded-md"
                style={{ border: "1px solid var(--color-border-base)", color: "var(--color-text-secondary)" }}
              >
                설정
              </button>
              <button
                onClick={() => toggle(s.skill_key)}
                className={`relative w-11 h-6 rounded-full transition-colors ${s.is_enabled ? "bg-emerald-500" : "bg-gray-300 dark:bg-gray-600"}`}
              >
                <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${s.is_enabled ? "translate-x-5" : ""}`} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="text-[15px] font-semibold" style={{ color: "var(--color-text-primary)" }}>AI 스킬 관리</h3>
            <p className="text-[12px] mt-0.5" style={{ color: "var(--color-text-tertiary)" }}>스킬 활성/비활성 및 개별 설정을 관리합니다</p>
          </div>
          <Button variant="outline" onClick={initSkills} className="text-xs h-8">
            <RefreshCw className="w-3.5 h-3.5" /> 스킬 초기화
          </Button>
        </div>

        {loading ? <Skeleton className="h-64 w-full" /> : (
          <>
            {renderGroup("Passive (자동 실행)", passive)}
            {renderGroup("Active (사용자 실행)", active)}
          </>
        )}

        <Dialog open={!!configOpen} onClose={() => setConfigOpen(null)} title="스킬 설정">
          <div className="space-y-3">
            <textarea
              value={configJson}
              onChange={(e) => setConfigJson(e.target.value)}
              className="w-full h-40 rounded-lg border p-3 font-mono text-sm"
              style={{ borderColor: "var(--color-border-base)", background: "var(--color-bg-secondary)", color: "var(--color-text-primary)" }}
            />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setConfigOpen(null)}>취소</Button>
              <Button variant="accent" onClick={saveConfig}>저장</Button>
            </div>
          </div>
        </Dialog>
      </CardContent>
    </Card>
  );
}

function SecurityAlerts() {
  const [scanning, setScanning] = useState(false);
  const [maskingEnabled, setMaskingEnabled] = useState(false);
  const [savingMasking, setSavingMasking] = useState(false);

  const { data: alerts, loading, refetch } = useApi<{ user_id: number; user_name: string; anomaly_type: string; score: number; details: string; detected_at: string }[]>(
    () => api.get("/api/admin/fraud/alerts").catch(() => []), []
  );

  // 마스킹 설정 로드
  useEffect(() => {
    const loadMaskingSettings = async () => {
      try {
        const r = await api.get("/api/admin/masking-settings");
        setMaskingEnabled(r.enabled || false);
      } catch (e) {
        console.error("마스킹 설정 로드 실패:", e);
      }
    };
    loadMaskingSettings();
  }, []);

  const runScan = async () => {
    setScanning(true);
    try {
      const r = await api.post("/api/admin/fraud/scan");
      toast.success(`스캔 완료: ${r.anomalies_found || 0}건 탐지`);
      refetch();
    } catch (e: any) { toast.error(e.message); }
    setScanning(false);
  };

  const toggleMasking = async () => {
    setSavingMasking(true);
    try {
      await api.put("/api/admin/masking-settings", { enabled: !maskingEnabled });
      setMaskingEnabled(!maskingEnabled);
      toast.success(`마스킹 ${!maskingEnabled ? "활성화" : "비활성화"}되었습니다`);
    } catch (e: any) {
      toast.error(e.message || "설정 저장 실패");
    }
    setSavingMasking(false);
  };

  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="text-[15px] font-semibold flex items-center gap-2" style={{ color: "var(--color-text-primary)" }}>
              <Shield className="w-4 h-4" /> Fraud Sentry
            </h3>
            <p className="text-[12px] mt-0.5" style={{ color: "var(--color-text-tertiary)" }}>시스템 로그 기반 이상행위 탐지</p>
          </div>
          <Button variant="outline" onClick={runScan} disabled={scanning} className="text-xs h-8">
            {scanning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
            {scanning ? "스캔 중..." : "이상행위 스캔"}
          </Button>
        </div>

        {/* 마스킹 설정 */}
        <div className="mb-6 p-4 rounded-lg" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border-base)" }}>
          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-[14px] font-semibold" style={{ color: "var(--color-text-primary)" }}>외부망 데이터 마스킹</h4>
              <p className="text-[12px] mt-1" style={{ color: "var(--color-text-tertiary)" }}>외부망에서 접속한 사용자에게 데이터 마스킹 경고를 표시합니다</p>
            </div>
            <button
              onClick={toggleMasking}
              disabled={savingMasking}
              className={`relative w-12 h-7 rounded-full transition-colors ${maskingEnabled ? "bg-green-500" : "bg-gray-300"}`}
              style={{ opacity: savingMasking ? 0.6 : 1 }}
            >
              <span className={`absolute top-0.5 left-0.5 w-6 h-6 rounded-full bg-white transition-transform ${maskingEnabled ? "translate-x-5" : ""}`} style={{ width: 24, height: 24 }} />
            </button>
          </div>
          <p className="text-[11px] mt-3" style={{ color: maskingEnabled ? "rgb(34, 197, 94)" : "rgb(107, 114, 128)" }}>
            {maskingEnabled ? "✓ 마스킹 활성화됨" : "○ 마스킹 비활성화됨"}
          </p>
        </div>

        {loading ? <Skeleton className="h-40 w-full" /> : (
          <div className="space-y-2">
            {(alerts || []).length === 0 ? (
              <p className="text-center py-8 text-[13px]" style={{ color: "var(--color-text-muted)" }}>탐지된 이상행위가 없습니다.</p>
            ) : (alerts || []).map((a, i) => (
              <div key={i} className="flex items-center gap-4 p-3 rounded-xl" style={{ background: a.score > 0.7 ? "rgba(239,68,68,0.06)" : "var(--color-surface)", border: `1px solid ${a.score > 0.7 ? "rgba(239,68,68,0.2)" : "var(--color-border-base)"}` }}>
                <AlertTriangle className={`w-4 h-4 flex-shrink-0 ${a.score > 0.7 ? "text-red-500" : "text-amber-500"}`} />
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-medium" style={{ color: "var(--color-text-primary)" }}>{a.user_name} - {a.anomaly_type}</p>
                  <p className="text-[11px]" style={{ color: "var(--color-text-muted)" }}>{a.details}</p>
                </div>
                <div className="text-right flex-shrink-0">
                  <span className={`text-[12px] font-bold ${a.score > 0.7 ? "text-red-600" : "text-amber-600"}`}>{(a.score * 100).toFixed(0)}%</span>
                  <p className="text-[10px]" style={{ color: "var(--color-text-muted)" }}>{a.detected_at?.slice(0, 16)}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

interface SidebarItem {
  id: string;
  label: string;
  href: string;
  icon: string;
  children?: SidebarItem[];
}

const DEFAULT_SIDEBAR: SidebarItem[] = [
  { id: "dashboard", label: "대시보드", href: "/", icon: "LayoutDashboard" },
  { id: "executive", label: "경영진", href: "/executive", icon: "Monitor" },
  { id: "gs-brain", label: "GS 브레인", href: "/gs-brain", icon: "Sparkles", children: [
    { id: "gs-brain-chat", label: "Chat-글로벌소프트", href: "/gs-brain", icon: "MessageSquare" },
    { id: "gs-brain-llm", label: "GS_LLM", href: "/gs-brain?tab=gs-llm", icon: "Monitor" },
  ]},
  { id: "market", label: "시장 인텔리전스", href: "/market", icon: "Radar" },
  { id: "prospects", label: "잠재고객 발굴", href: "/prospects", icon: "UserPlus" },
  { id: "customers", label: "고객 관리", href: "/customers", icon: "Users" },
  { id: "licenses", label: "라이선스", href: "/licenses", icon: "Key" },
  { id: "opportunities", label: "영업기회", href: "/opportunities", icon: "Target" },
  { id: "tickets", label: "기술지원", href: "/tickets", icon: "Headphones" },
  { id: "vendors", label: "벤더/제품", href: "/vendors", icon: "Building2" },
  { id: "ai", label: "AI 어시스턴트", href: "/ai", icon: "Brain" },
  { id: "memos", label: "메모", href: "/memos", icon: "StickyNote" },
  { id: "query-builder", label: "쿼리 빌더", href: "/query-builder", icon: "GitBranch" },
  { id: "reports", label: "리포트", href: "/reports", icon: "BarChart3" },
  { id: "admin", label: "관리자", href: "/admin", icon: "Settings" },
];

const ICON_OPTIONS = [
  "LayoutDashboard", "Monitor", "Sparkles", "MessageSquare", "Radar", "Users", "Key",
  "Target", "Headphones", "Building2", "Brain", "StickyNote", "GitBranch", "BarChart3",
  "Settings", "UserPlus", "FolderPlus", "Star", "Zap", "Shield", "Heart", "Mail",
];

function SidebarManagement() {
  const [items, setItems] = useState<SidebarItem[]>([]);
  const [history, setHistory] = useState<SidebarItem[][]>([]);
  const [editItem, setEditItem] = useState<SidebarItem | null>(null);
  const [editParentId, setEditParentId] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState({ label: "", href: "", icon: "LayoutDashboard" });
  const [isNew, setIsNew] = useState(false);
  const [isFolder, setIsFolder] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [dragItem, setDragItem] = useState<{ id: string; parentId?: string } | null>(null);
  const [dragOver, setDragOver] = useState<{ id: string; parentId?: string } | null>(null);

  useEffect(() => {
    const ensureIds = (list: any[]): SidebarItem[] =>
      list.map((it, i) => ({
        ...it,
        id: it.id || `item-${i}-${Date.now()}`,
        children: it.children ? ensureIds(it.children) : undefined,
      }));
    api.get("/api/admin/sidebar-config").then((data: any) => {
      if (data && Array.isArray(data)) setItems(ensureIds(data));
      else setItems(DEFAULT_SIDEBAR);
      setLoaded(true);
    }).catch(() => { setItems(DEFAULT_SIDEBAR); setLoaded(true); });
  }, []);

  const pushHistory = () => {
    setHistory(prev => [...prev.slice(-20), JSON.parse(JSON.stringify(items))]);
  };

  const undo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory(h => h.slice(0, -1));
    setItems(prev);
  };

  const persist = (next: SidebarItem[]) => {
    pushHistory();
    setItems(next);
  };

  const saveToServer = async () => {
    setSaving(true);
    try {
      await api.put("/api/admin/sidebar-config", items);
      toast.success("사이드바 설정이 저장되었습니다. 모든 사용자에게 적용됩니다.");
    } catch (e: any) { toast.error(typeof e?.message === "string" ? e.message : "저장 실패"); }
    setSaving(false);
  };

  const removeItem = (id: string, parentId?: string) => {
    if (parentId) {
      persist(items.map(it => it.id === parentId ? { ...it, children: (it.children || []).filter(c => c.id !== id) } : it));
    } else {
      persist(items.filter(it => it.id !== id));
    }
  };

  const openEdit = (item: SidebarItem, parentId?: string) => {
    setEditItem(item);
    setEditParentId(parentId || null);
    setForm({ label: item.label, href: item.href, icon: item.icon });
    setIsNew(false);
    setIsFolder(!!item.children);
    setDialogOpen(true);
  };

  const openAdd = (parentId?: string) => {
    setEditItem(null);
    setEditParentId(parentId || null);
    setForm({ label: "", href: "", icon: "LayoutDashboard" });
    setIsNew(true);
    setIsFolder(false);
    setDialogOpen(true);
  };

  const saveItem = () => {
    if (!form.label) { toast.error("이름을 입력하세요."); return; }
    const id = editItem?.id || `item-${Date.now()}`;
    const newItem: SidebarItem = { id, label: form.label, href: form.href || "#", icon: form.icon };
    if (isFolder) newItem.children = editItem?.children || [];

    if (isNew) {
      if (editParentId) {
        persist(items.map(it => it.id === editParentId ? { ...it, children: [...(it.children || []), newItem] } : it));
      } else {
        persist([...items, newItem]);
      }
    } else {
      if (editParentId) {
        persist(items.map(it => it.id === editParentId ? { ...it, children: (it.children || []).map(c => c.id === id ? { ...c, ...newItem } : c) } : it));
      } else {
        persist(items.map(it => it.id === id ? { ...it, ...newItem } : it));
      }
    }
    setDialogOpen(false);
  };

  // Drag & drop helpers
  const findAndRemove = (list: SidebarItem[], id: string): { list: SidebarItem[]; removed: SidebarItem | null } => {
    const idx = list.findIndex(it => it.id === id);
    if (idx !== -1) {
      const removed = list[idx];
      return { list: [...list.slice(0, idx), ...list.slice(idx + 1)], removed };
    }
    // Search in children
    const next = list.map(it => {
      if (!it.children) return it;
      const res = findAndRemove(it.children, id);
      if (res.removed) return { ...it, children: res.list };
      return it;
    });
    const removedItem = list.reduce<SidebarItem | null>((acc, it) => {
      if (acc) return acc;
      if (!it.children) return null;
      return findAndRemove(it.children, id).removed;
    }, null);
    return { list: next, removed: removedItem };
  };

  const insertAt = (list: SidebarItem[], targetId: string, item: SidebarItem, targetParentId?: string): SidebarItem[] => {
    if (!targetParentId) {
      // Insert at top level, before target
      const idx = list.findIndex(it => it.id === targetId);
      if (idx === -1) return [...list, item];
      return [...list.slice(0, idx), item, ...list.slice(idx)];
    }
    return list.map(it => {
      if (it.id === targetParentId && it.children) {
        const idx = it.children.findIndex(c => c.id === targetId);
        if (idx === -1) return { ...it, children: [...it.children, item] };
        return { ...it, children: [...it.children.slice(0, idx), item, ...it.children.slice(idx)] };
      }
      return it;
    });
  };

  const handleDragStart = (e: React.DragEvent, id: string, parentId?: string) => {
    e.stopPropagation();
    setDragItem({ id, parentId });
  };

  const handleDragOver = (e: React.DragEvent, id: string, parentId?: string) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver({ id, parentId });
  };

  const handleDropOnFolder = (e: React.DragEvent, folderId: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (!dragItem || dragItem.id === folderId) { setDragItem(null); setDragOver(null); return; }
    // Don't allow dropping a folder into itself
    const folder = items.find(it => it.id === folderId);
    if (!folder?.children) { setDragItem(null); setDragOver(null); return; }

    const { list: cleaned, removed } = findAndRemove(items, dragItem.id);
    if (!removed) { setDragItem(null); setDragOver(null); return; }
    // Strip children if moving into a subfolder (prevent nesting > 2 levels)
    const movedItem = { ...removed };
    delete movedItem.children;

    const result = cleaned.map(it =>
      it.id === folderId ? { ...it, children: [...(it.children || []), movedItem] } : it
    );
    persist(result);
    setDragItem(null);
    setDragOver(null);
  };

  const handleDrop = (e: React.DragEvent, targetId: string, targetParentId?: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (!dragItem || dragItem.id === targetId) { setDragItem(null); setDragOver(null); return; }

    // Same level reorder
    if (dragItem.parentId === targetParentId) {
      const reorder = (list: SidebarItem[]): SidebarItem[] => {
        const fromIdx = list.findIndex(it => it.id === dragItem.id);
        const toIdx = list.findIndex(it => it.id === targetId);
        if (fromIdx === -1 || toIdx === -1) return list;
        const next = [...list];
        const [moved] = next.splice(fromIdx, 1);
        next.splice(toIdx, 0, moved);
        return next;
      };
      if (targetParentId) {
        persist(items.map(it => it.id === targetParentId ? { ...it, children: reorder(it.children || []) } : it));
      } else {
        persist(reorder(items));
      }
    } else {
      // Cross-level move: remove from source, insert before target
      const { list: cleaned, removed } = findAndRemove(items, dragItem.id);
      if (!removed) { setDragItem(null); setDragOver(null); return; }
      // If moving to top level from child, keep as-is. If moving into folder, strip children.
      const movedItem = targetParentId ? (() => { const m = { ...removed }; delete m.children; return m; })() : removed;
      const result = insertAt(cleaned, targetId, movedItem, targetParentId);
      persist(result);
    }
    setDragItem(null);
    setDragOver(null);
  };

  const renderItem = (item: SidebarItem, idx: number, total: number, parentId?: string) => (
    <div
      key={item.id}
      draggable
      onDragStart={(e) => handleDragStart(e, item.id, parentId)}
      onDragOver={(e) => handleDragOver(e, item.id, parentId)}
      onDrop={(e) => handleDrop(e, item.id, parentId)}
      onDragEnd={() => { setDragItem(null); setDragOver(null); }}
      className="rounded-xl p-3 mb-2 transition-all"
      style={{
        background: dragOver?.id === item.id ? "var(--color-primary-light)" : "var(--color-surface)",
        border: dragOver?.id === item.id ? "2px dashed var(--color-primary)" : "1px solid var(--color-border-base)",
        opacity: dragItem?.id === item.id ? 0.5 : 1,
        cursor: "grab",
      }}
    >
      <div className="flex items-center gap-3">
        <GripVertical className="w-4 h-4 flex-shrink-0" style={{ color: "var(--color-text-muted)" }} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-[13px] font-semibold" style={{ color: "var(--color-text-primary)" }}>{item.label}</span>
            {item.children && <Badge color="blue">폴더</Badge>}
          </div>
          <p className="text-[11px]" style={{ color: "var(--color-text-muted)" }}>{item.href} · {item.icon}</p>
        </div>
        <div className="flex items-center gap-1 flex-shrink-0">
          <button onClick={() => openEdit(item, parentId)} className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-700"><Edit2 className="w-4 h-4" style={{ color: "var(--color-text-muted)" }} /></button>
          <button onClick={() => removeItem(item.id, parentId)} className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-700"><Trash2 className="w-4 h-4 text-red-400" /></button>
        </div>
      </div>
      {item.children && (
        <div
          className="ml-8 mt-2 pl-3 min-h-[32px] rounded-lg transition-colors"
          style={{ borderLeft: "2px solid var(--color-border-base)" }}
          onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
          onDrop={(e) => handleDropOnFolder(e, item.id)}
        >
          {item.children.map((child, ci) => renderItem(child, ci, item.children!.length, item.id))}
          {item.children.length === 0 && dragItem && (
            <p className="text-[11px] py-2 text-center" style={{ color: "var(--color-text-muted)" }}>여기에 드롭하여 추가</p>
          )}
          <button onClick={() => openAdd(item.id)} className="flex items-center gap-1.5 text-[12px] py-1.5 px-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700" style={{ color: "var(--color-primary)" }}>
            <Plus className="w-3.5 h-3.5" /> 하위 항목 추가
          </button>
        </div>
      )}
    </div>
  );

  if (!loaded) return <Skeleton className="h-64 w-full" />;

  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="text-[15px] font-semibold flex items-center gap-2" style={{ color: "var(--color-text-primary)" }}>
              <Menu className="w-4 h-4" /> 사이드바 메뉴 관리
            </h3>
            <p className="text-[12px] mt-0.5" style={{ color: "var(--color-text-tertiary)" }}>드래그로 순서 변경, 저장하면 모든 사용자에게 적용됩니다</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={undo} disabled={history.length === 0} className="text-xs h-8">이전 작업으로</Button>
            <Button variant="outline" onClick={() => { setIsFolder(true); openAdd(); }} className="text-xs h-8"><FolderPlus className="w-3.5 h-3.5" /> 폴더 추가</Button>
            <Button variant="accent" onClick={() => openAdd()} className="text-xs h-8"><Plus className="w-3.5 h-3.5" /> 항목 추가</Button>
            <Button variant="accent" onClick={saveToServer} disabled={saving} className="text-xs h-8">
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />} 저장
            </Button>
          </div>
        </div>

        <div className="max-w-2xl">
          {items.map((item, idx) => renderItem(item, idx, items.length))}
        </div>

        <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} title={isNew ? (isFolder ? "폴더 추가" : "항목 추가") : "항목 수정"}>
          <div className="space-y-3">
            <div><Label>이름</Label><Input value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} placeholder="메뉴 이름" /></div>
            {!isFolder && <div><Label>경로 (href)</Label><Input value={form.href} onChange={(e) => setForm({ ...form, href: e.target.value })} placeholder="/path" /></div>}
            <div>
              <Label>아이콘</Label>
              <Select value={form.icon} onChange={(e) => setForm({ ...form, icon: e.target.value })}>
                {ICON_OPTIONS.map(ic => <option key={ic} value={ic}>{ic}</option>)}
              </Select>
            </div>
            {isNew && !editParentId && (
              <div className="flex items-center gap-2">
                <input type="checkbox" id="isFolder" checked={isFolder} onChange={(e) => setIsFolder(e.target.checked)} className="rounded" />
                <Label htmlFor="isFolder" className="mb-0">폴더로 생성 (하위 항목 포함 가능)</Label>
              </div>
            )}
            <div className="flex justify-end gap-3 pt-2">
              <Button variant="outline" onClick={() => setDialogOpen(false)}>취소</Button>
              <Button variant="accent" onClick={saveItem}>저장</Button>
            </div>
          </div>
        </Dialog>
      </CardContent>
    </Card>
  );
}

function SystemLogs() {
  const [subTab, setSubTab] = useState("overview");

  const tabs = [
    { key: "overview", label: "사용 통계 요약", icon: BarChart3 },
    { key: "access", label: "사용자 접속 로그", icon: Globe },
    { key: "action", label: "기능별 클릭 로그", icon: MousePointer2 },
    { key: "auth", label: "로그인/로그아웃", icon: LogIn },
    { key: "change", label: "데이터 변경 이력", icon: FileDiff },
    { key: "error", label: "API 에러 로그", icon: AlertCircle },
    { key: "search", label: "검색 쿼리 기록", icon: AlertTriangle },
    { key: "permission", label: "권한 변경 로그", icon: ShieldCheck },
    { key: "setting", label: "설정 변경 이력", icon: Shield },
    { key: "security", label: "보안 이벤트 로그", icon: Lock },
    { key: "performance", label: "성능 지표 로그", icon: Loader2 },
    { key: "history", label: "시스템 변경 이력", icon: GitBranch },
    { key: "active", label: "실시간 활성 사용자", icon: Loader2 },
    { key: "export", label: "CSV 내보내기", icon: Download },
    { key: "stats", label: "통계 대시보드", icon: PieChart },
  ];

  return (
    <Card>
      <CardContent className="py-6">
        <div style={{ display: "flex", gap: "8px", marginBottom: "20px", overflowX: "auto", paddingBottom: "8px" }}>
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.key}
                onClick={() => setSubTab(tab.key)}
                style={{
                  padding: "8px 12px",
                  fontSize: "13px",
                  fontWeight: 500,
                  borderRadius: "8px",
                  border: "1px solid",
                  background: subTab === tab.key ? "var(--color-primary)" : "transparent",
                  color: subTab === tab.key ? "white" : "var(--color-text-secondary)",
                  borderColor: subTab === tab.key ? "var(--color-primary)" : "var(--color-border-base)",
                  cursor: "pointer",
                  transition: "all 0.2s",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  whiteSpace: "nowrap",
                }}
              >
                <Icon size={14} />
                {tab.label}
              </button>
            );
          })}
        </div>

        {subTab === "overview" && <LogOverview />}
        {subTab === "access" && <LogTable type="PAGE_VISIT" title="사용자 접속 로그" />}
        {subTab === "action" && <LogTable type="CLICK" title="기능별 클릭 로그" />}
        {subTab === "auth" && <LogTable type="login" title="로그인/로그아웃" />}
        {subTab === "change" && <SystemChangeHistory />}
        {subTab === "error" && <LogTable type="error" title="에러 로그" />}
        {subTab === "search" && <LogTable type="SEARCH" title="검색 기록" />}
        {subTab === "permission" && <LogTable type="PERMISSION" title="권한 변경" />}
        {subTab === "setting" && <LogTable type="SETTING" title="설정 변경" />}
        {subTab === "security" && <LogTable type="SECURITY" title="보안 이벤트" />}
        {subTab === "performance" && <LogTable type="PERFORMANCE" title="성능 지표" />}
        {subTab === "history" && <SystemChangeHistory />}
        {subTab === "active" && <ActiveUsers />}
        {subTab === "export" && <LogExport />}
        {subTab === "stats" && <UsageStats />}
      </CardContent>
    </Card>
  );
}

function LogOverview() {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get("/api/admin/logs/stats");
        setStats(res);
      } catch {
        toast.error("통계 로드 실패");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) return <Skeleton className="h-48 w-full" />;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card style={{ background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)" }}>
          <CardContent className="p-4">
            <div style={{ color: "white" }}>
              <div style={{ fontSize: "12px", opacity: 0.9 }}>오늘 로그</div>
              <div style={{ fontSize: "24px", fontWeight: "bold", marginTop: "8px" }}>{stats?.today_logs || 0}</div>
            </div>
          </CardContent>
        </Card>
        <Card style={{ background: "linear-gradient(135deg, #f093fb 0%, #f5576c 100%)" }}>
          <CardContent className="p-4">
            <div style={{ color: "white" }}>
              <div style={{ fontSize: "12px", opacity: 0.9 }}>주간 로그</div>
              <div style={{ fontSize: "24px", fontWeight: "bold", marginTop: "8px" }}>{stats?.week_logs || 0}</div>
            </div>
          </CardContent>
        </Card>
        <Card style={{ background: "linear-gradient(135deg, #fa709a 0%, #fee140 100%)" }}>
          <CardContent className="p-4">
            <div style={{ color: "white" }}>
              <div style={{ fontSize: "12px", opacity: 0.9 }}>에러 수</div>
              <div style={{ fontSize: "24px", fontWeight: "bold", marginTop: "8px" }}>{stats?.error_count || 0}</div>
            </div>
          </CardContent>
        </Card>
        <Card style={{ background: "linear-gradient(135deg, #30cfd0 0%, #330867 100%)" }}>
          <CardContent className="p-4">
            <div style={{ color: "white" }}>
              <div style={{ fontSize: "12px", opacity: 0.9 }}>로그인 수</div>
              <div style={{ fontSize: "24px", fontWeight: "bold", marginTop: "8px" }}>{stats?.login_count || 0}</div>
            </div>
          </CardContent>
        </Card>
      </div>

      {stats?.top_actions && stats.top_actions.length > 0 && (
        <Card>
          <CardContent className="p-4">
            <h3 style={{ fontSize: "14px", fontWeight: 600, marginBottom: "12px" }}>상위 액션</h3>
            <div className="space-y-2">
              {stats.top_actions.map((action: any) => (
                <div key={action.action} style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <div style={{ flex: 1, fontSize: "13px" }}>{action.action}</div>
                  <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                    <div
                      style={{
                        height: "24px",
                        width: `${Math.max(action.count * 2, 20)}px`,
                        background: "var(--color-primary)",
                        borderRadius: "4px",
                      }}
                    />
                    <span style={{ fontSize: "12px", minWidth: "30px" }}>{action.count}</span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function LogTable({ type, title }: { type: string; title: string }) {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const loadLogs = async () => {
    setLoading(true);
    try {
      const res = await api.get("/api/admin/logs", {
        type,
        page,
        size: 20,
        search,
        date_from: dateFrom,
        date_to: dateTo,
      });
      setLogs(res.items || []);
      setTotal(res.total || 0);
    } catch {
      toast.error("로그 로드 실패");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, [type, page, dateFrom, dateTo]);

  return (
    <Card>
      <CardContent className="p-4">
        <div className="space-y-4">
          <div className="flex gap-3 flex-wrap">
            <Input
              type="date"
              value={dateFrom}
              onChange={(e) => { setDateFrom(e.target.value); setPage(1); }}
              style={{ maxWidth: "150px" }}
              placeholder="시작 날짜"
            />
            <Input
              type="date"
              value={dateTo}
              onChange={(e) => { setDateTo(e.target.value); setPage(1); }}
              style={{ maxWidth: "150px" }}
              placeholder="종료 날짜"
            />
            <Button onClick={() => loadLogs()} style={{ padding: "8px 16px" }}>
              <RefreshCw size={14} />
            </Button>
          </div>

          {loading ? (
            <Skeleton className="h-48 w-full" />
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>시간</TableHead>
                    <TableHead>사용자ID</TableHead>
                    <TableHead>액션</TableHead>
                    <TableHead>IP</TableHead>
                    <TableHead>상세정보</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell style={{ fontSize: "12px" }}>
                        {new Date(log.created_at).toLocaleString("ko-KR")}
                      </TableCell>
                      <TableCell>{log.user_id}</TableCell>
                      <TableCell>
                        <Badge>{log.action}</Badge>
                      </TableCell>
                      <TableCell style={{ fontSize: "12px" }}>{log.ip_address}</TableCell>
                      <TableCell style={{ fontSize: "11px", color: "var(--color-text-tertiary)" }}>
                        {JSON.stringify(log.details || {}).slice(0, 50)}...
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {logs.length === 0 && <p style={{ textAlign: "center", padding: "20px", color: "var(--color-text-tertiary)" }}>로그가 없습니다.</p>}

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "16px" }}>
                <span style={{ fontSize: "12px", color: "var(--color-text-tertiary)" }}>
                  총 {total}개 (페이지 {page})
                </span>
                <div className="flex gap-2">
                  <Button
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    disabled={page === 1}
                    style={{ padding: "6px 12px", fontSize: "12px" }}
                  >
                    이전
                  </Button>
                  <Button
                    onClick={() => setPage(p => p + 1)}
                    disabled={logs.length < 20}
                    style={{ padding: "6px 12px", fontSize: "12px" }}
                  >
                    다음
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function SystemChangeHistory() {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get("/api/admin/logs", { type: "change", size: 50 });
        setLogs(res.items || []);
      } catch {
        toast.error("변경 이력 로드 실패");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const getActionText = (action: string) => {
    const map: Record<string, string> = {
      create: "새로 생성됨",
      update: "수정됨",
      delete: "삭제됨",
      change: "변경됨",
    };
    return map[action] || action;
  };

  if (loading) return <Skeleton className="h-48 w-full" />;

  return (
    <Card>
      <CardContent className="p-4">
        <div className="space-y-3">
          {logs.map((log) => (
            <div
              key={log.id}
              style={{
                padding: "12px",
                border: "1px solid var(--color-border-base)",
                borderRadius: "8px",
                background: "var(--color-surface-secondary)",
              }}
            >
              <div style={{ fontSize: "13px", fontWeight: 600, marginBottom: "4px" }}>
                {log.details?.entity || log.entity_type} {getActionText(log.action)}
              </div>
              <div style={{ fontSize: "12px", color: "var(--color-text-tertiary)", marginBottom: "6px" }}>
                {new Date(log.created_at).toLocaleString("ko-KR")} · 사용자 #{log.user_id}
              </div>
              {log.details?.before && log.details?.after && (
                <div style={{ fontSize: "11px", padding: "8px", background: "var(--color-surface)", borderRadius: "4px", fontFamily: "monospace" }}>
                  <div style={{ color: "#f87171" }}>변경 전: {JSON.stringify(log.details.before)}</div>
                  <div style={{ color: "#34d399", marginTop: "4px" }}>변경 후: {JSON.stringify(log.details.after)}</div>
                </div>
              )}
            </div>
          ))}
          {logs.length === 0 && <p style={{ textAlign: "center", padding: "20px", color: "var(--color-text-tertiary)" }}>변경 이력이 없습니다.</p>}
        </div>
      </CardContent>
    </Card>
  );
}

function ActiveUsers() {
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const res = await api.get("/api/admin/logs/active-users");
      setUsers(res.active_users || []);
    } catch {
      toast.error("활성 사용자 로드 실패");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
    const interval = setInterval(loadUsers, 30000); // 30초마다 갱신
    return () => clearInterval(interval);
  }, []);

  if (loading && users.length === 0) return <Skeleton className="h-48 w-full" />;

  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex justify-between items-center mb-4">
          <h3 style={{ fontSize: "14px", fontWeight: 600 }}>최근 5분 활동 사용자: {users.length}</h3>
          <Button onClick={loadUsers} style={{ padding: "6px 12px", fontSize: "12px" }}>
            <RefreshCw size={14} />
          </Button>
        </div>
        <div className="space-y-2">
          {users.map((user) => (
            <div
              key={user.user_id}
              style={{
                padding: "10px",
                border: "1px solid var(--color-border-base)",
                borderRadius: "6px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                background: "var(--color-surface-secondary)",
              }}
            >
              <div>
                <div style={{ fontSize: "13px", fontWeight: 500 }}>{user.name}</div>
                <div style={{ fontSize: "12px", color: "var(--color-text-tertiary)" }}>{user.email}</div>
              </div>
              <div style={{ fontSize: "11px", color: "var(--color-text-tertiary)" }}>
                {user.last_activity && new Date(user.last_activity).toLocaleTimeString("ko-KR")}
              </div>
            </div>
          ))}
          {users.length === 0 && <p style={{ textAlign: "center", padding: "20px", color: "var(--color-text-tertiary)" }}>활동 중인 사용자가 없습니다.</p>}
        </div>
      </CardContent>
    </Card>
  );
}

function LogExport() {
  const [type, setType] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [downloading, setDownloading] = useState(false);

  const handleExport = async () => {
    setDownloading(true);
    try {
      const params = new URLSearchParams();
      if (type) params.append("type", type);
      if (dateFrom) params.append("date_from", dateFrom);
      if (dateTo) params.append("date_to", dateTo);

      const res = await fetch(`/api/admin/logs/export?${params.toString()}`);
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `logs_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
      toast.success("다운로드 완료");
    } catch {
      toast.error("다운로드 실패");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Card>
      <CardContent className="p-4">
        <div className="space-y-4">
          <div>
            <Label style={{ marginBottom: "8px", display: "block" }}>로그 타입</Label>
            <Select value={type} onChange={(e) => setType(e.target.value)}>
              <option value="">전체</option>
              <option value="PAGE_VISIT">페이지 방문</option>
              <option value="CLICK">클릭</option>
              <option value="login">로그인</option>
              <option value="error">에러</option>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label style={{ marginBottom: "8px", display: "block" }}>시작 날짜</Label>
              <Input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
              />
            </div>
            <div>
              <Label style={{ marginBottom: "8px", display: "block" }}>종료 날짜</Label>
              <Input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
              />
            </div>
          </div>

          <Button
            onClick={handleExport}
            disabled={downloading}
            style={{
              width: "100%",
              padding: "10px",
              background: "var(--color-primary)",
              color: "white",
              fontWeight: 600,
            }}
          >
            {downloading ? "다운로드 중..." : "CSV 내보내기"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function UsageStats() {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get("/api/admin/logs/stats");
        setStats(res);
      } catch {
        toast.error("통계 로드 실패");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) return <Skeleton className="h-48 w-full" />;

  return (
    <Card>
      <CardContent className="p-4">
        <div className="space-y-6">
          <div>
            <h3 style={{ fontSize: "14px", fontWeight: 600, marginBottom: "12px" }}>일일 통계</h3>
            <div className="grid grid-cols-3 gap-3">
              <div style={{ padding: "12px", background: "var(--color-surface-secondary)", borderRadius: "8px" }}>
                <div style={{ fontSize: "12px", color: "var(--color-text-tertiary)" }}>오늘 로그</div>
                <div style={{ fontSize: "20px", fontWeight: 700, marginTop: "4px" }}>{stats?.today_logs || 0}</div>
              </div>
              <div style={{ padding: "12px", background: "var(--color-surface-secondary)", borderRadius: "8px" }}>
                <div style={{ fontSize: "12px", color: "var(--color-text-tertiary)" }}>에러</div>
                <div style={{ fontSize: "20px", fontWeight: 700, marginTop: "4px", color: "#ef4444" }}>{stats?.error_count || 0}</div>
              </div>
              <div style={{ padding: "12px", background: "var(--color-surface-secondary)", borderRadius: "8px" }}>
                <div style={{ fontSize: "12px", color: "var(--color-text-tertiary)" }}>로그인</div>
                <div style={{ fontSize: "20px", fontWeight: 700, marginTop: "4px", color: "#10b981" }}>{stats?.login_count || 0}</div>
              </div>
            </div>
          </div>

          <div>
            <h3 style={{ fontSize: "14px", fontWeight: 600, marginBottom: "12px" }}>상위 액션</h3>
            {stats?.top_actions && stats.top_actions.length > 0 ? (
              <div className="space-y-2">
                {stats.top_actions.map((action: any, idx: number) => (
                  <div key={idx} style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <span style={{ minWidth: "100px", fontSize: "12px" }}>{action.action}</span>
                    <div
                      style={{
                        flex: 1,
                        height: "24px",
                        background: `hsla(${idx * 60}, 70%, 60%, 0.8)`,
                        borderRadius: "4px",
                        display: "flex",
                        alignItems: "center",
                        paddingLeft: "4px",
                      }}
                    >
                      <span style={{ fontSize: "11px", color: "white" }}>{action.count}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ color: "var(--color-text-tertiary)", fontSize: "12px" }}>데이터가 없습니다.</p>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
