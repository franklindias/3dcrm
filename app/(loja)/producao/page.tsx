import {
  LineCloseForms,
  LineStartForm,
  ProductionBoard,
  ReplenishForm,
} from "@/app/(loja)/producao/queue"
import { parseProductionRoute, productionFocus, productionHref, productionTab } from "@/app/(loja)/producao/query"
import { readProduction } from "@/app/(loja)/producao/read"
import { Card } from "@/components/card"
import { Drawer } from "@/components/drawer"
import { InertWhenDrawer } from "@/components/drawer-lock"
import { SegmentedControl } from "@/components/segmented-control"
import { onlyStrings, usePageBody, useRouteSearch } from "@/lib/page"
import { sections } from "@/lib/sections"

const section = sections.find((item) => item.href === "/producao") ?? sections[3]

const notices: Record<string, string> = {
  enviada: "Linhas enviadas",
  reposicao: "Reposição enviada",
  comecada: "Produção começada",
  concluida: "Linha concluída",
  falha: "Falha registrada",
}

const drawerTitles = {
  comecar: "Começar produção",
  concluir: "Concluir linha",
  falha: "Registrar falha",
} as const

export default function Page() {
  const searchParams = useRouteSearch()
  return usePageBody(() => renderPage(searchParams), [searchParams])
}

async function renderPage(raw: ReturnType<typeof useRouteSearch>) {
  const params = onlyStrings(raw)
  const route = parseProductionRoute(params)
  const tab = productionTab(params)
  const focus = productionFocus(params)
  const production = await readProduction()
  const notice = route.notice && route.notice !== "saldo" ? notices[route.notice] : undefined
  const shortBalance =
    route.notice === "saldo" && route.balanceNotice ? route.balanceNotice.slice(0, 240) : null

  const drawerLine =
    route.action && route.lineId != null
      ? production.queue.find((line) => line.id === route.lineId && line.kind === route.kind) ?? null
      : null

  const closeHref = productionHref(params, { clearDrawer: true })

  return (
    <article className="enter flex min-h-0 flex-1 flex-col">
      <InertWhenDrawer className="flex min-h-0 flex-1 flex-col">
        <header className="mb-3 flex shrink-0 flex-wrap items-center gap-3">
          <h1 className="text-xl font-medium text-ink">{section.label}</h1>
          <SegmentedControl
            ariaLabel="Partes da produção"
            activeId={tab}
            options={[
              { id: "fila", label: "Fila", href: productionHref(params, { aba: undefined, clearDrawer: true }) },
              { id: "reposicao", label: "Reposição", href: productionHref(params, { aba: "reposicao", clearDrawer: true }) },
            ]}
          />
        </header>
        {notice ? (
          <p role="status" className="mb-2 shrink-0 rounded-[6px] bg-[#EDF3EC] px-3 py-2 text-sm text-[#346538]">
            {notice}
          </p>
        ) : null}
        {shortBalance ? (
          <p role="status" className="mb-2 shrink-0 rounded-[6px] bg-attention-bg px-3 py-2 text-sm text-attention">
            {shortBalance}
          </p>
        ) : null}
        {production.error ? (
          <Card>
            <p role="alert" className="text-sm text-failure">
              {production.error} Atualize a página.
            </p>
          </Card>
        ) : (
          <>
            {tab === "fila" ? (
              <ProductionBoard
                lines={production.queue.filter((line) => line.kind === "order")}
                pending={production.pending}
                printers={production.printers}
                route={params}
                tab="fila"
                focus={focus}
              />
            ) : (
              <>
                <div className="mb-3 shrink-0">
                  <ReplenishForm products={production.products} printers={production.printers} />
                </div>
                <ProductionBoard
                    lines={production.queue.filter((line) => line.kind === "replenishment")}
                    pending={[]}
                    printers={production.printers}
                    route={params}
                    tab="reposicao"
                    focus={focus}
                  />
              </>
            )}
          </>
        )}
      </InertWhenDrawer>
      {route.action && drawerLine ? (
        <Drawer title={drawerTitles[route.action]} closeHref={closeHref}>
          {route.action === "comecar" ? (
            <LineStartForm line={drawerLine} printers={production.printers} tab={tab} />
          ) : (
            <LineCloseForms line={drawerLine} mode={route.action === "concluir" ? "concluir" : "falha"} tab={tab} />
          )}
        </Drawer>
      ) : null}
    </article>
  )
}