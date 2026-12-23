"use client"

import { useMemo, useState } from "react"
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { formatCents } from "@/lib/money"
import type { PanelCumulativePoint, PanelDailyPoint } from "@/supabase/functions/_shared/domain"

type ChartLens = "sales_expenses" | "cashflow" | "cumulative"

const lenses: { id: ChartLens; label: string }[] = [
  { id: "sales_expenses", label: "Vendas e gastos" },
  { id: "cashflow", label: "Fluxo de caixa" },
  { id: "cumulative", label: "Acumulado" },
]

function dayLabel(on: string): string {
  return String(Number(on.slice(8, 10)))
}

function weekAxisLabel(on: string): string {
  return `${Number(on.slice(8, 10))}/${Number(on.slice(5, 7))}`
}

function formatShortDate(iso: string, withYear: boolean): string {
  const [year, month, day] = iso.split("-").map(Number)
  const formatted = new Intl.DateTimeFormat("pt-BR", {
    day: "numeric",
    month: "short",
    year: withYear ? "numeric" : undefined,
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)))
  return formatted.replace(".", "")
}

function pointTitle(on: string, through: string | undefined, grain: "day" | "week"): string {
  if (grain === "day") return formatShortDate(on, true)
  const end = through ?? on
  if (on === end) return formatShortDate(on, true)
  return `${formatShortDate(on, false)} – ${formatShortDate(end, true)}`
}

function compactAxisCents(cents: number): string {
  const sign = cents < 0 ? "-" : ""
  const absReais = Math.abs(cents) / 100
  if (absReais >= 1000) {
    const k = absReais / 1000
    const formatted = new Intl.NumberFormat("pt-BR", {
      maximumFractionDigits: k >= 10 ? 0 : 1,
    }).format(k)
    return `${sign}R$\u00a0${formatted}k`
  }
  if (absReais === 0) return "R$\u00a00"
  return `${sign}R$\u00a0${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 }).format(absReais)}`
}

type TooltipEntry = {
  dataKey?: string
  value?: number
  color?: string
  name?: string
}

type CustomTooltipProps = {
  active?: boolean
  payload?: (TooltipEntry & { payload?: Record<string, unknown> })[]
  lens: ChartLens
}

const seriesLabel: Record<string, string> = {
  soldCents: "Vendido",
  spentCents: "Gastos",
  grossProfitCents: "Lucro bruto",
  receivedCents: "Recebido",
  netCashCents: "Saldo líquido",
}

function ChartTooltip({ active, payload, lens }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null
  const row = payload[0]?.payload as
    | {
        title?: string
        soldCents?: number
        spentCents?: number
        grossProfitCents?: number
        receivedCents?: number
        netCashCents?: number
      }
    | undefined
  if (!row) return null

  const margin =
    lens === "sales_expenses" && typeof row.soldCents === "number" && row.soldCents > 0 && typeof row.grossProfitCents === "number"
      ? Math.trunc((row.grossProfitCents / row.soldCents) * 100)
      : null

  return (
    <div className="min-w-[13rem] rounded-[10px] border border-line bg-surface p-3 text-xs shadow-sm">
      <p className="font-medium text-ink">{row.title}</p>
      <ul className="mt-2 flex flex-col gap-1.5">
        {payload.map((entry) => {
          const key = String(entry.dataKey ?? "")
          const value = typeof entry.value === "number" ? entry.value : 0
          return (
            <li key={key} className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-1.5 text-muted">
                <span
                  aria-hidden="true"
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ backgroundColor: entry.color }}
                />
                {seriesLabel[key] ?? entry.name}
              </span>
              <span className="font-mono font-medium tabular-nums text-ink">{formatCents(value)}</span>
            </li>
          )
        })}
      </ul>
      {margin != null ? (
        <p className="mt-2 border-t border-line pt-1.5 font-mono tabular-nums text-muted">
          Margem do ponto: <span className="text-ink">{margin}%</span>
        </p>
      ) : null}
    </div>
  )
}

export function FinancialChart({
  points,
  cumulativePoints,
  grain = "day",
  subtitle,
}: {
  points: readonly PanelDailyPoint[]
  cumulativePoints?: readonly PanelCumulativePoint[]
  grain?: "day" | "week"
  subtitle?: string
}) {
  const [lens, setLens] = useState<ChartLens>("sales_expenses")

  const periodData = useMemo(
    () =>
      points.map((point) => ({
        axis: grain === "week" ? weekAxisLabel(point.on) : dayLabel(point.on),
        title: pointTitle(point.on, point.through, grain),
        soldCents: point.soldCents,
        spentCents: point.spentCents,
        grossProfitCents: point.grossProfitCents,
        receivedCents: point.receivedCents,
        netCashCents: point.receivedCents - point.spentCents,
      })),
    [points, grain],
  )

  const cumulativeData = useMemo(() => {
    if (cumulativePoints && cumulativePoints.length > 0) {
      return cumulativePoints.map((point) => ({
        axis: grain === "week" ? weekAxisLabel(point.on) : dayLabel(point.on),
        title: pointTitle(point.on, point.through, grain),
        soldCents: point.soldCents,
        receivedCents: point.receivedCents,
        spentCents: point.spentCents,
        grossProfitCents: point.grossProfitCents,
        netCashCents: point.netCashCents,
      }))
    }
    let sold = 0
    let received = 0
    let spent = 0
    let profit = 0
    return points.map((point) => {
      sold += point.soldCents
      received += point.receivedCents
      spent += point.spentCents
      profit += point.grossProfitCents
      return {
        axis: grain === "week" ? weekAxisLabel(point.on) : dayLabel(point.on),
        title: pointTitle(point.on, point.through, grain),
        soldCents: sold,
        receivedCents: received,
        spentCents: spent,
        grossProfitCents: profit,
        netCashCents: received - spent,
      }
    })
  }, [cumulativePoints, points, grain])

  const activeData = lens === "cumulative" ? cumulativeData : periodData
  const hasAnyMovement = useMemo(
    () =>
      points.some(
        (point) =>
          point.soldCents !== 0
          || point.receivedCents !== 0
          || point.spentCents !== 0
          || point.grossProfitCents !== 0,
      ),
    [points],
  )

  const legendItems =
    lens === "sales_expenses"
      ? [
          { label: "Vendido", color: "var(--primary)", kind: "bar" as const },
          { label: "Gastos", color: "#b9504e", kind: "bar" as const },
          { label: "Lucro bruto", color: "var(--ink)", kind: "line" as const },
        ]
      : lens === "cashflow"
        ? [
            { label: "Recebido", color: "#1f6c9f", kind: "bar" as const },
            { label: "Gastos", color: "#b9504e", kind: "bar" as const },
            { label: "Saldo líquido", color: "var(--ink)", kind: "line" as const },
          ]
        : [
            { label: "Vendido acumulado", color: "var(--primary)", kind: "line" as const },
            { label: "Recebido acumulado", color: "#1f6c9f", kind: "line" as const },
            { label: "Gastos acumulados", color: "#b9504e", kind: "line" as const },
          ]

  const lensSubtitle =
    lens === "sales_expenses"
      ? subtitle ?? (grain === "week" ? "Vendido, gastos e lucro bruto por semana." : "Vendido, gastos e lucro bruto por dia.")
      : lens === "cashflow"
        ? grain === "week"
          ? "Entradas reais, saídas e saldo líquido de caixa por semana."
          : "Entradas reais, saídas e saldo líquido de caixa por dia."
        : "Curva acumulada no período para acompanhar caixa e ponto de equilíbrio."

  return (
    <div className="flex flex-col">
      <div className="flex flex-col gap-3 min-[720px]:flex-row min-[720px]:items-start min-[720px]:justify-between">
        <div>
          <h2 id="painel-grafico" className="text-base font-medium text-ink">
            Evolução financeira
          </h2>
          <p className="mt-0.5 text-sm text-muted">{lensSubtitle}</p>
        </div>
        <div
          role="tablist"
          aria-label="Modo de visualização do gráfico financeiro"
          className="inline-flex shrink-0 flex-wrap gap-1 rounded-[10px] bg-canvas p-1"
        >
          {lenses.map((option) => {
            const active = option.id === lens
            return (
              <button
                key={option.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setLens(option.id)}
                className={[
                  "inline-flex min-h-8 items-center rounded-[7px] px-2.5 text-xs transition-colors",
                  active
                    ? "bg-surface font-medium text-ink shadow-xs"
                    : "text-muted hover:text-ink",
                ].join(" ")}
              >
                {option.label}
              </button>
            )
          })}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted">
        {legendItems.map((item) => (
          <span key={item.label} className="inline-flex items-center gap-1.5">
            {item.kind === "bar" ? (
              <span
                aria-hidden="true"
                className="inline-block h-2.5 w-2.5 rounded-[2px]"
                style={{ backgroundColor: item.color }}
              />
            ) : (
              <span
                aria-hidden="true"
                className="inline-block h-0.5 w-3.5 rounded-full"
                style={{ backgroundColor: item.color }}
              />
            )}
            <span>{item.label}</span>
          </span>
        ))}
      </div>

      {!hasAnyMovement ? (
        <div className="mt-4 flex h-64 items-center justify-center rounded-[10px] border border-dashed border-line bg-canvas/50 px-6 text-center">
          <p className="max-w-sm text-sm text-muted">
            Sem vendas, pagamentos ou gastos registrados neste período. Confirme um pedido ou lance um gasto para acompanhar a curva.
          </p>
        </div>
      ) : (
        <div className="mt-3 h-72 w-full min-w-0" role="img" aria-label={`Gráfico de ${lensSubtitle}`}>
          <ResponsiveContainer width="100%" height={288} minWidth={0}>
            <ComposedChart
              key={lens}
              data={activeData}
              margin={{ top: 8, right: 6, bottom: 4, left: 0 }}
              barGap={2}
            >
              <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="axis"
                tick={{ fill: "var(--muted)", fontSize: 12 }}
                axisLine={{ stroke: "var(--line)" }}
                tickLine={false}
                interval={grain === "week" && points.length <= 16 ? 0 : "preserveStartEnd"}
              />
              <YAxis
                tick={{ fill: "var(--muted)", fontSize: 11, fontFamily: "var(--font-ibm-plex-mono)" }}
                axisLine={false}
                tickLine={false}
                width={66}
                tickFormatter={compactAxisCents}
              />
              <Tooltip
                content={<ChartTooltip lens={lens} />}
                cursor={{ fill: "var(--canvas)", opacity: 0.6 }}
              />
              {lens === "cashflow" ? <ReferenceLine y={0} stroke="var(--line)" strokeWidth={1.5} /> : null}

              {/* Recharts 2.x ignora séries dentro de React.Fragment; cada série precisa ser filha direta */}
              {lens === "sales_expenses" ? (
                <Bar
                  dataKey="soldCents"
                  name="Vendido"
                  fill="var(--primary)"
                  radius={[3, 3, 0, 0]}
                  maxBarSize={24}
                  isAnimationActive={false}
                />
              ) : null}
              {lens === "sales_expenses" ? (
                <Bar
                  dataKey="spentCents"
                  name="Gastos"
                  fill="#b9504e"
                  radius={[3, 3, 0, 0]}
                  maxBarSize={24}
                  isAnimationActive={false}
                />
              ) : null}
              {lens === "sales_expenses" ? (
                <Line
                  type="monotone"
                  dataKey="grossProfitCents"
                  name="Lucro bruto"
                  stroke="var(--ink)"
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4 }}
                  isAnimationActive={false}
                />
              ) : null}

              {lens === "cashflow" ? (
                <Bar
                  dataKey="receivedCents"
                  name="Recebido"
                  fill="#1f6c9f"
                  radius={[3, 3, 0, 0]}
                  maxBarSize={24}
                  isAnimationActive={false}
                />
              ) : null}
              {lens === "cashflow" ? (
                <Bar
                  dataKey="spentCents"
                  name="Gastos"
                  fill="#b9504e"
                  radius={[3, 3, 0, 0]}
                  maxBarSize={24}
                  isAnimationActive={false}
                />
              ) : null}
              {lens === "cashflow" ? (
                <Line
                  type="monotone"
                  dataKey="netCashCents"
                  name="Saldo líquido"
                  stroke="var(--ink)"
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4 }}
                  isAnimationActive={false}
                />
              ) : null}

              {lens === "cumulative" ? (
                <Line
                  type="monotone"
                  dataKey="soldCents"
                  name="Vendido"
                  stroke="var(--primary)"
                  strokeWidth={2.25}
                  dot={false}
                  activeDot={{ r: 4 }}
                  isAnimationActive={false}
                />
              ) : null}
              {lens === "cumulative" ? (
                <Line
                  type="monotone"
                  dataKey="receivedCents"
                  name="Recebido"
                  stroke="#1f6c9f"
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4 }}
                  isAnimationActive={false}
                />
              ) : null}
              {lens === "cumulative" ? (
                <Line
                  type="monotone"
                  dataKey="spentCents"
                  name="Gastos"
                  stroke="#b9504e"
                  strokeWidth={2}
                  strokeDasharray="4 3"
                  dot={false}
                  activeDot={{ r: 4 }}
                  isAnimationActive={false}
                />
              ) : null}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  )
}
