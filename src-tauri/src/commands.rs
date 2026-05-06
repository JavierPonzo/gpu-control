use serde::{Deserialize, Serialize};
use std::process::Command;

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct GpuStats {
    pub name: String,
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

fn run_cmd(cmd: &str, args: &[&str]) -> String {
    Command::new(cmd)
        .args(args)
        .output()
        .map(|o| String::from_utf8_lossy(&o.stdout).trim().to_string())
        .unwrap_or_default()
}

fn read_file(path: &str) -> String {
    std::fs::read_to_string(path)
        .unwrap_or_default()
        .trim()
        .to_string()
}

fn parse_f32(s: &str) -> f32 {
    s.trim().parse().unwrap_or(0.0)
}

fn parse_u64(s: &str) -> u64 {
    s.trim().parse().unwrap_or(0)
}

fn parse_u32(s: &str) -> u32 {
    s.trim().parse().unwrap_or(0)
}

#[tauri::command]
pub fn get_gpu_stats() -> Result<GpuStats, String> {
    let out = run_cmd(
        "nvidia-smi",
        &[
            "--query-gpu=name,driver_version,memory.total,memory.used,memory.free,temperature.gpu,utilization.gpu,utilization.memory,power.draw,power.limit,clocks.gr,clocks.mem,pstate",
            "--format=csv,noheader,nounits",
        ],
    );

    if out.is_empty() {
        return Err("nvidia-smi not available".into());
    }

    let parts: Vec<&str> = out.split(',').map(|s| s.trim()).collect();
    if parts.len() < 13 {
        return Err(format!("Unexpected nvidia-smi output: {}", out));
    }

    let max_out = run_cmd(
        "nvidia-smi",
        &["--query-gpu=power.max_limit", "--format=csv,noheader,nounits"],
    );
    let max_power = parse_f32(&max_out);

    Ok(GpuStats {
        name: parts[0].to_string(),
        driver_version: parts[1].to_string(),
        memory_total_mb: parse_u64(parts[2]),
        memory_used_mb: parse_u64(parts[3]),
        memory_free_mb: parse_u64(parts[4]),
        temperature_c: parse_f32(parts[5]),
        utilization_gpu: parse_u32(parts[6]),
        utilization_memory: parse_u32(parts[7]),
        power_draw_w: parse_f32(parts[8]),
        power_limit_w: parse_f32(parts[9]),
        power_limit_max_w: max_power,
        clock_graphics_mhz: parse_u32(parts[10]),
        clock_memory_mhz: parse_u32(parts[11]),
        performance_state: parts[12].to_string(),
    })
}

#[tauri::command]
pub fn get_cpu_stats() -> CpuStats {
    let model_name = run_cmd("sh", &["-c", "grep 'model name' /proc/cpuinfo | head -1 | cut -d: -f2"]);
    let cores_str = run_cmd("sh", &["-c", "grep '^cpu cores' /proc/cpuinfo | head -1 | awk '{print $4}'"]);
    let threads_str = run_cmd("nproc", &[]);
    let freq_out = run_cmd("sh", &["-c", "grep '^cpu MHz' /proc/cpuinfo | awk '{print $4}'"]);
    let frequencies: Vec<f32> = freq_out.lines().map(|l| parse_f32(l)).collect();

    let temp_raw = run_cmd("sh", &["-c", "cat /sys/class/hwmon/hwmon*/temp1_input 2>/dev/null | head -1"]);
    let temp_c = parse_f32(&temp_raw) / 1000.0;

    let stat1 = read_file("/proc/stat");
    std::thread::sleep(std::time::Duration::from_millis(200));
    let stat2 = read_file("/proc/stat");
    let utilization = calc_cpu_util(&stat1, &stat2);

    let governor = read_file("/sys/devices/system/cpu/cpu0/cpufreq/scaling_governor");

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
        let idle = nums[3];
        let total: u64 = nums.iter().sum();
        Some((idle, total))
    };

    let (idle1, total1) = parse_cpu_line(stat1).unwrap_or((0, 1));
    let (idle2, total2) = parse_cpu_line(stat2).unwrap_or((0, 1));

    let total_delta = total2.saturating_sub(total1) as f32;
    let idle_delta = idle2.saturating_sub(idle1) as f32;

    if total_delta == 0.0 { return 0.0; }
    ((total_delta - idle_delta) / total_delta * 100.0).clamp(0.0, 100.0)
}

#[tauri::command]
pub fn get_memory_stats() -> MemoryStats {
    let out = run_cmd("free", &["-m"]);
    let mut total = 0u64;
    let mut used = 0u64;
    let mut free = 0u64;
    let mut available = 0u64;
    let mut swap_total = 0u64;
    let mut swap_used = 0u64;

    for line in out.lines() {
        let parts: Vec<&str> = line.split_whitespace().collect();
        if parts.first() == Some(&"Mem:") && parts.len() >= 7 {
            total = parse_u64(parts[1]);
            used = parse_u64(parts[2]);
            free = parse_u64(parts[3]);
            available = parse_u64(parts[6]);
        } else if parts.first() == Some(&"Swap:") && parts.len() >= 3 {
            swap_total = parse_u64(parts[1]);
            swap_used = parse_u64(parts[2]);
        }
    }

    MemoryStats { total_mb: total, used_mb: used, free_mb: free, available_mb: available, swap_total_mb: swap_total, swap_used_mb: swap_used }
}

#[tauri::command]
pub fn get_battery_stats() -> BatteryStats {
    let capacity = parse_u32(&read_file("/sys/class/power_supply/BAT1/capacity"));
    let status = read_file("/sys/class/power_supply/BAT1/status");
    let on_ac = read_file("/sys/class/power_supply/ACAD/online") == "1";

    let voltage_uv = run_cmd("sh", &["-c", "cat /sys/class/hwmon/hwmon*/in0_input 2>/dev/null | head -1"]);
    let voltage_v = parse_f32(&voltage_uv) / 1000.0;

    let current_ma_raw = run_cmd("sh", &["-c", "cat /sys/class/hwmon/hwmon*/curr1_input 2>/dev/null | head -1"]);
    let current_ma = parse_f32(&current_ma_raw);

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
        if mount.contains("/snap") || mount.contains("/run") { continue; }

        let strip_m = |s: &str| parse_f32(s.trim_end_matches('M')) / 1024.0;
        let total_gb = strip_m(parts[2]);
        let used_gb = strip_m(parts[3]);
        let free_gb = strip_m(parts[4]);

        let dev_name = device.split('/').last().unwrap_or("").chars().take(7).collect::<String>();
        let temp_raw = run_cmd("sh", &["-c", &format!(
            "cat /sys/block/{}/device/hwmon/hwmon*/temp1_input 2>/dev/null || cat /sys/class/hwmon/hwmon3/temp1_input 2>/dev/null",
            dev_name
        )]);
        let temp_c = parse_f32(&temp_raw) / 1000.0;

        disks.push(DiskStats {
            device: device.to_string(),
            mount: mount.to_string(),
            total_gb,
            used_gb,
            free_gb,
            temperature_c: temp_c,
        });
    }
    disks
}

#[tauri::command]
pub fn get_uptime() -> u64 {
    let raw = read_file("/proc/uptime");
    parse_u64(raw.split('.').next().unwrap_or("0"))
}

#[tauri::command]
pub fn get_system_issues(gpu: GpuStats, cpu: CpuStats, memory: MemoryStats, battery: BatteryStats) -> Vec<SystemIssue> {
    let mut issues = vec![];

    // power_limit_w == 0 means [N/A] — PRIME/MaxQ TGP controlled by BIOS EC (normal)
    // Only flag if we have a real limit and it's below max while on AC
    if gpu.power_limit_w > 0.0 && gpu.power_limit_max_w > 0.0 && gpu.power_limit_w < gpu.power_limit_max_w - 1.0 && battery.on_ac {
        issues.push(SystemIssue {
            severity: "warning".into(),
            component: "GPU".into(),
            message: format!("Power limit at {:.0}W (max {:.0}W) — GPU is throttled", gpu.power_limit_w, gpu.power_limit_max_w),
            fix: format!("Set to max: sudo nvidia-smi -pl {:.0}", gpu.power_limit_max_w),
        });
    }

    if gpu.performance_state != "P0" && gpu.performance_state != "P1" && gpu.utilization_gpu > 20 {
        issues.push(SystemIssue {
            severity: "warning".into(),
            component: "GPU".into(),
            message: format!("GPU in {} state during high utilization", gpu.performance_state),
            fix: "Enable persistence mode: sudo nvidia-smi -pm 1".into(),
        });
    }

    if gpu.temperature_c > 85.0 {
        issues.push(SystemIssue {
            severity: "critical".into(),
            component: "GPU".into(),
            message: format!("GPU temperature critical: {:.0}°C", gpu.temperature_c),
            fix: "Check fan curves. Clean laptop vents.".into(),
        });
    } else if gpu.temperature_c > 75.0 {
        issues.push(SystemIssue {
            severity: "warning".into(),
            component: "GPU".into(),
            message: format!("GPU temperature high: {:.0}°C", gpu.temperature_c),
            fix: "Consider increasing fan speed via CoolerControl".into(),
        });
    }

    if cpu.temperature_c > 90.0 {
        issues.push(SystemIssue {
            severity: "critical".into(),
            component: "CPU".into(),
            message: format!("CPU temperature critical: {:.0}°C", cpu.temperature_c),
            fix: "Reduce load or check cooling".into(),
        });
    } else if cpu.temperature_c > 75.0 {
        issues.push(SystemIssue {
            severity: "warning".into(),
            component: "CPU".into(),
            message: format!("CPU temperature high: {:.0}°C", cpu.temperature_c),
            fix: "Check thermal paste and fan curves".into(),
        });
    }

    if battery.on_ac && cpu.governor == "powersave" {
        issues.push(SystemIssue {
            severity: "info".into(),
            component: "CPU".into(),
            message: "CPU governor set to 'powersave' while on AC".into(),
            fix: "Set performance: sudo cpupower frequency-set -g performance".into(),
        });
    }

    let mem_used_pct = (memory.used_mb as f32 / memory.total_mb as f32) * 100.0;
    if mem_used_pct > 90.0 {
        issues.push(SystemIssue {
            severity: "critical".into(),
            component: "Memory".into(),
            message: format!("RAM usage critical: {:.0}%", mem_used_pct),
            fix: "Find memory hogs: ps aux --sort=-%mem | head -10".into(),
        });
    } else if mem_used_pct > 75.0 {
        issues.push(SystemIssue {
            severity: "warning".into(),
            component: "Memory".into(),
            message: format!("RAM usage high: {:.0}%", mem_used_pct),
            fix: "Consider enabling zram compression".into(),
        });
    }

    issues
}

#[tauri::command]
pub fn set_gpu_power_limit(watts: u32) -> Result<String, String> {
    let output = Command::new("pkexec")
        .args(["nvidia-smi", "-pl", &watts.to_string()])
        .output()
        .map_err(|e| e.to_string())?;

    if output.status.success() {
        Ok(format!("GPU power limit set to {}W", watts))
    } else {
        Err(String::from_utf8_lossy(&output.stderr).to_string())
    }
}

#[tauri::command]
pub fn set_gpu_persistence(enabled: bool) -> Result<String, String> {
    let flag = if enabled { "1" } else { "0" };
    let output = Command::new("pkexec")
        .args(["nvidia-smi", "-pm", flag])
        .output()
        .map_err(|e| e.to_string())?;

    if output.status.success() {
        Ok(format!("GPU persistence mode: {}", if enabled { "enabled" } else { "disabled" }))
    } else {
        Err(String::from_utf8_lossy(&output.stderr).to_string())
    }
}

#[tauri::command]
pub fn set_cpu_governor(governor: String) -> Result<String, String> {
    let output = Command::new("pkexec")
        .args(["cpupower", "frequency-set", "-g", &governor])
        .output()
        .map_err(|e| e.to_string())?;

    if output.status.success() {
        Ok(format!("CPU governor set to {}", governor))
    } else {
        Err(String::from_utf8_lossy(&output.stderr).to_string())
    }
}

#[tauri::command]
pub fn get_top_processes() -> Vec<serde_json::Value> {
    let out = run_cmd("sh", &[
        "-c",
        "ps aux --sort=-%cpu | head -11 | tail -10 | awk '{printf \"%s %s %s %s\\n\", $1, $2, $3, $4}'"
    ]);

    out.lines().filter_map(|line| {
        let p: Vec<&str> = line.split_whitespace().collect();
        if p.len() < 4 { return None; }
        Some(serde_json::json!({ "user": p[0], "pid": p[1], "cpu": p[2], "mem": p[3] }))
    }).collect()
}

#[tauri::command]
pub fn run_dnf_check() -> String {
    run_cmd("sh", &["-c", "dnf check-update --quiet 2>/dev/null | wc -l"])
}

#[tauri::command]
pub fn get_kernel_messages() -> Vec<KernelMessage> {
    // Only fetch kernel (-k) messages, exclude known-noisy harmless subsystems
    let out = run_cmd("sh", &[
        "-c",
        "journalctl -k -n 300 --no-pager -q 2>/dev/null \
         | grep -iE '(nvidia|nvrm|scsi.*fail|enclosure.*fail|freeze|soft.lockup|hard.lockup|kernel.panic|oom.killer|out.of.memory|thermal.*trip|gpu.*error)' \
         | grep -viE '(kvm_amd|kvm_intel|loop[0-9]|zram|rfkill|rtw89|snd_hda|amd_atl|amd-pmf|input:|bound |renamed from)'"
    ]);

    let mut seen: std::collections::HashMap<String, usize> = std::collections::HashMap::new();
    let mut messages: Vec<KernelMessage> = vec![];

    for line in out.lines() {
        // Strip the timestamp prefix to get the message body for dedup
        let body: String = line.splitn(4, ' ').skip(3).collect::<String>();
        let count = seen.entry(body.clone()).or_insert(0);
        *count += 1;

        if *count == 1 {
            let (severity, note) = classify_kernel_message(line);
            messages.push(KernelMessage { raw: line.to_string(), severity, note });
        } else if *count == 2 {
            // Mark the existing entry as repeated
            if let Some(msg) = messages.iter_mut().find(|m| m.raw.contains(&body)) {
                msg.note = format!("(repeated — see below for count) {}", msg.note);
            }
        }
    }

    // Add repeat summary entries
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

    // ── NVIDIA / PRIME — all benign ──────────────────────────────────────────
    if l.contains("module verification failed") || l.contains("out-of-tree module taints") {
        return ("info".into(), "Cosmetic: NVIDIA kmod IS signed with your MOK key but the key lives in .machine keyring, not .builtin. Harmless on Fedora with Secure Boot off.".into());
    }
    if l.contains("cannot find any crtc or sizes") {
        return ("info".into(), "Expected in PRIME offload mode — RTX 5070 renders, AMD Radeon 860M drives the display. Not a bug.".into());
    }
    if l.contains("enabling hda controller") {
        return ("info".into(), "RTX 5070 HDMI audio waking via PRIME runtime PM. Frequency reduced with new DynamicPowerManagement setting.".into());
    }
    if l.contains("vgaarb") {
        return ("info".into(), "VGA arbitration: RTX 5070 handing VGA decodes to iGPU. Normal PRIME setup.".into());
    }
    if l.contains("nvidia-nvlink") || l.contains("nvlink core") {
        return ("info".into(), "NVIDIA NVLink subsystem init — normal driver load.".into());
    }
    if l.contains("nvrm: loading") || l.contains("nvrm: testifdsm") || l.contains("nvidia-modeset") || l.contains("nvidia-drm") || l.contains("nvrm:") {
        return ("info".into(), "NVIDIA driver loading normally.".into());
    }
    if l.contains("failed to get diagnostic page") || l.contains("failed to bind enclosure") {
        return ("info".into(), "WD easystore USB drive exposes a broken SCSI Enclosure Services device. Harmless — SES driver blacklisted.".into());
    }

    // ── Real problems ─────────────────────────────────────────────────────────
    if l.contains("soft lockup") || l.contains("hard lockup") || l.contains("kernel panic") || l.contains("rcu_sched detected") {
        return ("critical".into(), "System freeze/crash detected. Run: journalctl -k --no-pager | grep -A5 lockup".into());
    }
    if l.contains("oom") || l.contains("out of memory") || l.contains("killed process") {
        return ("critical".into(), "Out of memory — kernel killed a process. Check RAM usage in Memory tab.".into());
    }
    if l.contains("thermal") && l.contains("trip") {
        return ("warning".into(), "Thermal throttle event — CPU/GPU exceeded thermal threshold. Check temps in Overview.".into());
    }
    if l.contains("gpu") && l.contains("error") {
        return ("warning".into(), "GPU error reported by kernel. Check nvidia-smi for details.".into());
    }

    ("info".into(), String::new())
}
