import { StatCard } from "../components/StatCard";
import { LiveChart } from "../components/LiveChart";
import { formatBytes, tempColor, utilColor } from "../lib/format";
import type { GpuStats, HistoryPoint } from "../types";

interface Props {
  gpu: GpuStats;
  history: HistoryPoint[];
}

export function GpuTab({ gpu, history }: Props) {
  const gpuMemPct = (gpu.memory_used_mb / gpu.memory_total_mb) * 100;

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-lg font-semibold">{gpu.name}</h1>
      <div className="grid grid-cols-4 gap-4">
        <StatCard label="Utilization" value={`${gpu.utilization_gpu}%`} color={utilColor(gpu.utilization_gpu)} percent={gpu.utilization_gpu} />
        <StatCard label="Temperature" value={`${gpu.temperature_c}°C`} color={tempColor(gpu.temperature_c)} />
        <StatCard label="Power Draw" value={`${gpu.power_draw_w.toFixed(1)}W`} sub={`max ${gpu.power_limit_max_w}W`} color="#76b900" percent={(gpu.power_draw_w / gpu.power_limit_max_w) * 100} />
        <StatCard label="Perf State" value={gpu.performance_state} color={gpu.performance_state === "P0" ? "#76b900" : "#f59e0b"} />
      </div>
      <div className="grid grid-cols-3 gap-4">
        <StatCard label="VRAM Used" value={formatBytes(gpu.memory_used_mb)} sub={`of ${formatBytes(gpu.memory_total_mb)}`} color={utilColor(gpuMemPct)} percent={gpuMemPct} />
        <StatCard label="Graphics Clock" value={`${gpu.clock_graphics_mhz} MHz`} sub={`mem: ${gpu.clock_memory_mhz} MHz`} color="#3b82f6" />
        <StatCard label="Driver" value={gpu.driver_version} color="#94a3b8" />
      </div>
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
        <div className="text-xs text-slate-500 mb-3">GPU History (60s)</div>
        <LiveChart data={history} series={[
          { key: "gpu_util", color: "#76b900", label: "Utilization %" },
          { key: "gpu_temp", color: "#f59e0b", label: "Temp °C" },
          { key: "gpu_power", color: "#3b82f6", label: "Power W" },
        ]} domain={[0, 100]} />
      </div>
    </div>
  );
}
