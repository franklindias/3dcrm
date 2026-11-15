import type { ReactNode } from "react"
import { Card } from "@/components/card"
import { formatCents } from "@/lib/money"

export function MetricCard({
  id,
  label,
  valueCents,
  changePercent,
  chart,
}: {
  id: string
  label: string
  valueCents: number
  changePercent: number | null
  chart: ReactNode
}) {
  const change =
    changePercent == null
      ? null
      : changePercent === 0
        ? "0%"
        : changePercent > 0
          ? `+${changePercent}%`
          : `${changePercent}%`

  return (
    <Card ariaLabelledby={id} className="flex flex-col">
      <h2 id={id} className="text-sm text-muted">
        {label}
      </h2>
      <p className="mt-2 font-mono text-2xl tabular-nums leading-none text-ink min-[960px]:text-3xl">
        {formatCents(valueCents)}
      </p>
      {change != null ? (
        <p
          className={[
            "mt-2 text-sm font-medium tabular-nums",
            changePercent != null && changePercent < 0 ? "text-failure" : "text-ink",
          ].join(" ")}
        >
          {change} <span className="font-normal text-muted">vs mês anterior</span>
        </p>
      ) : null}
      {chart}
    </Card>
  )
}