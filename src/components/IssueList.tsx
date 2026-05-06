import { AlertTriangle, AlertCircle, Info } from "lucide-react";
import { SystemIssue } from "../types";

const colors: Record<string, string> = {
  critical: "border-red-500 bg-red-950/30",
  warning: "border-yellow-500 bg-yellow-950/30",
  info: "border-blue-500 bg-blue-950/30",
};

const icons: Record<string, React.ReactNode> = {
  critical: <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />,
  warning: <AlertTriangle className="w-4 h-4 text-yellow-400 shrink-0 mt-0.5" />,
  info: <Info className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />,
};

interface Props {
  issues: SystemIssue[];
}

export function IssueList({ issues }: Props) {
  if (issues.length === 0) {
    return (
      <div className="bg-slate-900 border border-green-800 rounded-xl p-4 text-green-400 text-sm flex items-center gap-2">
        <span className="text-green-500">✓</span> No issues detected — system running optimally
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {issues.map((issue, i) => (
        <div key={i} className={`border rounded-xl p-3 flex flex-col gap-1 ${colors[issue.severity]}`}>
          <div className="flex items-start gap-2">
            {icons[issue.severity]}
            <div className="flex flex-col gap-0.5">
              <span className="text-xs font-semibold text-slate-400 uppercase">{issue.component}</span>
              <span className="text-sm text-slate-200">{issue.message}</span>
              <span className="text-xs text-slate-500 font-mono mt-1">{issue.fix}</span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
