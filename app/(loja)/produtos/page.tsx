import { useMemo } from "react"
import Link from "next/link"
import {
  parseProductList,
  productListHref,
  type ProductListParams,
  type ProductListState,
  type ProductSortColumn,
} from "@/app/(loja)/produtos/query"
import { ProductRowActions } from "@/app/(loja)/produtos/product-row-actions"
import { readCatalog, type CatalogItem } from "@/app/(loja)/produtos/read"
import { Card } from "@/components/card"
import { ListPagination } from "@/components/list-pagination"
import { PageHeader } from "@/components/page-header"
import { SegmentedControl } from "@/components/segmented-control"
import { StatusChip } from "@/components/status-chip"
import { LIST_PAGE_SIZE, listPage } from "@/lib/list"
import { onlyStrings, usePageBody, useRouteSearch, type RouteSearch } from "@/lib/page"
import { sections } from "@/lib/sections"

const section = sections.find((item) => item.href === "/produtos") ?? sections[4]

const emptyByFilter = {
  for_sale: "Nenhum produto à venda. Cadastre a primeira peça para calcular o preço.",
  made_to_order: "Nenhum produto sob encomenda. Cadastre a peça que só entra quando o cliente pede.",
  archived: "Nenhum produto arquivado.",
} as const

const filterQuery: Record<ProductListState["filter"], string | null> = {
  for_sale: null,
  made_to_order: "encomenda",
  archived: "arquivados",
}

const columns = [
  { id: "nome", label: "Nome", align: "start" },
  { id: "sugerido", label: "Preço sugerido", align: "end" },
  { id: "base", label: "Preço base", align: "end" },
] as const

function SortMark({ direction }: { direction: "asc" | "desc" }) {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 12 12"
      aria-hidden="true"
      className={direction === "desc" ? "rotate-180" : undefined}
    >
      <path d="M2 8 L6 3 L10 8" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  )
}

function segmentId(filter: ProductListState["filter"]): string {
  if (filter === "made_to_order") return "encomenda"
  if (filter === "archived") return "arquivados"
  return "venda"
}

function ProductListSkeleton() {
  return (
    <div aria-busy="true">
      <p className="sr-only" role="status">
        Carregando…
      </p>
      <dl className="mb-4 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2">
        <div className="skeleton h-4 w-28" />
        <div className="skeleton h-4 w-36" />
      </dl>
      <Card className="mt-4 !p-0">
        <div className="flex h-10 items-center gap-6 border-b border-line px-6 text-[13px] text-muted">
          {columns.map((column) => (
            <span key={column.id}>{column.label}</span>
          ))}
          <span>Situação</span>
          <span>Ações</span>
        </div>
        {Array.from({ length: 8 }, (_, index) => (
          <div key={index} className="border-b border-line px-6 py-3 last:border-b-0">
            <div className="skeleton h-4 w-full" />
          </div>
        ))}
      </Card>
    </div>
  )
}

export default function Page() {
  const searchParams = useRouteSearch()
  const state = useMemo(() => parseProductList(onlyStrings(searchParams) as ProductListParams), [searchParams])
  const view = { ...state, page: 1 }
  const chips = state.search
    ? [{ id: "q", label: state.search, href: productListHref(state, { search: "", page: 1 }) }]
    : []
  const results = usePageBody(() => renderResults(searchParams), [searchParams], <ProductListSkeleton />)
  const notice = onlyStrings(searchParams).ok === "apagado" ? "Produto apagado" : null

  return (
    <article className="enter">
      <PageHeader
        title={section.label}
        filters={
          <SegmentedControl
            ariaLabel="Catálogo"
            activeId={segmentId(state.filter)}
            options={[
              { id: "venda", label: "À venda", href: productListHref(view, { filter: "for_sale" }) },
              { id: "encomenda", label: "Sob encomenda", href: productListHref(view, { filter: "made_to_order" }) },
              { id: "arquivados", label: "Arquivados", href: productListHref(view, { filter: "archived" }) },
            ]}
          />
        }
        actions={
          <Link href="/produtos/novo" className="btn-primary inline-flex h-11 items-center px-4 text-sm">
            Novo produto
          </Link>
        }
      />
      {notice ? (
        <p role="status" className="mb-4 rounded-[6px] bg-[#EDF3EC] px-3 py-2 text-sm text-[#346538]">
          {notice}
        </p>
      ) : null}
      <form
        key={`${state.search}:${state.filter}`}
        action="/produtos"
        className="mb-6 flex flex-col gap-3 border-b border-line pb-6 min-[720px]:flex-row min-[720px]:items-end"
      >
        {filterQuery[state.filter] ? <input type="hidden" name="filtro" value={filterQuery[state.filter] ?? ""} /> : null}
        {state.sort.column !== "nome" ? <input type="hidden" name="ordem" value={state.sort.column} /> : null}
        {state.sort.direction === "desc" ? <input type="hidden" name="direcao" value="desc" /> : null}
        <input type="hidden" name="pagina" value="1" />
        <div className="flex min-w-0 flex-1 flex-col gap-2 min-[720px]:max-w-md">
          <label htmlFor="produtos-busca" className="text-[13px] text-ink">
            Buscar
          </label>
          <input
            id="produtos-busca"
            name="q"
            type="search"
            defaultValue={state.search}
            placeholder="Nome do produto"
            autoComplete="off"
            spellCheck={false}
            className="field"
          />
        </div>
        <button
          type="submit"
          className="inline-flex h-11 items-center justify-center rounded-[6px] border border-line px-4 text-sm text-ink"
        >
          Filtrar
        </button>
      </form>
      {chips.length > 0 ? (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <ul aria-label="Filtros ativos" className="flex flex-wrap gap-2">
            {chips.map((chip) => (
              <li key={chip.id}>
                <Link
                  href={chip.href}
                  scroll={false}
                  className="inline-flex h-8 items-center gap-2 rounded-[6px] border border-line px-2 text-[13px] text-ink"
                >
                  {chip.label}
                  <span className="sr-only">, remover</span>
                  <span aria-hidden="true">×</span>
                </Link>
              </li>
            ))}
          </ul>
          <Link
            href={productListHref(state, { search: "", page: 1 })}
            scroll={false}
            className="inline-flex h-8 items-center text-[13px] text-ink underline decoration-line underline-offset-4"
          >
            Limpar todos
          </Link>
        </div>
      ) : null}
      {results}
    </article>
  )
}

async function renderResults(raw: RouteSearch) {
  const state = parseProductList(onlyStrings(raw) as ProductListParams)
  const catalog = await readCatalog(state.filter)
  const narrowed = catalog.error
    ? []
    : catalog.items.filter((item) => {
        const term = state.search.trim().toLocaleLowerCase("pt-BR")
        if (!term) return true
        return item.name.toLocaleLowerCase("pt-BR").includes(term)
      })
  const maxPage = Math.max(1, Math.ceil(narrowed.length / LIST_PAGE_SIZE))
  const page = Math.min(state.page, maxPage)
  const listed = listPage(
    narrowed,
    {
      search: "",
      filters: [],
      sort: state.sort,
      page,
      pageSize: 20,
    },
    {
      search: () => [],
      filters: [],
      columns: [
        { id: "nome", text: (item) => item.name },
        {
          id: "sugerido",
          text: (item) => String(item.suggestedCents ?? -1),
          compare: (left, right) => (left.suggestedCents ?? -1) - (right.suggestedCents ?? -1),
        },
        {
          id: "base",
          text: (item) => String(item.baseCents ?? -1),
          compare: (left, right) => (left.baseCents ?? -1) - (right.baseCents ?? -1),
        },
      ],
    },
  )
  const staleCount = narrowed.filter((item) => item.staleCost).length
  const count = new Intl.NumberFormat("pt-BR")
  const view = { ...state, page }

  function sortHref(column: ProductSortColumn): string {
    const direction = state.sort.column === column && state.sort.direction === "asc" ? "desc" : "asc"
    return productListHref(view, { sort: { column, direction }, page: 1 })
  }

  function rowHref(item: CatalogItem): string {
    return `/produtos/${item.id}`
  }

  return (
    <>
      {catalog.error ? (
        <Card>
          <p role="alert" className="text-sm text-failure">
            {catalog.error} Recarregue a página.
          </p>
        </Card>
      ) : narrowed.length === 0 ? (
        <Card>
          <p className="text-base leading-relaxed text-muted">
            {state.search ? "Nenhum produto com esses filtros. Limpe a busca ou escolha outro recorte." : emptyByFilter[state.filter]}
          </p>
          {state.filter === "for_sale" && !state.search ? (
            <Link href="/produtos/novo" className="btn-primary mt-4 inline-flex h-11 items-center px-4 text-sm">
              Novo produto
            </Link>
          ) : null}
        </Card>
      ) : (
        <>
          <dl className="mb-4 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2">
            <div className="flex items-baseline gap-2">
              <dt className="text-[13px] text-muted">Produtos</dt>
              <dd className="font-mono text-[13px] tabular-nums text-ink">{count.format(listed.total)}</dd>
            </div>
            <div className="flex items-baseline gap-2">
              <dt className="text-[13px] text-muted">Custo desatualizado</dt>
              <dd className="font-mono text-[13px] tabular-nums text-ink">{count.format(staleCount)}</dd>
            </div>
          </dl>
          <Card className="mt-4 overflow-x-auto !p-0">
            <table className="w-full min-w-[40rem] border-separate border-spacing-0 text-left text-[13px]">
              <caption className="sr-only">Produtos da loja</caption>
              <thead>
                <tr>
                  {columns.map((column) => {
                    const active = state.sort.column === column.id
                    return (
                      <th
                        key={column.id}
                        scope="col"
                        aria-sort={active ? (state.sort.direction === "asc" ? "ascending" : "descending") : "none"}
                        className={`h-10 border-b border-line bg-surface px-6 font-normal text-muted ${column.align === "end" ? "text-end" : "text-start"}`}
                      >
                        <Link href={sortHref(column.id)} scroll={false} className="inline-flex h-10 items-center gap-1">
                          {column.label}
                          {active ? <SortMark direction={state.sort.direction} /> : null}
                          <span className="sr-only">
                            {active
                              ? state.sort.direction === "asc"
                                ? ", crescente. Ativar para decrescente."
                                : ", decrescente. Ativar para crescente."
                              : ", ativar ordem crescente."}
                          </span>
                        </Link>
                      </th>
                    )
                  })}
                  <th scope="col" className="h-10 border-b border-line bg-surface px-6 text-start font-normal text-muted">
                    Situação
                  </th>
                  <th scope="col" className="h-10 border-b border-line bg-surface px-6 text-start font-normal text-muted">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody>
                {listed.rows.map((item) => (
                  <tr key={item.id} className="hover:bg-canvas">
                    <td className="relative h-10 border-b border-line px-6 text-ink">
                      <span>{item.name}</span>
                      <Link href={rowHref(item)} aria-label={`Abrir ${item.name}`} className="absolute inset-0" />
                    </td>
                    <td className="relative h-10 border-b border-line px-6 text-end font-mono tabular-nums text-ink">
                      <span>{item.suggested ?? "—"}</span>
                      <Link href={rowHref(item)} tabIndex={-1} aria-hidden="true" className="absolute inset-0" />
                    </td>
                    <td className="relative h-10 border-b border-line px-6 text-end font-mono tabular-nums text-ink">
                      <span>{item.base ?? "—"}</span>
                      <Link href={rowHref(item)} tabIndex={-1} aria-hidden="true" className="absolute inset-0" />
                    </td>
                    <td className="relative h-10 border-b border-line px-6">
                      <span className="flex flex-wrap items-center gap-2">
                        {item.staleCost ? <StatusChip tone="attention">Custo desatualizado</StatusChip> : null}
                        {item.archived ? <StatusChip tone="draft">Arquivado</StatusChip> : null}
                        {!item.staleCost && !item.archived ? <span className="text-muted">—</span> : null}
                      </span>
                      <Link href={rowHref(item)} tabIndex={-1} aria-hidden="true" className="absolute inset-0" />
                    </td>
                    <td className="relative border-b border-line px-6 py-1">
                      <div className="relative z-10">
                        <ProductRowActions productId={item.id} name={item.name} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <ListPagination
            page={page}
            total={listed.total}
            previousHref={page > 1 ? productListHref(view, { page: page - 1 }) : null}
            nextHref={page * LIST_PAGE_SIZE < listed.total ? productListHref(view, { page: page + 1 }) : null}
          />
        </>
      )}
    </>
  )
}
