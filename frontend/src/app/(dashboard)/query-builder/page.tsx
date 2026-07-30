"use client";
import { useState, useCallback, useRef } from "react";
import {
  ReactFlow,
  addEdge,
  useNodesState,
  useEdgesState,
  Controls,
  Background,
  Handle,
  Position,
  type Connection,
  type Node,
  type Edge,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { api } from "@/lib/api";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { Table, TableHeader, TableHead, TableBody, TableRow, TableCell } from "@/components/ui/table";
import { Play, Plus, Trash2, Database, Filter, BarChart3, ArrowDownUp, Loader2 } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

// 테이블 정의
const TABLES: Record<string, { label: string; columns: string[] }> = {
  customers: { label: "고객", columns: ["id", "name", "industry", "grade", "employee_count", "churn_score", "lead_score"] },
  licenses: { label: "라이선스", columns: ["id", "customer_id", "product_id", "status", "quantity_purchased", "purchase_price", "renewal_price", "start_date", "expiry_date"] },
  support_tickets: { label: "티켓", columns: ["id", "customer_id", "title", "priority", "status", "sentiment_score", "created_at"] },
  opportunities: { label: "영업기회", columns: ["id", "customer_id", "title", "stage", "amount", "probability", "created_at"] },
  pws_accounts: { label: "PWS 계정", columns: ["id", "customer_id", "csn", "name", "active_seats", "risk_category", "renewal_counter"] },
  products: { label: "제품", columns: ["id", "name", "category", "license_type"] },
};

// 노드 타입들
function TableNode({ data }: { data: any }) {
  return (
    <div className="px-4 py-3 rounded-xl min-w-[160px]" style={{ background: "var(--color-surface)", border: "2px solid var(--color-border-base)", boxShadow: "0 2px 8px rgba(0,0,0,0.08)" }}>
      <Handle type="source" position={Position.Right} style={{ background: "#3B82F6", width: 8, height: 8 }} />
      <Handle type="target" position={Position.Left} style={{ background: "#3B82F6", width: 8, height: 8 }} />
      <div className="flex items-center gap-2 mb-2">
        <Database className="w-3.5 h-3.5 text-blue-500" />
        <span className="text-[12px] font-bold" style={{ color: "var(--color-text-primary)" }}>{data.label}</span>
      </div>
      <Select value={data.table || ""} onChange={(e) => data.onTableChange(e.target.value)} className="text-[11px] h-7">
        <option value="">테이블 선택</option>
        {Object.entries(TABLES).map(([k, v]) => <option key={k} value={k}>{v.label} ({k})</option>)}
      </Select>
      {data.table && (
        <div className="mt-2 space-y-1">
          <Select value={data.columns?.join(",") || "*"} onChange={(e) => data.onColumnsChange(e.target.value)} className="text-[11px] h-7">
            <option value="*">전체 컬럼</option>
            {TABLES[data.table]?.columns.map(c => <option key={c} value={c}>{c}</option>)}
          </Select>
        </div>
      )}
    </div>
  );
}

function FilterNode({ data }: { data: any }) {
  return (
    <div className="px-4 py-3 rounded-xl min-w-[180px]" style={{ background: "var(--color-surface)", border: "2px solid #F59E0B30", boxShadow: "0 2px 8px rgba(0,0,0,0.08)" }}>
      <Handle type="target" position={Position.Left} style={{ background: "#F59E0B", width: 8, height: 8 }} />
      <Handle type="source" position={Position.Right} style={{ background: "#F59E0B", width: 8, height: 8 }} />
      <div className="flex items-center gap-2 mb-2">
        <Filter className="w-3.5 h-3.5 text-amber-500" />
        <span className="text-[12px] font-bold" style={{ color: "var(--color-text-primary)" }}>필터</span>
      </div>
      <Input value={data.column || ""} onChange={(e) => data.onColumnChange(e.target.value)} placeholder="컬럼명" className="text-[11px] h-7 mb-1" />
      <Select value={data.operator || "="} onChange={(e) => data.onOperatorChange(e.target.value)} className="text-[11px] h-7 mb-1">
        <option value="=">=</option>
        <option value="!=">!=</option>
        <option value=">">&gt;</option>
        <option value="<">&lt;</option>
        <option value=">=">{"≥"}</option>
        <option value="<=">{"≤"}</option>
        <option value="LIKE">LIKE</option>
        <option value="IN">IN</option>
      </Select>
      <Input value={data.value || ""} onChange={(e) => data.onValueChange(e.target.value)} placeholder="값" className="text-[11px] h-7" />
    </div>
  );
}

function AggregateNode({ data }: { data: any }) {
  return (
    <div className="px-4 py-3 rounded-xl min-w-[160px]" style={{ background: "var(--color-surface)", border: "2px solid #10B98130", boxShadow: "0 2px 8px rgba(0,0,0,0.08)" }}>
      <Handle type="target" position={Position.Left} style={{ background: "#10B981", width: 8, height: 8 }} />
      <Handle type="source" position={Position.Right} style={{ background: "#10B981", width: 8, height: 8 }} />
      <div className="flex items-center gap-2 mb-2">
        <BarChart3 className="w-3.5 h-3.5 text-emerald-500" />
        <span className="text-[12px] font-bold" style={{ color: "var(--color-text-primary)" }}>집계</span>
      </div>
      <Select value={data.func || "COUNT"} onChange={(e) => data.onFuncChange(e.target.value)} className="text-[11px] h-7 mb-1">
        <option value="COUNT">COUNT</option>
        <option value="SUM">SUM</option>
        <option value="AVG">AVG</option>
        <option value="MAX">MAX</option>
        <option value="MIN">MIN</option>
      </Select>
      <Input value={data.column || "*"} onChange={(e) => data.onColumnChange(e.target.value)} placeholder="컬럼" className="text-[11px] h-7 mb-1" />
      <Input value={data.groupBy || ""} onChange={(e) => data.onGroupByChange(e.target.value)} placeholder="GROUP BY" className="text-[11px] h-7" />
    </div>
  );
}

function SortNode({ data }: { data: any }) {
  return (
    <div className="px-4 py-3 rounded-xl min-w-[140px]" style={{ background: "var(--color-surface)", border: "2px solid #8B5CF630", boxShadow: "0 2px 8px rgba(0,0,0,0.08)" }}>
      <Handle type="target" position={Position.Left} style={{ background: "#8B5CF6", width: 8, height: 8 }} />
      <div className="flex items-center gap-2 mb-2">
        <ArrowDownUp className="w-3.5 h-3.5 text-purple-500" />
        <span className="text-[12px] font-bold" style={{ color: "var(--color-text-primary)" }}>정렬</span>
      </div>
      <Input value={data.column || ""} onChange={(e) => data.onColumnChange(e.target.value)} placeholder="컬럼" className="text-[11px] h-7 mb-1" />
      <Select value={data.direction || "DESC"} onChange={(e) => data.onDirectionChange(e.target.value)} className="text-[11px] h-7">
        <option value="ASC">오름차순</option>
        <option value="DESC">내림차순</option>
      </Select>
    </div>
  );
}

const nodeTypes = {
  tableNode: TableNode,
  filterNode: FilterNode,
  aggregateNode: AggregateNode,
  sortNode: SortNode,
};

export default function QueryBuilderPage() {
  const [nodes, setNodes, onNodesChange] = useNodesState([] as Node[]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([] as Edge[]);
  const [sql, setSql] = useState("");
  const [result, setResult] = useState<{ columns: string[]; rows: any[] } | null>(null);
  const [loading, setLoading] = useState(false);
  const [viewMode, setViewMode] = useState<"table" | "chart">("table");
  const nodeIdRef = useRef(1);

  const onConnect = useCallback((params: Connection) => {
    setEdges((eds) => addEdge(params, eds));
  }, [setEdges]);

  const updateNodeData = useCallback((nodeId: string, key: string, value: string) => {
    setNodes((nds) =>
      nds.map((n) => n.id === nodeId ? { ...n, data: { ...n.data, [key]: value } } : n)
    );
  }, [setNodes]);

  const addNode = (type: string) => {
    const id = `node_${nodeIdRef.current++}`;
    const x = 100 + Math.random() * 200;
    const y = 100 + Math.random() * 200;

    const baseData: Record<string, any> = {};
    if (type === "tableNode") {
      baseData.table = "";
      baseData.columns = "*";
      baseData.onTableChange = (v: string) => updateNodeData(id, "table", v);
      baseData.onColumnsChange = (v: string) => updateNodeData(id, "columns", v);
      baseData.label = "테이블";
    } else if (type === "filterNode") {
      baseData.column = "";
      baseData.operator = "=";
      baseData.value = "";
      baseData.onColumnChange = (v: string) => updateNodeData(id, "column", v);
      baseData.onOperatorChange = (v: string) => updateNodeData(id, "operator", v);
      baseData.onValueChange = (v: string) => updateNodeData(id, "value", v);
    } else if (type === "aggregateNode") {
      baseData.func = "COUNT";
      baseData.column = "*";
      baseData.groupBy = "";
      baseData.onFuncChange = (v: string) => updateNodeData(id, "func", v);
      baseData.onColumnChange = (v: string) => updateNodeData(id, "column", v);
      baseData.onGroupByChange = (v: string) => updateNodeData(id, "groupBy", v);
    } else if (type === "sortNode") {
      baseData.column = "";
      baseData.direction = "DESC";
      baseData.onColumnChange = (v: string) => updateNodeData(id, "column", v);
      baseData.onDirectionChange = (v: string) => updateNodeData(id, "direction", v);
    }

    setNodes((nds) => [...nds, { id, type, position: { x, y }, data: baseData }]);
  };

  const buildSQL = () => {
    const tableNodes = nodes.filter(n => n.type === "tableNode" && n.data.table);
    const filterNodes = nodes.filter(n => n.type === "filterNode" && n.data.column);
    const aggNodes = nodes.filter(n => n.type === "aggregateNode");
    const sortNodes = nodes.filter(n => n.type === "sortNode" && n.data.column);

    if (tableNodes.length === 0) {
      toast.error("테이블 노드를 추가하세요.");
      return "";
    }

    const mainTable = tableNodes[0].data.table;
    let selectCols = tableNodes[0].data.columns || "*";

    // 집계
    if (aggNodes.length > 0) {
      const agg = aggNodes[0].data;
      const groupBy = agg.groupBy || "";
      if (groupBy) {
        selectCols = `${groupBy}, ${agg.func}(${agg.column}) as result`;
      } else {
        selectCols = `${agg.func}(${agg.column}) as result`;
      }
    }

    let query = `SELECT ${selectCols} FROM ${mainTable}`;

    // JOIN (다중 테이블)
    for (let i = 1; i < tableNodes.length; i++) {
      const t = tableNodes[i].data.table;
      if (t !== mainTable) {
        query += ` JOIN ${t} ON ${mainTable}.id = ${t}.customer_id`;
      }
    }

    // WHERE
    if (filterNodes.length > 0) {
      const conditions = filterNodes.map(n => {
        const d = n.data;
        const val = isNaN(Number(d.value)) ? `'${d.value}'` : d.value;
        return `${d.column} ${d.operator} ${val}`;
      });
      query += ` WHERE ${conditions.join(" AND ")}`;
    }

    // GROUP BY
    if (aggNodes.length > 0 && aggNodes[0].data.groupBy) {
      query += ` GROUP BY ${aggNodes[0].data.groupBy}`;
    }

    // ORDER BY
    if (sortNodes.length > 0) {
      query += ` ORDER BY ${sortNodes[0].data.column} ${sortNodes[0].data.direction}`;
    }

    query += " LIMIT 100";
    setSql(query);
    return query;
  };

  const executeQuery = async () => {
    const query = buildSQL();
    if (!query) return;
    setLoading(true);
    setResult(null);
    try {
      const res = await api.post("/api/ai/query/execute", { sql: query });
      setResult(res);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setLoading(false);
    }
  };

  const clearAll = () => {
    setNodes([]);
    setEdges([]);
    setSql("");
    setResult(null);
  };

  return (
    <div className="space-y-4 page-enter">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold" style={{ color: "var(--color-text-primary)" }}>비주얼 쿼리 빌더</h2>
          <p className="text-[13px] mt-0.5" style={{ color: "var(--color-text-tertiary)" }}>노드를 드래그하여 쿼리를 구성하세요</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={clearAll} className="text-xs h-8">
            <Trash2 className="w-3.5 h-3.5" /> 초기화
          </Button>
          <Button variant="accent" onClick={executeQuery} disabled={loading} className="text-xs h-8">
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
            실행
          </Button>
        </div>
      </div>

      {/* 노드 추가 버튼 */}
      <div className="flex gap-2">
        <button onClick={() => addNode("tableNode")} className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium rounded-lg border transition-colors hover:border-blue-400" style={{ borderColor: "var(--color-border-base)", color: "var(--color-text-secondary)" }}>
          <Database className="w-3.5 h-3.5 text-blue-500" /> 테이블
        </button>
        <button onClick={() => addNode("filterNode")} className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium rounded-lg border transition-colors hover:border-amber-400" style={{ borderColor: "var(--color-border-base)", color: "var(--color-text-secondary)" }}>
          <Filter className="w-3.5 h-3.5 text-amber-500" /> 필터
        </button>
        <button onClick={() => addNode("aggregateNode")} className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium rounded-lg border transition-colors hover:border-emerald-400" style={{ borderColor: "var(--color-border-base)", color: "var(--color-text-secondary)" }}>
          <BarChart3 className="w-3.5 h-3.5 text-emerald-500" /> 집계
        </button>
        <button onClick={() => addNode("sortNode")} className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium rounded-lg border transition-colors hover:border-purple-400" style={{ borderColor: "var(--color-border-base)", color: "var(--color-text-secondary)" }}>
          <ArrowDownUp className="w-3.5 h-3.5 text-purple-500" /> 정렬
        </button>
      </div>

      {/* Canvas */}
      <div className="rounded-xl overflow-hidden" style={{ height: 400, border: "1px solid var(--color-border-base)" }}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          nodeTypes={nodeTypes}
          fitView
          proOptions={{ hideAttribution: true }}
        >
          <Controls position="bottom-right" />
          <Background gap={16} size={1} />
        </ReactFlow>
      </div>

      {/* SQL Preview */}
      {sql && (
        <div className="p-3 rounded-lg font-mono text-[12px]" style={{ background: "var(--color-bg-secondary)", border: "1px solid var(--color-border-base)", color: "var(--color-text-secondary)" }}>
          {sql}
        </div>
      )}

      {/* Results */}
      {result && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>결과 ({result.rows.length}건)</CardTitle>
              <div className="flex gap-1">
                <button onClick={() => setViewMode("table")} className={`px-2 py-1 text-[11px] rounded ${viewMode === "table" ? "bg-blue-500 text-white" : ""}`} style={viewMode !== "table" ? { color: "var(--color-text-muted)" } : {}}>테이블</button>
                <button onClick={() => setViewMode("chart")} className={`px-2 py-1 text-[11px] rounded ${viewMode === "chart" ? "bg-blue-500 text-white" : ""}`} style={viewMode !== "chart" ? { color: "var(--color-text-muted)" } : {}}>차트</button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {viewMode === "table" ? (
              <div className="max-h-[400px] overflow-auto">
                <Table>
                  <TableHeader>
                    <tr>{result.columns.map(c => <TableHead key={c}>{c}</TableHead>)}</tr>
                  </TableHeader>
                  <TableBody>
                    {result.rows.slice(0, 50).map((row, i) => (
                      <TableRow key={i}>
                        {result.columns.map(c => <TableCell key={c}>{String(row[c] ?? "")}</TableCell>)}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <div style={{ width: "100%", height: 300 }}>
                <ResponsiveContainer>
                  <BarChart data={result.rows.slice(0, 20)} margin={{ top: 5, right: 5, bottom: 5, left: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey={result.columns[0]} tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    {result.columns.slice(1).filter(c => {
                      const sample = result!.rows[0]?.[c];
                      return typeof sample === "number" || !isNaN(Number(sample));
                    }).map((c, i) => (
                      <Bar key={c} dataKey={c} fill={["#3B82F6", "#10B981", "#F59E0B", "#EF4444"][i % 4]} radius={[4, 4, 0, 0]} />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
