"use client";

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export interface Point {
  date: string;
  value: number;
}

/** Evolución de una medida en el tiempo (p. ej. peso en kg). */
export function ProgressChart({ data, unit, color = "#059669" }: { data: Point[]; unit: string; color?: string }) {
  if (data.length < 2) {
    return <p className="text-sm text-slate-500">Hacen falta al menos dos mediciones para ver la evolución.</p>;
  }
  const fmt = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("es-ES", { day: "2-digit", month: "short" });
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="#e2e8f0" vertical={false} />
          <XAxis dataKey="date" tickFormatter={fmt} tick={{ fontSize: 12, fill: "#64748b" }} />
          <YAxis domain={["auto", "auto"]} tick={{ fontSize: 12, fill: "#64748b" }} unit={` ${unit}`} width={70} />
          <Tooltip
            labelFormatter={(d) => fmt(String(d))}
            formatter={(v) => [`${String(v).replace(".", ",")} ${unit}`, ""]}
          />
          <Line type="monotone" dataKey="value" stroke={color} strokeWidth={2} dot={{ r: 3 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
