"use client"

import { useMemo } from "react"
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { formatCents } from "@/lib/money"

export type ExpenseDailyPoint = {
  on: string
  spentCents: number
}

function dayLabel(on: string): string {
  return String(Number(on.slice(8, 10)))
}

export function ExpenseChart({ points }: { points: readonly ExpenseDailyPoint[] }) {
  const data = useMemo(
    () =>
      points.map((point) => ({
        day: dayLabel(point.on),
        spentCents: point.spentCents,
      })),
    [points],
  )

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, bottom: 4, left: 0 }}>
          <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="day"
            tick={{ fill: "var(--muted)", fontSize: 12 }}
            axisLine={{ stroke: "var(--line)" }}
            tickLine={false}
            interval="preserveStartEnd"
          />
          <YAxis
            tick={{ fill: "var(--muted)", fontSize: 12 }}
            axisLine={false}
            tickLine={false}
            width={72}
            tickFormatter={(value: number) => formatCents(value).replace(/\s/g, "")}
          />
          <Tooltip
            formatter={(value: number) => [formatCents(value), "Gastos"]}
            labelFormatter={(label) => `Dia ${label}`}
            contentStyle={{
              background: "var(--surface)",
              border: "1px solid var(--line)",
              borderRadius: 8,
              fontSize: 14,
            }}
          />
          <Line
            type="monotone"
            dataKey="spentCents"
            name="Gastos"
            stroke="var(--primary)"
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}