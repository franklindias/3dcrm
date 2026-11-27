import { priceOrder, receivedCents, type ProductionStatus } from "@/supabase/functions/_shared/domain"
import { createClient } from "@/lib/supabase/server"

export type FlowPiece = {
  name: string
  quantity: number
}

export type FlowQuote = {
  id: number
  customerName: string
  totalCents: number
  pieces: FlowPiece[]
}

export type FlowOrderLine = {
  name: string
  quantity: number
  canceled: boolean
  takenFromShelf: boolean
  productionStatus: ProductionStatus | null
}

export type FlowPrinter = {
  id: number
  name: string
}

export type FlowOrder = {
  id: number
  status: "confirmed" | "ready" | "delivered"
  customerName: string
  totalCents: number
  paidCents: number
  promisedOn: string | null
  lines: FlowOrderLine[]
}

const readError = "Não foi possível abrir o fluxo. Atualize a página."

function asInt(value: number | string | null | undefined): number | null {
  if (value == null || value === "") return null
  const parsed = typeof value === "number" ? value : Number(value)
  if (!Number.isSafeInteger(parsed)) return null
  return parsed
}

function embeddedName(value: unknown, fallback: string): string {
  const row = Array.isArray(value) ? value[0] : value
  if (!row || typeof row !== "object" || !("name" in row)) return fallback
  const name = (row as { name?: unknown }).name
  return typeof name === "string" && name.trim() ? name : fallback
}

function dateOnly(value: string | null | undefined): string | null {
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(value ?? "")
  return match ? match[1] : null
}

function piece(name: unknown, quantity: unknown): FlowPiece | null {
  const count = asInt(typeof quantity === "number" || typeof quantity === "string" ? quantity : null)
  if (count == null || count <= 0) return null
  const label = typeof name === "string" && name.trim() ? name.trim() : "Peça"
  return { name: label, quantity: count }
}

type QuoteRow = {
  id: number | string
  discount_kind: string
  discount_cents: number | string | null
  discount_bps: number | string | null
  customers: unknown
  quote_items: {
    position: number
    quantity: number | string
    unit_price_cents: number | string
    products: unknown
  }[] | null
}

type OrderRow = {
  id: number | string
  status: string
  promised_on: string | null
  discount_kind: string
  discount_cents: number | string | null
  discount_bps: number | string | null
  customers: unknown
  order_items: {
    position: number
    quantity: number | string
    unit_price_cents: number | string
    taken_from_shelf: boolean
    production_status: ProductionStatus | null
    canceled: boolean
    product_name: string | null
    products: unknown
  }[] | null
}

function quoteFrom(row: QuoteRow): FlowQuote | null {
  const id = asInt(row.id)
  if (id == null) return null
  const items = [...(row.quote_items ?? [])].sort((left, right) => left.position - right.position)
  const lines = items.flatMap((item) => {
    const unitPriceCents = asInt(item.unit_price_cents)
    const part = piece(embeddedName(item.products, "Peça"), item.quantity)
    if (unitPriceCents == null || part == null) return []
    return [{ ...part, unitPriceCents }]
  })
  const discountKind = row.discount_kind === "percent" ? "percent" : "reais"
  const priced = priceOrder({
    lines,
    reaisCents: discountKind === "reais" ? asInt(row.discount_cents) ?? 0 : null,
    basisPoints: discountKind === "percent" ? asInt(row.discount_bps) ?? 0 : null,
  })
  if (!priced.ok) return null
  return {
    id,
    customerName: embeddedName(row.customers, "Cliente"),
    totalCents: priced.totalCents,
    pieces: lines.map(({ name, quantity }) => ({ name, quantity })),
  }
}

function orderStatus(status: string): FlowOrder["status"] | null {
  if (status === "confirmed" || status === "ready" || status === "delivered") return status
  return null
}

function orderFrom(row: OrderRow): FlowOrder | null {
  const id = asInt(row.id)
  const status = orderStatus(row.status)
  if (id == null || status == null) return null
  const items = [...(row.order_items ?? [])].sort((left, right) => left.position - right.position)
  const lines = items.flatMap((item) => {
    const unitPriceCents = asInt(item.unit_price_cents)
    const stored = typeof item.product_name === "string" && item.product_name.trim()
      ? item.product_name.trim()
      : embeddedName(item.products, "Peça")
    const part = piece(stored, item.quantity)
    if (unitPriceCents == null || part == null) return []
    return [{
      ...part,
      unitPriceCents,
      canceled: item.canceled,
      takenFromShelf: item.taken_from_shelf,
      productionStatus: item.production_status ?? null,
    }]
  })
  const discountKind = row.discount_kind === "percent" ? "percent" : "reais"
  const priced = priceOrder({
    lines: lines.filter((line) => !line.canceled),
    reaisCents: discountKind === "reais" ? asInt(row.discount_cents) ?? 0 : null,
    basisPoints: discountKind === "percent" ? asInt(row.discount_bps) ?? 0 : null,
  })
  if (!priced.ok) return null
  return {
    id,
    status,
    customerName: embeddedName(row.customers, "Cliente"),
    totalCents: priced.totalCents,
    paidCents: 0,
    promisedOn: dateOnly(row.promised_on),
    lines: lines.map(({ name, quantity, canceled, takenFromShelf, productionStatus }) => ({
      name,
      quantity,
      canceled,
      takenFromShelf,
      productionStatus,
    })),
  }
}

export async function readFlow(): Promise<{ quotes: FlowQuote[]; orders: FlowOrder[]; error: string | null }> {
  const supabase = await createClient()
  const [quotesResult, ordersResult] = await Promise.all([
    supabase
      .from("quotes")
      .select("id, discount_kind, discount_cents, discount_bps, customers(name), quote_items(quantity, unit_price_cents, position, products(name))")
      .eq("status", "waiting")
      .order("id", { ascending: false }),
    supabase
      .from("orders")
      .select("id, status, promised_on, discount_kind, discount_cents, discount_bps, customers(name), order_items(quantity, unit_price_cents, taken_from_shelf, production_status, canceled, position, product_name, products(name))")
      .in("status", ["confirmed", "ready", "delivered"])
      .order("id", { ascending: false }),
  ])

  if (quotesResult.error || ordersResult.error) return { quotes: [], orders: [], error: readError }

  const quotes = ((quotesResult.data ?? []) as QuoteRow[]).flatMap((row) => {
    const quote = quoteFrom(row)
    return quote ? [quote] : []
  })
  const orders = ((ordersResult.data ?? []) as OrderRow[]).flatMap((row) => {
    const order = orderFrom(row)
    return order ? [order] : []
  })

  const orderIds = orders.map((order) => order.id)
  const paymentsResult = orderIds.length === 0
    ? { data: [] as { order_id: number | string; amount_cents: number | string }[], error: null }
    : await supabase.from("payments").select("order_id, amount_cents").in("order_id", orderIds)
  if (paymentsResult.error) return { quotes: [], orders: [], error: readError }

  const paymentsByOrder = new Map<number, { amountCents: number }[]>()
  for (const payment of paymentsResult.data ?? []) {
    const orderId = asInt(payment.order_id)
    const amountCents = asInt(payment.amount_cents)
    if (orderId == null || amountCents == null) continue
    const list = paymentsByOrder.get(orderId) ?? []
    list.push({ amountCents })
    paymentsByOrder.set(orderId, list)
  }

  for (const order of orders) {
    order.paidCents = receivedCents(paymentsByOrder.get(order.id) ?? [])
  }

  return { quotes, orders, error: null }
}

export async function readFlowPrinters(): Promise<FlowPrinter[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("printers")
    .select("id, name")
    .order("name", { ascending: true })
  if (error || !data) return []
  return data.flatMap((row) => {
    const id = asInt(row.id)
    const name = typeof row.name === "string" && row.name.trim() ? row.name.trim() : null
    if (id == null || name == null) return []
    return [{ id, name }]
  })
}
