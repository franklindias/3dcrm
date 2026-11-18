import Link from "next/link"
import { ExpenseForm } from "@/app/(loja)/gastos/expense-form"
import { expenseCategories, gastosHref, parseGastosList, type GastosListParams } from "@/app/(loja)/gastos/query"
import { readGastos } from "@/app/(loja)/gastos/read"
import { ExpenseChart } from "@/components/charts/expense-chart"
import { Sparkline } from "@/components/charts/sparkline"
import { Card } from "@/components/card"
import { Drawer } from "@/components/drawer"
import { InertWhenDrawer } from "@/components/drawer-lock"
import { MetricCard } from "@/components/metric-card"
import { MonthPicker } from "@/components/month-picker"
import { PageHeader } from "@/components/page-header"
import { SegmentedControl } from "@/components/segmented-control"
import { formatCents } from "@/lib/money"
import { onlyStrings, usePageBody, useRouteSearch } from "@/lib/page"
import { sections } from "@/lib/sections"
import { panelCalendarMonthFromInstant } from "@/supabase/functions/_shared/domain"

const section = sections.find((item) => item.href === "/gastos") ?? sections[7]

const categoryLabel: Record<(typeof expenseCategories)[number], string> = {
  todas: "Todos",
  filament: "Filamento",
  supply: "Insumo",
  rent: "Aluguel",
  electricity: "Luz",
  internet: "Internet",
  maintenance: "Manutenção",
  marketing: "Marketing",
}

function rowCategoryLabel(category: string): string {
  if (category === "filament") return "Compra de filamento"
  if (category === "supply") return "Compra de insumo"
  return categoryLabel[category as keyof typeof categoryLabel] ?? category
}

function formatDate(iso: string): string {
  const [year, month, day] = iso.split("-")
  if (!year || !month || !day) return iso
  return `${day}/${month}/${year}`
}

function todayInSaoPaulo(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date())
}

export default function Page() {
  const searchParams = useRouteSearch()
  return usePageBody(() => renderPage(searchParams), [searchParams])
}

async function renderPage(raw: ReturnType<typeof useRouteSearch>) {
  const params = onlyStrings(raw) as GastosListParams
  const state = parseGastosList(params)
  const read = await readGastos(state.month, state.category)
  const maxMonth = panelCalendarMonthFromInstant(new Date())
  const closeHref = gastosHref(state)
  const sparkPoints = read.series.map((point) => ({
    on: point.on,
    soldCents: 0,
    receivedCents: 0,
    receivableCents: 0,
    spentCents: point.spentCents,
    grossProfitCents: 0,
  }))

  const categoryOptions = expenseCategories.map((id) => ({
    id,
    label: categoryLabel[id],
    href: gastosHref(state, { category: id }),
  }))

  const empty =
    state.category === "todas"
      ? section.empty
      : `Nenhum gasto de ${categoryLabel[state.category].toLowerCase()} neste mês. Troque o filtro ou lance um gasto avulso.`

  return (
    <article className="enter">
      <InertWhenDrawer>
        <PageHeader
          title={section.label}
          actions={
            <>
              <MonthPicker
                month={state.month}
                maxMonth={maxMonth}
                hrefForMonth={(month) => gastosHref(state, { month })}
              />
              <Link href={gastosHref(state, { creating: true })} className="btn-primary inline-flex h-11 items-center px-4 text-sm">
                Lançar gasto
              </Link>
            </>
          }
          filters={<SegmentedControl options={categoryOptions} activeId={state.category} ariaLabel="Categoria do gasto" />}
        />
        {state.notice ? (
          <p role="status" className="mb-4 rounded-[6px] bg-[#EDF3EC] px-3 py-2 text-sm text-[#346538]">
            Gasto lançado
          </p>
        ) : null}
        {read.error ? (
          <Card>
            <p role="alert" className="text-sm text-failure">
              {read.error}
            </p>
          </Card>
        ) : (
          <>
            <div className="mb-4 grid grid-cols-1 gap-4 min-[960px]:grid-cols-12">
              <div className="min-[960px]:col-span-4">
                <MetricCard
                  id="gastos-total"
                  label="Gastos no mês"
                  valueCents={read.totalCents}
                  changePercent={read.changePercent}
                  chart={<Sparkline points={sparkPoints} series="spentCents" label="Gastos" />}
                />
              </div>
              <Card className="min-[960px]:col-span-8" ariaLabelledby="gastos-grafico">
                <h2 id="gastos-grafico" className="text-base font-medium text-ink">
                  Gastos por dia
                </h2>
                <p className="mt-1 text-sm text-muted">
                  Um ponto por dia do mês{state.category !== "todas" ? `, só ${categoryLabel[state.category].toLowerCase()}` : ""}.
                </p>
                <ExpenseChart points={read.series} />
              </Card>
            </div>
            <Card>
              <table className="w-full min-w-[36rem] border-separate border-spacing-0 text-left text-sm">
                <caption className="sr-only">Gastos do mês</caption>
                <thead>
                  <tr className="text-muted">
                    <th scope="col" className="h-10 border-b border-line pe-4 text-start font-normal">
                      Data
                    </th>
                    <th scope="col" className="h-10 border-b border-line pe-4 text-start font-normal">
                      Categoria
                    </th>
                    <th scope="col" className="h-10 border-b border-line pe-4 text-start font-normal">
                      Descrição
                    </th>
                    <th scope="col" className="h-10 border-b border-line text-end font-normal">
                      Valor
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {read.rows.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-sm leading-relaxed text-muted">
                        {empty}
                      </td>
                    </tr>
                  ) : (
                    read.rows.map((row) => (
                      <tr key={row.id} className="hover:bg-canvas">
                        <td className="h-11 border-b border-line pe-4 font-mono tabular-nums text-ink">
                          {formatDate(row.occurredOn)}
                        </td>
                        <td className="h-11 border-b border-line pe-4 text-ink">{rowCategoryLabel(row.category)}</td>
                        <td className="h-11 border-b border-line pe-4 text-ink">{row.note}</td>
                        <td className="h-11 border-b border-line text-end font-mono tabular-nums text-ink">
                          {formatCents(row.amountCents)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </Card>
          </>
        )}
      </InertWhenDrawer>
      {state.creating ? (
        <Drawer title="Gasto avulso" closeHref={closeHref}>
          <ExpenseForm today={todayInSaoPaulo()} returnTo={closeHref} />
        </Drawer>
      ) : null}
    </article>
  )
}