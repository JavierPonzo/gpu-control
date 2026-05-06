import { StatCard } from "../components/StatCard";
import { LiveChart } from "../components/LiveChart";
import { IssueList } from "../components/IssueList";
import { formatBytes, tempColor, utilColor } from "../lib/format";
import type { GpuStats, CpuStats, MemoryStats, SystemIssue, HistoryPoint } from "../types";

interface Props {
  gpu: GpuStats | null;
  cpu: CpuStats | null;
  mem: MemoryStats | null;
  issues: SystemIssue[];
  history: HistoryPoint[];
}

export function OverviewTab({ gpu, cpu, mem, issues, history }: Props) {
  const memPct = mem ? (mem.used_mb / mem.total_mb) * 100 : 0;
  const gpuMemPct = gpu ? (gpu.memory_used_mb / gpu.memory_total_mb) * 100 : 0;

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-lg font-semibold text-slate-200">System Overview</h1>

      <div className="grid grid-cols-4 gap-4">
        <StatCard
          label="GPU Utilization"
          value={`${gpu?.utilization_gpu ?? 0}%`}
          sub={gpu?.performance_state}
          color={utilColor(gpu?.utilization_gpu ?? 0)}
          percent={gpu?.utilization_gpu}
        />
        <StatCard
          label="GPU Temperature"
          value={`${gpu?.temperature_c ?? 0}°C`}
          sub={`${gpu?.clock_graphics_mhz ?? 0} MHz`}
          color={tempColor(gpu?.temperature_c ?? 0)}
          percent={(gpu?.temperature_c ?? 0) / 100 * 100}
        />
        <StatCard
          label="GPU Power"
          value={`${gpu?.power_draw_w?.toFixed(1) ?? 0}W`}
          sub={`limit: ${gpu?.power_limit_w?.toFixed(0) ?? 0}W / ${gpu?.power_limit_max_w?.toFixed(0) ?? 0}W max`}
          color="#76b900"
          percent={gpu ? (gpu.power_draw_w / gpu.power_limit_max_w) * 100 : 0}
        />
        <StatCard
          label="GPU Memory"
          value={formatBytes(gpu?.memory_used_mb ?? 0)}
          sub={`of ${formatBytes(gpu?.memory_total_mb ?? 0)}`}
          color={utilColor(gpuMemPct)}
          percent={gpuMemPct}
        />
      </div>

      <div className="grid grid-cols-3 gap-4">
        <StatCard
          label="CPU Utilization"
          value={`${cpu?.utilization_percent?.toFixed(0) ?? 0}%`}
          sub={`${cpu?.governor ?? "—"} governor`}
          color={utilColor(cpu?.utilization_percent ?? 0)}
          percent={cpu?.utilization_percent}
        />
        <StatCard
          label="CPU Temperature"
          value={`${cpu?.temperature_c?.toFixed(0) ?? 0}°C`}
          sub={`${cpu?.cores ?? 0}C / ${cpu?.threads ?? 0}T`}
          color={tempColor(cpu?.temperature_c ?? 0)}
        />
        <StatCard
          label="RAM Usage"
          value={`${memPct.toFixed(0)}%`}
          sub={`${formatBytes(mem?.used_mb ?? 0)} / ${formatBytes(mem?.total_mb ?? 0)}`}
          color={utilColor(memPct)}
          percent={memPct}
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 mb-3">GPU — Utilization & Temperature</div>
          <LiveChart
            data={history}
            series={[
              { key: "gpu_util", color: "#76b900", label: "Utilization %" },
              { key: "gpu_temp", color: "#f59e0b", label: "Temp °C" },
            ]}
          />
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 mb-3">CPU & Memory</div>
          <LiveChart
            data={history}
            series={[
              { key: "cpu_util", color: "#3b82f6", label: "CPU %" },
              { key: "mem_used_pct", color: "#8b5cf6", label: "RAM %" },
            ]}
          />
        </div>
      </div>

      <div>
        <div className="text-xs text-slate-500 mb-2 uppercase tracking-widest">System Health</div>
        <IssueList issues={issues} />
      </div>
    </div>
  );
}
