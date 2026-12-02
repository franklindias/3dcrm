import { readCatalog } from "@/app/(loja)/produtos/read"
import { parseReaisToCents } from "@/lib/money"
import {
  businessDays,
  workloadPrintMinutes,
  keptOrderLine,
  lastSale,
  orderBalanceCents,
  priceOrder,
  productsForNewSale,
  receivedCents,
  type PaymentMethod,
  type SaleRecord,
} from "@/supabase/functions/_shared/domain"
import { createClient } from "@/lib/supabase/server"

export type OrderProduct = {
  id: number
  name: string
  baseCents: number | null
  printMinutes: number
  staleCost: string | null
}

export type OrderItemView = {
  id: number
  productId: number
  productName: string
  quantity: number
  unitPriceCents: number
  note: string
  sentToQueue: boolean
  takenFromShelf: boolean
  availability: "for_sale" | "made_to_order"
  shelfQuantity: number
  productionStatus: "waiting" | "printing" | "handling" | "ready" | null
  canceled: boolean
}

export type PaymentView = {
  id: number
  method: PaymentMethod
  amountCents: number
}

export type OrderView = {
  id: number
  status: "draft" | "confirmed" | "ready" | "canceled" | "delivered"
  customerId: string
  customerName: string
  lines: OrderItemView[]
  discountKind: "reais" | "percent"
  reaisCents: number | null
  basisPoints: number | null
  linesCents: number
  discountCents: number
  totalCents: number
  confirmedAt: string | null
  promisedOn: string | null
  note: string
  payments: PaymentView[]
  receivedCents: number
  balanceCents: number
}

export type OrderListItem = {
  id: number
  customerName: string
  productLabel: string
  status: OrderView["status"]
  totalCents: number
  confirmedAt: string | null
  promisedOn: string | null
}

function productLabel(lines: OrderView["lines"]): string {
  const active = lines.filter((line) => !line.canceled)
  const source = active.length > 0 ? active : lines
  const names: string[] = []
  for (const line of source) {
    const name = line.productName.trim()
    if (!name || names.includes(name)) continue
    names.push(name)
  }
  if (names.length === 0) return "Sem produto"
  return names.join(", ")
}

const readError = "Não foi possível abrir o pedido. Atualize a página."

function asInt(value: number | string | null | undefined): number | null {
  if (value == null || value === "") return null
  const parsed = typeof value === "number" ? value : Number(value)
  if (!Number.isSafeInteger(parsed)) return null
  return parsed
}

function embeddedName(value: unknown): string {
  const row = Array.isArray(value) ? value[0] : value
  if (!row || typeof row !== "object" || !("name" in row)) return "Cliente"
  const name = (row as { name?: unknown }).name
  return typeof name === "string" && name.trim() ? name : "Cliente"
}

function saleStatus(status: string): SaleRecord["status"] {
  if (
    status === "confirmed"
    || status === "canceled"
    || status === "draft"
    || status === "ready"
    || status === "delivered"
  ) return status
  return "draft"
}

function confirmedOn(value: string | null): string | null {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return date.toISOString()
}

export function formatConfirmedAt(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(iso))
}

export function formatPromisedOn(value: string | null): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? "")
  if (!match) return "—"
  return `${match[3]}/${match[2]}/${match[1]}`
}

function dateOnly(value: string | null | undefined): string | null {
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(value ?? "")
  return match ? match[1] : null
}

export async function readDeliveryLead(): Promise<{
  minimumDays: number
  hoursPerDay: number
  businessDays: number[]
}> {
  const fallback = { minimumDays: 1, hoursPerDay: 8, businessDays: [1, 2, 3, 4, 5] }
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("shop_settings")
    .select("delivery_minimum_days, print_hours_per_day, business_days")
    .maybeSingle()
  if (error || !data) return fallback
  const minimumDays = asInt(data.delivery_minimum_days)
  const hoursPerDay = asInt(data.print_hours_per_day)
  const rawDays = Array.isArray(data.business_days) ? data.business_days.map((day) => Number(day)) : []
  const openDays = businessDays(rawDays)
  if (minimumDays == null || minimumDays < 0 || minimumDays > 60) return fallback
  if (hoursPerDay == null || hoursPerDay < 1 || hoursPerDay > 24) return fallback
  if (!openDays.ok) return fallback
  return { minimumDays, hoursPerDay, businessDays: openDays.days }
}

export async function readOpenPrintMinutes(exceptOrderId: number | null): Promise<number> {
  const supabase = await createClient()
  const [orders, replenishments] = await Promise.all([
    supabase
      .from("order_items")
      .select("order_id, quantity, canceled, taken_from_shelf, production_status, products(print_minutes), orders!inner(status)")
      .in("orders.status", ["confirmed", "ready"]),
    supabase
      .from("replenishments")
      .select("quantity, production_status, products(print_minutes)")
      .in("production_status", ["waiting", "printing"]),
  ])

  const lines: {
    orderId: number | null
    canceled: boolean
    takenFromShelf: boolean
    productionStatus: "waiting" | "printing" | "handling" | "ready" | null
    printMinutes: number
  }[] = []

  if (!orders.error) {
    for (const row of orders.data ?? []) {
      const orderId = asInt(row.order_id)
      const quantity = asInt(row.quantity)
      if (orderId == null || quantity == null || quantity <= 0) continue
      const minutes = embeddedPrintMinutes(row.products)
      lines.push({
        orderId,
        canceled: row.canceled === true,
        takenFromShelf: row.taken_from_shelf === true,
        productionStatus: productionStatus(row.production_status),
        printMinutes: minutes * quantity,
      })
    }
  }

  if (!replenishments.error) {
    for (const row of replenishments.data ?? []) {
      const quantity = asInt(row.quantity)
      if (quantity == null || quantity <= 0) continue
      lines.push({
        orderId: null,
        canceled: false,
        takenFromShelf: false,
        productionStatus: productionStatus(row.production_status),
        printMinutes: embeddedPrintMinutes(row.products) * quantity,
      })
    }
  }

  return workloadPrintMinutes({ lines, exceptOrderId, orderMinutes: 0 })
}

function productionStatus(value: unknown): "waiting" | "printing" | "handling" | "ready" | null {
  if (value === "waiting" || value === "printing" || value === "handling" || value === "ready") return value
  return null
}

function embeddedPrintMinutes(products: unknown): number {
  const row = Array.isArray(products) ? products[0] : products
  if (!row || typeof row !== "object" || !("print_minutes" in row)) return 0
  return Math.max(0, asInt((row as { print_minutes: number | string | null }).print_minutes) ?? 0)
}

export async function readOrderProducts(): Promise<{ products: OrderProduct[]; error: string | null }> {
  const [forSale, madeToOrder] = await Promise.all([
    readCatalog("for_sale"),
    readCatalog("made_to_order"),
  ])
  if (forSale.error || madeToOrder.error) {
    return { products: [], error: "Não foi possível carregar os produtos. Recarregue a página." }
  }

  const products = productsForNewSale(
    [...forSale.items, ...madeToOrder.items].map((item) => ({
      id: item.id,
      name: item.name,
      baseCents: item.base ? parseReaisToCents(item.base) : null,
      printMinutes: item.printMinutes,
      staleCost: item.staleCost,
      archived: item.archived,
    })),
  )
    .map(({ archived: _archived, ...item }) => item)
    .sort((left, right) => left.name.localeCompare(right.name, "pt-BR") || left.id - right.id)

  return { products, error: null }
}

type OrderRow = {
  id: number | string
  status: string
  confirmed_at: string | null
  customer_id: number | string
  discount_kind: string
  discount_cents: number | string | null
  discount_bps: number | string | null
  promised_on: string | null
  note: string | null
  customers: unknown
}

type LineRow = {
  id: number | string
  order_id: number | string
  product_id: number | string
  quantity: number | string
  unit_price_cents: number | string
  note: string | null
  sent_to_queue: boolean
  taken_from_shelf: boolean
  production_status: "waiting" | "printing" | "ready" | null
  canceled: boolean
  position: number
  product_name: string | null
  products: unknown
}

function productFacts(value: unknown): {
  name: string
  availability: "for_sale" | "made_to_order"
  shelfQuantity: number
} {
  const row = Array.isArray(value) ? value[0] : value
  if (!row || typeof row !== "object") {
    return { name: "Produto", availability: "for_sale", shelfQuantity: 0 }
  }
  const record = row as { name?: unknown; availability?: unknown; shelf_stock?: unknown }
  const name = typeof record.name === "string" && record.name.trim() ? record.name : "Produto"
  const shelfValue = Array.isArray(record.shelf_stock) ? record.shelf_stock[0] : record.shelf_stock
  const rawQuantity = shelfValue && typeof shelfValue === "object" && "quantity" in shelfValue
    ? Number((shelfValue as { quantity?: unknown }).quantity)
    : 0
  return {
    name,
    availability: record.availability === "made_to_order" ? "made_to_order" : "for_sale",
    shelfQuantity: Number.isSafeInteger(rawQuantity) && rawQuantity > 0 ? rawQuantity : 0,
  }
}

function toOrder(row: OrderRow, lines: LineRow[]): OrderView | null {
  const id = asInt(row.id)
  const customerId = asInt(row.customer_id)
  if (id == null || customerId == null) return null
  const discountKind = row.discount_kind === "percent" ? "percent" : "reais"
  const reaisCents = discountKind === "reais" ? asInt(row.discount_cents) : null
  const basisPoints = discountKind === "percent" ? asInt(row.discount_bps) : null
  const viewLines = lines.map((line) => {
    const facts = productFacts(line.products)
    const unitPriceCents = Number(line.unit_price_cents)
    const storedName = typeof line.product_name === "string" && line.product_name.trim()
      ? line.product_name
      : facts.name
    const kept = keptOrderLine(
      { productName: storedName, unitPriceCents },
      { name: facts.name, unitPriceCents, archived: false },
    )
    return {
      id: Number(line.id),
      productId: Number(line.product_id),
      productName: kept.productName,
      quantity: Number(line.quantity),
      unitPriceCents: kept.unitPriceCents,
      note: typeof line.note === "string" ? line.note : "",
      sentToQueue: line.sent_to_queue,
      takenFromShelf: line.taken_from_shelf,
      availability: facts.availability,
      shelfQuantity: facts.shelfQuantity,
      productionStatus: line.production_status ?? null,
      canceled: line.canceled,
    }
  })
  const priced = priceOrder({
    lines: viewLines,
    reaisCents,
    basisPoints,
  })
  if (!priced.ok) return null

  return {
    id,
    status: saleStatus(row.status),
    customerId: String(customerId),
    customerName: embeddedName(row.customers),
    lines: viewLines,
    discountKind,
    reaisCents,
    basisPoints,
    linesCents: priced.linesCents,
    discountCents: priced.discountCents,
    totalCents: priced.totalCents,
    confirmedAt: confirmedOn(row.confirmed_at),
    promisedOn: dateOnly(row.promised_on),
    note: typeof row.note === "string" ? row.note : "",
    payments: [],
    receivedCents: 0,
    balanceCents: priced.totalCents,
  }
}

async function loadLines(orderIds: number[]): Promise<{ lines: LineRow[]; error: boolean }> {
  if (orderIds.length === 0) return { lines: [], error: false }
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("order_items")
    .select("id, order_id, product_id, quantity, unit_price_cents, note, sent_to_queue, taken_from_shelf, production_status, canceled, position, product_name, products(name, availability, shelf_stock(quantity))")
    .in("order_id", orderIds)
    .order("position", { ascending: true })

  if (error) return { lines: [], error: true }
  return { lines: (data ?? []) as LineRow[], error: false }
}

export async function readOrders(): Promise<{ orders: OrderListItem[]; error: string | null }> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("orders")
    .select("id, status, confirmed_at, promised_on, note, customer_id, discount_kind, discount_cents, discount_bps, customers(name)")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })

  if (error) return { orders: [], error: readError }

  const rows = (data ?? []) as OrderRow[]
  const ids = rows.flatMap((row) => {
    const id = asInt(row.id)
    return id == null ? [] : [id]
  })
  const loaded = await loadLines(ids)
  if (loaded.error) return { orders: [], error: readError }

  const byOrder = new Map<number, LineRow[]>()
  for (const line of loaded.lines) {
    const orderId = Number(line.order_id)
    const group = byOrder.get(orderId) ?? []
    group.push(line)
    byOrder.set(orderId, group)
  }

  const orders: OrderListItem[] = []
  for (const row of rows) {
    const order = toOrder(row, byOrder.get(Number(row.id)) ?? [])
    if (!order) continue
    orders.push({
      id: order.id,
      customerName: order.customerName,
      productLabel: productLabel(order.lines),
      status: order.status,
      totalCents: order.totalCents,
      confirmedAt: order.confirmedAt,
      promisedOn: order.promisedOn,
    })
  }
  return { orders, error: null }
}

type PaymentRow = {
  id: number | string
  method: string
  amount_cents: number | string
}

function paymentMethod(value: string): PaymentMethod | null {
  if (value === "pix" || value === "cash" || value === "card") return value
  return null
}

async function loadPayments(orderId: number): Promise<{ payments: PaymentView[]; error: boolean }> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("payments")
    .select("id, method, amount_cents")
    .eq("order_id", orderId)
    .order("id", { ascending: true })

  if (error) return { payments: [], error: true }
  const payments: PaymentView[] = []
  for (const row of (data ?? []) as PaymentRow[]) {
    const id = asInt(row.id)
    const amountCents = asInt(row.amount_cents)
    const method = paymentMethod(row.method)
    if (id == null || amountCents == null || method == null) return { payments: [], error: true }
    payments.push({ id, method, amountCents })
  }
  return { payments, error: false }
}

export async function readOrder(id: string): Promise<{ order: OrderView | null; error: string | null }> {
  if (!/^[1-9]\d*$/.test(id)) return { order: null, error: null }
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("orders")
    .select("id, status, confirmed_at, promised_on, note, customer_id, discount_kind, discount_cents, discount_bps, customers(name)")
    .eq("id", Number(id))
    .maybeSingle()

  if (error) return { order: null, error: readError }
  if (!data) return { order: null, error: null }

  const loaded = await loadLines([Number(id)])
  if (loaded.error) return { order: null, error: readError }
  const order = toOrder(data as OrderRow, loaded.lines)
  if (!order) return { order: null, error: null }

  const payments = await loadPayments(order.id)
  if (payments.error) return { order: null, error: readError }
  const received = receivedCents(payments.payments)
  return {
    order: {
      ...order,
      payments: payments.payments,
      receivedCents: received,
      balanceCents: orderBalanceCents({ totalCents: order.totalCents, payments: payments.payments }),
    },
    error: null,
  }
}

export async function readLastSale(
  customerId: string,
): Promise<{ sale: { id: string; confirmedOn: string } | null; error: string | null }> {
  if (!/^[1-9]\d*$/.test(customerId)) return { sale: null, error: null }
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("orders")
    .select("id, status, confirmed_at")
    .eq("customer_id", Number(customerId))

  if (error) return { sale: null, error: "Não foi possível ler a última venda. Atualize a página." }

  const records: SaleRecord[] = (data ?? []).map((row) => ({
    id: String(row.id),
    status: saleStatus(String(row.status)),
    confirmedOn: confirmedOn(row.confirmed_at),
  }))
  return { sale: lastSale(records), error: null }
}
