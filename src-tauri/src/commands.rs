use serde::{Deserialize, Serialize};
use std::process::Command;

// ── Structs ───────────────────────────────────────────────────────────────────

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct GpuStats {
    pub name: String,
    pub vendor: String,
    pub driver_version: String,
    pub memory_total_mb: u64,
    pub memory_used_mb: u64,
    pub memory_free_mb: u64,
    pub temperature_c: f32,
    pub utilization_gpu: u32,
    pub utilization_memory: u32,
    pub power_draw_w: f32,
    pub power_limit_w: f32,
    pub power_limit_max_w: f32,
    pub clock_graphics_mhz: u32,
    pub clock_memory_mhz: u32,
    pub performance_state: String,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct CpuStats {
    pub model_name: String,
    pub cores: u32,
    pub threads: u32,
    pub frequency_mhz: Vec<f32>,
    pub temperature_c: f32,
    pub utilization_percent: f32,
    pub governor: String,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct MemoryStats {
    pub total_mb: u64,
    pub used_mb: u64,
    pub free_mb: u64,
    pub available_mb: u64,
    pub swap_total_mb: u64,
    pub swap_used_mb: u64,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct BatteryStats {
    pub capacity_percent: u32,
    pub status: String,
    pub on_ac: bool,
    pub voltage_v: f32,
    pub current_ma: f32,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct DiskStats {
    pub device: String,
    pub mount: String,
    pub total_gb: f32,
    pub used_gb: f32,
    pub free_gb: f32,
    pub temperature_c: f32,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct SystemIssue {
    pub severity: String,
    pub component: String,
    pub message: String,
    pub fix: String,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct KernelMessage {
    pub raw: String,
    pub severity: String,
    pub note: String,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct SystemInfo {
    pub distro: String,
    pub distro_id: String,
    pub kernel: String,
    pub gpu_vendor: String,
    pub has_nvidia: bool,
    pub has_amd_gpu: bool,
    pub package_manager: String,
    pub privilege_tool: String,
    pub has_journalctl: bool,
    pub battery_name: String,
    pub ac_name: String,
}

// ── Utilities ─────────────────────────────────────────────────────────────────

fn run_cmd(cmd: &str, args: &[&str]) -> String {
    Command::new(cmd)
        .args(args)
        .output()
        .map(|o| String::from_utf8_lossy(&o.stdout).trim().to_string())
        .unwrap_or_default()
}

fn cmd_exists(cmd: &str) -> bool {
    Command::new("which").arg(cmd).output()
        .map(|o| o.status.success())
        .unwrap_or(false)
}

fn read_file(path: &str) -> String {
    std::fs::read_to_string(path).unwrap_or_default().trim().to_string()
}

fn read_file_opt(path: &str) -> Option<String> {
    std::fs::read_to_string(path).ok().map(|s| s.trim().to_string())
}

fn parse_f32(s: &str) -> f32 { s.trim().parse().unwrap_or(0.0) }
fn parse_u64(s: &str) -> u64 { s.trim().parse().unwrap_or(0) }
fn parse_u32(s: &str) -> u32 { s.trim().parse().unwrap_or(0) }

// ── System Detection ──────────────────────────────────────────────────────────

fn detect_distro_id() -> String {
    let os_release = read_file("/etc/os-release");
    for line in os_release.lines() {
        if line.starts_with("ID=") {
            return line.trim_start_matches("ID=").trim_matches('"').to_lowercase();
        }
    }
    "unknown".into()
}

fn detect_distro_name() -> String {
    let os_release = read_file("/etc/os-release");
    for line in os_release.lines() {
        if line.starts_with("PRETTY_NAME=") {
            return line.trim_start_matches("PRETTY_NAME=").trim_matches('"').to_string();
        }
    }
    read_file("/etc/issue").lines().next().unwrap_or("Unknown Linux").to_string()
}

fn detect_package_manager(distro_id: &str) -> String {
    match distro_id {
        id if id.contains("fedora") || id.contains("rhel") || id.contains("centos") || id.contains("rocky") => "dnf".into(),
        id if id.contains("ubuntu") || id.contains("debian") || id.contains("mint") || id.contains("pop") => "apt".into(),
        id if id.contains("arch") || id.contains("manjaro") || id.contains("endeavour") => "pacman".into(),
        id if id.contains("opensuse") || id.contains("suse") => "zypper".into(),
        _ => {
            for pm in &["dnf", "apt", "pacman", "zypper", "apk"] {
                if cmd_exists(pm) { return pm.to_string(); }
            }
            "unknown".into()
        }
    }
}

fn detect_privilege_tool() -> String {
    for tool in &["pkexec", "sudo", "doas"] {
        if cmd_exists(tool) { return tool.to_string(); }
    }
    "sudo".into()
}

fn detect_battery() -> (String, String) {
    let ps_dir = "/sys/class/power_supply";
    let mut bat = String::new();
    let mut ac = String::new();

    if let Ok(entries) = std::fs::read_dir(ps_dir) {
        for entry in entries.flatten() {
            let name = entry.file_name().to_string_lossy().to_string();
            let type_path = format!("{}/{}/type", ps_dir, name);
            let kind = read_file(&type_path);
            if kind == "Battery" && bat.is_empty() {
                bat = name;
            } else if kind == "Mains" && ac.is_empty() {
                ac = name;
            }
        }
    }
    (bat, ac)
}

fn detect_gpu_vendor() -> (bool, bool) {
    let has_nvidia = cmd_exists("nvidia-smi") && {
        let out = run_cmd("nvidia-smi", &["--query-gpu=name", "--format=csv,noheader"]);
        !out.is_empty()
    };
    // Check for AMD dedicated GPU via lspci
    let lspci = run_cmd("sh", &["-c", "lspci 2>/dev/null | grep -i 'VGA\\|3D' | grep -i amd"]);
    let has_amd = !lspci.is_empty() && cmd_exists("rocm-smi");
    (has_nvidia, has_amd)
}

fn detect_cpu_temp() -> f32 {
    // Try k10temp (AMD) and coretemp (Intel) first via hwmon labels
    let out = run_cmd("sh", &["-c",
        "for f in /sys/class/hwmon/hwmon*/name; do \
            name=$(cat $f 2>/dev/null); \
            dir=$(dirname $f); \
            if echo \"$name\" | grep -qiE 'k10temp|coretemp|cpu|acpi'; then \
                cat $dir/temp1_input 2>/dev/null && break; \
            fi; \
         done"
    ]);
    if !out.is_empty() {
        return parse_f32(&out) / 1000.0;
    }
    // Fallback: first hwmon temp1_input
    let fallback = run_cmd("sh", &["-c", "cat /sys/class/hwmon/hwmon*/temp1_input 2>/dev/null | head -1"]);
    parse_f32(&fallback) / 1000.0
}

// ── Commands ──────────────────────────────────────────────────────────────────

#[tauri::command]
pub fn get_system_info() -> SystemInfo {
    let distro_id = detect_distro_id();
    let distro = detect_distro_name();
    let kernel = read_file("/proc/version").split_whitespace().nth(2).unwrap_or("unknown").to_string();
    let package_manager = detect_package_manager(&distro_id);
    let privilege_tool = detect_privilege_tool();
    let has_journalctl = cmd_exists("journalctl");
    let (has_nvidia, has_amd_gpu) = detect_gpu_vendor();
    let gpu_vendor = if has_nvidia { "nvidia".into() } else if has_amd_gpu { "amd".into() } else { "unknown".into() };
    let (battery_name, ac_name) = detect_battery();

    SystemInfo {
        distro, distro_id, kernel, gpu_vendor, has_nvidia, has_amd_gpu,
        package_manager, privilege_tool, has_journalctl, battery_name, ac_name,
    }
}

#[tauri::command]
pub fn get_gpu_stats() -> Result<GpuStats, String> {
    let (has_nvidia, has_amd) = detect_gpu_vendor();

    if has_nvidia {
        get_nvidia_stats()
    } else if has_amd {
        get_amd_stats()
    } else {
        // Intel or no dedicated GPU — return basic info from lspci
        let name = run_cmd("sh", &["-c", "lspci 2>/dev/null | grep -i 'VGA\\|3D' | head -1 | sed 's/.*: //' "]);
        Ok(GpuStats {
            name: if name.is_empty() { "Integrated Graphics".into() } else { name },
            vendor: "integrated".into(),
            driver_version: String::new(),
            memory_total_mb: 0, memory_used_mb: 0, memory_free_mb: 0,
            temperature_c: 0.0, utilization_gpu: 0, utilization_memory: 0,
            power_draw_w: 0.0, power_limit_w: 0.0, power_limit_max_w: 0.0,
            clock_graphics_mhz: 0, clock_memory_mhz: 0,
            performance_state: "N/A".into(),
        })
    }
}

fn get_nvidia_stats() -> Result<GpuStats, String> {
    let out = run_cmd("nvidia-smi", &[
        "--query-gpu=name,driver_version,memory.total,memory.used,memory.free,temperature.gpu,utilization.gpu,utilization.memory,power.draw,power.limit,clocks.gr,clocks.mem,pstate",
        "--format=csv,noheader,nounits",
    ]);
    if out.is_empty() { return Err("nvidia-smi not available".into()); }

    let parts: Vec<&str> = out.split(',').map(|s| s.trim()).collect();
    if parts.len() < 13 { return Err(format!("Unexpected nvidia-smi output: {}", out)); }

    let max_out = run_cmd("nvidia-smi", &["--query-gpu=power.max_limit", "--format=csv,noheader,nounits"]);

    Ok(GpuStats {
        name: parts[0].to_string(),
        vendor: "nvidia".into(),
        driver_version: parts[1].to_string(),
        memory_total_mb: parse_u64(parts[2]),
        memory_used_mb: parse_u64(parts[3]),
        memory_free_mb: parse_u64(parts[4]),
        temperature_c: parse_f32(parts[5]),
        utilization_gpu: parse_u32(parts[6]),
        utilization_memory: parse_u32(parts[7]),
        power_draw_w: parse_f32(parts[8]),
        power_limit_w: parse_f32(parts[9]),
        power_limit_max_w: parse_f32(&max_out),
        clock_graphics_mhz: parse_u32(parts[10]),
        clock_memory_mhz: parse_u32(parts[11]),
        performance_state: parts[12].to_string(),
    })
}

fn get_amd_stats() -> Result<GpuStats, String> {
    // rocm-smi --showallinfo --json for AMD GPUs
    let name = run_cmd("sh", &["-c", "lspci 2>/dev/null | grep -i 'VGA\\|3D' | grep -i amd | sed 's/.*: //'"]);
    let temp = run_cmd("rocm-smi", &["--showtemp", "--csv"]);
    let util = run_cmd("rocm-smi", &["--showuse", "--csv"]);
    let mem  = run_cmd("rocm-smi", &["--showmeminfo", "vram", "--csv"]);

    let temp_c = temp.lines().nth(1).and_then(|l| l.split(',').nth(1)).map(|v| parse_f32(v)).unwrap_or(0.0);
    let util_pct = util.lines().nth(1).and_then(|l| l.split(',').nth(1)).map(|v| parse_u32(v)).unwrap_or(0);
    let mem_total = mem.lines().nth(1).and_then(|l| l.split(',').nth(1)).map(|v| parse_u64(v) / 1024 / 1024).unwrap_or(0);
    let mem_used  = mem.lines().nth(1).and_then(|l| l.split(',').nth(2)).map(|v| parse_u64(v) / 1024 / 1024).unwrap_or(0);

    Ok(GpuStats {
        name: if name.is_empty() { "AMD GPU".into() } else { name },
        vendor: "amd".into(),
        driver_version: run_cmd("sh", &["-c", "cat /sys/class/drm/card*/device/driver/module/version 2>/dev/null | head -1"]),
        memory_total_mb: mem_total,
        memory_used_mb: mem_used,
        memory_free_mb: mem_total.saturating_sub(mem_used),
        temperature_c: temp_c,
        utilization_gpu: util_pct,
        utilization_memory: 0,
        power_draw_w: 0.0, power_limit_w: 0.0, power_limit_max_w: 0.0,
        clock_graphics_mhz: 0, clock_memory_mhz: 0,
        performance_state: String::new(),
    })
}

#[tauri::command]
pub fn get_cpu_stats() -> CpuStats {
    let model_name = run_cmd("sh", &["-c", "grep 'model name' /proc/cpuinfo | head -1 | cut -d: -f2"]);
    let cores_str  = run_cmd("sh", &["-c", "grep '^cpu cores' /proc/cpuinfo | head -1 | awk '{print $4}'"]);
    let threads_str = run_cmd("nproc", &[]);

    // Per-core frequency: prefer sysfs (more accurate), fallback to /proc/cpuinfo
    let freq_sysfs = run_cmd("sh", &["-c",
        "for f in /sys/devices/system/cpu/cpu*/cpufreq/scaling_cur_freq; do \
            cat $f 2>/dev/null; \
         done"
    ]);
    let frequencies: Vec<f32> = if !freq_sysfs.is_empty() {
        freq_sysfs.lines().map(|l| parse_f32(l) / 1000.0).collect()
    } else {
        run_cmd("sh", &["-c", "grep '^cpu MHz' /proc/cpuinfo | awk '{print $4}'"])
            .lines().map(|l| parse_f32(l)).collect()
    };

    let temp_c = detect_cpu_temp();

    let stat1 = read_file("/proc/stat");
    std::thread::sleep(std::time::Duration::from_millis(200));
    let stat2 = read_file("/proc/stat");
    let utilization = calc_cpu_util(&stat1, &stat2);

    // Governor: check sysfs, handle systems without cpufreq
    let governor = read_file_opt("/sys/devices/system/cpu/cpu0/cpufreq/scaling_governor")
        .unwrap_or_else(|| "unknown".into());

    CpuStats {
        model_name: model_name.trim().to_string(),
        cores: parse_u32(&cores_str),
        threads: parse_u32(&threads_str),
        frequency_mhz: frequencies,
        temperature_c: temp_c,
        utilization_percent: utilization,
        governor,
    }
}

fn calc_cpu_util(stat1: &str, stat2: &str) -> f32 {
    let parse_cpu_line = |s: &str| -> Option<(u64, u64)> {
        let line = s.lines().find(|l| l.starts_with("cpu "))?;
        let nums: Vec<u64> = line.split_whitespace().skip(1).map(|v| v.parse().unwrap_or(0)).collect();
        if nums.len() < 4 { return None; }
        let idle: u64 = nums[3] + nums.get(4).copied().unwrap_or(0);
        let total: u64 = nums.iter().sum();
        Some((idle, total))
    };
    let (idle1, total1) = parse_cpu_line(stat1).unwrap_or((0, 1));
    let (idle2, total2) = parse_cpu_line(stat2).unwrap_or((0, 1));
    let total_delta = total2.saturating_sub(total1) as f32;
    let idle_delta  = idle2.saturating_sub(idle1) as f32;
    if total_delta == 0.0 { return 0.0; }
    ((total_delta - idle_delta) / total_delta * 100.0).clamp(0.0, 100.0)
}

#[tauri::command]
pub fn get_memory_stats() -> MemoryStats {
    let out = run_cmd("free", &["-m"]);
    let mut total = 0u64; let mut used = 0u64; let mut free = 0u64;
    let mut available = 0u64; let mut swap_total = 0u64; let mut swap_used = 0u64;

    for line in out.lines() {
        let parts: Vec<&str> = line.split_whitespace().collect();
        if parts.first() == Some(&"Mem:") && parts.len() >= 7 {
            total = parse_u64(parts[1]); used = parse_u64(parts[2]);
            free  = parse_u64(parts[3]); available = parse_u64(parts[6]);
        } else if parts.first() == Some(&"Swap:") && parts.len() >= 3 {
            swap_total = parse_u64(parts[1]); swap_used = parse_u64(parts[2]);
        }
    }
    MemoryStats { total_mb: total, used_mb: used, free_mb: free, available_mb: available, swap_total_mb: swap_total, swap_used_mb: swap_used }
}

#[tauri::command]
pub fn get_battery_stats() -> BatteryStats {
    let (bat, ac) = detect_battery();
    let ps = "/sys/class/power_supply";

    let capacity = if bat.is_empty() { 0 } else {
        parse_u32(&read_file(&format!("{}/{}/capacity", ps, bat)))
    };
    let status = if bat.is_empty() { "Unknown".into() } else {
        read_file(&format!("{}/{}/status", ps, bat))
    };
    let on_ac = if ac.is_empty() {
        // fallback: check if any AC adapter is online
        run_cmd("sh", &["-c", "cat /sys/class/power_supply/*/online 2>/dev/null | grep -c 1"]) != "0"
    } else {
        read_file(&format!("{}/{}/online", ps, ac)) == "1"
    };

    // Voltage: try uevent for portable reading
    let voltage_uv = read_file_opt(&format!("{}/{}/voltage_now", ps, bat))
        .or_else(|| run_cmd("sh", &["-c", "cat /sys/class/hwmon/hwmon*/in0_input 2>/dev/null | head -1"]).into())
        .unwrap_or_default();
    let voltage_v = if voltage_uv.len() > 4 {
        parse_f32(&voltage_uv) / 1_000_000.0  // uV to V
    } else {
        parse_f32(&voltage_uv) / 1000.0        // mV to V
    };

    let current_ua = read_file_opt(&format!("{}/{}/current_now", ps, bat)).unwrap_or_default();
    let current_ma = parse_f32(&current_ua) / 1000.0;

    BatteryStats { capacity_percent: capacity, status, on_ac, voltage_v, current_ma }
}

#[tauri::command]
pub fn get_disk_stats() -> Vec<DiskStats> {
    let df_out = run_cmd("df", &["-BM", "--output=source,target,size,used,avail"]);
    let mut disks = vec![];

    for line in df_out.lines().skip(1) {
        let parts: Vec<&str> = line.split_whitespace().collect();
        if parts.len() < 5 { continue; }
        let device = parts[0];
        if !device.starts_with("/dev/") { continue; }
        let mount = parts[1];
        // Skip pseudo/virtual mounts
        if mount.contains("/snap") || mount.contains("/run") || mount.contains("/sys")
            || mount.contains("/proc") || mount.contains("/dev/") { continue; }

        let strip_m = |s: &str| parse_f32(s.trim_end_matches('M')) / 1024.0;
        let total_gb = strip_m(parts[2]);
        let used_gb  = strip_m(parts[3]);
        let free_gb  = strip_m(parts[4]);

        // NVMe/SATA temp via hwmon
        let dev_name = device.split('/').last().unwrap_or("").chars().take(7).collect::<String>();
        let temp_raw = run_cmd("sh", &["-c", &format!(
            "cat /sys/block/{}/device/hwmon/hwmon*/temp1_input 2>/dev/null \
             || cat /sys/class/block/{}/device/hwmon/hwmon*/temp1_input 2>/dev/null \
             || echo 0",
            dev_name, dev_name
        )]);
        let temp_c = parse_f32(temp_raw.lines().next().unwrap_or("0")) / 1000.0;

        disks.push(DiskStats { device: device.to_string(), mount: mount.to_string(), total_gb, used_gb, free_gb, temperature_c: temp_c });
    }
    disks
}

#[tauri::command]
pub fn get_uptime() -> u64 {
    parse_u64(read_file("/proc/uptime").split('.').next().unwrap_or("0"))
}

#[tauri::command]
pub fn get_system_issues(gpu: GpuStats, cpu: CpuStats, memory: MemoryStats, battery: BatteryStats) -> Vec<SystemIssue> {
    let mut issues = vec![];
    let privilege = detect_privilege_tool();
    let pm = detect_package_manager(&detect_distro_id());

    // GPU power throttle (NVIDIA only — AMD/integrated don't expose this)
    if gpu.vendor == "nvidia" && gpu.power_limit_w > 0.0 && gpu.power_limit_max_w > 0.0
        && gpu.power_limit_w < gpu.power_limit_max_w - 1.0 && battery.on_ac {
        issues.push(SystemIssue {
            severity: "warning".into(), component: "GPU".into(),
            message: format!("Power limit at {:.0}W (max {:.0}W) — GPU is throttled", gpu.power_limit_w, gpu.power_limit_max_w),
            fix: format!("{} nvidia-smi -pl {:.0}", privilege, gpu.power_limit_max_w),
        });
    }

    if gpu.vendor == "nvidia" && gpu.performance_state != "P0" && gpu.performance_state != "P1" && gpu.utilization_gpu > 20 {
        issues.push(SystemIssue {
            severity: "warning".into(), component: "GPU".into(),
            message: format!("GPU in {} state during high utilization", gpu.performance_state),
            fix: format!("{} nvidia-smi -pm 1", privilege),
        });
    }

    if gpu.temperature_c > 85.0 {
        issues.push(SystemIssue {
            severity: "critical".into(), component: "GPU".into(),
            message: format!("GPU temperature critical: {:.0}°C", gpu.temperature_c),
            fix: "Check fan curves and clean laptop vents".into(),
        });
    } else if gpu.temperature_c > 75.0 {
        issues.push(SystemIssue {
            severity: "warning".into(), component: "GPU".into(),
            message: format!("GPU temperature high: {:.0}°C", gpu.temperature_c),
            fix: "Consider increasing fan speed".into(),
        });
    }

    if cpu.temperature_c > 90.0 {
        issues.push(SystemIssue {
            severity: "critical".into(), component: "CPU".into(),
            message: format!("CPU temperature critical: {:.0}°C", cpu.temperature_c),
            fix: "Reduce load or check cooling".into(),
        });
    } else if cpu.temperature_c > 80.0 {
        issues.push(SystemIssue {
            severity: "warning".into(), component: "CPU".into(),
            message: format!("CPU temperature high: {:.0}°C", cpu.temperature_c),
            fix: "Check thermal paste and fan curves".into(),
        });
    }

    if battery.on_ac && cpu.governor == "powersave" {
        issues.push(SystemIssue {
            severity: "info".into(), component: "CPU".into(),
            message: "CPU governor set to 'powersave' while on AC".into(),
            fix: "Switch to 'performance' in Controls tab for full speed".into(),
        });
    }

    let mem_pct = (memory.used_mb as f32 / memory.total_mb as f32) * 100.0;
    if mem_pct > 90.0 {
        issues.push(SystemIssue {
            severity: "critical".into(), component: "Memory".into(),
            message: format!("RAM usage critical: {:.0}%", mem_pct),
            fix: "ps aux --sort=-%mem | head -10".into(),
        });
    } else if mem_pct > 80.0 {
        issues.push(SystemIssue {
            severity: "warning".into(), component: "Memory".into(),
            message: format!("RAM usage high: {:.0}%", mem_pct),
            fix: "Consider enabling zram or closing unused apps".into(),
        });
    }

    // Package updates available check
    let _ = pm; // used in Controls

    issues
}

#[tauri::command]
pub fn set_gpu_power_limit(watts: u32) -> Result<String, String> {
    let tool = detect_privilege_tool();
    let output = Command::new(&tool).args(["nvidia-smi", "-pl", &watts.to_string()])
        .output().map_err(|e| e.to_string())?;
    if output.status.success() { Ok(format!("GPU power limit set to {}W", watts)) }
    else { Err(String::from_utf8_lossy(&output.stderr).to_string()) }
}

#[tauri::command]
pub fn set_gpu_persistence(enabled: bool) -> Result<String, String> {
    let tool = detect_privilege_tool();
    let flag = if enabled { "1" } else { "0" };
    let output = Command::new(&tool).args(["nvidia-smi", "-pm", flag])
        .output().map_err(|e| e.to_string())?;
    if output.status.success() { Ok(format!("GPU persistence: {}", if enabled { "enabled" } else { "disabled" })) }
    else { Err(String::from_utf8_lossy(&output.stderr).to_string()) }
}

#[tauri::command]
pub fn set_cpu_governor(governor: String) -> Result<String, String> {
    let tool = detect_privilege_tool();

    // Try cpupower first, fall back to direct sysfs write
    if cmd_exists("cpupower") {
        let output = Command::new(&tool).args(["cpupower", "frequency-set", "-g", &governor])
            .output().map_err(|e| e.to_string())?;
        if output.status.success() { return Ok(format!("CPU governor set to {}", governor)); }
    }

    // Direct sysfs fallback — works everywhere without cpupower
    let threads = parse_u32(&run_cmd("nproc", &[]));
    for i in 0..threads {
        let path = format!("/sys/devices/system/cpu/cpu{}/cpufreq/scaling_governor", i);
        let _ = Command::new(&tool).args(["sh", "-c", &format!("echo {} > {}", governor, path)]).output();
    }
    Ok(format!("CPU governor set to {} (via sysfs)", governor))
}

#[tauri::command]
pub fn get_top_processes() -> Vec<serde_json::Value> {
    let out = run_cmd("sh", &["-c",
        "ps aux --sort=-%cpu | head -11 | tail -10 | awk '{printf \"%s %s %s %s\\n\", $1, $2, $3, $4}'"
    ]);
    out.lines().filter_map(|line| {
        let p: Vec<&str> = line.split_whitespace().collect();
        if p.len() < 4 { return None; }
        Some(serde_json::json!({ "user": p[0], "pid": p[1], "cpu": p[2], "mem": p[3] }))
    }).collect()
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct UpdatePackage {
    pub name: String,
    pub current: String,
    pub available: String,
    pub repo: String,
}

#[tauri::command]
pub fn run_update_check() -> String {
    let pm = detect_package_manager(&detect_distro_id());
    match pm.as_str() {
        "dnf"    => run_cmd("sh", &["-c", "dnf check-update --quiet 2>/dev/null | grep -c '^[a-zA-Z]'"]),
        "apt"    => run_cmd("sh", &["-c", "apt list --upgradable 2>/dev/null | grep -c upgradable"]),
        "pacman" => run_cmd("sh", &["-c", "checkupdates 2>/dev/null | wc -l"]),
        "zypper" => run_cmd("sh", &["-c", "zypper list-updates 2>/dev/null | grep -c '^v '"]),
        _        => "?".into(),
    }
}

// Keep old name for backwards compat with frontend
#[tauri::command]
pub fn run_dnf_check() -> String {
    run_update_check()
}

#[tauri::command]
pub fn list_updates() -> Vec<UpdatePackage> {
    let pm = detect_package_manager(&detect_distro_id());
    let mut packages = vec![];

    match pm.as_str() {
        "dnf" => {
            let out = run_cmd("sh", &["-c", "dnf check-update --quiet 2>/dev/null | grep '^[a-zA-Z]'"]);
            for line in out.lines() {
                let parts: Vec<&str> = line.split_whitespace().collect();
                if parts.len() >= 3 {
                    packages.push(UpdatePackage {
                        name: parts[0].to_string(),
                        current: String::new(),
                        available: parts[1].to_string(),
                        repo: parts[2].to_string(),
                    });
                }
            }
        }
        "apt" => {
            let out = run_cmd("sh", &["-c", "apt list --upgradable 2>/dev/null | grep -v 'Listing'"]);
            for line in out.lines() {
                // format: name/repo version arch [upgradable from: old]
                let name = line.split('/').next().unwrap_or("").to_string();
                let available = line.split_whitespace().nth(1).unwrap_or("").to_string();
                let current = line.split("upgradable from: ").nth(1)
                    .unwrap_or("").trim_end_matches(']').to_string();
                let repo = line.split('/').nth(1).and_then(|s| s.split_whitespace().next())
                    .unwrap_or("").to_string();
                if !name.is_empty() {
                    packages.push(UpdatePackage { name, current, available, repo });
                }
            }
        }
        "pacman" => {
            let out = run_cmd("checkupdates", &[]);
            for line in out.lines() {
                let parts: Vec<&str> = line.split_whitespace().collect();
                if parts.len() >= 4 {
                    packages.push(UpdatePackage {
                        name: parts[0].to_string(),
                        current: parts[1].to_string(),
                        available: parts[3].to_string(),
                        repo: String::new(),
                    });
                }
            }
        }
        _ => {}
    }
    packages
}

#[tauri::command]
pub fn install_all_updates() -> Result<String, String> {
    let pm = detect_package_manager(&detect_distro_id());
    let tool = detect_privilege_tool();

    let cmd = match pm.as_str() {
        "dnf"    => format!("{} dnf upgrade -y", tool),
        "apt"    => format!("{} apt upgrade -y", tool),
        "pacman" => format!("{} pacman -Syu --noconfirm", tool),
        "zypper" => format!("{} zypper update -y", tool),
        _ => return Err("Unknown package manager".into()),
    };

    let output = Command::new("sh").args(["-c", &cmd])
        .output().map_err(|e| e.to_string())?;

    if output.status.success() {
        Ok(format!("All updates installed via {}", pm))
    } else {
        Err(String::from_utf8_lossy(&output.stderr).to_string())
    }
}

#[tauri::command]
pub fn install_package(package_name: String) -> Result<String, String> {
    let pm = detect_package_manager(&detect_distro_id());
    let tool = detect_privilege_tool();

    // Basic safety: only allow alphanumeric, dash, dot, underscore in package names
    if !package_name.chars().all(|c| c.is_alphanumeric() || c == '-' || c == '.' || c == '_') {
        return Err("Invalid package name".into());
    }

    let cmd = match pm.as_str() {
        "dnf"    => format!("{} dnf upgrade -y {}", tool, package_name),
        "apt"    => format!("{} apt install -y {}", tool, package_name),
        "pacman" => format!("{} pacman -S --noconfirm {}", tool, package_name),
        "zypper" => format!("{} zypper install -y {}", tool, package_name),
        _ => return Err("Unknown package manager".into()),
    };

    let output = Command::new("sh").args(["-c", &cmd])
        .output().map_err(|e| e.to_string())?;

    if output.status.success() {
        Ok(format!("Updated {}", package_name))
    } else {
        Err(String::from_utf8_lossy(&output.stderr).to_string())
    }
}

#[tauri::command]
pub fn get_kernel_messages() -> Vec<KernelMessage> {
    let raw = if cmd_exists("journalctl") {
        run_cmd("sh", &["-c",
            "journalctl -k -n 300 --no-pager -q 2>/dev/null \
             | grep -iE '(nvidia|nvrm|scsi.*fail|enclosure.*fail|freeze|soft.lockup|hard.lockup|kernel.panic|oom.killer|out.of.memory|thermal.*trip|gpu.*error|amdgpu.*error)' \
             | grep -viE '(kvm_amd|kvm_intel|loop[0-9]|zram|rfkill|rtw89|snd_hda|amd_atl|amd-pmf|input:|bound |renamed from)'"
        ])
    } else {
        // Non-systemd fallback: dmesg
        run_cmd("sh", &["-c",
            "dmesg 2>/dev/null | tail -200 \
             | grep -iE '(nvidia|gpu|error|fail|oom|thermal|lockup|panic)' \
             | grep -viE '(kvm|loop|zram|rfkill|snd_hda|input:)'"
        ])
    };

    let mut seen: std::collections::HashMap<String, usize> = std::collections::HashMap::new();
    let mut messages: Vec<KernelMessage> = vec![];

    for line in raw.lines() {
        let body: String = line.splitn(4, ' ').skip(3).collect::<String>();
        let count = seen.entry(body.clone()).or_insert(0);
        *count += 1;
        if *count == 1 {
            let (severity, note) = classify_kernel_message(line);
            messages.push(KernelMessage { raw: line.to_string(), severity, note });
        }
    }

    // Add repeat counts
    for (body, count) in &seen {
        if *count > 1 {
            if let Some(msg) = messages.iter_mut().find(|m| m.raw.contains(body.as_str())) {
                if !msg.note.starts_with('[') {
                    let existing = msg.note.clone();
                    msg.note = format!("[×{count}] {existing}");
                }
            }
        }
    }

    messages
}

fn classify_kernel_message(line: &str) -> (String, String) {
    let l = line.to_lowercase();

    if l.contains("module verification failed") || l.contains("out-of-tree module taints") {
        return ("info".into(), "Cosmetic: NVIDIA kmod IS signed with your MOK key. Harmless on Fedora with Secure Boot off.".into());
    }
    if l.contains("cannot find any crtc or sizes") {
        return ("info".into(), "Expected in PRIME offload mode — RTX renders, iGPU drives the display. Not a bug.".into());
    }
    if l.contains("enabling hda controller") {
        return ("info".into(), "NVIDIA HDMI audio waking via PRIME runtime PM. Normal.".into());
    }
    if l.contains("vgaarb") {
        return ("info".into(), "VGA arbitration: GPU handing display decodes to iGPU. Normal PRIME setup.".into());
    }
    if l.contains("nvidia-nvlink") || l.contains("nvlink core") {
        return ("info".into(), "NVIDIA NVLink subsystem init — normal driver load.".into());
    }
    if l.contains("nvrm: loading") || l.contains("nvrm: testifdsm") || l.contains("nvidia-modeset") || l.contains("nvidia-drm") || l.contains("nvrm:") {
        return ("info".into(), "NVIDIA driver loading normally.".into());
    }
    if l.contains("failed to get diagnostic page") || l.contains("failed to bind enclosure") {
        return ("info".into(), "External drive exposes a broken SCSI Enclosure Services device. Harmless.".into());
    }
    if l.contains("amdgpu") && !l.contains("error") {
        return ("info".into(), "AMD GPU driver message — normal operation.".into());
    }
    if l.contains("soft lockup") || l.contains("hard lockup") || l.contains("kernel panic") {
        return ("critical".into(), "System freeze/crash detected. Run: journalctl -k --no-pager | grep -A5 lockup".into());
    }
    if l.contains("oom") || l.contains("out of memory") || l.contains("killed process") {
        return ("critical".into(), "Out of memory — kernel killed a process. Check RAM in Memory tab.".into());
    }
    if l.contains("thermal") && l.contains("trip") {
        return ("warning".into(), "Thermal throttle event — CPU/GPU exceeded threshold. Check temps in Overview.".into());
    }
    if l.contains("gpu") && l.contains("error") {
        return ("warning".into(), "GPU error reported by kernel.".into());
    }
    if l.contains("error") || l.contains("fail") {
        return ("warning".into(), String::new());
    }

    ("info".into(), String::new())
}
