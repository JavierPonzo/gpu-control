import { StatCard } from "../components/StatCard";
import { LiveChart } from "../components/LiveChart";
import { tempColor, utilColor } from "../lib/format";
import type { CpuStats, HistoryPoint } from "../types";

interface Props {
  cpu: CpuStats;
  history: HistoryPoint[];
}

export function CpuTab({ cpu, history }: Props) {
  const maxFreq = Math.max(...cpu.frequency_mhz, 1);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-lg font-semibold text-slate-200">{cpu.model_name}</h1>
      <div className="grid grid-cols-4 gap-4">
        <StatCard label="Utilization" value={`${cpu.utilization_percent.toFixed(0)}%`} color={utilColor(cpu.utilization_percent)} percent={cpu.utilization_percent} />
        <StatCard label="Temperature" value={`${cpu.temperature_c.toFixed(0)}°C`} color={tempColor(cpu.temperature_c)} />
        <StatCard label="Cores / Threads" value={`${cpu.cores}C / ${cpu.threads}T`} color="#94a3b8" />
        <StatCard label="Governor" value={cpu.governor} color={cpu.governor === "performance" ? "#76b900" : "#f59e0b"} />
      </div>
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
        <div className="text-xs text-slate-500 mb-3">Per-core Frequencies</div>
        <div className="grid grid-cols-8 gap-2">
          {cpu.frequency_mhz.map((f, i) => (
            <div key={i} className="flex flex-col items-center gap-1">
              <div className="text-xs text-slate-400 font-mono">{Math.round(f)}</div>
              <div className="w-full bg-slate-800 rounded-sm overflow-hidden" style={{ height: 40 }}>
                <div
                  className="w-full rounded-sm transition-all duration-500"
                  style={{ height: `${(f / maxFreq) * 100}%`, background: "#76b900" }}
                />
              </div>
              <div className="text-xs text-slate-600">#{i}</div>
            </div>
          ))}
        </div>
      </div>
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
        <div className="text-xs text-slate-500 mb-3">CPU History (60s)</div>
        <LiveChart data={history} series={[
          { key: "cpu_util", color: "#3b82f6", label: "CPU %" },
          { key: "cpu_temp", color: "#f59e0b", label: "Temp °C" },
        ]} />
      </div>
    </div>
  );
}
