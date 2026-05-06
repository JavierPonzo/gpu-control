import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { GpuStats, CpuStats } from "../types";
import { Zap, Cpu, RefreshCw } from "lucide-react";

interface Props {
  gpu: GpuStats | null;
  cpu: CpuStats | null;
  onAction: (msg: string, ok: boolean) => void;
}

export function ControlPanel({ gpu, cpu, onAction }: Props) {
  const [powerVal, setPowerVal] = useState<number>(gpu?.power_limit_max_w ?? 85);
  const [loading, setLoading] = useState<string | null>(null);

  async function applyPowerLimit() {
    setLoading("power");
    try {
      const msg = await invoke<string>("set_gpu_power_limit", { watts: Math.round(powerVal) });
      onAction(msg, true);
    } catch (e) {
      onAction(String(e), false);
    }
    setLoading(null);
  }

  async function togglePersistence(enable: boolean) {
    setLoading("persist");
    try {
      const msg = await invoke<string>("set_gpu_persistence", { enabled: enable });
      onAction(msg, true);
    } catch (e) {
      onAction(String(e), false);
    }
    setLoading(null);
  }

  async function setGovernor(gov: string) {
    setLoading(`gov-${gov}`);
    try {
      const msg = await invoke<string>("set_cpu_governor", { governor: gov });
      onAction(msg, true);
    } catch (e) {
      onAction(String(e), false);
    }
    setLoading(null);
  }

  const maxPower = gpu?.power_limit_max_w ?? 85;
  const minPower = 5;

  return (
    <div className="flex flex-col gap-4">
      {/* GPU Power */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col gap-3">
        <div className="flex items-center gap-2 text-slate-400 text-sm font-semibold">
          <Zap className="w-4 h-4 text-green-400" />
          GPU Power Limit
        </div>
        <div className="flex items-center gap-3">
          <input
            type="range"
            min={minPower}
            max={maxPower}
            value={powerVal}
            onChange={(e) => setPowerVal(Number(e.target.value))}
            className="flex-1 accent-green-500"
          />
          <span className="text-green-400 font-mono text-sm w-14 text-right">{Math.round(powerVal)}W</span>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setPowerVal(maxPower)}
            className="text-xs px-3 py-1.5 rounded-lg bg-green-900/40 text-green-400 border border-green-800 hover:bg-green-900/60 transition-colors"
          >
            Max ({maxPower}W)
          </button>
          <button
            onClick={() => setPowerVal(Math.round(maxPower * 0.6))}
            className="text-xs px-3 py-1.5 rounded-lg bg-slate-800 text-slate-400 border border-slate-700 hover:bg-slate-700 transition-colors"
          >
            Balanced ({Math.round(maxPower * 0.6)}W)
          </button>
          <button
            onClick={() => setPowerVal(30)}
            className="text-xs px-3 py-1.5 rounded-lg bg-slate-800 text-slate-400 border border-slate-700 hover:bg-slate-700 transition-colors"
          >
            Battery (30W)
          </button>
          <button
            onClick={applyPowerLimit}
            disabled={loading === "power"}
            className="ml-auto text-xs px-4 py-1.5 rounded-lg bg-green-600 hover:bg-green-500 text-white font-semibold transition-colors disabled:opacity-50"
          >
            {loading === "power" ? "Applying…" : "Apply"}
          </button>
        </div>
      </div>

      {/* GPU Persistence */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col gap-3">
        <div className="flex items-center gap-2 text-slate-400 text-sm font-semibold">
          <RefreshCw className="w-4 h-4 text-blue-400" />
          GPU Persistence Mode
        </div>
        <p className="text-xs text-slate-500">Keeps GPU awake — eliminates cold-start latency for Docker/ML workloads</p>
        <div className="flex gap-2">
          <button
            onClick={() => togglePersistence(true)}
            disabled={loading === "persist"}
            className="text-xs px-4 py-1.5 rounded-lg bg-blue-900/40 text-blue-400 border border-blue-800 hover:bg-blue-900/60 transition-colors disabled:opacity-50"
          >
            Enable
          </button>
          <button
            onClick={() => togglePersistence(false)}
            disabled={loading === "persist"}
            className="text-xs px-4 py-1.5 rounded-lg bg-slate-800 text-slate-400 border border-slate-700 hover:bg-slate-700 transition-colors disabled:opacity-50"
          >
            Disable
          </button>
        </div>
      </div>

      {/* CPU Governor */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col gap-3">
        <div className="flex items-center gap-2 text-slate-400 text-sm font-semibold">
          <Cpu className="w-4 h-4 text-orange-400" />
          CPU Governor
          {cpu && <span className="ml-auto text-xs font-mono text-slate-500">current: {cpu.governor}</span>}
        </div>
        <div className="flex gap-2 flex-wrap">
          {["performance", "powersave", "schedutil"].map((gov) => (
            <button
              key={gov}
              onClick={() => setGovernor(gov)}
              disabled={loading === `gov-${gov}`}
              className={`text-xs px-4 py-1.5 rounded-lg border transition-colors disabled:opacity-50 ${
                cpu?.governor === gov
                  ? "bg-orange-900/40 text-orange-400 border-orange-800"
                  : "bg-slate-800 text-slate-400 border-slate-700 hover:bg-slate-700"
              }`}
            >
              {gov}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
