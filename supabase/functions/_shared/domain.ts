export type FilamentLot = {
  purchasedOn: string
  grams: number
  amountCents: number
}

export type FilamentStock = {
  type: string
  color: string
  grams: number
  averageCentsPerKg: number | null
  purchases: FilamentLot[]
}

export type FilamentExpense = {
  occurredOn: string
  amountCents: number
}

export type FilamentPurchaseInput = {
  type: string
  color: string
  purchasedOn: string
  grams: number
  amountCents: number
}

export type FilamentAdjustmentInput = {
  type: string
  color: string
  gramsDelta: number
  reason: string
}

function stockKey(type: string, color: string): string {
  return `${type.trim().toLocaleLowerCase("pt-BR")}\u0000${color.trim().toLocaleLowerCase("pt-BR")}`
}

function averageCentsPerKg(purchases: readonly FilamentLot[], purchaseWindow: number): number {
  // 1 kg a 8_000 centavos e 0,5 kg a 5_000 centavos pesam 8_667 centavos por kg.
  const recent = purchases
    .map((purchase, index) => ({ purchase, index }))
    .sort((left, right) => {
      const byDate = left.purchase.purchasedOn.localeCompare(right.purchase.purchasedOn)
      return byDate === 0 ? left.index - right.index : byDate
    })
    .slice(-purchaseWindow)

  let grams = 0
  let cents = 0
  for (const entry of recent) {
    grams += entry.purchase.grams
    cents += entry.purchase.amountCents
  }

  return Math.floor((cents * 1000 + Math.floor(grams / 2)) / grams)
}

export function recordFilamentPurchase(
  stock: readonly FilamentStock[],
  input: FilamentPurchaseInput,
  purchaseWindow: number,
): { stock: FilamentStock[]; expense: FilamentExpense } {
  const type = input.type.trim()
  const color = input.color.trim()
  if (!type || !color) {
    throw new Error("Informe o tipo e a cor.")
  }
  if (!Number.isInteger(input.grams) || input.grams <= 0) {
    throw new Error("A compra precisa de gramas.")
  }
  if (!Number.isInteger(input.amountCents) || input.amountCents <= 0) {
    throw new Error("Informe o valor da compra.")
  }
  if (!Number.isInteger(purchaseWindow) || purchaseWindow < 1) {
    throw new Error("A média precisa de ao menos uma compra.")
  }

  const lot: FilamentLot = {
    purchasedOn: input.purchasedOn,
    grams: input.grams,
    amountCents: input.amountCents,
  }
  const key = stockKey(type, color)
  const current = stock.find((item) => stockKey(item.type, item.color) === key)
  const purchases = [...(current?.purchases ?? []), lot]
  const next: FilamentStock = {
    type: current?.type ?? type,
    color: current?.color ?? color,
    grams: (current?.grams ?? 0) + input.grams,
    averageCentsPerKg: averageCentsPerKg(purchases, purchaseWindow),
    purchases,
  }

  return {
    stock: current
      ? stock.map((item) => (stockKey(item.type, item.color) === key ? next : item))
      : [...stock, next],
    expense: {
      occurredOn: input.purchasedOn,
      amountCents: input.amountCents,
    },
  }
}

export function adjustFilament(
  stock: readonly FilamentStock[],
  input: FilamentAdjustmentInput,
): { stock: FilamentStock[] } {
  const reason = input.reason.trim()
  if (!reason) {
    throw new Error("Informe o motivo do ajuste.")
  }
  if (!Number.isInteger(input.gramsDelta) || input.gramsDelta === 0) {
    throw new Error("Informe quantos gramas entram ou saem.")
  }

  const key = stockKey(input.type, input.color)
  const current = stock.find((item) => stockKey(item.type, item.color) === key)
  if (!current) {
    throw new Error("Não há saldo desse filamento para ajustar.")
  }

  const next: FilamentStock = {
    ...current,
    grams: current.grams + input.gramsDelta,
  }

  return {
    stock: stock.map((item) => (stockKey(item.type, item.color) === key ? next : item)),
  }
}

const SALE_WITHOUT_CUSTOMER = "Cadastre o cliente antes de gravar a venda."
const NAME_REQUIRED = "Informe o nome do cliente."
const PHONE_REQUIRED = "Informe o telefone do cliente."
const BIRTHDAY_INCOMPLETE = "Aniversário precisa de dia e mês, ou de nenhum dos dois."
const BIRTHDAY_INVALID = "Esse aniversário não é um dia válido."

// Fevereiro aceita 29: o aniversário não tem ano.
const DAYS_IN_MONTH = [0, 31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]

export type Birthday = {
  day: number
  month: number
}

export type BirthdayDraft = {
  day: number | null
  month: number | null
}

export type Customer = {
  id: string
  name: string
  phone: string
  birthday: Birthday | null
  archived: boolean
}

export type PreparedCustomer = {
  name: string
  phone: string
  birthday: Birthday | null
}

export function prepareCustomer(input: {
  name: string
  phone: string
  birthday: BirthdayDraft | null
}): { ok: true; customer: PreparedCustomer } | { ok: false; message: string } {
  const name = input.name.trim()
  if (!name) return { ok: false, message: NAME_REQUIRED }

  const phone = input.phone.trim()
  if (!phone) return { ok: false, message: PHONE_REQUIRED }

  const birthday = input.birthday
  if (!birthday || (birthday.day == null && birthday.month == null)) {
    return { ok: true, customer: { name, phone, birthday: null } }
  }
  if (birthday.day == null || birthday.month == null) {
    return { ok: false, message: BIRTHDAY_INCOMPLETE }
  }

  const { day, month } = birthday
  const days = DAYS_IN_MONTH[month]
  const valid =
    Number.isInteger(day) && Number.isInteger(month) && days != null && day >= 1 && day <= days
  if (!valid) return { ok: false, message: BIRTHDAY_INVALID }

  return { ok: true, customer: { name, phone, birthday: { day, month } } }
}

export function customersForNewSale(customers: readonly Customer[]): Customer[] {
  return customers.filter((customer) => !customer.archived)
}

export function customerById(customers: readonly Customer[], id: string): Customer | null {
  return customers.find((customer) => customer.id === id) ?? null
}

export function openSale(input: {
  customerId: string | null
}): { ok: true; customerId: string } | { ok: false; message: string } {
  const customerId = input.customerId?.trim() ?? ""
  if (!customerId) return { ok: false, message: SALE_WITHOUT_CUSTOMER }
  return { ok: true, customerId }
}

export type PrinterDraft = {
  purchasePriceCentavos: number
  usefulLifeHours: number
  watts: number
}

export type PrinterDecision =
  | { accepted: true }
  | { accepted: false; message: string }

export function acceptPrinter(printer: PrinterDraft): PrinterDecision {
  if (!(printer.usefulLifeHours > 0)) {
    return {
      accepted: false,
      message: "A vida útil precisa ser maior que zero. Informe as horas da máquina.",
    }
  }

  return { accepted: true }
}

export const connectionKinds = ["instagram", "tiktok", "metaads", "tiktokads"] as const

export type ConnectionKind = (typeof connectionKinds)[number]

export type AccountIds = Record<ConnectionKind, string | null>

export type BlockedConnection = {
  kind: ConnectionKind
  label: string
}

const connectionLabels: Record<ConnectionKind, string> = {
  instagram: "Instagram",
  tiktok: "TikTok",
  metaads: "Meta Ads",
  tiktokads: "TikTok Ads",
}

export function blockedConnections(accounts: AccountIds): BlockedConnection[] {
  return connectionKinds
    .filter((kind) => {
      const id = accounts[kind]
      return id == null || id.trim() === ""
    })
    .map((kind) => ({ kind, label: connectionLabels[kind] }))
}

export type Sku = {
  name: string
  quantity: number
  unitCostCents: number
  minimum: number | null
}

export type SkuListItem = Sku & {
  belowMinimum: boolean
}

export function setSkuMinimum(sku: Sku, minimum: number): Sku {
  return { ...sku, minimum }
}

export function listSkus(skus: readonly Sku[]): SkuListItem[] {
  return skus.map((sku) => ({
    ...sku,
    belowMinimum: sku.minimum !== null && sku.quantity < sku.minimum,
  }))
}

export type Expense = {
  amountCents: number
  occurredOn: string
  category: "supply"
  memo: string
}

export type PurchaseSkuInput = {
  name: string
  quantity: number
  unitCostCents: number
  occurredOn: string
}

export type PurchaseSkuResult =
  | { ok: true; sku: Sku; expense: Expense }
  | { ok: false; error: "invalid_quantity" | "invalid_unit_cost" }

function isPositiveInteger(value: number): boolean {
  return Number.isInteger(value) && value > 0
}

export type AdjustSkuInput = {
  quantity: number
  reason: string
}

export type AdjustSkuResult =
  | { ok: true; sku: Sku; expense: null; reason: string }
  | { ok: false; error: "reason_required" | "invalid_quantity" }

function isWholeQuantity(value: number): boolean {
  return Number.isInteger(value) && value >= 0
}

export function adjustSku(current: Sku, input: AdjustSkuInput): AdjustSkuResult {
  if (!isWholeQuantity(input.quantity)) {
    return { ok: false, error: "invalid_quantity" }
  }

  const reason = input.reason.trim()
  if (reason === "") {
    return { ok: false, error: "reason_required" }
  }

  return {
    ok: true,
    sku: {
      ...current,
      quantity: input.quantity,
    },
    expense: null,
    reason,
  }
}

export function purchaseSku(current: Sku | null, input: PurchaseSkuInput): PurchaseSkuResult {
  if (!isPositiveInteger(input.quantity)) {
    return { ok: false, error: "invalid_quantity" }
  }

  if (!Number.isInteger(input.unitCostCents) || input.unitCostCents <= 0) {
    return { ok: false, error: "invalid_unit_cost" }
  }

  const name = current?.name ?? input.name.trim()

  return {
    ok: true,
    sku: {
      name,
      quantity: (current?.quantity ?? 0) + input.quantity,
      unitCostCents: input.unitCostCents,
      minimum: current?.minimum ?? null,
    },
    expense: {
      amountCents: input.quantity * input.unitCostCents,
      occurredOn: input.occurredOn,
      category: "supply",
      memo: name,
    },
  }
}

export type MetricFact = {
  id: string
  kind: "post" | "followers" | "ads"
  label: string
  reach: number | null
  engagement: number | null
  followers: number | null
  spendCents: number | null
  results: number | null
}

export type MetricView =
  | { state: "missing"; text: string }
  | { state: "unmeasured"; text: string }
  | { state: "measured"; facts: MetricFact[] }

const missingMeasurement: Record<ConnectionKind, string> = {
  instagram: "Sem medição. Falta conectar o Instagram.",
  tiktok: "Sem medição. Falta conectar o TikTok.",
  metaads: "Sem medição. Falta conectar a Meta Ads.",
  tiktokads: "Sem medição. Falta conectar o TikTok Ads.",
}

function hasMeasurement(fact: MetricFact): boolean {
  return fact.reach != null
    || fact.engagement != null
    || fact.followers != null
    || fact.spendCents != null
    || fact.results != null
}

export function metricView(
  kind: ConnectionKind,
  connected: boolean,
  facts: readonly MetricFact[],
): MetricView {
  if (!connected) return { state: "missing", text: missingMeasurement[kind] }
  const measured = facts.filter(hasMeasurement)
  if (measured.length === 0) return { state: "unmeasured", text: "Ainda sem medição." }
  return { state: "measured", facts: measured.map((fact) => ({ ...fact })) }
}

export type MetricSnapshotDraft = {
  kind: "post" | "followers" | "ads"
  accountKind: ConnectionKind
  externalId: string
  label: string
  reach: number | null
  engagement: number | null
  followers: number | null
  spendCents: number | null
  results: number | null
}

export function webhookSync(event: string, isTest: boolean): "posts" | "ads" | null {
  if (isTest) return null
  if (event === "analytics.synced") return "posts"
  if (event === "account.ads.initial_sync_completed" || event === "account.ads.sync_recovered") {
    return "ads"
  }
  return null
}

export function snapshotsFromZernio(input: {
  accounts: AccountIds
  dashboard: unknown
  ads: unknown
}): MetricSnapshotDraft[] {
  const drafts: MetricSnapshotDraft[] = []
  const seenPosts = new Set<string>()
  const dashboard = asRecord(input.dashboard)
  const followers = asRecord(dashboard.followers)
  const byAccount = Array.isArray(followers.byAccount) ? followers.byAccount : []

  for (const item of byAccount) {
    const row = asRecord(item)
    const accountKind = publishingKind(row.platform)
    const accountId = typeof row.accountId === "string" ? row.accountId : ""
    if (!accountKind || connectedId(input.accounts, accountKind) !== accountId) continue
    const followersCount = nonNegativeInt(row.current)
    if (followersCount == null) continue
    drafts.push({
      kind: "followers",
      accountKind,
      externalId: accountId,
      label: textOr(row.username, connectionLabels[accountKind]),
      reach: null,
      engagement: null,
      followers: followersCount,
      spendCents: null,
      results: null,
    })
  }

  const posts = [
    ...(Array.isArray(dashboard.topPosts) ? dashboard.topPosts : []),
    ...(Array.isArray(dashboard.recentPosts) ? dashboard.recentPosts : []),
  ]
  for (const item of posts) {
    const row = asRecord(item)
    const accountKind = publishingKind(row.platform)
    const postId = typeof row.postId === "string" ? row.postId : ""
    if (!accountKind || !postId || !connectedId(input.accounts, accountKind)) continue
    const namedAccount = typeof row.accountId === "string" ? row.accountId : null
    if (namedAccount && namedAccount !== connectedId(input.accounts, accountKind)) continue
    const externalId = `${postId}:${row.platform}`
    if (seenPosts.has(externalId)) continue
    const metrics = asRecord(row.metrics)
    const reach = nonNegativeInt(metrics.reach)
    const engagement = engagementOf(metrics)
    if (reach == null && engagement == null) continue
    seenPosts.add(externalId)
    drafts.push({
      kind: "post",
      accountKind,
      externalId,
      label: textOr(row.content, "Publicação"),
      reach,
      engagement,
      followers: null,
      spendCents: null,
      results: null,
    })
  }

  const ads = asRecord(input.ads)
  const adRows = Array.isArray(ads.ads) ? ads.ads : []
  for (const item of adRows) {
    const row = asRecord(item)
    const accountKind = adsKind(row.platform)
    const accountId = typeof row.accountId === "string" ? row.accountId : ""
    const adId = typeof row._id === "string" ? row._id : ""
    if (!accountKind || !adId || connectedId(input.accounts, accountKind) !== accountId) continue
    const metrics = asRecord(row.metrics)
    const spendCents = moneyToCents(metrics.spend)
    const results = nonNegativeNumber(metrics.conversions)
    if (spendCents == null && results == null) continue
    drafts.push({
      kind: "ads",
      accountKind,
      externalId: adId,
      label: textOr(row.name, "Anúncio"),
      reach: null,
      engagement: null,
      followers: null,
      spendCents,
      results,
    })
  }

  return drafts
}

function publishingKind(platform: unknown): "instagram" | "tiktok" | null {
  if (platform === "instagram") return "instagram"
  if (platform === "tiktok") return "tiktok"
  return null
}

function adsKind(platform: unknown): "metaads" | "tiktokads" | null {
  if (platform === "instagram" || platform === "facebook") return "metaads"
  if (platform === "tiktok") return "tiktokads"
  return null
}

function connectedId(accounts: AccountIds, kind: ConnectionKind): string | null {
  const id = accounts[kind]
  if (id == null || id.trim() === "") return null
  return id
}

function engagementOf(metrics: Record<string, unknown>): number | null {
  const keys = ["likes", "comments", "shares", "saves"]
  if (keys.every((key) => metrics[key] == null)) return null
  let total = 0
  for (const key of keys) {
    const value = nonNegativeNumber(metrics[key])
    if (value != null) total += value
  }
  return Math.round(total)
}

function moneyToCents(value: unknown): number | null {
  const amount = nonNegativeNumber(value)
  if (amount == null) return null
  const [whole, fraction = "0"] = amount.toFixed(2).split(".")
  return Number(whole) * 100 + Number(fraction)
}

function nonNegativeInt(value: unknown): number | null {
  const amount = nonNegativeNumber(value)
  if (amount == null) return null
  return Math.round(amount)
}

function nonNegativeNumber(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return null
  return value
}

function textOr(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback
  const text = value.replace(/\s+/g, " ").trim()
  if (!text) return fallback
  return text.length > 180 ? text.slice(0, 180) : text
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? value as Record<string, unknown> : {}
}

const ONE_DISCOUNT = "Use um desconto só, em reais ou em porcentagem."
const DISCOUNT_OVER_SUM = "O desconto não pode passar da soma das linhas."
const LINE_REQUIRED = "Inclua ao menos uma linha."
const LINE_LOCKED = "Essa linha já foi enviada ou saiu da prateleira."
const PERCENT_SCALE = 10_000

export type OrderItemInput = {
  id: string | null
  productId: string
  quantity: number
  unitPriceCents: number
  staleCost: boolean
}

export type ExistingOrderItem = {
  id: string
  productId: string
  quantity: number
  unitPriceCents: number
  sentToQueue: boolean
  takenFromShelf: boolean
}

export type Discount =
  | { kind: "reais"; cents: number }
  | { kind: "percent"; basisPoints: number }

export type OrderItem = {
  id: string | null
  productId: string
  quantity: number
  unitPriceCents: number
  staleCost: boolean
  sentToQueue: boolean
  takenFromShelf: boolean
}

export type Order = {
  status: "draft" | "confirmed"
  customerId: string
  quoteId: string | null
  lines: OrderItem[]
  discount: Discount
  linesCents: number
  discountCents: number
  totalCents: number
  confirmedOn: string | null
  payments: readonly []
  queue: readonly []
  shelfMovements: readonly []
}

export type OrderDecision =
  | { ok: true; order: Order }
  | { ok: false; message: string }

export type SaleRecord = {
  id: string
  status: "draft" | "confirmed" | "canceled"
  confirmedOn: string | null
}

function wholeNumber(value: number): boolean {
  return Number.isSafeInteger(value)
}

function emptyMovement(): Pick<Order, "payments" | "queue" | "shelfMovements"> {
  return { payments: [], queue: [], shelfMovements: [] }
}

// 10% de duas linhas de 333 centavos dá 67: 66,6 sobe uma vez, meio para cima.
function percentToCents(linesCents: number, basisPoints: number): number {
  return Math.floor((linesCents * basisPoints + Math.floor(PERCENT_SCALE / 2)) / PERCENT_SCALE)
}

export function priceOrder(input: {
  lines: readonly { quantity: number; unitPriceCents: number }[]
  reaisCents: number | null
  basisPoints: number | null
}):
  | {
    ok: true
    linesCents: number
    discountCents: number
    totalCents: number
    discount: Discount
  }
  | { ok: false; message: string } {
  if (input.reaisCents != null && input.basisPoints != null) {
    return { ok: false, message: ONE_DISCOUNT }
  }
  if (input.reaisCents == null && input.basisPoints == null) {
    return { ok: false, message: ONE_DISCOUNT }
  }

  let linesCents = 0
  for (const line of input.lines) {
    if (!wholeNumber(line.quantity) || line.quantity < 1) {
      return { ok: false, message: "Informe a quantidade da linha." }
    }
    if (!wholeNumber(line.unitPriceCents) || line.unitPriceCents < 0) {
      return { ok: false, message: "Informe o preço da linha." }
    }
    const extension = line.quantity * line.unitPriceCents
    if (!wholeNumber(extension)) return { ok: false, message: "Informe o preço da linha." }
    linesCents += extension
  }
  if (!wholeNumber(linesCents)) return { ok: false, message: "Informe o preço da linha." }

  if (input.reaisCents != null) {
    if (!wholeNumber(input.reaisCents) || input.reaisCents < 0 || input.reaisCents > linesCents) {
      return { ok: false, message: DISCOUNT_OVER_SUM }
    }
    return {
      ok: true,
      linesCents,
      discountCents: input.reaisCents,
      totalCents: linesCents - input.reaisCents,
      discount: { kind: "reais", cents: input.reaisCents },
    }
  }

  const basisPoints = input.basisPoints
  if (basisPoints == null || !wholeNumber(basisPoints) || basisPoints < 0 || basisPoints > PERCENT_SCALE) {
    return { ok: false, message: DISCOUNT_OVER_SUM }
  }
  const discountCents = percentToCents(linesCents, basisPoints)
  if (discountCents > linesCents) return { ok: false, message: DISCOUNT_OVER_SUM }
  return {
    ok: true,
    linesCents,
    discountCents,
    totalCents: linesCents - discountCents,
    discount: { kind: "percent", basisPoints },
  }
}

export function draftOrder(input: {
  customerId: string | null
  lines: readonly OrderItemInput[]
  reaisCents: number | null
  basisPoints: number | null
  existing: readonly ExistingOrderItem[]
  status?: "draft" | "confirmed"
  confirmedOn?: string | null
}): OrderDecision {
  const customerId = input.customerId?.trim() ?? ""
  if (!customerId) return { ok: false, message: SALE_WITHOUT_CUSTOMER }

  const seen = new Set<string>()
  const lines: OrderItem[] = []

  for (const line of input.lines) {
    const productId = line.productId.trim()
    if (!productId) return { ok: false, message: "Escolha um produto da loja." }

    let sentToQueue = false
    let takenFromShelf = false
    if (line.id != null) {
      if (seen.has(line.id)) return { ok: false, message: LINE_LOCKED }
      seen.add(line.id)
      const current = input.existing.find((item) => item.id === line.id)
      if (!current) return { ok: false, message: "Essa linha não está no pedido." }
      const locked = current.sentToQueue || current.takenFromShelf
      if (locked && (current.productId !== productId || current.quantity !== line.quantity)) {
        return { ok: false, message: LINE_LOCKED }
      }
      sentToQueue = current.sentToQueue
      takenFromShelf = current.takenFromShelf
    }

    lines.push({
      id: line.id,
      productId,
      quantity: line.quantity,
      unitPriceCents: line.unitPriceCents,
      staleCost: line.staleCost,
      sentToQueue,
      takenFromShelf,
    })
  }

  for (const current of input.existing) {
    if ((current.sentToQueue || current.takenFromShelf) && !seen.has(current.id)) {
      return { ok: false, message: LINE_LOCKED }
    }
  }

  if (lines.length === 0) return { ok: false, message: LINE_REQUIRED }

  const priced = priceOrder({
    lines,
    reaisCents: input.reaisCents,
    basisPoints: input.basisPoints,
  })
  if (!priced.ok) return priced

  const status = input.status ?? "draft"
  return {
    ok: true,
    order: {
      status,
      customerId,
      quoteId: null,
      lines,
      discount: priced.discount,
      linesCents: priced.linesCents,
      discountCents: priced.discountCents,
      totalCents: priced.totalCents,
      confirmedOn: status === "confirmed" ? input.confirmedOn ?? null : null,
      ...emptyMovement(),
    },
  }
}

export type QuoteLine = {
  productId: string
  quantity: number
  unitPriceCents: number
}

export type Quote = {
  status: "waiting" | "accepted" | "rejected"
  customerId: string
  lines: QuoteLine[]
  discount: Discount
  linesCents: number
  discountCents: number
  totalCents: number
  sentOn: string
}

export type ShelfStock = {
  productId: string
  quantity: number
}

export type QuoteDecision =
  | { ok: true; quote: Quote; shelf: ShelfStock[] }
  | { ok: false; message: string }

function unchangedShelf(shelf: readonly ShelfStock[] | undefined): ShelfStock[] {
  return (shelf ?? []).map((piece) => ({ productId: piece.productId, quantity: piece.quantity }))
}

const QUOTE_CLOSED = "Esse orçamento já foi aceito ou recusado."

function pricedQuote(input: {
  customerId: string
  lines: readonly QuoteLine[]
  reaisCents: number | null
  basisPoints: number | null
  status: Quote["status"]
  sentOn: string
}): { ok: true; quote: Quote } | { ok: false; message: string } {
  if (input.lines.length === 0) return { ok: false, message: LINE_REQUIRED }
  const lines: QuoteLine[] = []
  for (const line of input.lines) {
    const productId = line.productId.trim()
    if (!productId) return { ok: false, message: "Escolha um produto da loja." }
    lines.push({
      productId,
      quantity: line.quantity,
      unitPriceCents: line.unitPriceCents,
    })
  }

  const priced = priceOrder({
    lines,
    reaisCents: input.reaisCents,
    basisPoints: input.basisPoints,
  })
  if (!priced.ok) return priced

  return {
    ok: true,
    quote: {
      status: input.status,
      customerId: input.customerId,
      lines,
      discount: priced.discount,
      linesCents: priced.linesCents,
      discountCents: priced.discountCents,
      totalCents: priced.totalCents,
      sentOn: input.sentOn,
    },
  }
}

export function sendQuote(input: {
  customerId: string | null
  lines: readonly QuoteLine[]
  reaisCents: number | null
  basisPoints: number | null
  sentOn: string
  shelf?: readonly ShelfStock[]
}): QuoteDecision {
  const customerId = input.customerId?.trim() ?? ""
  if (!customerId) return { ok: false, message: SALE_WITHOUT_CUSTOMER }
  const sentOn = input.sentOn.trim()
  if (!sentOn) return { ok: false, message: "Não foi possível salvar o orçamento." }
  const priced = pricedQuote({
    customerId,
    lines: input.lines,
    reaisCents: input.reaisCents,
    basisPoints: input.basisPoints,
    status: "waiting",
    sentOn,
  })
  if (!priced.ok) return priced
  return { ok: true, quote: priced.quote, shelf: unchangedShelf(input.shelf) }
}

export function reviseQuote(
  quote: Quote,
  input: {
    lines: readonly QuoteLine[]
    reaisCents: number | null
    basisPoints: number | null
    asOf: string
    shelf?: readonly ShelfStock[]
  },
): QuoteDecision {
  if (quote.status !== "waiting") return { ok: false, message: QUOTE_CLOSED }
  // A data não encerra a proposta. Orçamento aguardando continua editável.
  if (!input.asOf.trim()) return { ok: false, message: "Não foi possível salvar o orçamento." }
  const priced = pricedQuote({
    customerId: quote.customerId,
    lines: input.lines,
    reaisCents: input.reaisCents,
    basisPoints: input.basisPoints,
    status: "waiting",
    sentOn: quote.sentOn,
  })
  if (!priced.ok) return priced
  return { ok: true, quote: priced.quote, shelf: unchangedShelf(input.shelf) }
}

export type AcceptQuoteDecision =
  | { ok: true; quote: Quote; order: Order; shelf: ShelfStock[] }
  | { ok: false; message: string }

export function acceptQuote(
  quote: Quote,
  input: { quoteId: string; acceptedOn: string; shelf?: readonly ShelfStock[] },
): AcceptQuoteDecision {
  if (quote.status !== "waiting") return { ok: false, message: QUOTE_CLOSED }
  const quoteId = input.quoteId.trim()
  const acceptedOn = input.acceptedOn.trim()
  if (!quoteId || !acceptedOn) return { ok: false, message: "Não foi possível aceitar o orçamento." }

  const discount: Discount = quote.discount.kind === "reais"
    ? { kind: "reais", cents: quote.discount.cents }
    : { kind: "percent", basisPoints: quote.discount.basisPoints }

  return {
    ok: true,
    shelf: unchangedShelf(input.shelf),
    quote: {
      ...quote,
      status: "accepted",
      lines: quote.lines.map((line) => ({ ...line })),
      discount,
    },
    order: {
      status: "confirmed",
      customerId: quote.customerId,
      quoteId,
      lines: quote.lines.map((line) => ({
        id: null,
        productId: line.productId,
        quantity: line.quantity,
        unitPriceCents: line.unitPriceCents,
        staleCost: false,
        sentToQueue: false,
        takenFromShelf: false,
      })),
      discount,
      linesCents: quote.linesCents,
      discountCents: quote.discountCents,
      totalCents: quote.totalCents,
      confirmedOn: acceptedOn,
      ...emptyMovement(),
    },
  }
}

export function rejectQuote(quote: Quote): QuoteDecision {
  if (quote.status !== "waiting") return { ok: false, message: QUOTE_CLOSED }
  const discount: Discount = quote.discount.kind === "reais"
    ? { kind: "reais", cents: quote.discount.cents }
    : { kind: "percent", basisPoints: quote.discount.basisPoints }
  return {
    ok: true,
    shelf: [],
    quote: {
      ...quote,
      status: "rejected",
      lines: quote.lines.map((line) => ({ ...line })),
      discount,
    },
  }
}

export function confirmOrder(order: Order, confirmedOn: string): OrderDecision {
  if (order.status !== "draft") {
    return { ok: false, message: "Esse pedido já está confirmado." }
  }
  const when = confirmedOn.trim()
  if (!when) return { ok: false, message: "Não foi possível confirmar o pedido." }

  return {
    ok: true,
    order: {
      ...order,
      status: "confirmed",
      confirmedOn: when,
      lines: order.lines.map((line) => ({ ...line })),
      ...emptyMovement(),
    },
  }
}

export function lastSale(
  orders: readonly SaleRecord[],
): { id: string; confirmedOn: string } | null {
  let best: { id: string; confirmedOn: string } | null = null
  for (const order of orders) {
    if (order.status !== "confirmed") continue
    const confirmedOn = order.confirmedOn?.trim() ?? ""
    if (!confirmedOn) continue
    if (best == null || confirmedOn > best.confirmedOn) {
      best = { id: order.id, confirmedOn }
    }
  }
  return best
}

const productFileByteLimit = 52_428_800
const productFileExtensions = new Set(["stl", "3mf"])

export type ProductFileDecision =
  | { accepted: true }
  | { accepted: false; message: string }

export function acceptProductFile(file: { name: string; bytes: number }): ProductFileDecision {
  const extension = productFileExtension(file.name)
  if (!productFileExtensions.has(extension)) {
    return { accepted: false, message: "Anexe um arquivo .stl ou .3mf." }
  }
  if (!Number.isInteger(file.bytes) || file.bytes < 0) {
    return { accepted: false, message: "Não foi possível ler o arquivo. Tente de novo." }
  }
  if (file.bytes > productFileByteLimit) {
    return { accepted: false, message: "O arquivo passa de 50 MB. Envie um arquivo menor." }
  }
  return { accepted: true }
}

function productFileExtension(name: string): string {
  const trimmed = name.trim()
  const slash = Math.max(trimmed.lastIndexOf("/"), trimmed.lastIndexOf("\\"))
  const base = (slash >= 0 ? trimmed.slice(slash + 1) : trimmed).trim()
  const dot = base.lastIndexOf(".")
  if (dot <= 0 || dot === base.length - 1) return ""
  return base.slice(dot + 1).toLocaleLowerCase("pt-BR")
}
