import { formatConfirmedAt } from "@/app/(loja)/pedidos/read"
import { readProduction } from "@/app/(loja)/producao/read"
import { formatCents } from "@/lib/money"
import { createClient } from "@/lib/supabase/server"
import {
  noPaymentYet,
  panelCalendarMonth,
  panelCalendarMonthFromInstant,
  panelComparisonWindow,
  panelCumulativeSeries,
  panelDailySeries,
  panelExpenseBreakdown,
  panelFigureChangePercent,
  panelFigures,
  panelGrossMarginPercent,
  panelPaymentMix,
  panelProductProfitability,
  panelQuoteSummary,
  panelRecentOrderChip,
  panelSpanWindow,
  panelVisibleEnd,
  panelWeeklySeries,
  periodExpenseBuckets,
  priceOrder,
  receivedCents,
  shopCalendarDate,
  upcomingBirthdays,
  type PanelCommercialSummary,
  type PanelCumulativePoint,
  type PanelDailyPoint,
  type PanelExpenseBreakdown,
  type PanelFigures,
  type PanelPaymentMix,
  type PanelQuoteSummary,
  type PanelRecentOrderChipKind,
  type PanelSpan,
  type PaymentMethod,
  type ProductionStatus,
} from "@/supabase/functions/_shared/domain"
import { productionCostCents } from "@/supabase/functions/_shared/pricing"

export type UnpaidProduction = {
  orderId: number
  customerName: string
  sentence: string
}

const readError = "Não foi possível abrir o painel. Atualize a página."

const expenseCategoryName: Record<string, string> = {
  filament: "Filamento",
  supply: "Insumo",
  rent: "Aluguel",
  electricity: "Luz da loja",
  internet: "Internet",
  maintenance: "Manutenção",
  marketing: "Marketing",
}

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

function parsePaymentMethod(value: string): PaymentMethod | null {
  if (value === "pix" || value === "cash" || value === "card") return value
  return null
}

function parseProductionStatus(value: unknown): ProductionStatus | null {
  if (value === "waiting" || value === "printing" || value === "handling" || value === "ready") {
    return value
  }
  return null
}

function dateOnly(value: string | null | undefined): string | null {
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(value ?? "")
  return match ? match[1] : null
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
  paidCents: number
  chip: { kind: PanelRecentOrderChipKind; label: string }
}

export type PanelReceivableOrder = {
  id: number
  customerName: string
  confirmedLabel: string
  promisedOn: string | null
  totalCents: number
  paidCents: number
  balanceCents: number
  unpaidInProduction: boolean
  overdue: boolean
}

export type PanelInsightTone = "failure" | "attention" | "success" | "neutral"

export type PanelInsight = {
  id: string
  tone: PanelInsightTone
  category: string
  headline: string
  detail: string
  href: string
}

export type PanelSnapshot = {
  month: string
  span: PanelSpan
  seriesGrain: "day" | "week"
  start: string
  end: string
  previousStart: string
  previousEnd: string
  isCurrentMonth: boolean
  figures: PanelFigures
  previousFigures: PanelFigures
  changes: PanelFigureChanges
  productionCostCents: number
  netCashCents: number
  previousNetCashCents: number
  collectionRatePercent: number | null
  grossMarginPercent: number | null
  previousGrossMarginPercent: number | null
  dailySeries: PanelDailyPoint[]
  cumulativeSeries: PanelCumulativePoint[]
  expenseBreakdown: PanelExpenseBreakdown
  paymentMix: PanelPaymentMix
  commercial: PanelCommercialSummary
  quotes: PanelQuoteSummary
  openReceivables: PanelReceivableOrder[]
  priorOpenReceivableCents: number
  priorOpenReceivableCount: number
  insights: PanelInsight[]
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

const emptyExpenseBreakdown: PanelExpenseBreakdown = {
  totalCents: 0,
  productionCents: 0,
  structureCents: 0,
  categories: [],
}

const emptyPaymentMix: PanelPaymentMix = {
  grossInflowCents: 0,
  refundCents: 0,
  netReceivedCents: 0,
  byMethod: [],
}

const emptyCommercial: PanelCommercialSummary = {
  orderCount: 0,
  averageTicketCents: null,
  grossBeforeDiscountCents: 0,
  totalDiscountCents: 0,
  discountRatePercent: 0,
  totalPrintMinutes: 0,
  overallProfitPerHourCents: null,
  products: [],
}

const emptyQuotes: PanelQuoteSummary = {
  waitingCount: 0,
  waitingCents: 0,
  acceptedInPeriodCount: 0,
  rejectedInPeriodCount: 0,
  conversionPercent: null,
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

function buildInsights(input: {
  month: string
  figures: PanelFigures
  netCashCents: number
  grossMarginPercent: number | null
  previousGrossMarginPercent: number | null
  collectionRatePercent: number | null
  expenseBreakdown: PanelExpenseBreakdown
  commercial: PanelCommercialSummary
  quotes: PanelQuoteSummary
  openReceivables: PanelReceivableOrder[]
}): PanelInsight[] {
  const candidates: (PanelInsight & { priority: number })[] = []

  const unpaidInProd = input.openReceivables.filter((order) => order.unpaidInProduction)
  if (unpaidInProd.length > 0) {
    const unpaidSum = unpaidInProd.reduce((sum, order) => sum + order.balanceCents, 0)
    candidates.push({
      id: "unpaid-production",
      priority: 100,
      tone: "failure",
      category: "Risco de caixa",
      headline: `${unpaidInProd.length} ${unpaidInProd.length === 1 ? "pedido em produção" : "pedidos em produção"} sem pagamento`,
      detail: `${formatCents(unpaidSum)} rodando na fila sem entrada registrada.`,
      href: unpaidInProd.length === 1 ? `/pedidos/${unpaidInProd[0].id}` : "/pedidos",
    })
  }

  if (input.netCashCents < 0 && (input.figures.receivedCents > 0 || input.figures.spentCents > 0)) {
    candidates.push({
      id: "negative-cash",
      priority: 92,
      tone: "failure",
      category: "Caixa negativo",
      headline: `Saídas superam entradas em ${formatCents(Math.abs(input.netCashCents))}`,
      detail: `${formatCents(input.figures.receivedCents)} recebido contra ${formatCents(input.figures.spentCents)} gasto.`,
      href: `/gastos?mes=${input.month}`,
    })
  }

  if (input.grossMarginPercent != null && input.previousGrossMarginPercent != null) {
    const delta = input.grossMarginPercent - input.previousGrossMarginPercent
    if (delta <= -5) {
      candidates.push({
        id: "margin-drop",
        priority: 88,
        tone: "attention",
        category: "Margem bruta",
        headline: `Margem caiu ${Math.abs(delta)} p.p. no período`,
        detail: `Passou de ${input.previousGrossMarginPercent}% para ${input.grossMarginPercent}% sobre o vendido.`,
        href: "/produtos",
      })
    } else if (delta >= 5) {
      candidates.push({
        id: "margin-up",
        priority: 52,
        tone: "success",
        category: "Margem bruta",
        headline: `Margem subiu ${delta} p.p. no período`,
        detail: `Passou de ${input.previousGrossMarginPercent}% para ${input.grossMarginPercent}% sobre o vendido.`,
        href: "/produtos",
      })
    }
  }

  if (input.figures.receivableCents > 0 && input.collectionRatePercent != null && input.collectionRatePercent < 75) {
    candidates.push({
      id: "collection-gap",
      priority: 80,
      tone: "attention",
      category: "Recebimento",
      headline: `${100 - input.collectionRatePercent}% do vendido ainda em aberto`,
      detail: `${formatCents(input.figures.receivableCents)} pendente em ${input.openReceivables.length} ${input.openReceivables.length === 1 ? "pedido" : "pedidos"}.`,
      href: "/pedidos",
    })
  }

  if (input.commercial.totalDiscountCents > 0 && input.commercial.discountRatePercent >= 8) {
    candidates.push({
      id: "discount-weight",
      priority: 72,
      tone: "attention",
      category: "Descontos",
      headline: `Descontos somam ${input.commercial.discountRatePercent}% das vendas`,
      detail: `${formatCents(input.commercial.totalDiscountCents)} abatidos antes do fechamento dos pedidos.`,
      href: "/pedidos",
    })
  }

  const topExpense = input.expenseBreakdown.categories[0]
  if (topExpense && input.expenseBreakdown.totalCents > 0) {
    const name = expenseCategoryName[topExpense.category] ?? topExpense.category
    candidates.push({
      id: "top-expense",
      priority: 64,
      tone: topExpense.sharePercent >= 55 ? "attention" : "neutral",
      category: "Principal gasto",
      headline: `${name} concentra ${topExpense.sharePercent}% dos gastos`,
      detail: `${formatCents(topExpense.amountCents)} de ${formatCents(input.expenseBreakdown.totalCents)} no período.`,
      href: `/gastos?categoria=${topExpense.category}&mes=${input.month}`,
    })
  }

  const bestHourly = [...input.commercial.products]
    .filter((product) => product.profitPerHourCents != null && product.profitPerHourCents > 0)
    .sort((left, right) => (right.profitPerHourCents ?? 0) - (left.profitPerHourCents ?? 0))[0]
  if (bestHourly && bestHourly.profitPerHourCents != null) {
    candidates.push({
      id: "top-hourly-product",
      priority: 58,
      tone: "success",
      category: "Retorno por máquina",
      headline: `${bestHourly.productName} rende ${formatCents(bestHourly.profitPerHourCents)}/h`,
      detail: `${bestHourly.units} un. vendidas com ${bestHourly.marginPercent ?? 0}% de margem bruta.`,
      href: `/produtos/${bestHourly.productId}`,
    })
  }

  if (input.quotes.waitingCount > 0 && input.quotes.waitingCents > 0) {
    candidates.push({
      id: "open-quotes",
      priority: 48,
      tone: "neutral",
      category: "Orçamentos",
      headline: `${formatCents(input.quotes.waitingCents)} aguardando resposta`,
      detail: `${input.quotes.waitingCount} ${input.quotes.waitingCount === 1 ? "orçamento aberto" : "orçamentos abertos"}${input.quotes.conversionPercent != null ? ` · ${input.quotes.conversionPercent}% de conversão` : ""}.`,
      href: "/orcamentos",
    })
  }

  if (input.netCashCents > 0 && candidates.length < 4) {
    candidates.push({
      id: "positive-cash",
      priority: 40,
      tone: "success",
      category: "Fluxo de caixa",
      headline: `Caixa positivo em ${formatCents(input.netCashCents)}`,
      detail: `${formatCents(input.figures.receivedCents)} recebido menos ${formatCents(input.figures.spentCents)} em gastos.`,
      href: `/gastos?mes=${input.month}`,
    })
  }

  return candidates
    .sort((left, right) => right.priority - left.priority)
    .slice(0, 4)
    .map(({ priority: _priority, ...insight }) => insight)
}

export async function readPanel(month: string, span: PanelSpan = 1): Promise<PanelSnapshot> {
  const now = new Date()
  const today = shopCalendarDate(now)
  const currentCalendarMonth = panelCalendarMonthFromInstant(now)
  const window = panelSpanWindow(month, span)
  const start = window.start
  const end = panelVisibleEnd(window.start, window.end, today)
  const previousWindow = panelComparisonWindow(month, span, today)
  const supabase = await createClient()

  const failed: PanelSnapshot = {
    month,
    span,
    seriesGrain: span === 1 ? "day" : "week",
    start,
    end,
    previousStart: previousWindow.start,
    previousEnd: previousWindow.end,
    isCurrentMonth: month === currentCalendarMonth,
    figures: emptyFigures,
    previousFigures: emptyFigures,
    changes: emptyChanges,
    productionCostCents: 0,
    netCashCents: 0,
    previousNetCashCents: 0,
    collectionRatePercent: null,
    grossMarginPercent: null,
    previousGrossMarginPercent: null,
    dailySeries: [],
    cumulativeSeries: [],
    expenseBreakdown: emptyExpenseBreakdown,
    paymentMix: emptyPaymentMix,
    commercial: emptyCommercial,
    quotes: emptyQuotes,
    openReceivables: [],
    priorOpenReceivableCents: 0,
    priorOpenReceivableCount: 0,
    insights: [],
    queue: [],
    recentOrders: [],
    birthdays: [],
    error: readError,
    queueError: null,
  }

  // Uma única rodada paralela (RLS já filtra pela loja logada) — elimina waterfalls.
  const [
    ordersResult,
    lineResult,
    productResult,
    paymentsResult,
    expensesResult,
    quotesResult,
    quoteItemsResult,
    customersResult,
    production,
  ] = await Promise.all([
    supabase
      .from("orders")
      .select("id, status, confirmed_at, promised_on, discount_kind, discount_cents, discount_bps, customers(name)"),
    supabase
      .from("order_items")
      .select("order_id, product_id, product_name, quantity, unit_price_cents, sent_to_queue, taken_from_shelf, production_status, canceled"),
    supabase.from("products").select("id, name, print_minutes, quote_memory"),
    supabase.from("payments").select("order_id, method, amount_cents, created_at"),
    supabase.from("expenses").select("amount_cents, category, occurred_on"),
    supabase
      .from("quotes")
      .select("id, status, decided_at, discount_kind, discount_cents, discount_bps"),
    supabase.from("quote_items").select("quote_id, quantity, unit_price_cents"),
    supabase
      .from("customers")
      .select("id, name, birthday_day, birthday_month, archived_at")
      .is("archived_at", null),
    readProduction(),
  ])

  if (
    ordersResult.error
    || lineResult.error
    || productResult.error
    || paymentsResult.error
    || expensesResult.error
    || quotesResult.error
    || quoteItemsResult.error
    || customersResult.error
  ) {
    return { ...failed, queueError: production.error }
  }

  type OrderRow = {
    id: number | string
    status: string
    confirmed_at: string | null
    promised_on: string | null
    discount_kind: string
    discount_cents: number | string | null
    discount_bps: number | string | null
    customers: unknown
  }

  const orderRows = (ordersResult.data ?? []) as OrderRow[]
  const orderIdSet = new Set<number>()
  for (const row of orderRows) {
    const id = asInt(row.id)
    if (id == null) return { ...failed, queueError: production.error }
    orderIdSet.add(id)
  }

  const productMeta = new Map<number, { name: string; unitCostCents: number; printMinutes: number }>()
  for (const row of (productResult.data ?? []) as {
    id: number | string
    name: string
    print_minutes: number | string
    quote_memory: unknown
  }[]) {
    const id = asInt(row.id)
    const printMinutes = asInt(row.print_minutes) ?? 0
    if (id == null) return { ...failed, queueError: production.error }
    productMeta.set(id, {
      name: row.name,
      unitCostCents: costFromMemory(row.quote_memory),
      printMinutes: Math.max(0, printMinutes),
    })
  }

  type LineRecord = {
    productId: number
    productName: string
    quantity: number
    unitPriceCents: number
    sentToQueue: boolean
    takenFromShelf: boolean
    productionStatus: ProductionStatus | null
    canceled: boolean
  }

  const linesByOrder = new Map<number, LineRecord[]>()
  for (const row of (lineResult.data ?? []) as {
    order_id: number | string
    product_id: number | string
    product_name: string | null
    quantity: number | string
    unit_price_cents: number | string
    sent_to_queue: boolean
    taken_from_shelf: boolean
    production_status: unknown
    canceled: boolean
  }[]) {
    const orderId = asInt(row.order_id)
    const productId = asInt(row.product_id)
    const quantity = asInt(row.quantity)
    const unitPriceCents = asInt(row.unit_price_cents)
    if (orderId == null || productId == null || quantity == null || unitPriceCents == null) {
      return { ...failed, queueError: production.error }
    }
    if (!orderIdSet.has(orderId)) continue
    const fallbackName = productMeta.get(productId)?.name ?? "Produto"
    const storedName = typeof row.product_name === "string" && row.product_name.trim() ? row.product_name.trim() : fallbackName
    const lines = linesByOrder.get(orderId) ?? []
    lines.push({
      productId,
      productName: storedName,
      quantity,
      unitPriceCents,
      sentToQueue: row.sent_to_queue,
      takenFromShelf: row.taken_from_shelf,
      productionStatus: parseProductionStatus(row.production_status),
      canceled: row.canceled,
    })
    linesByOrder.set(orderId, lines)
  }

  const paidByOrder = new Map<number, { amountCents: number }[]>()
  const payments: { on: string; method: PaymentMethod; amountCents: number }[] = []
  for (const row of (paymentsResult.data ?? []) as {
    order_id: number | string
    method: string
    amount_cents: number | string
    created_at: string
  }[]) {
    const orderId = asInt(row.order_id)
    const amountCents = asInt(row.amount_cents)
    const method = parsePaymentMethod(row.method)
    const on = calendarDayFromIso(row.created_at)
    if (orderId == null || amountCents == null || method == null || on == null) {
      return { ...failed, queueError: production.error }
    }
    payments.push({ on, method, amountCents })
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

  const ordersForProducts: Parameters<typeof panelProductProfitability>[0][number][] = []
  const openReceivables: PanelReceivableOrder[] = []
  let priorOpenReceivableCents = 0
  let priorOpenReceivableCount = 0

  for (const row of orderRows) {
    const id = asInt(row.id)
    if (id == null) return { ...failed, queueError: production.error }
    const confirmedOn = row.confirmed_at == null ? null : calendarDayFromIso(row.confirmed_at)
    if (row.confirmed_at != null && confirmedOn == null) return { ...failed, queueError: production.error }
    const counts = row.status !== "draft" && row.status !== "canceled"
    const lines = linesByOrder.get(id) ?? []
    const orderPayments = paidByOrder.get(id) ?? []
    const paidCents = receivedCents(orderPayments)
    let totalCents = 0
    let costCents = 0
    let discountCents = 0

    if (counts) {
      const activeLines = lines.filter((line) => !line.canceled)
      if (activeLines.length > 0) {
        const priced = priceOrder({
          lines: activeLines.map((line) => ({
            quantity: line.quantity,
            unitPriceCents: line.unitPriceCents,
          })),
          reaisCents: row.discount_kind === "reais" ? asInt(row.discount_cents) : null,
          basisPoints: row.discount_kind === "percent" ? asInt(row.discount_bps) : null,
        })
        if (!priced.ok) return { ...failed, queueError: production.error }
        totalCents = priced.totalCents
        discountCents = priced.discountCents
      }
      for (const line of activeLines) {
        costCents += (productMeta.get(line.productId)?.unitCostCents ?? 0) * line.quantity
      }

      ordersForProducts.push({
        status: row.status,
        confirmedOn,
        discountCents,
        lines: lines.map((line) => ({
          productId: line.productId,
          productName: line.productName,
          quantity: line.quantity,
          unitPriceCents: line.unitPriceCents,
          unitCostCents: productMeta.get(line.productId)?.unitCostCents ?? 0,
          unitPrintMinutes: productMeta.get(line.productId)?.printMinutes ?? 0,
          canceled: line.canceled,
        })),
      })

      const balanceCents = totalCents - paidCents
      if (balanceCents > 0 && confirmedOn != null) {
        if (confirmedOn >= start && confirmedOn <= end) {
          const promisedOn = dateOnly(row.promised_on)
          const unpaidInProduction =
            row.status !== "delivered"
            && noPaymentYet({
              lines: lines.map((line) => ({ sentToQueue: line.sentToQueue })),
              payments: orderPayments,
            }) != null
          const overdue = row.status !== "delivered" && promisedOn != null && promisedOn < today
          openReceivables.push({
            id,
            customerName: customerName(row.customers),
            confirmedLabel: row.confirmed_at ? formatConfirmedAt(row.confirmed_at) : "—",
            promisedOn,
            totalCents,
            paidCents,
            balanceCents,
            unpaidInProduction,
            overdue,
          })
        } else if (confirmedOn < start) {
          priorOpenReceivableCents += balanceCents
          priorOpenReceivableCount += 1
        }
      }
    }

    orders.push({
      status: row.status,
      confirmedOn,
      totalCents,
      paidCents,
      costCents,
    })
  }

  openReceivables.sort((left, right) => {
    if (left.unpaidInProduction !== right.unpaidInProduction) return left.unpaidInProduction ? -1 : 1
    if (left.overdue !== right.overdue) return left.overdue ? -1 : 1
    return right.balanceCents - left.balanceCents
  })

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
  const cumulativeSeries = panelCumulativeSeries(dailySeries)
  const previousFigures = panelFigures({ ...books, start: previousWindow.start, end: previousWindow.end })
  const changes: PanelFigureChanges = {
    soldCents: panelFigureChangePercent(figures.soldCents, previousFigures.soldCents),
    receivedCents: panelFigureChangePercent(figures.receivedCents, previousFigures.receivedCents),
    receivableCents: panelFigureChangePercent(figures.receivableCents, previousFigures.receivableCents),
    spentCents: panelFigureChangePercent(figures.spentCents, previousFigures.spentCents),
    grossProfitCents: panelFigureChangePercent(figures.grossProfitCents, previousFigures.grossProfitCents),
  }

  const expenseBreakdown = panelExpenseBreakdown(expenseRows, start, end)
  const paymentMix = panelPaymentMix(payments, start, end)
  const commercial = panelProductProfitability(ordersForProducts, start, end)

  const quoteLinesByQuote = new Map<number, { quantity: number; unitPriceCents: number }[]>()
  for (const row of (quoteItemsResult.data ?? []) as {
    quote_id: number | string
    quantity: number | string
    unit_price_cents: number | string
  }[]) {
    const quoteId = asInt(row.quote_id)
    const quantity = asInt(row.quantity)
    const unitPriceCents = asInt(row.unit_price_cents)
    if (quoteId == null || quantity == null || unitPriceCents == null) continue
    const list = quoteLinesByQuote.get(quoteId) ?? []
    list.push({ quantity, unitPriceCents })
    quoteLinesByQuote.set(quoteId, list)
  }

  const quoteRecords: { status: "waiting" | "accepted" | "rejected"; totalCents: number; decidedOn: string | null }[] = []
  for (const row of (quotesResult.data ?? []) as {
    id: number | string
    status: string
    decided_at: string | null
    discount_kind: string
    discount_cents: number | string | null
    discount_bps: number | string | null
  }[]) {
    const id = asInt(row.id)
    if (id == null) continue
    if (row.status !== "waiting" && row.status !== "accepted" && row.status !== "rejected") continue
    const lines = quoteLinesByQuote.get(id) ?? []
    if (lines.length === 0) continue
    const priced = priceOrder({
      lines,
      reaisCents: row.discount_kind === "reais" ? asInt(row.discount_cents) : null,
      basisPoints: row.discount_kind === "percent" ? asInt(row.discount_bps) : null,
    })
    if (!priced.ok) continue
    quoteRecords.push({
      status: row.status,
      totalCents: priced.totalCents,
      decidedOn: row.decided_at ? calendarDayFromIso(row.decided_at) : null,
    })
  }
  const quotes = panelQuoteSummary(quoteRecords, start, end)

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
  for (const row of recentRows.slice(0, 6)) {
    const id = asInt(row.id)
    if (id == null || !isOrderStatus(row.status)) continue
    const lines = linesByOrder.get(id) ?? []
    const activeLines = lines.filter((line) => !line.canceled)
    const priced = priceOrder({
      lines: (activeLines.length > 0 ? activeLines : lines).map((line) => ({
        quantity: line.quantity,
        unitPriceCents: line.unitPriceCents,
      })),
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
      paidCents,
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

  const grossMarginPercent = panelGrossMarginPercent(figures.soldCents, figures.grossProfitCents)
  const previousGrossMarginPercent = panelGrossMarginPercent(
    previousFigures.soldCents,
    previousFigures.grossProfitCents,
  )
  const netCashCents = figures.receivedCents - figures.spentCents
  const previousNetCashCents = previousFigures.receivedCents - previousFigures.spentCents
  const collectionRatePercent =
    figures.soldCents > 0
      ? Math.max(0, Math.min(100, Math.round(((figures.soldCents - Math.max(0, figures.receivableCents)) / figures.soldCents) * 100)))
      : null

  const insights = buildInsights({
    month,
    figures,
    netCashCents,
    grossMarginPercent,
    previousGrossMarginPercent,
    collectionRatePercent,
    expenseBreakdown,
    commercial,
    quotes,
    openReceivables,
  })

  return {
    month,
    span,
    seriesGrain: span === 1 ? "day" : "week",
    start,
    end,
    previousStart: previousWindow.start,
    previousEnd: previousWindow.end,
    isCurrentMonth: month === currentCalendarMonth,
    figures,
    previousFigures,
    changes,
    productionCostCents: figures.soldCents - figures.grossProfitCents,
    netCashCents,
    previousNetCashCents,
    collectionRatePercent,
    grossMarginPercent,
    previousGrossMarginPercent,
    dailySeries,
    cumulativeSeries,
    expenseBreakdown,
    paymentMix,
    commercial,
    quotes,
    openReceivables,
    priorOpenReceivableCents,
    priorOpenReceivableCount,
    insights,
    queue,
    recentOrders,
    birthdays: upcomingBirthdays(people, shopCalendarDate(now)),
    error: null,
    queueError: production.error,
  }
}
