export interface SystemInfo {
  distro: string;
  distro_id: string;
  kernel: string;
  gpu_vendor: string;
  has_nvidia: boolean;
  has_amd_gpu: boolean;
  package_manager: string;
  privilege_tool: string;
  has_journalctl: boolean;
  battery_name: string;
  ac_name: string;
}

export interface GpuStats {
  name: string;
  vendor: string;
  driver_version: string;
  memory_total_mb: number;
  memory_used_mb: number;
  memory_free_mb: number;
  temperature_c: number;
  utilization_gpu: number;
  utilization_memory: number;
  power_draw_w: number;
  power_limit_w: number;
  power_limit_max_w: number;
  clock_graphics_mhz: number;
  clock_memory_mhz: number;
  performance_state: string;
}

export interface CpuStats {
  model_name: string;
  cores: number;
  threads: number;
  frequency_mhz: number[];
  temperature_c: number;
  utilization_percent: number;
  governor: string;
}

export interface MemoryStats {
  total_mb: number;
  used_mb: number;
  free_mb: number;
  available_mb: number;
  swap_total_mb: number;
  swap_used_mb: number;
}

export interface BatteryStats {
  capacity_percent: number;
  status: string;
  on_ac: boolean;
  voltage_v: number;
  current_ma: number;
}

export interface DiskStats {
  device: string;
  mount: string;
  total_gb: number;
  used_gb: number;
  free_gb: number;
  temperature_c: number;
}

export interface SystemIssue {
  severity: "critical" | "warning" | "info";
  component: string;
  message: string;
  fix: string;
}

export interface UpdatePackage {
  name: string;
  current: string;
  available: string;
  repo: string;
}

export interface KernelMessage {
  raw: string;
  severity: "critical" | "warning" | "info";
  note: string;
}

export interface HistoryPoint {
  time: string;
  gpu_util: number;
  gpu_temp: number;
  gpu_power: number;
  cpu_util: number;
  cpu_temp: number;
  mem_used_pct: number;
}
