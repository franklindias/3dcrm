"use client"

import { useMemo } from "react"
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { formatCents } from "@/lib/money"
import type { PanelDailyPoint } from "@/supabase/functions/_shared/domain"

function dayLabel(on: string): string {
  const day = on.slice(8, 10)
  return String(Number(day))
}

function weekAxisLabel(on: string): string {
  return `${Number(on.slice(8, 10))}/${Number(on.slice(5, 7))}`
}

function weekTitle(start: string, through: string): string {
  const format = (iso: string, withYear: boolean) => {
    const [year, month, day] = iso.split("-").map(Number)
    const formatted = new Intl.DateTimeFormat("pt-BR", {
      day: "numeric",
      month: "short",
      year: withYear ? "numeric" : undefined,
      timeZone: "UTC",
    }).format(new Date(Date.UTC(year, month - 1, day)))
    return formatted.replace(".", "")
  }
  const sameDay = start === through
  if (sameDay) return format(start, true)
  return `${format(start, false)} – ${format(through, true)}`
}

export function FinancialChart({
  points,
  grain = "day",
}: {
  points: readonly PanelDailyPoint[]
  grain?: "day" | "week"
}) {
  const data = useMemo(
    () =>
      points.map((point) => ({
        day: grain === "week" ? weekAxisLabel(point.on) : dayLabel(point.on),
        title: grain === "week" ? weekTitle(point.on, point.through ?? point.on) : `Dia ${dayLabel(point.on)}`,
        soldCents: point.soldCents,
        spentCents: point.spentCents,
      })),
    [points, grain],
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
            interval={grain === "week" && points.length <= 16 ? 0 : "preserveStartEnd"}
          />
          <YAxis
            tick={{ fill: "var(--muted)", fontSize: 12 }}
            axisLine={false}
            tickLine={false}
            width={72}
            tickFormatter={(value: number) => formatCents(value).replace(/\s/g, "")}
          />
          <Tooltip
            formatter={(value: number, name: string) => [
              formatCents(value),
              name === "soldCents" ? "Vendido" : "Gastos",
            ]}
            labelFormatter={(_label, payload) => {
              const title = payload?.[0]?.payload?.title
              return typeof title === "string" ? title : String(_label)
            }}
            contentStyle={{
              background: "var(--surface)",
              border: "1px solid var(--line)",
              borderRadius: 8,
              fontSize: 14,
            }}
          />
          <Legend
            formatter={(value) => (value === "soldCents" ? "Vendido" : "Gastos")}
            wrapperStyle={{ fontSize: 14, color: "var(--ink)" }}
          />
          <Line
            type="monotone"
            dataKey="soldCents"
            name="soldCents"
            stroke="var(--primary)"
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="spentCents"
            name="spentCents"
            stroke="var(--muted)"
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}