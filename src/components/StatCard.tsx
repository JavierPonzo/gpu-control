interface Props {
  label: string;
  value: string;
  sub?: string;
  color?: string;
  percent?: number;
}

export function StatCard({ label, value, sub, color = "#76b900", percent }: Props) {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col gap-2">
      <span className="text-xs text-slate-500 uppercase tracking-widest">{label}</span>
      <span className="text-2xl font-bold" style={{ color }}>{value}</span>
      {sub && <span className="text-xs text-slate-500">{sub}</span>}
      {percent !== undefined && (
        <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden mt-1">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{ width: `${Math.min(percent, 100)}%`, backgroundColor: color }}
          />
        </div>
      )}
    </div>
  );
}
