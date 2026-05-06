import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import type { GpuStats, CpuStats, MemoryStats, BatteryStats, DiskStats, SystemIssue, HistoryPoint, KernelMessage, SystemInfo, UpdatePackage } from "../types";
import { STATS_POLL_MS, LOGS_POLL_MS, UPDATES_POLL_MS } from "../lib/format";

const MAX_HISTORY = 60;

export interface SystemStats {
  gpu: GpuStats | null;
  cpu: CpuStats | null;
  mem: MemoryStats | null;
  bat: BatteryStats | null;
  disks: DiskStats[];
  issues: SystemIssue[];
  history: HistoryPoint[];
  uptime: number;
  logs: KernelMessage[];
  sysInfo: SystemInfo | null;
  updateList: UpdatePackage[];
  updatesLoading: boolean;
  updatingPkg: string | null;
  toast: { msg: string; ok: boolean } | null;
  updates: string;
  showToast: (msg: string, ok: boolean) => void;
  fetchUpdateList: () => Promise<void>;
  fetchLogs: () => Promise<void>;
  installAll: () => Promise<void>;
  installOne: (pkg: string) => Promise<void>;
}

export function useSystemStats(): SystemStats {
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
      setUpdateList((prev) => prev.filter((p) => p.name !== pkg));
      setUpdates((prev) => String(Math.max(0, (Number(prev) || 0) - 1)));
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
    const interval = setInterval(fetchAll, STATS_POLL_MS);
    const logInterval = setInterval(fetchLogs, LOGS_POLL_MS);
    const updateInterval = setInterval(fetchUpdates, UPDATES_POLL_MS);
    return () => {
      clearInterval(interval);
      clearInterval(logInterval);
      clearInterval(updateInterval);
    };
  }, []);

  return {
    gpu, cpu, mem, bat, disks, issues, history, uptime, logs,
    sysInfo, updateList, updatesLoading, updatingPkg, toast, updates,
    showToast, fetchUpdateList, fetchLogs, installAll, installOne,
  };
}
