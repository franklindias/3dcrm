import { formatConfirmedAt } from "@/app/(loja)/pedidos/read"
import { readProduction } from "@/app/(loja)/producao/read"
import { createClient } from "@/lib/supabase/server"
import {
  panelCalendarMonth,
  panelCalendarMonthFromInstant,
  panelDailySeries,
  panelFigureChangePercent,
  panelFigures,
  panelGrossMarginPercent,
  panelComparisonWindow,
  panelSpanWindow,
  panelVisibleEnd,
  panelWeeklySeries,
  panelRecentOrderChip,
  periodExpenseBuckets,
  priceOrder,
  receivedCents,
  shopCalendarDate,
  upcomingBirthdays,
  noPaymentYet,
  type PanelDailyPoint,
  type PanelFigures,
  type PanelRecentOrderChipKind,
  type PanelSpan,
} from "@/supabase/functions/_shared/domain"
import { productionCostCents } from "@/supabase/functions/_shared/pricing"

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

export function monthFromQuery(value: string | string[] | undefined, now = new Date()): string {
  const raw = Array.isArray(value) ? value[0] : value
  if (typeof raw === "string" && /^\d{4}-\d{2}$/.test(raw)) {
    try {
      panelCalendarMonth(raw)
      return raw
    } catch {
      /* mês inválido */
    }
  }
  return panelCalendarMonthFromInstant(now)
}

export function spanFromQuery(value: string | string[] | undefined): PanelSpan {
  const raw = Array.isArray(value) ? value[0] : value
  if (raw === "3" || raw === "6") return Number(raw) as PanelSpan
  return 1
}

export type PanelFigureChanges = Record<keyof PanelFigures, number | null>

export type PanelQueueItem = {
  key: string
  href: string
  title: string
  quantity: number
  status: "waiting" | "printing" | "handling" | "ready"
}

export type PanelBirthdayItem = {
  id: number
  name: string
  day: number
  month: number
}

export type PanelRecentOrder = {
  id: number
  customerName: string
  confirmedLabel: string
  totalCents: number
  chip: { kind: PanelRecentOrderChipKind; label: string }
}

export type PanelSnapshot = {
  month: string
  span: PanelSpan
  seriesGrain: "day" | "week"
  figures: PanelFigures
  changes: PanelFigureChanges
  grossMarginPercent: number | null
  dailySeries: PanelDailyPoint[]
  queue: PanelQueueItem[]
  recentOrders: PanelRecentOrder[]
  birthdays: PanelBirthdayItem[]
  error: string | null
  queueError: string | null
}

const emptyFigures: PanelFigures = {
  soldCents: 0,
  receivedCents: 0,
  receivableCents: 0,
  spentCents: 0,
  grossProfitCents: 0,
}

const emptyChanges: PanelFigureChanges = {
  soldCents: null,
  receivedCents: null,
  receivableCents: null,
  spentCents: null,
  grossProfitCents: null,
}

function costFromMemory(value: unknown): number {
  if (!value || typeof value !== "object") return 0
  const record = value as Record<string, unknown>
  const materialCents = asInt(record.materialCents as number | string | null | undefined)
  const energyCents = asInt(record.energyCents as number | string | null | undefined)
  const depreciationCents = asInt(record.depreciationCents as number | string | null | undefined)
  const packagingCents = asInt(record.packagingCents as number | string | null | undefined)
  const handlingCents = asInt(record.handlingCents as number | string | null | undefined)
  const failureCents = asInt(record.failureCents as number | string | null | undefined)
  if (
    materialCents == null || energyCents == null || depreciationCents == null
    || packagingCents == null || handlingCents == null || failureCents == null
  ) {
    return 0
  }
  return productionCostCents({
    materialCents,
    energyCents,
    depreciationCents,
    packagingCents,
    handlingCents,
    failureCents,
    profitCents: 0,
    taxCents: 0,
  })
}

function calendarDayFromIso(iso: string | null): string | null {
  if (!iso) return null
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  const day = shopCalendarDate(date)
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null
}

type OrderStatus = "draft" | "confirmed" | "ready" | "delivered" | "canceled"

function isOrderStatus(value: string): value is OrderStatus {
  return value === "draft" || value === "confirmed" || value === "ready" || value === "delivered" || value === "canceled"
}

export async function readPanel(month: string, span: PanelSpan = 1): Promise<PanelSnapshot> {
  const now = new Date()
  const today = shopCalendarDate(now)
  const window = panelSpanWindow(month, span)
  const start = window.start
  const end = panelVisibleEnd(window.start, window.end, today)
  const supabase = await createClient()
  const failed: PanelSnapshot = {
    month,
    span,
    seriesGrain: span === 1 ? "day" : "week",
    figures: emptyFigures,
    changes: emptyChanges,
    grossMarginPercent: null,
    dailySeries: [],
    queue: [],
    recentOrders: [],
    birthdays: [],
    error: readError,
    queueError: null,
  }

  const [ordersResult, paymentsResult, expensesResult, customersResult, production] = await Promise.all([
    supabase.from("orders").select("id, status, confirmed_at, discount_kind, discount_cents, discount_bps, customers(name)"),
    supabase.from("payments").select("order_id, amount_cents, created_at"),
    supabase.from("expenses").select("amount_cents, category, occurred_on"),
    supabase.from("customers").select("id, name, birthday_day, birthday_month, archived_at").is("archived_at", null),
    readProduction(),
  ])

  if (ordersResult.error || paymentsResult.error || expensesResult.error || customersResult.error) {
    return { ...failed, queueError: production.error }
  }

  type OrderRow = {
    id: number | string
    status: string
    confirmed_at: string | null
    discount_kind: string
    discount_cents: number | string | null
    discount_bps: number | string | null
    customers: unknown
  }

  const orderRows = (ordersResult.data ?? []) as OrderRow[]
  const orderIds = orderRows.flatMap((row) => {
    const id = asInt(row.id)
    return id == null ? [] : [id]
  })
  if (orderIds.length !== orderRows.length) return { ...failed, queueError: production.error }

  const { data: lineData, error: lineError } = orderIds.length === 0
    ? { data: [], error: null }
    : await supabase
      .from("order_items")
      .select("order_id, product_id, quantity, unit_price_cents, sent_to_queue, taken_from_shelf, production_status, canceled")
      .in("order_id", orderIds)
  if (lineError) return { ...failed, queueError: production.error }

  type LineRecord = {
    productId: number
    quantity: number
    unitPriceCents: number
    sentToQueue: boolean
    takenFromShelf: boolean
    productionStatus: "waiting" | "printing" | "ready" | null
    canceled: boolean
  }

  const linesByOrder = new Map<number, LineRecord[]>()
  const productIds = new Set<number>()
  for (const row of (lineData ?? []) as {
    order_id: number | string
    product_id: number | string
    quantity: number | string
    unit_price_cents: number | string
    sent_to_queue: boolean
    taken_from_shelf: boolean
    production_status: "waiting" | "printing" | "ready" | null
    canceled: boolean
  }[]) {
    const orderId = asInt(row.order_id)
    const productId = asInt(row.product_id)
    const quantity = asInt(row.quantity)
    const unitPriceCents = asInt(row.unit_price_cents)
    if (orderId == null || productId == null || quantity == null || unitPriceCents == null) {
      return { ...failed, queueError: production.error }
    }
    productIds.add(productId)
    const lines = linesByOrder.get(orderId) ?? []
    lines.push({
      productId,
      quantity,
      unitPriceCents,
      sentToQueue: row.sent_to_queue,
      takenFromShelf: row.taken_from_shelf,
      productionStatus: row.production_status,
      canceled: row.canceled,
    })
    linesByOrder.set(orderId, lines)
  }

  const productIdList = [...productIds]
  const { data: productData, error: productError } = productIdList.length === 0
    ? { data: [], error: null }
    : await supabase.from("products").select("id, quote_memory").in("id", productIdList)
  if (productError) return { ...failed, queueError: production.error }

  const unitCostByProduct = new Map<number, number>()
  for (const row of (productData ?? []) as { id: number | string; quote_memory: unknown }[]) {
    const id = asInt(row.id)
    if (id == null) return { ...failed, queueError: production.error }
    unitCostByProduct.set(id, costFromMemory(row.quote_memory))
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
    const on = calendarDayFromIso(row.created_at)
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
    costCents: number
  }[] = []
  for (const row of orderRows) {
    const id = asInt(row.id)
    if (id == null) return { ...failed, queueError: production.error }
    const confirmedOn = row.confirmed_at == null ? null : calendarDayFromIso(row.confirmed_at)
    if (row.confirmed_at != null && confirmedOn == null) return { ...failed, queueError: production.error }
    const counts = row.status !== "draft" && row.status !== "canceled"
    const lines = linesByOrder.get(id) ?? []
    let totalCents = 0
    let costCents = 0
    if (counts) {
      const priced = priceOrder({
        lines: lines.map((line) => ({
          quantity: line.quantity,
          unitPriceCents: line.unitPriceCents,
        })),
        reaisCents: row.discount_kind === "reais" ? asInt(row.discount_cents) : null,
        basisPoints: row.discount_kind === "percent" ? asInt(row.discount_bps) : null,
      })
      if (!priced.ok) return { ...failed, queueError: production.error }
      totalCents = priced.totalCents
      for (const line of lines) {
        if (line.canceled) continue
        costCents += (unitCostByProduct.get(line.productId) ?? 0) * line.quantity
      }
    }
    orders.push({
      status: row.status,
      confirmedOn,
      totalCents,
      paidCents: receivedCents(paidByOrder.get(id) ?? []),
      costCents,
    })
  }

  const expenseRows: { category: string; on: string; amountCents: number }[] = []
  for (const row of (expensesResult.data ?? []) as {
    amount_cents: number | string
    category: string
    occurred_on: string
  }[]) {
    const amountCents = asInt(row.amount_cents)
    if (amountCents == null || !/^\d{4}-\d{2}-\d{2}$/.test(row.occurred_on)) {
      return { ...failed, queueError: production.error }
    }
    expenseRows.push({ category: row.category, on: row.occurred_on, amountCents })
  }
  const { filamentPurchases, supplyPurchases, looseExpenses } = periodExpenseBuckets(expenseRows)

  const books = { orders, payments, filamentPurchases, supplyPurchases, looseExpenses }
  const figures = panelFigures({ ...books, start, end })
  const dailySeries = span === 1
    ? panelDailySeries(books, start, end)
    : panelWeeklySeries(books, start, end)
  const previousWindow = panelComparisonWindow(month, span, today)
  const previousFigures = panelFigures({ ...books, start: previousWindow.start, end: previousWindow.end })
  const changes: PanelFigureChanges = {
    soldCents: panelFigureChangePercent(figures.soldCents, previousFigures.soldCents),
    receivedCents: panelFigureChangePercent(figures.receivedCents, previousFigures.receivedCents),
    receivableCents: panelFigureChangePercent(figures.receivableCents, previousFigures.receivableCents),
    spentCents: panelFigureChangePercent(figures.spentCents, previousFigures.spentCents),
    grossProfitCents: panelFigureChangePercent(figures.grossProfitCents, previousFigures.grossProfitCents),
  }

  type Person = { id: number; name: string; day: number; month: number }
  const people: Person[] = []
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

  const recentRows = [...orderRows].sort((left, right) => {
    const leftId = asInt(left.id) ?? 0
    const rightId = asInt(right.id) ?? 0
    return rightId - leftId
  })

  const recentOrders: PanelRecentOrder[] = []
  for (const row of recentRows.slice(0, 8)) {
    const id = asInt(row.id)
    if (id == null || !isOrderStatus(row.status)) continue
    const lines = linesByOrder.get(id) ?? []
    const priced = priceOrder({
      lines: lines.map((line) => ({ quantity: line.quantity, unitPriceCents: line.unitPriceCents })),
      reaisCents: row.discount_kind === "reais" ? asInt(row.discount_cents) : null,
      basisPoints: row.discount_kind === "percent" ? asInt(row.discount_bps) : null,
    })
    const totalCents = priced.ok ? priced.totalCents : 0
    const paidCents = receivedCents(paidByOrder.get(id) ?? [])
    recentOrders.push({
      id,
      customerName: customerName(row.customers),
      confirmedLabel: row.confirmed_at ? formatConfirmedAt(row.confirmed_at) : "—",
      totalCents,
      chip: panelRecentOrderChip({
        status: row.status,
        totalCents,
        paidCents,
        lines,
      }),
    })
  }

  const queue: PanelQueueItem[] = production.error
    ? []
    : production.queue.slice(0, 6).map((line) => ({
      key: `${line.kind}-${line.id}`,
      href: line.orderId == null ? "/producao" : `/pedidos/${line.orderId}`,
      title: line.productName,
      quantity: line.quantity,
      status: line.status,
    }))

  return {
    month,
    span,
    seriesGrain: span === 1 ? "day" : "week",
    figures,
    changes,
    grossMarginPercent: panelGrossMarginPercent(figures.soldCents, figures.grossProfitCents),
    dailySeries,
    queue,
    recentOrders,
    birthdays: upcomingBirthdays(people, shopCalendarDate(now)),
    error: null,
    queueError: production.error,
  }
}