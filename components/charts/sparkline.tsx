"use client"

import { useId } from "react"
import { Area, AreaChart, ResponsiveContainer } from "recharts"
import type { PanelDailyPoint } from "@/supabase/functions/_shared/domain"

export type SparklineSeries = keyof Pick<
  PanelDailyPoint,
  "soldCents" | "receivedCents" | "receivableCents" | "spentCents" | "grossProfitCents"
>

const strokeBySeries: Record<SparklineSeries, string> = {
  soldCents: "var(--primary)",
  receivedCents: "var(--primary)",
  receivableCents: "var(--color-attention)",
  spentCents: "var(--primary)",
  grossProfitCents: "var(--primary)",
}

export function Sparkline({
  points,
  series,
  label,
}: {
  points: readonly PanelDailyPoint[]
  series: SparklineSeries
  label: string
}) {
  const gradientId = useId().replace(/:/g, "")
  const data = points.map((point) => ({ value: point[series] }))
  const stroke = strokeBySeries[series]

  return (
      <div className="mt-3 h-12 w-full" role="img" aria-label={`${label} no período`}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 2, right: 0, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={stroke} stopOpacity={0.35} />
              <stop offset="100%" stopColor={stroke} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <Area
            type="monotone"
            dataKey="value"
            stroke={stroke}
            strokeWidth={1.5}
            fill={`url(#${gradientId})`}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}