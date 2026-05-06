import type { SystemInfo, UpdatePackage } from "../types";

interface Props {
  sysInfo: SystemInfo | null;
  updateList: UpdatePackage[];
  updatesLoading: boolean;
  updatingPkg: string | null;
  fetchUpdateList: () => Promise<void>;
  installAll: () => Promise<void>;
  installOne: (pkg: string) => Promise<void>;
}

export function UpdatesTab({ sysInfo, updateList, updatesLoading, updatingPkg, fetchUpdateList, installAll, installOne }: Props) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold">System Updates</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {sysInfo ? `${sysInfo.package_manager} · ${sysInfo.distro.split(' ').slice(0, 2).join(' ')}` : ""}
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
  );
}
