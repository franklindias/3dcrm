import { readProduction } from "@/app/(loja)/producao/read"
import { createClient } from "@/lib/supabase/server"
import {
  listSkus,
  noPaymentYet,
  panelFigures,
  panelWindow,
  priceOrder,
  receivedCents,
  shelvesBelowMinimum,
  shopCalendarDate,
  upcomingBirthdays,
  type PanelFigures,
  type PanelPeriod,
} from "@/supabase/functions/_shared/domain"

export type { PanelPeriod }

export type UnpaidProduction = {
  orderId: number
  customerName: string
  sentence: string
}

const readError = "Não foi possível abrir o painel. Atualize a página."

function asInt(value: number | string | null | undefined): number | null {
  if (value == null || value === "") return null
  const parsed = typeof value === "number" ? value : Number(value)
  if (!Number.isSafeInteger(parsed)) return null
  return parsed
}

function customerName(value: unknown): string {
  const row = Array.isArray(value) ? value[0] : value
  if (!row || typeof row !== "object" || !("name" in row)) return "Cliente"
  const name = (row as { name?: unknown }).name
  return typeof name === "string" && name.trim() ? name : "Cliente"
}

export async function readUnpaidProduction(): Promise<{
  orders: UnpaidProduction[]
  error: string | null
}> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("orders")
    .select("id, customers(name)")
    .in("status", ["confirmed", "ready"])
    .order("id", { ascending: true })

  if (error) return { orders: [], error: readError }

  const names = new Map<number, string>()
  for (const row of (data ?? []) as { id: number | string; customers: unknown }[]) {
    const id = asInt(row.id)
    if (id == null) return { orders: [], error: readError }
    names.set(id, customerName(row.customers))
  }
  const orderIds = [...names.keys()]
  if (orderIds.length === 0) return { orders: [], error: null }

  const [{ data: items, error: itemError }, { data: payments, error: paymentError }] = await Promise.all([
    supabase.from("order_items").select("order_id, sent_to_queue").in("order_id", orderIds),
    supabase.from("payments").select("order_id, amount_cents").in("order_id", orderIds),
  ])
  if (itemError || paymentError) return { orders: [], error: readError }

  const linesByOrder = new Map<number, { sentToQueue: boolean }[]>()
  for (const row of (items ?? []) as { order_id: number | string; sent_to_queue: boolean }[]) {
    const orderId = asInt(row.order_id)
    if (orderId == null || !names.has(orderId)) return { orders: [], error: readError }
    const lines = linesByOrder.get(orderId) ?? []
    lines.push({ sentToQueue: row.sent_to_queue })
    linesByOrder.set(orderId, lines)
  }

  const paymentsByOrder = new Map<number, { amountCents: number }[]>()
  for (const row of (payments ?? []) as { order_id: number | string; amount_cents: number | string }[]) {
    const orderId = asInt(row.order_id)
    const amountCents = asInt(row.amount_cents)
    if (orderId == null || amountCents == null || !names.has(orderId)) return { orders: [], error: readError }
    const list = paymentsByOrder.get(orderId) ?? []
    list.push({ amountCents })
    paymentsByOrder.set(orderId, list)
  }

  const orders: UnpaidProduction[] = []
  for (const orderId of orderIds) {
    const sentence = noPaymentYet({
      lines: linesByOrder.get(orderId) ?? [],
      payments: paymentsByOrder.get(orderId) ?? [],
    })
    if (!sentence) continue
    orders.push({
      orderId,
      customerName: names.get(orderId) ?? "Cliente",
      sentence,
    })
  }
  return { orders, error: null }
}

export function periodFromQuery(value: string | string[] | undefined): PanelPeriod {
  const raw = Array.isArray(value) ? value[0] : value
  if (raw === "7-dias") return "seven_days"
  if (raw === "mes") return "month"
  return "today"
}

export type PanelQueueItem = {
  key: string
  href: string
  title: string
  detail: string
  status: "waiting" | "printing" | "ready"
}

export type PanelBirthdayItem = {
  id: number
  name: string
  day: number
  month: number
}

export type PanelShortage = {
  key: string
  kind: "Insumo" | "Prateleira"
  name: string
  quantity: number
  minimum: number
}

export type PanelSnapshot = {
  figures: PanelFigures
  queue: PanelQueueItem[]
  birthdays: PanelBirthdayItem[]
  shortages: PanelShortage[]
  error: string | null
  queueError: string | null
}

const emptyFigures: PanelFigures = {
  soldCents: 0,
  receivedCents: 0,
  receivableCents: 0,
  spentCents: 0,
}

function calendarDay(iso: string | null): string | null {
  if (!iso) return null
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  const day = shopCalendarDate(date)
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null
}

function embeddedProduct(value: unknown): { name: string; archived: boolean } | null {
  const row = Array.isArray(value) ? value[0] : value
  if (!row || typeof row !== "object" || !("name" in row)) return null
  const name = (row as { name?: unknown }).name
  const archivedAt = (row as { archived_at?: unknown }).archived_at
  if (typeof name !== "string" || !name.trim()) return null
  return { name: name.trim(), archived: archivedAt != null }
}

export async function readPanel(period: PanelPeriod): Promise<PanelSnapshot> {
  const now = new Date()
  const window = panelWindow(period, now)
  const supabase = await createClient()
  const failed: PanelSnapshot = {
    figures: emptyFigures,
    queue: [],
    birthdays: [],
    shortages: [],
    error: readError,
    queueError: null,
  }

  const [ordersResult, paymentsResult, expensesResult, customersResult, skusResult, shelfResult, production] =
    await Promise.all([
      supabase.from("orders").select("id, status, confirmed_at, discount_kind, discount_cents, discount_bps"),
      supabase.from("payments").select("order_id, amount_cents, created_at"),
      supabase.from("expenses").select("amount_cents, category, occurred_on"),
      supabase.from("customers").select("id, name, birthday_day, birthday_month, archived_at").is("archived_at", null),
      supabase.from("skus").select("name, quantity, unit_cost_cents, minimum"),
      supabase.from("shelf_stock").select("product_id, quantity, minimum, products(name, archived_at)"),
      readProduction(),
    ])

  if (
    ordersResult.error
    || paymentsResult.error
    || expensesResult.error
    || customersResult.error
    || skusResult.error
    || shelfResult.error
  ) {
    return { ...failed, queueError: production.error }
  }

  const orderRows = (ordersResult.data ?? []) as {
    id: number | string
    status: string
    confirmed_at: string | null
    discount_kind: string
    discount_cents: number | string | null
    discount_bps: number | string | null
  }[]
  const orderIds = orderRows.flatMap((row) => {
    const id = asInt(row.id)
    return id == null ? [] : [id]
  })
  if (orderIds.length !== orderRows.length) return { ...failed, queueError: production.error }

  const { data: lineData, error: lineError } = orderIds.length === 0
    ? { data: [], error: null }
    : await supabase.from("order_items").select("order_id, quantity, unit_price_cents").in("order_id", orderIds)
  if (lineError) return { ...failed, queueError: production.error }

  const linesByOrder = new Map<number, { quantity: number; unitPriceCents: number }[]>()
  for (const row of (lineData ?? []) as {
    order_id: number | string
    quantity: number | string
    unit_price_cents: number | string
  }[]) {
    const orderId = asInt(row.order_id)
    const quantity = asInt(row.quantity)
    const unitPriceCents = asInt(row.unit_price_cents)
    if (orderId == null || quantity == null || unitPriceCents == null) {
      return { ...failed, queueError: production.error }
    }
    const lines = linesByOrder.get(orderId) ?? []
    lines.push({ quantity, unitPriceCents })
    linesByOrder.set(orderId, lines)
  }

  const paidByOrder = new Map<number, { amountCents: number }[]>()
  const payments: { on: string; amountCents: number }[] = []
  for (const row of (paymentsResult.data ?? []) as {
    order_id: number | string
    amount_cents: number | string
    created_at: string
  }[]) {
    const orderId = asInt(row.order_id)
    const amountCents = asInt(row.amount_cents)
    const on = calendarDay(row.created_at)
    if (orderId == null || amountCents == null || on == null) return { ...failed, queueError: production.error }
    payments.push({ on, amountCents })
    const list = paidByOrder.get(orderId) ?? []
    list.push({ amountCents })
    paidByOrder.set(orderId, list)
  }

  const orders: {
    status: string
    confirmedOn: string | null
    totalCents: number
    paidCents: number
  }[] = []
  for (const row of orderRows) {
    const id = asInt(row.id)
    if (id == null) return { ...failed, queueError: production.error }
    const confirmedOn = row.confirmed_at == null ? null : calendarDay(row.confirmed_at)
    if (row.confirmed_at != null && confirmedOn == null) return { ...failed, queueError: production.error }
    const inWindow = confirmedOn != null && confirmedOn >= window.start && confirmedOn <= window.end
    const counts = row.status !== "draft" && row.status !== "canceled" && inWindow
    let totalCents = 0
    if (counts) {
      const priced = priceOrder({
        lines: linesByOrder.get(id) ?? [],
        reaisCents: row.discount_kind === "reais" ? asInt(row.discount_cents) : null,
        basisPoints: row.discount_kind === "percent" ? asInt(row.discount_bps) : null,
      })
      if (!priced.ok) return { ...failed, queueError: production.error }
      totalCents = priced.totalCents
    }
    orders.push({
      status: row.status,
      confirmedOn,
      totalCents,
      paidCents: receivedCents(paidByOrder.get(id) ?? []),
    })
  }

  const filamentPurchases: { on: string; amountCents: number }[] = []
  const supplyPurchases: { on: string; amountCents: number }[] = []
  const looseExpenses: { on: string; amountCents: number }[] = []
  for (const row of (expensesResult.data ?? []) as {
    amount_cents: number | string
    category: string
    occurred_on: string
  }[]) {
    const amountCents = asInt(row.amount_cents)
    if (amountCents == null || !/^\d{4}-\d{2}-\d{2}$/.test(row.occurred_on)) {
      return { ...failed, queueError: production.error }
    }
    const item = { on: row.occurred_on, amountCents }
    if (row.category === "filament") filamentPurchases.push(item)
    else if (row.category === "supply") supplyPurchases.push(item)
    else looseExpenses.push(item)
  }

  const people: { id: number; name: string; day: number; month: number }[] = []
  for (const row of (customersResult.data ?? []) as {
    id: number | string
    name: string
    birthday_day: number | null
    birthday_month: number | null
  }[]) {
    const id = asInt(row.id)
    if (id == null || row.birthday_day == null || row.birthday_month == null) {
      if (id == null) return { ...failed, queueError: production.error }
      continue
    }
    const name = row.name.trim()
    if (!name) continue
    people.push({ id, name, day: row.birthday_day, month: row.birthday_month })
  }

  const skuRows: {
    name: string
    quantity: number
    unitCostCents: number
    minimum: number | null
  }[] = []
  for (const row of (skusResult.data ?? []) as {
    name: string
    quantity: number | string
    unit_cost_cents: number | string
    minimum: number | string | null
  }[]) {
    const quantity = asInt(row.quantity)
    const unitCostCents = asInt(row.unit_cost_cents)
    const minimum = row.minimum == null || row.minimum === "" ? null : asInt(row.minimum)
    if (quantity == null || unitCostCents == null || (row.minimum != null && row.minimum !== "" && minimum == null)) {
      return { ...failed, queueError: production.error }
    }
    skuRows.push({ name: row.name, quantity, unitCostCents, minimum })
  }
  const skuShortages: PanelShortage[] = []
  for (const sku of listSkus(skuRows)) {
    if (!sku.belowMinimum || sku.minimum == null) continue
    skuShortages.push({
      key: `insumo-${sku.name}`,
      kind: "Insumo",
      name: sku.name,
      quantity: sku.quantity,
      minimum: sku.minimum,
    })
  }

  const shelfLevels: { id: number; name: string; quantity: number; minimum: number | null }[] = []
  for (const row of (shelfResult.data ?? []) as {
    product_id: number | string
    quantity: number | string
    minimum: number | string | null
    products: unknown
  }[]) {
    const product = embeddedProduct(row.products)
    if (!product || product.archived) continue
    const id = asInt(row.product_id)
    const quantity = asInt(row.quantity)
    const minimum = row.minimum == null || row.minimum === "" ? null : asInt(row.minimum)
    if (id == null || quantity == null || (row.minimum != null && row.minimum !== "" && minimum == null)) {
      return { ...failed, queueError: production.error }
    }
    shelfLevels.push({ id, name: product.name, quantity, minimum })
  }

  const queue: PanelQueueItem[] = production.error
    ? []
    : production.queue.map((line) => ({
      key: `${line.kind}-${line.id}`,
      href: line.orderId == null ? "/producao" : `/pedidos/${line.orderId}`,
      title: line.productName,
      detail: line.kind === "replenishment" ? "Reposição" : `Pedido de ${line.customerName ?? "Cliente"}`,
      status: line.status,
    }))

  return {
    figures: panelFigures({
      start: window.start,
      end: window.end,
      orders,
      payments,
      filamentPurchases,
      supplyPurchases,
      looseExpenses,
    }),
    queue,
    birthdays: upcomingBirthdays(people, shopCalendarDate(now)),
    shortages: [
      ...skuShortages,
      ...shelfLevels.flatMap((shelf) => {
        const [below] = shelvesBelowMinimum([shelf])
        if (!below) return []
        return [{
          key: `prateleira-${shelf.id}`,
          kind: "Prateleira" as const,
          name: below.name,
          quantity: below.quantity,
          minimum: below.minimum,
        }]
      }),
    ],
    error: null,
    queueError: production.error,
  }
}
