import { useState } from "react";
import { Monitor, Cpu, MemoryStick, HardDrive, AlertTriangle, Settings, Activity, Terminal, RefreshCcw } from "lucide-react";
import { useSystemStats } from "./hooks/useSystemStats";
import { formatUptime } from "./lib/format";
import { OverviewTab } from "./tabs/OverviewTab";
import { GpuTab } from "./tabs/GpuTab";
import { CpuTab } from "./tabs/CpuTab";
import { MemoryTab } from "./tabs/MemoryTab";
import { StorageTab } from "./tabs/StorageTab";
import { IssuesTab } from "./tabs/IssuesTab";
import { ControlsTab } from "./tabs/ControlsTab";
import { UpdatesTab } from "./tabs/UpdatesTab";
import { LogsTab } from "./tabs/LogsTab";
import "./index.css";

type Tab = "overview" | "gpu" | "cpu" | "memory" | "storage" | "issues" | "controls" | "updates" | "logs";

export default function App() {
  const [tab, setTab] = useState<Tab>("overview");

  const {
    gpu, cpu, mem, bat, disks, issues, history, uptime, logs,
    sysInfo, updateList, updatesLoading, updatingPkg, toast, updates,
    showToast, fetchUpdateList, fetchLogs, installAll, installOne,
  } = useSystemStats();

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

  return (
    <div className="flex h-screen bg-[#0a0a0f] text-slate-200 overflow-hidden">
      {/* Sidebar */}
      <aside className="w-52 bg-slate-950 border-r border-slate-800 flex flex-col">
        <div className="p-4 border-b border-slate-800">
          <div className="text-xs text-slate-500 font-mono truncate">{gpu?.name ?? "Detecting GPU…"}</div>
          <div className="text-sm font-semibold text-green-400 mt-0.5">GPU Control</div>
          <div className="text-xs text-slate-600 mt-0.5 truncate">{sysInfo?.distro?.split(' ').slice(0, 2).join(' ') ?? "Linux"}</div>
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

        {tab === "overview" && (
          <OverviewTab gpu={gpu} cpu={cpu} mem={mem} issues={issues} history={history} />
        )}

        {tab === "gpu" && gpu && (
          <GpuTab gpu={gpu} history={history} />
        )}

        {tab === "cpu" && cpu && (
          <CpuTab cpu={cpu} history={history} />
        )}

        {tab === "memory" && mem && (
          <MemoryTab mem={mem} history={history} />
        )}

        {tab === "storage" && (
          <StorageTab disks={disks} />
        )}

        {tab === "issues" && (
          <IssuesTab issues={issues} />
        )}

        {tab === "controls" && (
          <ControlsTab gpu={gpu} cpu={cpu} onAction={showToast} />
        )}

        {tab === "updates" && (
          <UpdatesTab
            sysInfo={sysInfo}
            updateList={updateList}
            updatesLoading={updatesLoading}
            updatingPkg={updatingPkg}
            fetchUpdateList={fetchUpdateList}
            installAll={installAll}
            installOne={installOne}
          />
        )}

        {tab === "logs" && (
          <LogsTab logs={logs} fetchLogs={fetchLogs} />
        )}
      </main>
    </div>
  );
}
