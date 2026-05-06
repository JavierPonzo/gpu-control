import { ControlPanel } from "../components/ControlPanel";
import type { GpuStats, CpuStats } from "../types";

interface Props {
  gpu: GpuStats | null;
  cpu: CpuStats | null;
  onAction: (msg: string, ok: boolean) => void;
}

export function ControlsTab({ gpu, cpu, onAction }: Props) {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-lg font-semibold">Performance Controls</h1>
      <p className="text-xs text-slate-500">Changes require polkit authentication (pkexec). You will be prompted.</p>
      <ControlPanel gpu={gpu} cpu={cpu} onAction={onAction} />
    </div>
  );
}
