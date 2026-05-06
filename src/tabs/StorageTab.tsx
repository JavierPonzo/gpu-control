import { utilColor } from "../lib/format";
import type { DiskStats } from "../types";

interface Props {
  disks: DiskStats[];
}

export function StorageTab({ disks }: Props) {
  return (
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
  );
}
