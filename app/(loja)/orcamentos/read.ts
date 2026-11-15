import { priceOrder } from "@/supabase/functions/_shared/domain"
import { createClient } from "@/lib/supabase/server"

export type QuoteLineView = {
  id: number
  productId: number
  productName: string
  quantity: number
  unitPriceCents: number
}

export type QuoteView = {
  id: number
  status: "waiting" | "accepted" | "rejected"
  customerId: string
  customerName: string
  lines: QuoteLineView[]
  discountKind: "reais" | "percent"
  reaisCents: number | null
  basisPoints: number | null
  linesCents: number
  discountCents: number
  totalCents: number
  orderId: number | null
}

export type QuoteListItem = {
  id: number
  customerName: string
  status: QuoteView["status"]
  totalCents: number
  orderId: number | null
}

const readError = "Não foi possível abrir o orçamento. Atualize a página."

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

function quoteStatus(status: string): QuoteView["status"] | null {
  if (status === "waiting" || status === "accepted" || status === "rejected") return status
  return null
}

type QuoteRow = {
  id: number | string
  status: string
  customer_id: number | string
  discount_kind: string
  discount_cents: number | string | null
  discount_bps: number | string | null
  customers: unknown
}

type LineRow = {
  id: number | string
  quote_id: number | string
  product_id: number | string
  quantity: number | string
  unit_price_cents: number | string
  position: number
  products: unknown
}

function toQuote(row: QuoteRow, lines: LineRow[], orderId: number | null): QuoteView | null {
  const id = asInt(row.id)
  const customerId = asInt(row.customer_id)
  const status = quoteStatus(row.status)
  if (id == null || customerId == null || status == null) return null
  const discountKind = row.discount_kind === "percent" ? "percent" : "reais"
  const reaisCents = discountKind === "reais" ? asInt(row.discount_cents) : null
  const basisPoints = discountKind === "percent" ? asInt(row.discount_bps) : null
  const viewLines = lines.map((line) => ({
    id: Number(line.id),
    productId: Number(line.product_id),
    productName: embeddedName(line.products, "Peça"),
    quantity: Number(line.quantity),
    unitPriceCents: Number(line.unit_price_cents),
  }))
  const priced = priceOrder({
    lines: viewLines,
    reaisCents,
    basisPoints,
  })
  if (!priced.ok) return null

  return {
    id,
    status,
    customerId: String(customerId),
    customerName: embeddedName(row.customers, "Cliente"),
    lines: viewLines,
    discountKind,
    reaisCents,
    basisPoints,
    linesCents: priced.linesCents,
    discountCents: priced.discountCents,
    totalCents: priced.totalCents,
    orderId,
  }
}

async function loadLines(quoteIds: number[]): Promise<{ lines: LineRow[]; error: boolean }> {
  if (quoteIds.length === 0) return { lines: [], error: false }
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("quote_items")
    .select("id, quote_id, product_id, quantity, unit_price_cents, position, products(name)")
    .in("quote_id", quoteIds)
    .order("position", { ascending: true })

  if (error) return { lines: [], error: true }
  return { lines: (data ?? []) as LineRow[], error: false }
}

async function loadOrders(quoteIds: number[]): Promise<{ orders: Map<number, number>; error: boolean }> {
  const orders = new Map<number, number>()
  if (quoteIds.length === 0) return { orders, error: false }
  const supabase = await createClient()
  const { data, error } = await supabase.from("orders").select("id, quote_id").in("quote_id", quoteIds)
  if (error) return { orders, error: true }
  for (const row of data ?? []) {
    const quoteId = asInt(row.quote_id)
    const orderId = asInt(row.id)
    if (quoteId != null && orderId != null) orders.set(quoteId, orderId)
  }
  return { orders, error: false }
}

export async function readQuotes(): Promise<{ quotes: QuoteListItem[]; error: string | null }> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("quotes")
    .select("id, status, customer_id, discount_kind, discount_cents, discount_bps, customers(name)")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })

  if (error) return { quotes: [], error: readError }

  const rows = (data ?? []) as QuoteRow[]
  const ids = rows.flatMap((row) => {
    const id = asInt(row.id)
    return id == null ? [] : [id]
  })
  const [loaded, orders] = await Promise.all([loadLines(ids), loadOrders(ids)])
  if (loaded.error || orders.error) return { quotes: [], error: readError }

  const byQuote = new Map<number, LineRow[]>()
  for (const line of loaded.lines) {
    const quoteId = Number(line.quote_id)
    const group = byQuote.get(quoteId) ?? []
    group.push(line)
    byQuote.set(quoteId, group)
  }

  const quotes: QuoteListItem[] = []
  for (const row of rows) {
    const id = asInt(row.id)
    const quote = toQuote(row, id == null ? [] : byQuote.get(id) ?? [], id == null ? null : orders.orders.get(id) ?? null)
    if (!quote) continue
    quotes.push({
      id: quote.id,
      customerName: quote.customerName,
      status: quote.status,
      totalCents: quote.totalCents,
      orderId: quote.orderId,
    })
  }
  return { quotes, error: null }
}

export async function readQuote(id: string): Promise<{ quote: QuoteView | null; error: string | null }> {
  if (!/^[1-9]\d*$/.test(id)) return { quote: null, error: null }
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("quotes")
    .select("id, status, customer_id, discount_kind, discount_cents, discount_bps, customers(name)")
    .eq("id", Number(id))
    .maybeSingle()

  if (error) return { quote: null, error: readError }
  if (!data) return { quote: null, error: null }

  const [loaded, orders] = await Promise.all([loadLines([Number(id)]), loadOrders([Number(id)])])
  if (loaded.error || orders.error) return { quote: null, error: readError }
  return {
    quote: toQuote(data as QuoteRow, loaded.lines, orders.orders.get(Number(id)) ?? null),
    error: null,
  }
}
