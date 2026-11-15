import { useMemo } from "react"
import Link from "next/link"
import { createPortal } from "react-dom"
import { readCustomers } from "@/app/(loja)/clientes/read"
import { QuoteForm } from "@/app/(loja)/orcamentos/quote-form"
import { QuoteRowActions } from "@/app/(loja)/orcamentos/quote-row-actions"
import {
  parseQuoteList,
  quoteHref,
  type QuoteListParams,
  type QuoteListState,
  type QuoteSortColumn,
} from "@/app/(loja)/orcamentos/query"
import { readQuote, readQuotes, type QuoteListItem, type QuoteView } from "@/app/(loja)/orcamentos/read"
import { readOrderProducts } from "@/app/(loja)/pedidos/read"
import { Card } from "@/components/card"
import { Drawer, useDrawerFooterElement } from "@/components/drawer"
import { InertWhenDrawer } from "@/components/drawer-lock"
import { ListPagination } from "@/components/list-pagination"
import { PageHeader } from "@/components/page-header"
import { SegmentedControl } from "@/components/segmented-control"
import { StatusChip, type StatusChipTone } from "@/components/status-chip"
import { LIST_PAGE_SIZE, listPage } from "@/lib/list"
import { centsToReaisInput, discountToInput, formatBasisPoints, formatCents } from "@/lib/money"
import { onlyStrings, usePageBody, useRouteSearch, type RouteSearch } from "@/lib/page"
import { sections } from "@/lib/sections"
import { customersForNewSale } from "@/supabase/functions/_shared/domain"

const section = sections.find((item) => item.href === "/orcamentos") ?? sections[2]

const notices: Record<string, string> = {
  salvo: "Orçamento salvo",
  aceito: "Orçamento aceito",
  recusado: "Orçamento recusado",
}

const statusLabel = {
  waiting: "Aguardando",
  accepted: "Aceito",
  rejected: "Recusado",
} as const

const statusRank: Record<QuoteView["status"], number> = {
  waiting: 0,
  accepted: 1,
  rejected: 2,
}

const statusQuery: Record<Exclude<QuoteListState["filter"], "todos">, string> = {
  waiting: "aguardando",
  accepted: "aceito",
  rejected: "recusado",
}

const columns = [
  { id: "numero", label: "Número", align: "start" },
  { id: "cliente", label: "Cliente", align: "start" },
  { id: "total", label: "Total", align: "end" },
  { id: "situacao", label: "Situação", align: "start" },
] as const

function quoteTone(status: keyof typeof statusLabel): StatusChipTone {
  return status === "waiting" ? "waiting" : status === "accepted" ? "success" : "canceled"
}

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

function narrowQuotes(quotes: QuoteListItem[], state: QuoteListState): QuoteListItem[] {
  const term = state.search.trim().toLocaleLowerCase("pt-BR")
  return quotes.filter((quote) => {
    if (state.filter !== "todos" && quote.status !== state.filter) return false
    if (!term) return true
    return [quote.customerName, String(quote.id)].some((field) => field.toLocaleLowerCase("pt-BR").includes(term))
  })
}

const drawerSearch = ["novo", "orcamento"]

function withoutDrawer(search: RouteSearch): RouteSearch {
  const next = { ...search }
  delete next.novo
  delete next.orcamento
  return next
}

function listView(state: QuoteListState, page = state.page): QuoteListState {
  return { ...state, page, notice: undefined, creating: false, quoteId: null }
}

function ListNotice({ text }: { text: string }) {
  return (
    <p role="status" className="mb-4 rounded-[6px] bg-[#EDF3EC] px-3 py-2 text-sm text-[#346538]">
      {text}
    </p>
  )
}

function QuoteListSkeleton() {
  return (
    <div aria-busy="true">
      <p className="sr-only" role="status">
        Carregando…
      </p>
      <dl className="mb-4 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2">
        <div className="skeleton h-4 w-28" />
        <div className="skeleton h-8 w-36" />
      </dl>
      <Card className="mt-4 !p-0">
        <div className="flex h-10 items-center gap-6 border-b border-line px-6 text-[13px] text-muted">
          {columns.map((column) => (
            <span key={column.id}>{column.label}</span>
          ))}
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

function DrawerFormSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-4">
      <p className="sr-only" role="status">
        Carregando…
      </p>
      <div className="skeleton h-11 w-full" />
      <div className="skeleton h-11 w-40" />
      <div className="skeleton h-28 w-full" />
    </div>
  )
}

export default function Page() {
  const searchParams = useRouteSearch()
  const listSearch = useMemo(() => withoutDrawer(searchParams), [searchParams])
  const state = parseQuoteList(onlyStrings(searchParams) as QuoteListParams)
  const closeHref = quoteHref({ ...state, creating: false, quoteId: null, notice: undefined })
  const view = listView(state)
  const notice = state.notice ? notices[state.notice] : undefined
  const drawerOpen = state.creating || state.quoteId != null
  const newHref = quoteHref(view, { creating: true })
  const chips = state.search
    ? [{ id: "q", label: state.search, href: quoteHref(view, { search: "", page: 1 }) }]
    : []
  const results = usePageBody(() => renderResults(listSearch), [listSearch], <QuoteListSkeleton />, drawerSearch)
  return (
    <>
      <article className="enter">
        <InertWhenDrawer>
          <PageHeader
            title={section.label}
            filters={
              <SegmentedControl
                ariaLabel="Situação do orçamento"
                activeId={state.filter}
                options={[
                  { id: "todos", label: "Todos", href: quoteHref(view, { filter: "todos", page: 1 }) },
                  { id: "waiting", label: "Aguardando", href: quoteHref(view, { filter: "waiting", page: 1 }) },
                  { id: "accepted", label: "Aceito", href: quoteHref(view, { filter: "accepted", page: 1 }) },
                  { id: "rejected", label: "Recusado", href: quoteHref(view, { filter: "rejected", page: 1 }) },
                ]}
              />
            }
            actions={
              <Link href={newHref} className="btn-primary inline-flex h-11 items-center px-4 text-sm">
                Novo orçamento
              </Link>
            }
          />
          {notice && !drawerOpen ? <ListNotice text={notice} /> : null}
          <form
            key={`${state.search}:${state.filter}`}
            action="/orcamentos"
            className="mb-6 flex flex-col gap-3 border-b border-line pb-6 min-[720px]:flex-row min-[720px]:items-end"
          >
            {state.filter !== "todos" ? <input type="hidden" name="filtro" value={statusQuery[state.filter]} /> : null}
            {state.sort.column !== "numero" ? <input type="hidden" name="ordem" value={state.sort.column} /> : null}
            {state.sort.direction === "asc" ? <input type="hidden" name="direcao" value="asc" /> : null}
            <input type="hidden" name="pagina" value="1" />
            <div className="flex min-w-0 flex-1 flex-col gap-2 min-[720px]:max-w-md">
              <label htmlFor="orcamentos-busca" className="text-[13px] text-ink">
                Buscar
              </label>
              <input
                id="orcamentos-busca"
                name="q"
                type="search"
                defaultValue={state.search}
                placeholder="Cliente ou número"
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
                href={quoteHref(view, { search: "", page: 1 })}
                scroll={false}
                className="inline-flex h-8 items-center text-[13px] text-ink underline decoration-line underline-offset-4"
              >
                Limpar todos
              </Link>
            </div>
          ) : null}
          {results}
        </InertWhenDrawer>
      </article>
      {state.creating ? (
        <QuoteCreateDrawer closeHref={closeHref} notice={notice} />
      ) : state.quoteId != null ? (
        <QuoteRecordDrawer quoteId={String(state.quoteId)} closeHref={closeHref} notice={notice} />
      ) : null}
    </>
  )
}

function QuoteCreateDrawer({ closeHref, notice }: { closeHref: string; notice?: string }) {
  const body = usePageBody(() => renderNewQuote(closeHref), [closeHref], <DrawerFormSkeleton />)
  return (
    <Drawer title="Novo orçamento" closeHref={closeHref} wide>
      {notice ? <ListNotice text={notice} /> : null}
      {body}
    </Drawer>
  )
}

function QuoteRecordDrawer({
  quoteId,
  closeHref,
  notice,
}: {
  quoteId: string
  closeHref: string
  notice?: string
}) {
  const body = usePageBody(() => renderQuote(quoteId, closeHref), [quoteId], <DrawerFormSkeleton />)
  return (
    <Drawer title={`Orçamento ${quoteId}`} closeHref={closeHref} wide>
      {notice ? <ListNotice text={notice} /> : null}
      {body}
    </Drawer>
  )
}

async function renderNewQuote(closeHref: string) {
  const [customers, products] = await Promise.all([readCustomers(), readOrderProducts()])
  const error = customers.error ?? products.error
  if (error) return <p role="alert" className="text-sm text-failure">{error}</p>
  return (
    <QuoteForm
      quoteId={null}
      customers={customersForNewSale(customers.customers)}
      products={products.products}
      customer={null}
      lines={[{ key: "nova-1", productId: "", quantity: "1", price: "" }]}
      discountKind="reais"
      discountValue=""
      embedded
      dockActions
      returnTo={closeHref}
    />
  )
}

async function renderQuote(quoteId: string, closeHref: string) {
  const read = await readQuote(quoteId)
  if (read.error || !read.quote) {
    return (
      <p role="alert" className="text-sm text-failure">
        {read.error ?? "Esse orçamento não está na loja."}
      </p>
    )
  }
  const quote = read.quote
  if (quote.status !== "waiting") return <ClosedQuote quote={quote} />

  const products = await readOrderProducts()
  if (products.error) return <p role="alert" className="text-sm text-failure">{products.error}</p>
  return (
    <>
      <p className="mb-4 text-sm text-muted">
        {quote.customerName}. Enquanto aguarda, dá para editar, aceitar ou recusar.
      </p>
      <QuoteForm
        key={`${quote.id}:${quote.status}:${quote.totalCents}`}
        quoteId={quote.id}
        customers={[]}
        products={products.products}
        customer={{ id: quote.customerId, name: quote.customerName }}
        lines={quote.lines.map((line) => ({
          key: `linha-${line.id}`,
          productId: String(line.productId),
          quantity: String(line.quantity),
          price: centsToReaisInput(line.unitPriceCents),
        }))}
        discountKind={quote.discountKind}
        discountValue={discountToInput(quote.discountKind, quote.reaisCents, quote.basisPoints)}
        embedded
        dockActions
        returnTo={closeHref}
      />
    </>
  )
}

function ClosedQuote({ quote }: { quote: QuoteView }) {
  const footer = useDrawerFooterElement()
  const openOrder = quote.orderId ? (
    <Link href={`/pedidos/${quote.orderId}`} className="btn-primary inline-flex h-11 items-center px-4 text-sm">
      Abrir pedido
    </Link>
  ) : null
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-sm text-ink">{quote.customerName}</p>
        <StatusChip tone={quoteTone(quote.status)}>{statusLabel[quote.status]}</StatusChip>
      </div>
      <p className="text-sm text-muted">Este orçamento ficou como foi enviado.</p>
      <dl className="text-sm">
        {quote.lines.map((line) => (
          <div key={line.id} className="flex justify-between gap-4 border-b border-line py-3">
            <dt className="text-ink">
              {line.productName} ·{" "}
              <span className="font-mono tabular-nums text-muted">
                {line.quantity} × {formatCents(line.unitPriceCents)}
              </span>
            </dt>
            <dd className="shrink-0 font-mono tabular-nums text-ink">
              {formatCents(line.quantity * line.unitPriceCents)}
            </dd>
          </div>
        ))}
        <div className="flex justify-between gap-4 border-b border-line py-3">
          <dt className="text-muted">Soma</dt>
          <dd className="font-mono tabular-nums text-ink">{formatCents(quote.linesCents)}</dd>
        </div>
        <div className="flex justify-between gap-4 border-b border-line py-3">
          <dt className="text-muted">
            Desconto
            {quote.discountKind === "percent" && quote.basisPoints != null
              ? ` (${formatBasisPoints(quote.basisPoints)})`
              : ""}
          </dt>
          <dd className="font-mono tabular-nums text-ink">{formatCents(quote.discountCents)}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-4 py-4">
          <dt className="text-ink">Total</dt>
          <dd className="font-mono text-2xl tabular-nums text-ink">{formatCents(quote.totalCents)}</dd>
        </div>
      </dl>
      {openOrder && footer ? createPortal(openOrder, footer) : null}
    </div>
  )
}

async function renderResults(raw: RouteSearch) {
  const state = parseQuoteList(onlyStrings(raw) as QuoteListParams)
  const read = await readQuotes()
  const narrowed = read.error ? [] : narrowQuotes(read.quotes, state)
  const maxPage = Math.max(1, Math.ceil(narrowed.length / LIST_PAGE_SIZE))
  const page = Math.min(state.page, maxPage)
  const listed = listPage(narrowed, {
    search: "",
    filters: [],
    sort: state.sort,
    page,
    pageSize: 20,
  }, {
    search: () => [],
    filters: [],
    columns: [
      { id: "numero", text: (quote) => String(quote.id), compare: (left, right) => left.id - right.id },
      { id: "cliente", text: (quote) => quote.customerName },
      { id: "total", text: (quote) => String(quote.totalCents), compare: (left, right) => left.totalCents - right.totalCents },
      {
        id: "situacao",
        text: (quote) => statusLabel[quote.status],
        compare: (left, right) => statusRank[left.status] - statusRank[right.status],
      },
    ],
  })
  const totalCents = narrowed.reduce((sum, quote) => sum + quote.totalCents, 0)
  const count = new Intl.NumberFormat("pt-BR")
  const view = listView(state, page)
  const newHref = quoteHref(view, { creating: true })

  function sortHref(column: QuoteSortColumn): string {
    const direction = state.sort.column === column && state.sort.direction === "desc" ? "asc" : "desc"
    return quoteHref(view, { sort: { column, direction }, page: 1 })
  }

  return (
    <>
      {read.error ? (
        <Card>
          <p role="alert" className="text-sm text-failure">
            {read.error}
          </p>
        </Card>
      ) : narrowed.length === 0 ? (
        <Card>
          <p className="text-base leading-relaxed text-muted">
            {read.quotes.length === 0
              ? section.empty
              : "Nenhum orçamento com esses filtros. Limpe a busca ou escolha outra situação."}
          </p>
          {read.quotes.length === 0 ? (
            <Link href={newHref} className="btn-primary mt-4 inline-flex h-11 items-center px-4 text-sm">
              Novo orçamento
            </Link>
          ) : null}
        </Card>
      ) : (
        <>
          <dl className="mb-4 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2">
            <div className="flex items-baseline gap-2">
              <dt className="text-[13px] text-muted">Orçamentos</dt>
              <dd className="font-mono text-[13px] tabular-nums text-ink">{count.format(listed.total)}</dd>
            </div>
            <div className="flex items-baseline gap-3">
              <dt className="text-[13px] text-muted">Total</dt>
              <dd className="font-mono text-2xl tabular-nums text-ink">{formatCents(totalCents)}</dd>
            </div>
          </dl>
          <Card className="mt-4 !p-0">
            <table className="w-full min-w-[48rem] border-separate border-spacing-0 text-left text-[13px]">
              <caption className="sr-only">Orçamentos da loja</caption>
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
                              : ", ativar ordem decrescente."}
                          </span>
                        </Link>
                      </th>
                    )
                  })}
                  <th scope="col" className="h-10 border-b border-line bg-surface px-6 text-start font-normal text-muted">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody>
                {listed.rows.map((quote) => {
                  const href = quoteHref(view, { quoteId: quote.id })
                  return (
                    <tr key={quote.id} className="hover:bg-canvas">
                      <td className="relative h-10 border-b border-line px-6 font-mono tabular-nums text-ink">
                        <span>{quote.id}</span>
                        <Link href={href} scroll={false} aria-label={`Abrir orçamento ${quote.id}`} className="absolute inset-0" />
                      </td>
                      <td className="relative h-10 border-b border-line px-6 text-ink">
                        <span>{quote.customerName}</span>
                        <Link href={href} scroll={false} tabIndex={-1} aria-hidden="true" className="absolute inset-0" />
                      </td>
                      <td className="relative h-10 border-b border-line px-6 text-end font-mono tabular-nums text-ink">
                        <span>{formatCents(quote.totalCents)}</span>
                        <Link href={href} scroll={false} tabIndex={-1} aria-hidden="true" className="absolute inset-0" />
                      </td>
                      <td className="relative h-10 border-b border-line px-6">
                        <StatusChip tone={quoteTone(quote.status)}>{statusLabel[quote.status]}</StatusChip>
                        <Link href={href} scroll={false} tabIndex={-1} aria-hidden="true" className="absolute inset-0" />
                      </td>
                      <td className="relative border-b border-line px-6 py-1">
                        <QuoteRowActions quote={quote} returnTo={quoteHref(view)} />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </Card>
          <ListPagination
            page={page}
            total={listed.total}
            previousHref={page > 1 ? quoteHref(view, { page: page - 1 }) : null}
            nextHref={page * LIST_PAGE_SIZE < listed.total ? quoteHref(view, { page: page + 1 }) : null}
          />
        </>
      )}
    </>
  )
}
