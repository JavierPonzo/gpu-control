import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { HistoryPoint } from "../types";

interface Series {
  key: keyof HistoryPoint;
  color: string;
  label: string;
}

interface Props {
  data: HistoryPoint[];
  series: Series[];
  domain?: [number, number];
  unit?: string;
}

export function LiveChart({ data, series, domain = [0, 100], unit = "%" }: Props) {
  return (
    <ResponsiveContainer width="100%" height={120}>
      <LineChart data={data} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
        <XAxis dataKey="time" tick={{ fill: "#475569", fontSize: 10 }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
        <YAxis domain={domain} tick={{ fill: "#475569", fontSize: 10 }} tickLine={false} axisLine={false} />
        <Tooltip
          contentStyle={{ background: "#0f172a", border: "1px solid #1e293b", borderRadius: 8, fontSize: 12 }}
          labelStyle={{ color: "#94a3b8" }}
          formatter={(val, name) => [`${Number(val).toFixed(1)}${unit}`, String(name)]}
        />
        {series.map((s) => (
          <Line
            key={s.key as string}
            type="monotone"
            dataKey={s.key as string}
            stroke={s.color}
            strokeWidth={1.5}
            dot={false}
            name={s.label}
            isAnimationActive={false}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}
