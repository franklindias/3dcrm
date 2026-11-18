import type { OrderDetailPart } from "@/app/(loja)/pedidos/detail-query"
import type { OrderListItem } from "@/app/(loja)/pedidos/read"

export type OrderStatusFilter = "draft" | "confirmed" | "ready" | "delivered" | "canceled"
export type OrderPeriod = "todos" | "7" | "mes"
export type OrderSortColumn = "numero" | "cliente" | "total" | "confirmacao" | "entrega"

export type OrderListParams = {
  aviso?: string
  estado?: string
  novo?: string
  pedido?: string
  parte?: string
  pagar?: string
  q?: string
  pagina?: string
  periodo?: string
  ordem?: string
  direcao?: string
}

export type OrderListState = {
  status: OrderStatusFilter | null
  notice?: string
  creating: boolean
  editing: string | null
  part: OrderDetailPart
  paying: boolean
  search: string
  page: number
  period: OrderPeriod
  sort: { column: OrderSortColumn; direction: "asc" | "desc" }
}

const statusFilters: Record<string, OrderStatusFilter> = {
  rascunho: "draft",
  confirmado: "confirmed",
  pronto: "ready",
  entregue: "delivered",
  cancelado: "canceled",
}

const sortColumns: Record<string, OrderSortColumn> = {
  numero: "numero",
  cliente: "cliente",
  total: "total",
  confirmacao: "confirmacao",
  entrega: "entrega",
}

function pageNumber(raw: string | undefined): number {
  if (!raw || !/^[1-9]\d*$/.test(raw)) return 1
  const page = Number(raw)
  return Number.isSafeInteger(page) ? page : 1
}

const detailParts: Record<string, OrderDetailPart> = {
  itens: "itens",
  pagamento: "pagamento",
  producao: "producao",
  arquivos: "arquivos",
}

export function parseOrderList(params: OrderListParams): OrderListState {
  const period: OrderPeriod = params.periodo === "7" || params.periodo === "mes" ? params.periodo : "todos"
  const column = sortColumns[params.ordem ?? ""] ?? "numero"
  const editing = params.pedido && /^[1-9]\d*$/.test(params.pedido) ? params.pedido : null
  return {
    status: statusFilters[params.estado ?? ""] ?? null,
    notice: params.aviso,
    creating: params.novo === "1",
    editing,
    part: editing ? (detailParts[params.parte ?? ""] ?? "itens") : "itens",
    paying: Boolean(editing && params.pagar === "1"),
    search: params.q?.trim() ?? "",
    page: pageNumber(params.pagina),
    period,
    sort: { column, direction: params.direcao === "asc" ? "asc" : "desc" },
  }
}

export function orderListHref(current: OrderListState, patch: Partial<OrderListState> = {}): string {
  const next = { ...current, ...patch, sort: patch.sort ?? current.sort }
  const params = new URLSearchParams()
  if (next.status === "draft") params.set("estado", "rascunho")
  else if (next.status === "confirmed") params.set("estado", "confirmado")
  else if (next.status === "ready") params.set("estado", "pronto")
  else if (next.status === "delivered") params.set("estado", "entregue")
  else if (next.status === "canceled") params.set("estado", "cancelado")
  if (next.search) params.set("q", next.search)
  if (next.period === "7" || next.period === "mes") params.set("periodo", next.period)
  if (next.sort.column !== "numero") params.set("ordem", next.sort.column)
  if (next.sort.direction === "asc") params.set("direcao", "asc")
  if (next.page > 1) params.set("pagina", String(next.page))
  if (next.creating) params.set("novo", "1")
  else if (next.editing) {
    params.set("pedido", next.editing)
    if (next.part !== "itens") params.set("parte", next.part)
    if (next.paying) params.set("pagar", "1")
  }
  if (next.notice) params.set("aviso", next.notice)
  const query = params.toString()
  return query ? `/pedidos?${query}` : "/pedidos"
}

function saoPauloDate(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(date)
}

export function orderInPeriod(confirmedAt: string | null, period: OrderPeriod, now = new Date()): boolean {
  if (period === "todos") return true
  if (!confirmedAt) return false
  const confirmed = new Date(confirmedAt)
  if (Number.isNaN(confirmed.getTime())) return false
  if (period === "7") return now.getTime() - confirmed.getTime() <= 7 * 24 * 60 * 60 * 1000
  return saoPauloDate(confirmed).slice(0, 7) === saoPauloDate(now).slice(0, 7)
}

export function filterOrders(orders: OrderListItem[], status: OrderStatusFilter | null): OrderListItem[] {
  if (status == null) return orders
  return orders.filter((order) => order.status === status)
}

export function orderSegmentOptions(state: OrderListState) {
  const base = { ...state, page: 1, creating: false, editing: null, notice: undefined }
  return [
    { id: "todos", label: "Todos", href: orderListHref(base, { status: null }) },
    { id: "rascunho", label: "Rascunho", href: orderListHref(base, { status: "draft" }) },
    { id: "confirmado", label: "Confirmado", href: orderListHref(base, { status: "confirmed" }) },
    { id: "pronto", label: "Pronto", href: orderListHref(base, { status: "ready" }) },
    { id: "entregue", label: "Entregue", href: orderListHref(base, { status: "delivered" }) },
    { id: "cancelado", label: "Cancelado", href: orderListHref(base, { status: "canceled" }) },
  ] as const
}

export function activeOrderSegment(status: OrderStatusFilter | null): string {
  if (status === "draft") return "rascunho"
  if (status === "confirmed") return "confirmado"
  if (status === "ready") return "pronto"
  if (status === "delivered") return "entregue"
  if (status === "canceled") return "cancelado"
  return "todos"
}
