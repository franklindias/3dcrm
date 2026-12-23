import Link from "next/link"
import { BreakdownPanel } from "@/app/(loja)/painel/components/breakdown-panel"
import { FinancialHero } from "@/app/(loja)/painel/components/financial-hero"
import { InsightsStrip } from "@/app/(loja)/painel/components/insights-strip"
import { OperationsStrip } from "@/app/(loja)/painel/components/operations-strip"
import { PanelSkeleton } from "@/app/(loja)/painel/components/panel-skeleton"
import { ProductProfitability } from "@/app/(loja)/painel/components/product-profitability"
import { ReceivablesAndQuotes } from "@/app/(loja)/painel/components/receivables-and-quotes"
import { monthFromQuery, readPanel, spanFromQuery } from "@/app/(loja)/painel/read"
import { Card } from "@/components/card"
import { FinancialChart } from "@/components/charts/financial-chart"
import { MonthPicker } from "@/components/month-picker"
import { PageHeader } from "@/components/page-header"
import { SegmentedControl } from "@/components/segmented-control"
import { readAttentionItems } from "@/lib/attention-read"
import { onlyStrings, usePageBody, useRouteSearch } from "@/lib/page"
import { sections } from "@/lib/sections"
import {
  panelCalendarMonthFromInstant,
  panelSpanWindow,
  type PanelSpan,
} from "@/supabase/functions/_shared/domain"

const section = sections[0]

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

function formatRangeShort(start: string, end: string): string {
  const format = (iso: string) => {
    const [year, monthNum, day] = iso.split("-").map(Number)
    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "short",
      timeZone: "UTC",
    })
      .format(new Date(Date.UTC(year, monthNum - 1, day)))
      .replace(".", "")
  }
  return `${format(start)} a ${format(end)}`
}

function comparePeriodLabel(span: PanelSpan): string {
  if (span === 1) return "vs mês anterior"
  return `vs ${span} meses anteriores`
}

export default function Page() {
  const searchParams = useRouteSearch()
  return usePageBody(() => renderPage(searchParams), [searchParams], <PanelSkeleton />)
}

async function renderPage(raw: ReturnType<typeof useRouteSearch>) {
  const { mes, periodo } = onlyStrings(raw)
  const month = monthFromQuery(mes)
  const span = spanFromQuery(periodo)
  const maxMonth = panelCalendarMonthFromInstant(new Date())
  const [panel, attention] = await Promise.all([readPanel(month, span), readAttentionItems()])

  const compareLabel = comparePeriodLabel(span)
  const chartSubtitle =
    panel.isCurrentMonth
      ? panel.seriesGrain === "week"
        ? "Vendido, gastos e lucro bruto até hoje, por semana."
        : "Vendido, gastos e lucro bruto até hoje, por dia."
      : panel.seriesGrain === "week"
        ? "Vendido, gastos e lucro bruto por semana."
        : "Vendido, gastos e lucro bruto por dia do mês."

  return (
    <article className="enter">
      <PageHeader
        title={section.label}
        filters={
          <div className="flex flex-col gap-2">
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
            <p className="text-xs text-muted">
              Janela analisada:{" "}
              <span className="font-mono tabular-nums text-ink">
                {formatRangeShort(panel.start, panel.end)}
              </span>
              {" · "}comparado com{" "}
              <span className="font-mono tabular-nums">
                {formatRangeShort(panel.previousStart, panel.previousEnd)}
              </span>
              {panel.isCurrentMonth ? " (mesmo dia de corte)" : ""}
            </p>
          </div>
        }
        actions={
          <>
            <Link
              href={`/gastos?mes=${month}&novo=1`}
              className="inline-flex h-11 items-center rounded-[8px] border border-line bg-surface px-4 text-sm font-medium text-ink hover:bg-canvas"
            >
              Lançar gasto
            </Link>
            <Link
              href="/pedidos?novo=1"
              className="btn-primary inline-flex h-11 items-center px-4 text-sm font-medium"
            >
              Novo pedido
            </Link>
          </>
        }
      />

      {panel.error ? (
        <Card>
          <p role="alert" className="text-sm text-failure dark:text-[#f28b82]">
            {panel.error}
          </p>
        </Card>
      ) : (
        <div className="flex flex-col gap-5">
          {/* Faixa 1 — Pulso financeiro (grelha assimétrica 5 + 7) */}
          <FinancialHero panel={panel} compareLabel={compareLabel} />

          {/* Faixa 2 — Leituras automáticas do período */}
          <InsightsStrip insights={panel.insights} />

          {/* Faixa 3 — Evolução financeira interativa (8) + Composição de gastos e recebimentos (4) */}
          <div className="grid grid-cols-1 gap-4 min-[1040px]:grid-cols-12">
            <Card ariaLabelledby="painel-grafico" className="min-w-0 min-[1040px]:col-span-8">
              <FinancialChart
                points={panel.dailySeries}
                cumulativePoints={panel.cumulativeSeries}
                grain={panel.seriesGrain}
                subtitle={chartSubtitle}
              />
            </Card>
            <BreakdownPanel
              month={panel.month}
              expenses={panel.expenseBreakdown}
              payments={panel.paymentMix}
              className="min-[1040px]:col-span-4"
            />
          </div>

          {/* Faixa 4 — Rentabilidade por produto & R$/hora (7) + Carteira a receber & Orçamentos (5) */}
          <div className="grid grid-cols-1 gap-4 min-[1040px]:grid-cols-12">
            <ProductProfitability
              commercial={panel.commercial}
              className="min-[1040px]:col-span-7"
            />
            <ReceivablesAndQuotes
              openReceivables={panel.openReceivables}
              priorOpenReceivableCents={panel.priorOpenReceivableCents}
              priorOpenReceivableCount={panel.priorOpenReceivableCount}
              quotes={panel.quotes}
              className="min-[1040px]:col-span-5"
            />
          </div>

          {/* Faixa 5 — Pulso operacional compacto (5 + 4 + 3) */}
          <OperationsStrip
            recentOrders={panel.recentOrders}
            queue={panel.queue}
            queueError={panel.queueError}
            attention={attention}
            birthdays={panel.birthdays}
          />
        </div>
      )}
    </article>
  )
}
