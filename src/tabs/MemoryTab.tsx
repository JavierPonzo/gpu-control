import { StatCard } from "../components/StatCard";
import { LiveChart } from "../components/LiveChart";
import { formatBytes, utilColor } from "../lib/format";
import type { MemoryStats, HistoryPoint } from "../types";

interface Props {
  mem: MemoryStats;
  history: HistoryPoint[];
}

export function MemoryTab({ mem, history }: Props) {
  const memPct = (mem.used_mb / mem.total_mb) * 100;

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-lg font-semibold">Memory</h1>
      <div className="grid grid-cols-4 gap-4">
        <StatCard label="Used" value={formatBytes(mem.used_mb)} sub={`${memPct.toFixed(0)}%`} color={utilColor(memPct)} percent={memPct} />
        <StatCard label="Available" value={formatBytes(mem.available_mb)} color="#76b900" />
        <StatCard label="Total RAM" value={formatBytes(mem.total_mb)} color="#94a3b8" />
        <StatCard label="Swap Used" value={formatBytes(mem.swap_used_mb)} sub={`of ${formatBytes(mem.swap_total_mb)}`} color={mem.swap_used_mb > 0 ? "#f59e0b" : "#94a3b8"} percent={mem.swap_total_mb > 0 ? (mem.swap_used_mb / mem.swap_total_mb) * 100 : 0} />
      </div>
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
        <div className="text-xs text-slate-500 mb-3">Memory History (60s)</div>
        <LiveChart data={history} series={[{ key: "mem_used_pct", color: "#8b5cf6", label: "RAM %" }]} />
      </div>
    </div>
  );
}
