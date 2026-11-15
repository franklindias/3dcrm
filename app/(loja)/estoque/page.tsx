import Link from "next/link"
import { Navigate } from "react-router"
import { FilamentAdjustForm, FilamentPurchaseForm } from "@/app/(loja)/estoque/filamento/filament-forms"
import { AdjustForm, MinimumForm, PurchaseForm } from "@/app/(loja)/estoque/insumo/insumo-forms"
import { estoqueHref, parseEstoque, type EstoqueParams, type EstoqueState } from "@/app/(loja)/estoque/query"
import { Card } from "@/components/card"
import { Drawer } from "@/components/drawer"
import { InertWhenDrawer } from "@/components/drawer-lock"
import { PageHeader } from "@/components/page-header"
import { SegmentedControl } from "@/components/segmented-control"
import { StatusChip } from "@/components/status-chip"
import { formatCents, formatGrams } from "@/lib/money"
import { onlyStrings, usePageBody, useRouteSearch } from "@/lib/page"
import { sections } from "@/lib/sections"
import { createClient } from "@/lib/supabase/server"
import { listSkus, type Sku } from "@/supabase/functions/_shared/domain"

const section = sections.find((item) => item.href === "/estoque") ?? sections[5]

type FilamentRow = {
  id: number
  type: string
  color: string
  grams: number
  average_cents_per_kg: number | null
}

type SkuRow = {
  id: number
  name: string
  quantity: number
  unit_cost_cents: number | string
  minimum: number | null
}

function todayInSaoPaulo(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date())
}

function asInt(value: number | string): number {
  return typeof value === "number" ? value : Number(value)
}

const drawerTitles: Record<NonNullable<EstoqueState["drawer"]>, string> = {
  compra: "Lançar compra",
  ajuste: "Ajustar saldo",
  minimo: "Marcar mínimo",
}

export default function Page() {
  const searchParams = useRouteSearch()
  const params = onlyStrings(searchParams) as EstoqueParams
  const body = usePageBody(() => renderPage(searchParams), [searchParams])
  if (params.aba && params.aba !== "filamento" && params.aba !== "insumo") {
    return <Navigate replace to={estoqueHref(parseEstoque({}))} />
  }
  return body
}

async function renderPage(raw: ReturnType<typeof useRouteSearch>) {
  const params = onlyStrings(raw) as EstoqueParams
  const state = parseEstoque(params)
  const closeHref = estoqueHref({ tab: state.tab, drawer: null })
  const returnTo = estoqueHref({ ...state, drawer: null })
  const today = todayInSaoPaulo()
  const supabase = await createClient()

  const filamentResult =
    state.tab === "filamento"
      ? await supabase
          .from("filaments")
          .select("id, type, color, grams, average_cents_per_kg")
          .order("type", { ascending: true })
          .order("color", { ascending: true })
      : { data: null, error: null }

  const insumoResult =
    state.tab === "insumo"
      ? await supabase
          .from("skus")
          .select("id, name, quantity, unit_cost_cents, minimum")
          .order("name", { ascending: true })
      : { data: null, error: null }

  const filaments = ((filamentResult.data ?? []) as FilamentRow[]).map((row) => ({
    ...row,
    grams: asInt(row.grams),
    average_cents_per_kg: row.average_cents_per_kg == null ? null : asInt(row.average_cents_per_kg),
  }))

  const insumoRows = ((insumoResult.data ?? []) as SkuRow[]).map((row) => {
    const sku: Sku = {
      name: row.name,
      quantity: Number(row.quantity),
      unitCostCents: Number(row.unit_cost_cents),
      minimum: row.minimum === null ? null : Number(row.minimum),
    }
    return { id: row.id, ...listSkus([sku])[0] }
  })

  const readError = filamentResult.error || insumoResult.error

  const segmentOptions = [
    { id: "filamento", label: "Filamento", href: estoqueHref(state, { tab: "filamento", drawer: null }) },
    { id: "insumo", label: "Insumo", href: estoqueHref(state, { tab: "insumo", drawer: null }) },
  ]

  const headerActions =
    state.tab === "filamento" ? (
      <div className="flex flex-wrap items-center gap-2">
        <Link href={estoqueHref(state, { drawer: "compra" })} className="btn-primary inline-flex h-11 items-center px-4 text-sm">
          Comprar filamento
        </Link>
        <Link
          href={estoqueHref(state, { drawer: "ajuste" })}
          className="inline-flex h-11 items-center rounded-[8px] border border-line px-4 text-sm text-ink"
        >
          Ajustar saldo
        </Link>
      </div>
    ) : (
      <div className="flex flex-wrap items-center gap-2">
        <Link href={estoqueHref(state, { drawer: "compra" })} className="btn-primary inline-flex h-11 items-center px-4 text-sm">
          Comprar insumo
        </Link>
        <Link
          href={estoqueHref(state, { drawer: "ajuste" })}
          className="inline-flex h-11 items-center rounded-[8px] border border-line px-4 text-sm text-ink"
        >
          Ajustar quantidade
        </Link>
        <Link
          href={estoqueHref(state, { drawer: "minimo" })}
          className="inline-flex h-11 items-center rounded-[8px] border border-line px-4 text-sm text-ink"
        >
          Marcar mínimo
        </Link>
      </div>
    )

  return (
    <article className="enter">
      <InertWhenDrawer>
        <PageHeader
          title={section.label}
          filters={<SegmentedControl ariaLabel="Material" activeId={state.tab} options={segmentOptions} />}
          actions={headerActions}
        />
        {state.notice ? (
          <p role="status" className="mb-4 rounded-[8px] bg-[#EDF3EC] px-3 py-2 text-sm text-[#346538]">
            {state.notice}
          </p>
        ) : null}
        {readError ? (
          <Card>
            <p role="alert" className="text-sm text-failure">
              Não foi possível carregar o estoque. Recarregue a página.
            </p>
          </Card>
        ) : state.tab === "filamento" ? (
          <Card>
            {filaments.length === 0 ? (
              <p className="text-base leading-relaxed text-muted">
                Nenhum filamento ainda.{" "}
                <Link href={estoqueHref(state, { drawer: "compra" })} className="text-ink underline decoration-line underline-offset-4">
                  Lance a primeira compra
                </Link>{" "}
                para calcular.
              </p>
            ) : (
              <div className="-m-6 overflow-x-auto">
                <table className="w-full min-w-[36rem] border-collapse text-sm">
                  <caption className="sr-only">Filamentos</caption>
                  <thead>
                    <tr className="text-muted">
                      <th scope="col" className="border-b border-line px-6 py-3 text-left font-normal">
                        Tipo
                      </th>
                      <th scope="col" className="border-b border-line px-6 py-3 text-left font-normal">
                        Cor
                      </th>
                      <th scope="col" className="border-b border-line px-6 py-3 text-right font-normal">
                        Saldo
                      </th>
                      <th scope="col" className="border-b border-line px-6 py-3 text-right font-normal">
                        Média por kg
                      </th>
                      <th scope="col" className="border-b border-line px-6 py-3 text-left font-normal">
                        Situação
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filaments.map((row) => (
                      <tr key={row.id}>
                        <td className="border-b border-line px-6 py-3 text-ink">{row.type}</td>
                        <td className="border-b border-line px-6 py-3 text-ink">{row.color}</td>
                        <td className="border-b border-line px-6 py-3 text-right font-mono tabular-nums text-ink">
                          {formatGrams(row.grams)}
                        </td>
                        <td className="border-b border-line px-6 py-3 text-right font-mono tabular-nums text-ink">
                          {row.average_cents_per_kg == null ? (
                            <span className="font-sans text-muted">Sem média</span>
                          ) : (
                            formatCents(row.average_cents_per_kg)
                          )}
                        </td>
                        <td className="border-b border-line px-6 py-3">
                          {row.grams < 0 ? <StatusChip tone="attention">Saldo negativo</StatusChip> : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        ) : (
          <Card>
            {insumoRows.length === 0 ? (
              <p className="text-base leading-relaxed text-muted">
                Nenhum insumo ainda.{" "}
                <Link href={estoqueHref(state, { drawer: "compra" })} className="text-ink underline decoration-line underline-offset-4">
                  Lance a primeira compra
                </Link>{" "}
                para ter saldo e custo.
              </p>
            ) : (
              <div className="-m-6 overflow-x-auto">
                <table className="w-full min-w-[36rem] border-collapse text-sm">
                  <caption className="sr-only">Insumos</caption>
                  <thead>
                    <tr className="text-muted">
                      <th scope="col" className="border-b border-line px-6 py-3 text-left font-normal">
                        Insumo
                      </th>
                      <th scope="col" className="border-b border-line px-6 py-3 text-right font-normal">
                        Quantidade
                      </th>
                      <th scope="col" className="border-b border-line px-6 py-3 text-right font-normal">
                        Custo unitário
                      </th>
                      <th scope="col" className="border-b border-line px-6 py-3 text-right font-normal">
                        Mínimo
                      </th>
                      <th scope="col" className="border-b border-line px-6 py-3 text-left font-normal">
                        Situação
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {insumoRows.map((row) => (
                      <tr key={row.id}>
                        <th scope="row" className="border-b border-line px-6 py-3 text-left font-normal text-ink">
                          {row.name}
                        </th>
                        <td className="border-b border-line px-6 py-3 text-right font-mono tabular-nums text-ink">
                          {row.quantity}
                        </td>
                        <td className="border-b border-line px-6 py-3 text-right font-mono tabular-nums text-ink">
                          {formatCents(row.unitCostCents)}
                        </td>
                        <td className="border-b border-line px-6 py-3 text-right font-mono tabular-nums text-ink">
                          {row.minimum === null ? "—" : row.minimum}
                        </td>
                        <td className="border-b border-line px-6 py-3">
                          {row.belowMinimum ? <StatusChip tone="attention">Abaixo do mínimo</StatusChip> : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        )}
      </InertWhenDrawer>
      {state.drawer ? (
        <Drawer
          title={
            state.tab === "insumo" && state.drawer === "compra"
              ? "Comprar insumo"
              : state.tab === "insumo" && state.drawer === "ajuste"
                ? "Ajustar insumo"
                : state.tab === "insumo" && state.drawer === "minimo"
                  ? drawerTitles.minimo
                  : state.tab === "filamento" && state.drawer === "compra"
                    ? "Comprar filamento"
                    : drawerTitles[state.drawer]
          }
          closeHref={closeHref}
        >
          {state.tab === "filamento" && state.drawer === "compra" ? (
            <FilamentPurchaseForm today={today} returnTo={returnTo} />
          ) : null}
          {state.tab === "filamento" && state.drawer === "ajuste" ? (
            <FilamentAdjustForm returnTo={returnTo} />
          ) : null}
          {state.tab === "insumo" && state.drawer === "compra" ? (
            <PurchaseForm today={today} returnTo={returnTo} />
          ) : null}
          {state.tab === "insumo" && state.drawer === "ajuste" ? (
            <AdjustForm skus={insumoRows.map((row) => ({ id: row.id, name: row.name }))} returnTo={returnTo} />
          ) : null}
          {state.tab === "insumo" && state.drawer === "minimo" ? (
            <MinimumForm skus={insumoRows.map((row) => ({ id: row.id, name: row.name }))} returnTo={returnTo} />
          ) : null}
        </Drawer>
      ) : null}
    </article>
  )
}