mod commands;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            commands::get_system_info,
            commands::get_gpu_stats,
            commands::get_cpu_stats,
            commands::get_memory_stats,
            commands::get_battery_stats,
            commands::get_disk_stats,
            commands::get_uptime,
            commands::get_system_issues,
            commands::set_gpu_power_limit,
            commands::set_gpu_persistence,
            commands::set_cpu_governor,
            commands::get_top_processes,
            commands::run_dnf_check,
            commands::run_update_check,
            commands::list_updates,
            commands::install_all_updates,
            commands::install_package,
            commands::get_kernel_messages,
        ])
        .run(tauri::generate_context!())
        .expect("error while running gpu-control");
}
