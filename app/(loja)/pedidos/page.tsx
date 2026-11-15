import { useMemo } from "react"
import Link from "next/link"
import { formatConfirmedAt, formatPromisedOn, readOrder, readOrders, type OrderListItem } from "@/app/(loja)/pedidos/read"
import {
  activeOrderSegment,
  filterOrders,
  orderInPeriod,
  orderListHref,
  orderSegmentOptions,
  parseOrderList,
  type OrderListParams,
  type OrderListState,
  type OrderSortColumn,
} from "@/app/(loja)/pedidos/query"
import { OrderForm } from "@/app/(loja)/pedidos/order-form"
import { OrderStatusChip } from "@/app/(loja)/pedidos/order-status"
import { Card } from "@/components/card"
import { Drawer } from "@/components/drawer"
import { InertWhenDrawer } from "@/components/drawer-lock"
import { ListPagination } from "@/components/list-pagination"
import { PageHeader } from "@/components/page-header"
import { SegmentedControl } from "@/components/segmented-control"
import { readProductFileLinks } from "@/app/(loja)/produtos/file-links"
import { LIST_PAGE_SIZE, listPage } from "@/lib/list"
import { centsToReaisInput, discountToInput, formatCents } from "@/lib/money"
import { usePageBody, useRouteSearch, type RouteSearch } from "@/lib/page"
import { sections } from "@/lib/sections"

const section = sections.find((item) => item.href === "/pedidos") ?? sections[3]

const notices: Record<string, string> = {
  salvo: "Pedido salvo",
  confirmado: "Pedido confirmado",
  falha: "Não foi possível confirmar o pedido. Tente de novo.",
}

const productionLabel = {
  waiting: "Aguardando",
  printing: "Produzindo",
  ready: "Pronto",
} as const

const statusQuery: Record<NonNullable<OrderListState["status"]>, string> = {
  draft: "rascunho",
  confirmed: "confirmado",
  ready: "pronto",
  delivered: "entregue",
  canceled: "cancelado",
}

const columns = [
  { id: "numero", label: "Número", align: "start" },
  { id: "cliente", label: "Cliente", align: "start" },
  { id: "total", label: "Total", align: "end" },
  { id: "confirmacao", label: "Confirmação", align: "start" },
  { id: "entrega", label: "Entrega", align: "start" },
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

function narrowOrders(orders: OrderListItem[], state: OrderListState): OrderListItem[] {
  const term = state.search.trim().toLocaleLowerCase("pt-BR")
  return orders.filter((order) => {
    if (!orderInPeriod(order.confirmedAt, state.period)) return false
    if (!term) return true
    return [order.customerName, String(order.id)].some((field) => field.toLocaleLowerCase("pt-BR").includes(term))
  })
}

const drawerSearch = ["novo", "pedido"]

function withoutDrawer(search: RouteSearch): RouteSearch {
  const next = { ...search }
  delete next.novo
  delete next.pedido
  return next
}

function ListNotice({ id, text }: { id: string; text: string }) {
  const failure = id === "falha"
  return (
    <p
      role={failure ? "alert" : "status"}
      className={
        failure
          ? "mb-4 rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure"
          : "mb-4 rounded-[6px] bg-[#EDF3EC] px-3 py-2 text-sm text-[#346538]"
      }
    >
      {text}
    </p>
  )
}

function OrderListSkeleton() {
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
          <span>Situação</span>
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
  const listSearch = useMemo(() => withoutDrawer(searchParams), [searchParams])
  const state = parseOrderList(searchParams as OrderListParams)
  const closeHref = orderListHref({ ...state, creating: false, editing: null, notice: undefined })
  const view = { ...state, notice: undefined, creating: false, editing: null }
  const notice = state.notice ? notices[state.notice] : undefined
  const drawerOpen = state.creating || state.editing != null
  const newHref = orderListHref(view, { creating: true })
  const chips = [
    state.search ? { id: "q", label: state.search, href: orderListHref(view, { search: "", page: 1 }) } : null,
    state.period === "7"
      ? { id: "7", label: "Últimos 7 dias", href: orderListHref(view, { period: "todos", page: 1 }) }
      : null,
    state.period === "mes"
      ? { id: "mes", label: "Este mês", href: orderListHref(view, { period: "todos", page: 1 }) }
      : null,
  ].flatMap((chip) => (chip ? [chip] : []))
  const results = usePageBody(() => renderResults(listSearch), [listSearch], <OrderListSkeleton />, drawerSearch)
  return (
    <>
      <article className="enter">
        <InertWhenDrawer>
          <PageHeader
            title={section.label}
            filters={
              <SegmentedControl
                ariaLabel="Situação do pedido"
                activeId={activeOrderSegment(state.status)}
                options={[...orderSegmentOptions(view)]}
              />
            }
            actions={
              <Link href={newHref} className="btn-primary inline-flex h-11 items-center px-4 text-sm">
                Novo pedido
              </Link>
            }
          />
          {notice && !drawerOpen ? <ListNotice id={state.notice ?? ""} text={notice} /> : null}
          <form
            key={`${state.search}:${state.period}:${state.status ?? ""}`}
            action="/pedidos"
            className="mb-6 flex flex-col gap-3 border-b border-line pb-6 min-[720px]:flex-row min-[720px]:items-end"
          >
            {state.status ? <input type="hidden" name="estado" value={statusQuery[state.status]} /> : null}
            {state.sort.column !== "numero" ? <input type="hidden" name="ordem" value={state.sort.column} /> : null}
            {state.sort.direction === "asc" ? <input type="hidden" name="direcao" value="asc" /> : null}
            <input type="hidden" name="pagina" value="1" />
            <div className="flex min-w-0 flex-1 flex-col gap-2 min-[720px]:max-w-md">
              <label htmlFor="pedidos-busca" className="text-[13px] text-ink">
                Buscar
              </label>
              <input
                id="pedidos-busca"
                name="q"
                type="search"
                defaultValue={state.search}
                placeholder="Cliente ou número"
                autoComplete="off"
                spellCheck={false}
                className="field"
              />
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="pedidos-periodo" className="text-[13px] text-ink">
                Confirmação
              </label>
              <select id="pedidos-periodo" name="periodo" defaultValue={state.period} className="field">
                <option value="todos">Qualquer data</option>
                <option value="7">Últimos 7 dias</option>
                <option value="mes">Este mês</option>
              </select>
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
                href={orderListHref(view, { search: "", period: "todos", page: 1 })}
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
        <Drawer title="Novo pedido" closeHref={closeHref} wide>
          {notice ? <ListNotice id={state.notice ?? ""} text={notice} /> : null}
          <OrderForm
            orderId={null}
            customers={[]}
            products={[]}
            customer={null}
            lines={[{
              key: "nova-1",
              id: null,
              productId: "",
              quantity: "1",
              price: "",
              locked: false,
              fromShelf: false,
              productName: "",
            }]}
            filesByProduct={{}}
            discountKind="reais"
            discountValue=""
            promisedOn=""
            confirmable
            embedded
            dockActions
          />
        </Drawer>
      ) : state.editing ? (
        <OrderRecordDrawer orderId={state.editing} closeHref={closeHref} noticeId={state.notice} notice={notice} />
      ) : null}
    </>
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

function OrderRecordDrawer({
  orderId,
  closeHref,
  noticeId,
  notice,
}: {
  orderId: string
  closeHref: string
  noticeId?: string
  notice?: string
}) {
  const body = usePageBody(() => renderOrderForm(orderId), [orderId], <DrawerFormSkeleton />)
  return (
    <Drawer title={`Pedido ${orderId}`} closeHref={closeHref} wide>
      {notice ? <ListNotice id={noticeId ?? ""} text={notice} /> : null}
      {body}
    </Drawer>
  )
}

async function renderOrderForm(orderId: string) {
  const read = await readOrder(orderId)
  if (read.error || !read.order) {
    return (
      <p role="alert" className="text-sm text-failure">
        {read.error ?? "Não foi possível abrir o pedido. Atualize a página."}
      </p>
    )
  }
  const order = read.order
  const files = await readProductFileLinks(order.lines.map((line) => line.productId))
  if (files.error) {
    return <p role="alert" className="text-sm text-failure">{files.error}</p>
  }
  return (
    <OrderForm
      key={`${order.id}:${order.status}:${order.totalCents}:${order.promisedOn ?? ""}`}
      orderId={order.id}
      customers={[]}
      products={[]}
      customer={{ id: order.customerId, name: order.customerName }}
      lines={order.lines.map((line) => ({
        key: `linha-${line.id}`,
        id: line.id,
        productId: String(line.productId),
        quantity: String(line.quantity),
        price: centsToReaisInput(line.unitPriceCents),
        locked: line.sentToQueue || line.takenFromShelf || line.canceled,
        fromShelf: line.takenFromShelf,
        productName: line.productName,
        statusLabel: line.canceled
          ? "Cancelada"
          : line.productionStatus
            ? productionLabel[line.productionStatus]
            : undefined,
      }))}
      filesByProduct={files.links}
      discountKind={order.discountKind}
      discountValue={discountToInput(order.discountKind, order.reaisCents, order.basisPoints)}
      promisedOn={order.promisedOn ?? ""}
      confirmable={order.status === "draft"}
      receivedCents={order.receivedCents}
      sealed={order.status === "delivered" || order.status === "canceled"}
      embedded
      dockActions
    />
  )
}

async function renderResults(raw: RouteSearch) {
  const params = raw as OrderListParams
  const state = parseOrderList(params)
  const read = await readOrders()
  const byStatus = read.error ? [] : filterOrders(read.orders, state.status)
  const narrowed = narrowOrders(byStatus, state)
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
      { id: "numero", text: (order) => String(order.id), compare: (left, right) => left.id - right.id },
      { id: "cliente", text: (order) => order.customerName },
      { id: "total", text: (order) => String(order.totalCents), compare: (left, right) => left.totalCents - right.totalCents },
      {
        id: "confirmacao",
        text: (order) => order.confirmedAt ?? "",
        compare: (left, right) => (left.confirmedAt ?? "").localeCompare(right.confirmedAt ?? ""),
      },
      {
        id: "entrega",
        text: (order) => order.promisedOn ?? "",
        compare: (left, right) => (left.promisedOn ?? "").localeCompare(right.promisedOn ?? ""),
      },
    ],
  })
  const totalCents = narrowed.reduce((sum, order) => sum + order.totalCents, 0)
  const count = new Intl.NumberFormat("pt-BR")
  const view = { ...state, page, notice: undefined, creating: false }
  const newHref = orderListHref(view, { creating: true })

  function sortHref(column: OrderSortColumn): string {
    const direction = state.sort.column === column && state.sort.direction === "desc" ? "asc" : "desc"
    return orderListHref(view, { sort: { column, direction }, page: 1 })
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
              {read.orders.length === 0
                ? section.empty
                : "Nenhum pedido com esses filtros. Limpe a busca ou escolha outra situação."}
            </p>
            {read.orders.length === 0 ? (
              <Link href={newHref} className="btn-primary mt-4 inline-flex h-11 items-center px-4 text-sm">
                Novo pedido
              </Link>
            ) : null}
          </Card>
        ) : (
          <>
            <dl className="mb-4 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2">
              <div className="flex items-baseline gap-2">
                <dt className="text-[13px] text-muted">Pedidos</dt>
                <dd className="font-mono text-[13px] tabular-nums text-ink">{count.format(listed.total)}</dd>
              </div>
              <div className="flex items-baseline gap-3">
                <dt className="text-[13px] text-muted">Total</dt>
                <dd className="font-mono text-2xl tabular-nums text-ink">{formatCents(totalCents)}</dd>
              </div>
            </dl>
            <Card className="mt-4 !p-0">
              <table className="w-full min-w-[40rem] border-separate border-spacing-0 text-left text-[13px]">
                <caption className="sr-only">Pedidos da loja</caption>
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
                      Situação
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {listed.rows.map((order) => (
                    <tr key={order.id} className="hover:bg-canvas">
                      <td className="relative h-10 border-b border-line px-6 font-mono tabular-nums text-ink">
                        <span>{order.id}</span>
                        <Link href={orderListHref(view, { editing: String(order.id) })} scroll={false} aria-label={`Abrir pedido ${order.id}`} className="absolute inset-0" />
                      </td>
                      <td className="relative h-10 border-b border-line px-6 text-ink">
                        <span>{order.customerName}</span>
                        <Link href={orderListHref(view, { editing: String(order.id) })} scroll={false} tabIndex={-1} aria-hidden="true" className="absolute inset-0" />
                      </td>
                      <td className="relative h-10 border-b border-line px-6 text-end font-mono tabular-nums text-ink">
                        <span>{formatCents(order.totalCents)}</span>
                        <Link href={orderListHref(view, { editing: String(order.id) })} scroll={false} tabIndex={-1} aria-hidden="true" className="absolute inset-0" />
                      </td>
                      <td className="relative h-10 border-b border-line px-6 text-ink">
                        <span>{order.confirmedAt ? formatConfirmedAt(order.confirmedAt) : "—"}</span>
                        <Link href={orderListHref(view, { editing: String(order.id) })} scroll={false} tabIndex={-1} aria-hidden="true" className="absolute inset-0" />
                      </td>
                      <td className="relative h-10 border-b border-line px-6 font-mono tabular-nums text-ink">
                        <span>{formatPromisedOn(order.promisedOn)}</span>
                        <Link href={orderListHref(view, { editing: String(order.id) })} scroll={false} tabIndex={-1} aria-hidden="true" className="absolute inset-0" />
                      </td>
                      <td className="relative h-10 border-b border-line px-6">
                        <OrderStatusChip status={order.status} />
                        <Link href={orderListHref(view, { editing: String(order.id) })} scroll={false} tabIndex={-1} aria-hidden="true" className="absolute inset-0" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
            <ListPagination
              page={page}
              total={listed.total}
              previousHref={page > 1 ? orderListHref(view, { page: page - 1 }) : null}
              nextHref={page * LIST_PAGE_SIZE < listed.total ? orderListHref(view, { page: page + 1 }) : null}
            />
          </>
        )}
    </>
  )
}
