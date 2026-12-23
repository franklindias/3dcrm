import type { ReactNode } from "react"
import { Card } from "@/components/card"
import { formatCents } from "@/lib/money"

export function MetricCard({
  id,
  label,
  valueCents,
  changePercent,
  detail,
  chart,
  alwaysCompare = false,
  compareLabel = "vs mês anterior",
  invertTrend = false,
}: {
  id: string
  label: string
  valueCents: number
  changePercent: number | null
  detail?: string | null
  chart?: ReactNode
  alwaysCompare?: boolean
  compareLabel?: string
  invertTrend?: boolean
}) {
  const change =
    changePercent == null
      ? null
      : changePercent === 0
        ? "0%"
        : changePercent > 0
          ? `+${changePercent}%`
          : `${changePercent}%`

  const isNegativeTone =
    changePercent != null && (invertTrend ? changePercent > 0 : changePercent < 0)
  const isPositiveTone =
    changePercent != null && (invertTrend ? changePercent < 0 : changePercent > 0)

  return (
    <Card ariaLabelledby={id} className="flex flex-col">
      <h2 id={id} className="text-sm text-muted">
        {label}
      </h2>
      <p className="mt-2 font-mono text-2xl tabular-nums leading-none text-ink min-[960px]:text-3xl">
        {formatCents(valueCents)}
      </p>
      {detail ? <p className="mt-1 text-[13px] tabular-nums text-muted">{detail}</p> : null}
      {change != null || alwaysCompare ? (
        <p
          className={[
            "mt-2 text-sm font-medium tabular-nums",
            isNegativeTone
              ? "text-failure dark:text-[#f28b82]"
              : isPositiveTone
                ? "text-primary"
                : "text-ink",
          ].join(" ")}
        >
          {change ?? "—"} <span className="font-normal text-muted">{compareLabel}</span>
        </p>
      ) : null}
      {chart ?? null}
    </Card>
  )
}
