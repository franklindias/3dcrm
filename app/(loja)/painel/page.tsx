import Link from "next/link"
import { FinancialChart } from "@/components/charts/financial-chart"
import { Sparkline } from "@/components/charts/sparkline"
import { Card } from "@/components/card"
import { MetricCard } from "@/components/metric-card"
import { MonthPicker } from "@/components/month-picker"
import { PageHeader } from "@/components/page-header"
import { SegmentedControl } from "@/components/segmented-control"
import { StatusChip, type StatusChipTone } from "@/components/status-chip"
import { readAttentionItems } from "@/lib/attention-read"
import { onlyStrings, usePageBody, useRouteSearch } from "@/lib/page"
import { formatCents } from "@/lib/money"
import { sections } from "@/lib/sections"
import { monthFromQuery, readPanel, spanFromQuery } from "@/app/(loja)/painel/read"
import { panelCalendarMonthFromInstant, panelSpanWindow } from "@/supabase/functions/_shared/domain"
import type { PanelRecentOrderChipKind, PanelSpan } from "@/supabase/functions/_shared/domain"

const section = sections[0]

const metricCards = [
  { key: "soldCents" as const, label: "Vendido", series: "soldCents" as const },
  { key: "receivedCents" as const, label: "Recebido", series: "receivedCents" as const },
  { key: "receivableCents" as const, label: "A receber", series: "receivableCents" as const },
  { key: "spentCents" as const, label: "Gastos", series: "spentCents" as const },
  { key: "grossProfitCents" as const, label: "Lucro bruto", series: "grossProfitCents" as const },
]

const queueTone = {
  waiting: "waiting",
  printing: "printing",
  handling: "waiting",
  ready: "ready",
} as const satisfies Record<"waiting" | "printing" | "handling" | "ready", StatusChipTone>

const queueLabel = {
  waiting: "Aguardando",
  printing: "Produzindo",
  handling: "Manipulação",
  ready: "Pronto",
} as const

const spanOptions: { id: PanelSpan; label: string }[] = [
  { id: 1, label: "1 mês" },
  { id: 3, label: "3 meses" },
  { id: 6, label: "6 meses" },
]

function panelHref(month: string, span: PanelSpan): string {
  const params = new URLSearchParams({ mes: month })
  if (span !== 1) params.set("periodo", String(span))
  return `/painel?${params.toString()}`
}

function shortMonth(month: string, withYear: boolean): string {
  const [year, monthNum] = month.split("-").map(Number)
  const formatted = new Intl.DateTimeFormat("pt-BR", {
    month: "short",
    year: withYear ? "numeric" : undefined,
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, monthNum - 1, 1)))
  const clean = formatted.replace(".", "")
  return clean.charAt(0).toUpperCase() + clean.slice(1)
}

function spanLabel(endMonth: string, span: PanelSpan): string | undefined {
  if (span === 1) return undefined
  const months = panelSpanWindow(endMonth, span).months
  const first = months[0] ?? endMonth
  const last = months[months.length - 1] ?? endMonth
  const crossesYear = first.slice(0, 4) !== last.slice(0, 4)
  return `${shortMonth(first, crossesYear)} – ${shortMonth(last, true)}`
}

function chipTone(kind: PanelRecentOrderChipKind): StatusChipTone {
  if (kind === "awaiting_payment") return "attention"
  if (kind === "in_production") return "printing"
  if (kind === "ready") return "ready"
  if (kind === "delivered") return "success"
  if (kind === "draft") return "draft"
  return "waiting"
}

export default function Page() {
  const searchParams = useRouteSearch()
  return usePageBody(() => renderPage(searchParams), [searchParams])
}

async function renderPage(raw: ReturnType<typeof useRouteSearch>) {
  const { mes, periodo } = onlyStrings(raw)
  const month = monthFromQuery(mes)
  const span = spanFromQuery(periodo)
  const maxMonth = panelCalendarMonthFromInstant(new Date())
  const [panel, attention] = await Promise.all([readPanel(month, span), readAttentionItems()])
  const count = new Intl.NumberFormat("pt-BR")

  return (
    <article className="enter">
      <PageHeader
        title={section.label}
        filters={
          <div className="flex flex-col gap-3 min-[720px]:flex-row min-[720px]:flex-wrap min-[720px]:items-center">
            <SegmentedControl
              ariaLabel="Período da visão geral"
              activeId={String(span)}
              options={spanOptions.map((option) => ({
                id: String(option.id),
                label: option.label,
                href: panelHref(month, option.id),
              }))}
            />
            <MonthPicker
              month={month}
              maxMonth={maxMonth}
              label={spanLabel(month, span)}
              hrefForMonth={(value) => panelHref(value, span)}
            />
          </div>
        }
        actions={
          <Link href="/pedidos?novo=1" className="btn-primary inline-flex h-11 items-center px-4 text-sm">
            Novo pedido
          </Link>
        }
      />

      {panel.error ? (
        <Card>
          <p role="alert" className="text-sm text-failure">
            {panel.error}
          </p>
        </Card>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-4 min-[720px]:grid-cols-2 min-[1200px]:grid-cols-3 min-[1480px]:grid-cols-5">
            {metricCards.map((item) => (
              <MetricCard
                key={item.key}
                id={`painel-${item.key}`}
                label={item.label}
                valueCents={panel.figures[item.key]}
                changePercent={panel.changes[item.key]}
                alwaysCompare
                detail={
                  item.key === "grossProfitCents" && panel.grossMarginPercent != null
                    ? `${panel.grossMarginPercent}% de margem`
                    : null
                }
                chart={<Sparkline points={panel.dailySeries} series={item.series} label={item.label} />}
              />
            ))}
          </div>

          <Card ariaLabelledby="painel-grafico">
            <h2 id="painel-grafico" className="text-base font-medium text-ink">
              Visão financeira
            </h2>
            <p className="mt-1 text-sm text-muted">
              {month === maxMonth
                ? panel.seriesGrain === "week"
                  ? "Vendido e gastos até hoje, um ponto por semana."
                  : "Vendido e gastos até hoje, um ponto por dia."
                : panel.seriesGrain === "week"
                  ? "Vendido e gastos, um ponto por semana."
                  : "Vendido e gastos, um ponto por dia do mês."}
            </p>
            <div className="mt-4">
              <FinancialChart points={panel.dailySeries} grain={panel.seriesGrain} />
            </div>
          </Card>

          <div className="grid grid-cols-1 gap-4 min-[960px]:grid-cols-2">
            <Card ariaLabelledby="painel-fila">
              <div className="flex items-baseline justify-between gap-4">
                <h2 id="painel-fila" className="text-base font-medium text-ink">
                  Fila
                </h2>
                <Link href="/producao" className="text-sm text-ink underline decoration-line underline-offset-4">
                  Ver fila
                </Link>
              </div>
              {panel.queueError ? (
                <p role="alert" className="mt-4 text-sm text-failure">
                  {panel.queueError}
                </p>
              ) : panel.queue.length === 0 ? (
                <p className="mt-4 text-sm text-muted">Nenhuma linha na fila. Envie uma linha para imprimir.</p>
              ) : (
                <ul className="mt-4">
                  {panel.queue.map((line) => (
                    <li key={line.key} className="flex items-center justify-between gap-3 border-t border-line py-3 text-sm first:border-t-0">
                      <div className="min-w-0">
                        <Link href={line.href} className="font-medium text-ink underline decoration-line underline-offset-4">
                          {line.title}
                        </Link>
                        <p className="mt-0.5 text-muted">{count.format(line.quantity)} un.</p>
                      </div>
                      <StatusChip tone={queueTone[line.status]}>{queueLabel[line.status]}</StatusChip>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card ariaLabelledby="painel-pedidos">
              <div className="flex items-baseline justify-between gap-4">
                <h2 id="painel-pedidos" className="text-base font-medium text-ink">
                  Pedidos recentes
                </h2>
                <Link href="/pedidos" className="text-sm text-ink underline decoration-line underline-offset-4">
                  Ver todos
                </Link>
              </div>
              {panel.recentOrders.length === 0 ? (
                <p className="mt-4 text-sm text-muted">Nenhum pedido ainda.</p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[32rem] border-collapse text-left text-sm">
                    <caption className="sr-only">Pedidos recentes</caption>
                    <thead className="text-muted">
                      <tr>
                        <th scope="col" className="border-b border-line py-2 pe-3 font-normal">
                          Nº
                        </th>
                        <th scope="col" className="border-b border-line py-2 pe-3 font-normal">
                          Cliente
                        </th>
                        <th scope="col" className="border-b border-line py-2 pe-3 font-normal">
                          Data
                        </th>
                        <th scope="col" className="border-b border-line py-2 pe-3 text-right font-normal">
                          Total
                        </th>
                        <th scope="col" className="border-b border-line py-2 font-normal">
                          Estado
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {panel.recentOrders.map((order) => (
                        <tr key={order.id}>
                          <td className="border-b border-line py-3 pe-3 font-mono tabular-nums">
                            <Link
                              href={`/pedidos/${order.id}`}
                              className="text-ink underline decoration-line underline-offset-4"
                            >
                              {order.id}
                            </Link>
                          </td>
                          <td className="border-b border-line py-3 pe-3 text-ink">{order.customerName}</td>
                          <td className="border-b border-line py-3 pe-3 text-ink">{order.confirmedLabel}</td>
                          <td className="border-b border-line py-3 pe-3 text-right font-mono tabular-nums text-ink">
                            {formatCents(order.totalCents)}
                          </td>
                          <td className="border-b border-line py-3">
                            <StatusChip tone={chipTone(order.chip.kind)}>{order.chip.label}</StatusChip>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-4 min-[960px]:grid-cols-2">
            <Card ariaLabelledby="painel-atencao">
              <h2 id="painel-atencao" className="text-base font-medium text-ink">
                Atenção
              </h2>
              {attention.length === 0 ? (
                <p className="mt-4 text-sm text-muted">Nada pendente agora.</p>
              ) : (
                <ul className="mt-4">
                  {attention.map((item) => (
                    <li key={item.key} className="border-t border-line py-3 text-sm first:border-t-0">
                      <Link href={item.href} className="text-ink underline decoration-line underline-offset-4">
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card ariaLabelledby="painel-aniversarios">
              <div className="flex items-baseline justify-between gap-4">
                <h2 id="painel-aniversarios" className="text-base font-medium text-ink">
                  Aniversariantes
                </h2>
                <Link
                  href="/clientes?aniversario=1"
                  className="text-sm text-ink underline decoration-line underline-offset-4"
                >
                  Ver todos
                </Link>
              </div>
              {panel.birthdays.length === 0 ? (
                <p className="mt-4 text-sm text-muted">Nenhum aniversário nos próximos 7 dias.</p>
              ) : (
                <ul className="mt-4">
                  {panel.birthdays.map((person) => (
                    <li key={person.id} className="border-t border-line py-3 text-sm first:border-t-0">
                      <Link
                        href={`/clientes/${person.id}`}
                        className="text-ink underline decoration-line underline-offset-4"
                      >
                        <span className="font-mono tabular-nums">
                          {String(person.day).padStart(2, "0")}/{String(person.month).padStart(2, "0")}
                        </span>
                        <span className="mt-0.5 block">{person.name}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </div>
      )}
    </article>
  )
}
