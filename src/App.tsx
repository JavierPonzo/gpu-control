import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Monitor, Cpu, MemoryStick, HardDrive, AlertTriangle, Settings, Activity, Terminal, RefreshCcw } from "lucide-react";
import { StatCard } from "./components/StatCard";
import { LiveChart } from "./components/LiveChart";
import { IssueList } from "./components/IssueList";
import { ControlPanel } from "./components/ControlPanel";
import type { GpuStats, CpuStats, MemoryStats, BatteryStats, DiskStats, SystemIssue, HistoryPoint, KernelMessage, SystemInfo, UpdatePackage } from "./types";
import "./index.css";

type Tab = "overview" | "gpu" | "cpu" | "memory" | "storage" | "issues" | "controls" | "updates" | "logs";

const MAX_HISTORY = 60;

function formatBytes(mb: number): string {
  if (mb >= 1024) return `${(mb / 1024).toFixed(1)} GB`;
  return `${mb} MB`;
}

function formatUptime(secs: number): string {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  return `${h}h ${m}m`;
}

function tempColor(t: number): string {
  if (t >= 85) return "#ef4444";
  if (t >= 70) return "#f59e0b";
  return "#76b900";
}

function utilColor(u: number): string {
  if (u >= 90) return "#ef4444";
  if (u >= 70) return "#f59e0b";
  return "#76b900";
}

export default function App() {
  const [tab, setTab] = useState<Tab>("overview");
  const [gpu, setGpu] = useState<GpuStats | null>(null);
  const [cpu, setCpu] = useState<CpuStats | null>(null);
  const [mem, setMem] = useState<MemoryStats | null>(null);
  const [bat, setBat] = useState<BatteryStats | null>(null);
  const [disks, setDisks] = useState<DiskStats[]>([]);
  const [issues, setIssues] = useState<SystemIssue[]>([]);
  const [history, setHistory] = useState<HistoryPoint[]>([]);
  const [uptime, setUptime] = useState(0);
  const [logs, setLogs] = useState<KernelMessage[]>([]);
  const [sysInfo, setSysInfo] = useState<SystemInfo | null>(null);
  const [updateList, setUpdateList] = useState<UpdatePackage[]>([]);
  const [updatesLoading, setUpdatesLoading] = useState(false);
  const [updatingPkg, setUpdatingPkg] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);
  const [updates, setUpdates] = useState<string>("?");
  const historyRef = useRef(history);
  historyRef.current = history;

  function showToast(msg: string, ok: boolean) {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 4000);
  }

  async function fetchAll() {
    try {
      const [g, c, m, b, d, u] = await Promise.all([
        invoke<GpuStats>("get_gpu_stats").catch(() => null),
        invoke<CpuStats>("get_cpu_stats"),
        invoke<MemoryStats>("get_memory_stats"),
        invoke<BatteryStats>("get_battery_stats"),
        invoke<DiskStats[]>("get_disk_stats"),
        invoke<number>("get_uptime"),
      ]);

      setGpu(g);
      setCpu(c);
      setMem(m);
      setBat(b);
      setDisks(d);
      setUptime(u);

      if (g && c && m && b) {
        const issueList = await invoke<SystemIssue[]>("get_system_issues", { gpu: g, cpu: c, memory: m, battery: b });
        setIssues(issueList);
      }

      const now = new Date();
      const timeStr = `${now.getHours().toString().padStart(2, "0")}:${now.getMinutes().toString().padStart(2, "0")}:${now.getSeconds().toString().padStart(2, "0")}`;
      const point: HistoryPoint = {
        time: timeStr,
        gpu_util: g?.utilization_gpu ?? 0,
        gpu_temp: g?.temperature_c ?? 0,
        gpu_power: g?.power_draw_w ?? 0,
        cpu_util: c?.utilization_percent ?? 0,
        cpu_temp: c?.temperature_c ?? 0,
        mem_used_pct: m ? (m.used_mb / m.total_mb) * 100 : 0,
      };

      setHistory((prev) => {
        const next = [...prev, point];
        return next.length > MAX_HISTORY ? next.slice(next.length - MAX_HISTORY) : next;
      });
    } catch (e) {
      console.error("fetchAll error:", e);
    }
  }

  async function fetchLogs() {
    const msgs = await invoke<KernelMessage[]>("get_kernel_messages").catch(() => []);
    setLogs(msgs);
  }

  async function fetchUpdates() {
    const count = await invoke<string>("run_update_check").catch(() => "?");
    setUpdates(count.trim() || "0");
  }

  async function fetchUpdateList() {
    setUpdatesLoading(true);
    const list = await invoke<UpdatePackage[]>("list_updates").catch(() => []);
    setUpdateList(list);
    setUpdates(String(list.length));
    setUpdatesLoading(false);
  }

  async function installAll() {
    setUpdatingPkg("all");
    try {
      const msg = await invoke<string>("install_all_updates");
      showToast(msg, true);
      await fetchUpdateList();
      await fetchUpdates();
    } catch (e) {
      showToast(String(e), false);
    }
    setUpdatingPkg(null);
  }

  async function installOne(pkg: string) {
    setUpdatingPkg(pkg);
    try {
      const msg = await invoke<string>("install_package", { packageName: pkg });
      showToast(msg, true);
      setUpdateList(prev => prev.filter(p => p.name !== pkg));
      setUpdates(prev => String(Math.max(0, parseInt(prev) - 1)));
    } catch (e) {
      showToast(String(e), false);
    }
    setUpdatingPkg(null);
  }

  useEffect(() => {
    invoke<SystemInfo>("get_system_info").then(setSysInfo).catch(() => {});
    fetchAll();
    fetchLogs();
    fetchUpdates();
    const interval = setInterval(fetchAll, 2000);
    const logInterval = setInterval(fetchLogs, 30000);
    const updateInterval = setInterval(fetchUpdates, 300000);
    return () => {
      clearInterval(interval);
      clearInterval(logInterval);
      clearInterval(updateInterval);
    };
  }, []);

  const tabs: { id: Tab; label: string; icon: React.ReactNode; badge?: string }[] = [
    { id: "overview", label: "Overview", icon: <Monitor className="w-4 h-4" /> },
    { id: "gpu", label: "GPU", icon: <Activity className="w-4 h-4" /> },
    { id: "cpu", label: "CPU", icon: <Cpu className="w-4 h-4" /> },
    { id: "memory", label: "Memory", icon: <MemoryStick className="w-4 h-4" /> },
    { id: "storage", label: "Storage", icon: <HardDrive className="w-4 h-4" /> },
    { id: "issues", label: "Issues", icon: <AlertTriangle className="w-4 h-4" />, badge: issues.filter(i => i.severity !== "info").length > 0 ? String(issues.filter(i => i.severity !== "info").length) : undefined },
    { id: "controls", label: "Controls", icon: <Settings className="w-4 h-4" /> },
    { id: "updates", label: "Updates", icon: <RefreshCcw className="w-4 h-4" />, badge: updates !== "0" && updates !== "?" ? updates : undefined },
    { id: "logs", label: "Logs", icon: <Terminal className="w-4 h-4" />, badge: logs.filter(l => l.severity !== "info").length > 0 ? String(logs.filter(l => l.severity !== "info").length) : undefined },
  ];

  const memPct = mem ? (mem.used_mb / mem.total_mb) * 100 : 0;
  const gpuMemPct = gpu ? (gpu.memory_used_mb / gpu.memory_total_mb) * 100 : 0;

  return (
    <div className="flex h-screen bg-[#0a0a0f] text-slate-200 overflow-hidden">
      {/* Sidebar */}
      <aside className="w-52 bg-slate-950 border-r border-slate-800 flex flex-col">
        <div className="p-4 border-b border-slate-800">
          <div className="text-xs text-slate-500 font-mono truncate">{gpu?.name ?? "Detecting GPU…"}</div>
          <div className="text-sm font-semibold text-green-400 mt-0.5">GPU Control</div>
          <div className="text-xs text-slate-600 mt-0.5 truncate">{sysInfo?.distro?.split(' ').slice(0,2).join(' ') ?? "Linux"}</div>
          <div className="text-xs text-slate-600 mt-0.5">Up {formatUptime(uptime)}</div>
        </div>

        <nav className="flex-1 p-2 flex flex-col gap-0.5">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors relative ${
                tab === t.id
                  ? "bg-slate-800 text-slate-100"
                  : "text-slate-500 hover:text-slate-300 hover:bg-slate-900"
              }`}
            >
              {t.icon}
              {t.label}
              {t.badge && (
                <span className="ml-auto text-xs bg-red-600 text-white rounded-full w-4 h-4 flex items-center justify-center font-mono">
                  {t.badge}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="p-3 border-t border-slate-800 text-xs text-slate-600 space-y-1">
          <div className="flex justify-between">
            <span>AC Power</span>
            <span className={bat?.on_ac ? "text-green-400" : "text-yellow-400"}>{bat?.on_ac ? "Yes" : "Battery"}</span>
          </div>
          <div className="flex justify-between">
            <span>Battery</span>
            <span className="text-slate-400">{bat?.capacity_percent ?? "—"}%</span>
          </div>
          <div className="flex justify-between">
            <span>Updates</span>
            <span className={updates !== "0" && updates !== "?" ? "text-yellow-400" : "text-slate-400"}>{updates}</span>
          </div>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 overflow-y-auto p-6">
        {/* Toast */}
        {toast && (
          <div className={`fixed top-4 right-4 z-50 px-4 py-3 rounded-xl text-sm font-medium shadow-xl border ${
            toast.ok ? "bg-green-900 border-green-700 text-green-300" : "bg-red-900 border-red-700 text-red-300"
          }`}>
            {toast.msg}
          </div>
        )}

        {/* Overview */}
        {tab === "overview" && (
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

            {/* Mini charts */}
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

            {/* Issues summary */}
            <div>
              <div className="text-xs text-slate-500 mb-2 uppercase tracking-widest">System Health</div>
              <IssueList issues={issues} />
            </div>
          </div>
        )}

        {/* GPU Detail */}
        {tab === "gpu" && gpu && (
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
        )}

        {/* CPU Detail */}
        {tab === "cpu" && cpu && (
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
                        style={{ height: `${(f / 5090) * 100}%`, background: "#76b900" }}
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
        )}

        {/* Memory */}
        {tab === "memory" && mem && (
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
        )}

        {/* Storage */}
        {tab === "storage" && (
          <div className="flex flex-col gap-6">
            <h1 className="text-lg font-semibold">Storage</h1>
            <div className="flex flex-col gap-3">
              {disks.map((d) => {
                const usedPct = (d.used_gb / d.total_gb) * 100;
                return (
                  <div key={d.device} className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-sm font-semibold text-slate-200">{d.mount}</div>
                        <div className="text-xs text-slate-500 font-mono">{d.device}</div>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-semibold" style={{ color: utilColor(usedPct) }}>{d.used_gb.toFixed(0)} / {d.total_gb.toFixed(0)} GB</div>
                        {d.temperature_c > 0 && <div className="text-xs text-slate-500">{d.temperature_c.toFixed(0)}°C</div>}
                      </div>
                    </div>
                    <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                      <div className="h-full rounded-full transition-all" style={{ width: `${usedPct}%`, backgroundColor: utilColor(usedPct) }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Issues */}
        {tab === "issues" && (
          <div className="flex flex-col gap-4">
            <h1 className="text-lg font-semibold">System Issues</h1>
            <IssueList issues={issues} />
          </div>
        )}

        {/* Controls */}
        {tab === "controls" && (
          <div className="flex flex-col gap-4">
            <h1 className="text-lg font-semibold">Performance Controls</h1>
            <p className="text-xs text-slate-500">Changes require polkit authentication (pkexec). You will be prompted.</p>
            <ControlPanel gpu={gpu} cpu={cpu} onAction={showToast} />
          </div>
        )}

        {/* Updates */}
        {tab === "updates" && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-lg font-semibold">System Updates</h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  {sysInfo ? `${sysInfo.package_manager} · ${sysInfo.distro.split(' ').slice(0,2).join(' ')}` : ""}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={fetchUpdateList}
                  disabled={updatesLoading}
                  className="text-xs px-3 py-1.5 rounded-lg bg-slate-800 text-slate-400 border border-slate-700 hover:bg-slate-700 transition-colors disabled:opacity-50"
                >
                  {updatesLoading ? "Checking…" : "Check"}
                </button>
                <button
                  onClick={installAll}
                  disabled={updatingPkg !== null || updateList.length === 0}
                  className="text-xs px-4 py-1.5 rounded-lg bg-green-600 hover:bg-green-500 text-white font-semibold transition-colors disabled:opacity-50"
                >
                  {updatingPkg === "all" ? "Updating all…" : `Update All (${updateList.length})`}
                </button>
              </div>
            </div>

            {updateList.length === 0 && !updatesLoading && (
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 text-center">
                <div className="text-slate-500 text-sm">Click "Check" to load available updates</div>
              </div>
            )}

            {updatesLoading && (
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 text-center text-slate-500 text-sm">
                Checking for updates…
              </div>
            )}

            {updateList.length > 0 && (
              <div className="flex flex-col gap-2 max-h-[600px] overflow-y-auto">
                {updateList.map((pkg) => (
                  <div key={pkg.name} className="bg-slate-900 border border-slate-800 rounded-xl p-3 flex items-center justify-between gap-4">
                    <div className="flex flex-col gap-0.5 flex-1 min-w-0">
                      <span className="text-sm font-semibold text-slate-200 truncate">{pkg.name}</span>
                      <div className="flex gap-3 text-xs text-slate-500 font-mono">
                        {pkg.current && <span>current: {pkg.current}</span>}
                        <span className="text-green-400">→ {pkg.available}</span>
                        {pkg.repo && <span className="text-slate-600">{pkg.repo}</span>}
                      </div>
                    </div>
                    <button
                      onClick={() => installOne(pkg.name)}
                      disabled={updatingPkg !== null}
                      className="text-xs px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-300 border border-slate-600 transition-colors disabled:opacity-50 shrink-0"
                    >
                      {updatingPkg === pkg.name ? "Updating…" : "Update"}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Logs */}
        {tab === "logs" && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h1 className="text-lg font-semibold">Kernel Logs</h1>
              <button onClick={fetchLogs} className="text-xs px-3 py-1.5 rounded-lg bg-slate-800 text-slate-400 border border-slate-700 hover:bg-slate-700 transition-colors">
                Refresh
              </button>
            </div>
            <p className="text-xs text-slate-500">Filtered kernel events — each entry shows severity and explanation</p>
            {logs.length === 0 ? (
              <div className="bg-slate-900 border border-green-800 rounded-xl p-4 text-green-400 text-sm">No kernel warnings or errors found</div>
            ) : (
              <div className="flex flex-col gap-2 max-h-[600px] overflow-y-auto">
                {logs.map((msg, i) => (
                  <div key={i} className={`rounded-xl border p-3 flex flex-col gap-1 ${
                    msg.severity === "critical" ? "border-red-700 bg-red-950/30" :
                    msg.severity === "warning" ? "border-yellow-700 bg-yellow-950/20" :
                    "border-slate-800 bg-slate-900/60"
                  }`}>
                    <div className="flex items-center gap-2">
                      <span className={`text-xs font-bold uppercase tracking-wide ${
                        msg.severity === "critical" ? "text-red-400" :
                        msg.severity === "warning" ? "text-yellow-400" :
                        "text-slate-500"
                      }`}>{msg.severity}</span>
                    </div>
                    <div className="font-mono text-xs text-slate-400 break-all">{msg.raw}</div>
                    {msg.note && (
                      <div className="text-xs text-slate-300 mt-1 pl-2 border-l border-slate-600 italic">{msg.note}</div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
