"use client";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";

const COLORS = ["#1E3A8A", "#F97316", "#10B981", "#8B5CF6", "#EC4899", "#06B6D4", "#F59E0B"];

interface DonutChartProps {
  data: { name: string; value: number }[];
  className?: string;
}

export function DonutChart({ data, className }: DonutChartProps) {
  const total = data.reduce((s, d) => s + d.value, 0);

  return (
    <div className={className}>
      <div className="flex items-center gap-6">
        <div style={{ width: 200, height: 200 }} className="flex-shrink-0">
          <ResponsiveContainer>
            <PieChart>
              <Pie
                data={data}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={85}
                paddingAngle={3}
                dataKey="value"
                strokeWidth={0}
              >
                {data.map((_, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  background: "#ffffff",
                  border: "1px solid #e2e8f0",
                  borderRadius: 10,
                  color: "#0f172a",
                  fontSize: 12,
                  padding: "8px 12px",
                  boxShadow: "0 8px 20px -4px rgba(0,0,0,0.12)",
                }}
                formatter={(v: number) => new Intl.NumberFormat("ko-KR").format(v)}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="flex-1 space-y-2">
          {data.slice(0, 6).map((d, i) => {
            const pct = total ? ((d.value / total) * 100).toFixed(1) : "0";
            return (
              <div key={d.name} className="flex items-center gap-2.5">
                <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                <span className="text-xs text-gray-600 dark:text-gray-400 flex-1 truncate">{d.name}</span>
                <span className="text-xs font-semibold text-gray-900 dark:text-white font-numeric">{pct}%</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
