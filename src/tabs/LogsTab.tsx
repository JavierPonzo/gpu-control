import type { KernelMessage } from "../types";

interface Props {
  logs: KernelMessage[];
  fetchLogs: () => Promise<void>;
}

export function LogsTab({ logs, fetchLogs }: Props) {
  return (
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
  );
}
