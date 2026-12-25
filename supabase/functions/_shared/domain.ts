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
  name: string
  purchasePriceCentavos: number
  usefulLifeHours: number
  watts: number
}

export type PrinterDecision =
  | { accepted: true }
  | { accepted: false; message: string }

export function acceptPrinter(printer: PrinterDraft): PrinterDecision {
  const name = printer.name.trim()
  if (!name || name.length > 80) {
    return { accepted: false, message: "Informe o nome da impressora." }
  }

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

export type ReusableZernioAccount = {
  id: string
  profileId: string
  platform: string
  username: string
  displayName: string
}

export type ReusedConnection = {
  kind: ConnectionKind
  accountId: string
  displayName: string
}

export function reuseConnections(
  accounts: ReusableZernioAccount[],
  storedProfileId: string | null,
): { profileId: string; connections: ReusedConnection[] } | null {
  const usable = accounts.filter((account) =>
    account.id.trim() !== "" &&
    account.profileId.trim() !== "" &&
    connectionKinds.includes(account.platform as ConnectionKind)
  )
  if (usable.length === 0) return null

  const stored = storedProfileId?.trim() ?? ""
  const onStored = stored === "" ? [] : usable.filter((account) => account.profileId === stored)
  const pool = onStored.length > 0 ? onStored : usable
  const profileId = onStored.length > 0 ? stored : richestProfile(pool)
  if (!profileId) return null

  const connections = singularConnections(pool.filter((account) => account.profileId === profileId))
  if (connections.length === 0) return null
  return { profileId, connections }
}

function richestProfile(accounts: ReusableZernioAccount[]): string | null {
  const byProfile = new Map<string, ReusableZernioAccount[]>()
  for (const account of accounts) {
    const list = byProfile.get(account.profileId) ?? []
    list.push(account)
    byProfile.set(account.profileId, list)
  }

  let best: { id: string; kinds: number; total: number } | null = null
  let tied = false
  for (const [id, list] of byProfile) {
    const kinds = new Set(list.map((account) => account.platform)).size
    const total = list.length
    if (!best || kinds > best.kinds || (kinds === best.kinds && total > best.total)) {
      best = { id, kinds, total }
      tied = false
      continue
    }
    if (kinds === best.kinds && total === best.total) tied = true
  }
  if (!best || tied) return null
  return best.id
}

function singularConnections(accounts: ReusableZernioAccount[]): ReusedConnection[] {
  const connections: ReusedConnection[] = []
  for (const kind of connectionKinds) {
    const matches = accounts.filter((account) => account.platform === kind)
    if (matches.length !== 1) continue
    const account = matches[0]
    connections.push({
      kind,
      accountId: account.id,
      displayName: account.displayName.trim() || account.username.trim() || connectionLabels[kind],
    })
  }
  return connections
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

export type ShelfAvailability = "for_sale" | "made_to_order"

export type ShelfStock = {
  productId: string
  availability: ShelfAvailability
  quantity: number
}

export function adjustShelf(
  stock: ShelfStock,
  input: { delta: number; reason: string },
): { ok: true; quantity: number } | { ok: false; message: string } {
  if (stock.availability !== "for_sale") {
    return { ok: false, message: "Produto sob encomenda não tem prateleira." }
  }
  const reason = input.reason.trim()
  if (!reason) return { ok: false, message: "Informe o motivo do ajuste." }
  if (!Number.isSafeInteger(input.delta) || input.delta === 0) {
    return { ok: false, message: "Informe quantas peças entram ou saem." }
  }
  const quantity = stock.quantity + input.delta
  if (!Number.isSafeInteger(quantity) || quantity < 0) {
    return { ok: false, message: "A prateleira não cobre essa saída." }
  }
  return { ok: true, quantity }
}

export type ShelfLine = {
  id: string
  productId: string
  productName: string
  unitPriceCents: number
  quantity: number
  availability: ShelfAvailability
  takenFromShelf: boolean
  sentToQueue: boolean
}

export type ShelfOrder = {
  status: "draft" | "confirmed" | "ready" | "canceled"
  lines: ShelfLine[]
}

export type ShelfBalance = {
  productId: string
  quantity: number
}

export type ShelfTake =
  | { ok: true; order: ShelfOrder; shelves: ShelfBalance[] }
  | { ok: false; message: string; order: ShelfOrder; shelves: ShelfBalance[] }

function copyShelfOrder(order: ShelfOrder, shelves: readonly ShelfBalance[]): { order: ShelfOrder; shelves: ShelfBalance[] } {
  return {
    order: {
      status: order.status,
      lines: order.lines.map((line) => ({ ...line })),
    },
    shelves: shelves.map((shelf) => ({ ...shelf })),
  }
}

export function takeLineFromShelf(input: {
  order: ShelfOrder
  lineId: string
  shelves: readonly ShelfBalance[]
}): ShelfTake {
  const unchanged = copyShelfOrder(input.order, input.shelves)
  if (input.order.status === "draft") {
    return { ok: false, message: "O rascunho não mexe na prateleira.", ...unchanged }
  }
  if (input.order.status === "ready") {
    return { ok: false, message: "Esse pedido já está pronto.", ...unchanged }
  }
  if (input.order.status !== "confirmed") {
    return { ok: false, message: "Esse pedido não está confirmado.", ...unchanged }
  }

  const line = unchanged.order.lines.find((item) => item.id === input.lineId)
  if (!line) return { ok: false, message: "Essa linha não está no pedido.", ...unchanged }
  if (line.takenFromShelf || line.sentToQueue) {
    return { ok: false, message: "Essa linha já foi enviada ou saiu da prateleira.", ...unchanged }
  }
  if (line.availability !== "for_sale") {
    return { ok: false, message: "Produto sob encomenda não tem prateleira.", ...unchanged }
  }

  const shelf = unchanged.shelves.find((item) => item.productId === line.productId)
  if (!shelf || shelf.quantity < line.quantity) {
    return { ok: false, message: "A prateleira não cobre a quantidade da linha.", ...unchanged }
  }

  shelf.quantity -= line.quantity
  line.takenFromShelf = true
  line.sentToQueue = false
  const everyLineFromShelf = unchanged.order.lines.every((item) => item.takenFromShelf)
  if (everyLineFromShelf) unchanged.order.status = "ready"
  return { ok: true, ...unchanged }
}

export function archiveProduct(input: {
  availability: ShelfAvailability
  quantity: number
}): { ok: true } | { ok: false; message: string } {
  if (!Number.isSafeInteger(input.quantity) || input.quantity !== 0) {
    return { ok: false, message: "A prateleira precisa estar em zero para arquivar." }
  }
  return { ok: true }
}

export function deleteProduct(input: {
  quantity: number
  hasHistory: boolean
}): { ok: true } | { ok: false; message: string } {
  if (!Number.isSafeInteger(input.quantity) || input.quantity !== 0) {
    return { ok: false, message: "A prateleira precisa estar em zero para apagar." }
  }
  if (input.hasHistory) {
    return {
      ok: false,
      message: "Esse produto já entrou em pedido, orçamento ou reposição. Arquive em vez de apagar.",
    }
  }
  return { ok: true }
}

export function productsForNewSale<T extends { archived: boolean }>(products: readonly T[]): T[] {
  return products.filter((product) => !product.archived)
}

export function keptOrderLine(
  line: { productName: string; unitPriceCents: number },
  _product: { name: string; unitPriceCents: number; archived: boolean },
): { productName: string; unitPriceCents: number } {
  return { productName: line.productName, unitPriceCents: line.unitPriceCents }
}

const ONE_DISCOUNT = "Use um desconto só, em reais ou em porcentagem."
const DISCOUNT_OVER_SUM = "O desconto não pode passar da soma das linhas."
const LINE_REQUIRED = "Inclua ao menos uma linha."
const LINE_LOCKED = "Essa linha já foi enviada ou saiu da prateleira."
const NOTE_LIMIT = 1000
const NOTE_TOO_LONG = "A observação pode ter no máximo 1000 caracteres."

export function orderNote(raw: string): { ok: true; note: string } | { ok: false; message: string } {
  const note = raw.trim()
  if ([...note].length > NOTE_LIMIT) return { ok: false, message: NOTE_TOO_LONG }
  return { ok: true, note }
}
const ALREADY_DELIVERED = "Esse pedido já foi entregue."
const BELOW_PAID = "O total não pode ficar menor do que já foi pago."
const PERCENT_SCALE = 10_000

export type OrderItemInput = {
  id: string | null
  productId: string
  quantity: number
  unitPriceCents: number
  staleCost: boolean
  note?: string
}

export type ExistingOrderItem = {
  id: string
  productId: string
  quantity: number
  unitPriceCents: number
  sentToQueue: boolean
  takenFromShelf: boolean
  canceled?: boolean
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
  note: string
}

export const paymentMethods = ["pix", "cash", "card"] as const

export type PaymentMethod = (typeof paymentMethods)[number]

export type Payment = {
  method: PaymentMethod
  amountCents: number
}

export type Order = {
  status: "draft" | "confirmed" | "delivered" | "canceled"
  customerId: string
  quoteId: string | null
  lines: OrderItem[]
  note: string
  discount: Discount
  linesCents: number
  discountCents: number
  totalCents: number
  confirmedOn: string | null
  payments: Payment[]
  queue: readonly []
  shelfMovements: readonly []
}

export type OrderDecision =
  | { ok: true; order: Order }
  | { ok: false; message: string }

export type SaleRecord = {
  id: string
  status: "draft" | "confirmed" | "ready" | "canceled" | "delivered"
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
  status?: "draft" | "confirmed" | "delivered"
  confirmedOn?: string | null
  payments?: readonly Payment[]
  note?: string
}): OrderDecision {
  if (input.status === "delivered") return { ok: false, message: ALREADY_DELIVERED }
  const customerId = input.customerId?.trim() ?? ""
  if (!customerId) return { ok: false, message: SALE_WITHOUT_CUSTOMER }
  const noted = orderNote(input.note ?? "")
  if (!noted.ok) return noted

  const seen = new Set<string>()
  const lines: OrderItem[] = []

  for (const line of input.lines) {
    const productId = line.productId.trim()
    if (!productId) return { ok: false, message: "Escolha um produto da loja." }
    const notedLine = orderNote(line.note ?? "")
    if (!notedLine.ok) return notedLine

    let sentToQueue = false
    let takenFromShelf = false
    if (line.id != null) {
      if (seen.has(line.id)) return { ok: false, message: LINE_LOCKED }
      seen.add(line.id)
      const current = input.existing.find((item) => item.id === line.id)
      if (!current) return { ok: false, message: "Essa linha não está no pedido." }
      const locked = current.sentToQueue || current.takenFromShelf || current.canceled === true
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
      note: notedLine.note,
    })
  }

  for (const current of input.existing) {
    if ((current.sentToQueue || current.takenFromShelf || current.canceled === true) && !seen.has(current.id)) {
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
  const payments = (input.payments ?? []).map((payment) => ({ ...payment }))
  const covered = totalCoversReceived(priced.totalCents, receivedCents(payments))
  if (!covered.ok) return covered

  return {
    ok: true,
    order: {
      status,
      customerId,
      quoteId: null,
      lines,
      note: noted.note,
      discount: priced.discount,
      linesCents: priced.linesCents,
      discountCents: priced.discountCents,
      totalCents: priced.totalCents,
      confirmedOn: status === "confirmed" ? input.confirmedOn ?? null : null,
      payments,
      queue: [],
      shelfMovements: [],
    },
  }
}

const PAYMENT_METHOD = "Escolha pix, dinheiro ou cartão."
const PAYMENT_AMOUNT = "Informe o valor do pagamento."

function isPaymentMethod(method: string): method is PaymentMethod {
  return (paymentMethods as readonly string[]).includes(method)
}

export function receivedCents(payments: readonly { amountCents: number }[]): number {
  let received = 0
  for (const payment of payments) received += payment.amountCents
  return received
}

export function orderBalanceCents(order: {
  totalCents: number
  payments: readonly { amountCents: number }[]
}): number {
  return order.totalCents - receivedCents(order.payments)
}

export function noPaymentYet(order: {
  lines: readonly { sentToQueue: boolean }[]
  payments: readonly { amountCents: number }[]
}): string | null {
  const queued = order.lines.some((line) => line.sentToQueue)
  if (!queued || order.payments.length > 0) return null
  return "Esse pedido está na fila sem pagamento."
}

export function totalCoversReceived(
  totalCents: number,
  received: number,
): { ok: true } | { ok: false; message: string } {
  if (!wholeNumber(totalCents) || !wholeNumber(received) || totalCents < received) {
    return { ok: false, message: BELOW_PAID }
  }
  return { ok: true }
}

export function recordPayment(
  order: Order,
  input: { method: string; amountCents: number },
): OrderDecision {
  if (!isPaymentMethod(input.method)) {
    return { ok: false, message: PAYMENT_METHOD }
  }
  if (!wholeNumber(input.amountCents) || input.amountCents === 0) {
    return { ok: false, message: PAYMENT_AMOUNT }
  }
  return {
    ok: true,
    order: {
      ...order,
      lines: order.lines.map((line) => ({ ...line })),
      payments: [...order.payments, { method: input.method, amountCents: input.amountCents }],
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

export type QuoteDecision =
  | { ok: true; quote: Quote; shelf: ShelfBalance[] }
  | { ok: false; message: string }

function unchangedShelf(shelf: readonly ShelfBalance[] | undefined): ShelfBalance[] {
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
  shelf?: readonly ShelfBalance[]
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
    shelf?: readonly ShelfBalance[]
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
  | { ok: true; quote: Quote; order: Order; shelf: ShelfBalance[] }
  | { ok: false; message: string }

export function acceptQuote(
  quote: Quote,
  input: { quoteId: string; acceptedOn: string; shelf?: readonly ShelfBalance[] },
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
        note: "",
      })),
      note: "",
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
  if (order.status === "delivered") return { ok: false, message: ALREADY_DELIVERED }
  if (order.status === "canceled") return { ok: false, message: "Esse pedido já foi cancelado." }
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
    if (order.status !== "confirmed" && order.status !== "ready" && order.status !== "delivered") continue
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

export type DownloadableFile = {
  id: string
  name: string
}

export function downloadableFiles(
  files: readonly { id: string; name: string }[],
): DownloadableFile[] {
  const shown: DownloadableFile[] = []
  for (const file of files) {
    const id = file.id.trim()
    const name = file.name.trim()
    if (!id || !name) continue
    shown.push({ id, name })
  }
  return shown
}

function productFileExtension(name: string): string {
  const trimmed = name.trim()
  const slash = Math.max(trimmed.lastIndexOf("/"), trimmed.lastIndexOf("\\"))
  const base = (slash >= 0 ? trimmed.slice(slash + 1) : trimmed).trim()
  const dot = base.lastIndexOf(".")
  if (dot <= 0 || dot === base.length - 1) return ""
  return base.slice(dot + 1).toLocaleLowerCase("pt-BR")
}

export type ProductionStatus = "waiting" | "printing" | "handling" | "ready"

export type FilamentGrams = {
  type: string
  color: string
  grams: number
}

export type PackagingNeed = {
  skuId: string
  quantity: number
}

export type ProductionAttempt = {
  printerId: string
  grams: FilamentGrams[]
}

export type ProductionLine = {
  id: string
  orderId: string
  orderConfirmed: boolean
  quantity: number
  unitPriceCents: number
  status: ProductionStatus | null
  takenFromShelf: boolean
  printerId: string | null
  attempts: ProductionAttempt[]
  stockPosted: boolean
}

export type ProductionStock = {
  type: string
  color: string
  grams: number
}

export type ProductionSku = {
  id: string
  quantity: number
  name?: string
}

export type ProductionClose =
  | {
    ok: true
    line: ProductionLine
    stock: ProductionStock[]
    skus: ProductionSku[]
    warnings: string[]
    deducted: boolean
  }
  | { ok: false; message: string }

const CHOOSE_LINE = "Escolha ao menos uma linha."
const CONFIRM_BEFORE_QUEUE = "Confirme o pedido antes de enviar para a fila."
const ALREADY_QUEUED = "Essa linha já está na fila."
const ALREADY_ON_SHELF = "Essa linha saiu da prateleira."
const NEED_WAITING = "A linha precisa estar aguardando."
const NEED_PRINTING = "A linha precisa estar produzindo."
const NEED_HANDLING = "A linha precisa estar em manipulação."
const CHOOSE_PRINTER = "Escolha a impressora."
const GRAMS_REQUIRED = "Informe os gramas."
const PACKAGING_SHORT = "A embalagem não cobre a quantidade."

export function orderReady(
  lines: readonly { status: ProductionStatus | null; takenFromShelf: boolean }[],
): boolean {
  if (lines.length === 0) return false
  return lines.every((line) => line.takenFromShelf || line.status === "ready")
}

export type FlowColumn = "quote" | "waiting_print" | "printing" | "handling" | "ready" | "delivered"

export function orderFlowColumn(order: {
  status: "draft" | "confirmed" | "ready" | "delivered" | "canceled"
  lines: readonly { canceled: boolean; takenFromShelf: boolean; productionStatus: ProductionStatus | null }[]
}): Exclude<FlowColumn, "quote"> | null {
  if (order.status === "draft" || order.status === "canceled") return null
  if (order.status === "delivered") return "delivered"
  if (order.status === "ready") return "ready"
  const active = order.lines.filter((line) => !line.canceled)
  if (active.length === 0) return "waiting_print"
  if (
    orderReady(active.map((line) => ({ status: line.productionStatus, takenFromShelf: line.takenFromShelf })))
  ) {
    return "ready"
  }
  const open = active.filter((line) => !line.takenFromShelf && line.productionStatus !== "ready")
  if (open.every((line) => line.productionStatus === "printing")) return "printing"
  if (open.every((line) => line.productionStatus === "handling")) return "handling"
  if (
    open.some((line) => line.productionStatus === "printing")
    && open.every((line) => line.productionStatus === "printing" || line.productionStatus === "handling")
  ) {
    return "printing"
  }
  return "waiting_print"
}

export function enqueueProduction(
  lines: readonly ProductionLine[],
): { ok: true; lines: ProductionLine[] } | { ok: false; message: string } {
  if (lines.length === 0) return { ok: false, message: CHOOSE_LINE }

  const seen = new Set<string>()
  const queued: ProductionLine[] = []
  for (const line of lines) {
    if (seen.has(line.id)) return { ok: false, message: ALREADY_QUEUED }
    seen.add(line.id)
    if (!line.orderConfirmed) return { ok: false, message: CONFIRM_BEFORE_QUEUE }
    if (line.takenFromShelf) return { ok: false, message: ALREADY_ON_SHELF }
    if (line.status != null || line.stockPosted) return { ok: false, message: ALREADY_QUEUED }
    queued.push({
      ...line,
      status: "waiting",
      printerId: null,
      attempts: [...line.attempts],
    })
  }

  return { ok: true, lines: queued }
}

export function startProduction(
  line: ProductionLine,
  printerId: string,
): { ok: true; line: ProductionLine } | { ok: false; message: string } {
  if (line.status !== "waiting") return { ok: false, message: NEED_WAITING }
  const printer = printerId.trim()
  if (!printer) return { ok: false, message: CHOOSE_PRINTER }

  return {
    ok: true,
    line: {
      ...line,
      status: "printing",
      printerId: printer,
      attempts: line.attempts.map((attempt) => ({ ...attempt, grams: attempt.grams.map((item) => ({ ...item })) })),
    },
  }
}

export function suggestFilamentGrams(
  composition: readonly { type: string; color: string; grams: number }[],
  quantity: number,
): FilamentGrams[] {
  return composition.map((item) => ({
    type: item.type,
    color: item.color,
    grams: item.grams * quantity,
  }))
}

export function suggestPackaging(
  composition: readonly { skuId: string; quantity: number }[],
  quantity: number,
): PackagingNeed[] {
  return composition.map((item) => ({
    skuId: item.skuId,
    quantity: item.quantity * quantity,
  }))
}

function copyLine(line: ProductionLine): ProductionLine {
  return {
    ...line,
    attempts: line.attempts.map((attempt) => ({
      printerId: attempt.printerId,
      grams: attempt.grams.map((item) => ({ ...item })),
    })),
  }
}

function filamentKey(type: string, color: string): string {
  return `${type.trim().toLocaleLowerCase("pt-BR")}\u0000${color.trim().toLocaleLowerCase("pt-BR")}`
}

function readGrams(grams: readonly FilamentGrams[]): FilamentGrams[] | null {
  const seen = new Set<string>()
  const next: FilamentGrams[] = []
  for (const item of grams) {
    const type = item.type.trim()
    const color = item.color.trim()
    if (!type || !color || !Number.isInteger(item.grams) || item.grams < 0) return null
    const key = filamentKey(type, color)
    if (seen.has(key)) return null
    seen.add(key)
    next.push({ type, color, grams: item.grams })
  }
  return next
}

function takeGrams(
  stock: readonly ProductionStock[],
  grams: readonly FilamentGrams[],
): { stock: ProductionStock[]; warnings: string[] } {
  const next = stock.map((item) => ({ ...item }))
  const warnings: string[] = []
  for (const item of grams) {
    if (item.grams === 0) continue
    const key = filamentKey(item.type, item.color)
    const index = next.findIndex((row) => filamentKey(row.type, row.color) === key)
    const current = index >= 0 ? next[index].grams : 0
    const balance = current - item.grams
    if (current < item.grams) {
      warnings.push(`O saldo de ${item.type} ${item.color} não cobre ${item.grams} g. A baixa acontece mesmo assim.`)
    }
    if (index >= 0) next[index] = { ...next[index], grams: balance }
    else next.push({ type: item.type, color: item.color, grams: balance })
  }
  return { stock: next, warnings }
}

function takePackaging(
  skus: readonly ProductionSku[],
  packaging: readonly PackagingNeed[],
): { ok: true; skus: ProductionSku[]; warnings: string[] } | { ok: false; message: string } {
  const next = skus.map((item) => ({ ...item }))
  const warnings: string[] = []
  for (const item of packaging) {
    if (!Number.isInteger(item.quantity) || item.quantity < 1) {
      return { ok: false, message: PACKAGING_SHORT }
    }
    const index = next.findIndex((row) => row.id === item.skuId)
    if (index < 0) {
      return { ok: false, message: PACKAGING_SHORT }
    }
    const current = next[index].quantity
    const balance = current - item.quantity
    if (current < item.quantity) {
      const label = next[index].name?.trim() || "embalagem"
      warnings.push(`O saldo de ${label} não cobre ${item.quantity} un. A baixa acontece mesmo assim.`)
    }
    next[index] = { ...next[index], quantity: balance }
  }
  return { ok: true, skus: next, warnings }
}

export function completeProduction(input: {
  line: ProductionLine
  grams: readonly FilamentGrams[]
  packaging: readonly PackagingNeed[]
  stock: readonly ProductionStock[]
  skus: readonly ProductionSku[]
}): ProductionClose {
  if (input.line.stockPosted || input.line.status === "handling" || input.line.status === "ready") {
    return {
      ok: true,
      line: copyLine(input.line),
      stock: input.stock.map((item) => ({ ...item })),
      skus: input.skus.map((item) => ({ ...item })),
      warnings: [],
      deducted: false,
    }
  }
  if (input.line.status !== "printing") return { ok: false, message: NEED_PRINTING }

  const grams = readGrams(input.grams)
  if (!grams) return { ok: false, message: GRAMS_REQUIRED }

  const packaged = takePackaging(input.skus, input.packaging)
  if (!packaged.ok) return packaged

  const taken = takeGrams(input.stock, grams)
  return {
    ok: true,
    line: { ...copyLine(input.line), status: "handling", stockPosted: true },
    stock: taken.stock,
    skus: packaged.skus,
    warnings: [...taken.warnings, ...packaged.warnings],
    deducted: true,
  }
}

export function finishHandling(
  line: ProductionLine,
): { ok: true; line: ProductionLine } | { ok: false; message: string } {
  if (line.status === "ready") return { ok: true, line: copyLine(line) }
  if (line.status !== "handling") return { ok: false, message: NEED_HANDLING }
  return { ok: true, line: { ...copyLine(line), status: "ready" } }
}

export function failProduction(input: {
  line: ProductionLine
  grams: readonly FilamentGrams[]
  stock: readonly ProductionStock[]
  skus: readonly ProductionSku[]
}): ProductionClose {
  if (input.line.status !== "printing") {
    return {
      ok: true,
      line: copyLine(input.line),
      stock: input.stock.map((item) => ({ ...item })),
      skus: input.skus.map((item) => ({ ...item })),
      warnings: [],
      deducted: false,
    }
  }

  const printerId = input.line.printerId?.trim() ?? ""
  if (!printerId) return { ok: false, message: CHOOSE_PRINTER }

  const grams = readGrams(input.grams)
  if (!grams) return { ok: false, message: GRAMS_REQUIRED }

  const taken = takeGrams(input.stock, grams)
  const line = copyLine(input.line)
  return {
    ok: true,
    line: {
      ...line,
      status: "waiting",
      printerId: null,
      stockPosted: false,
      attempts: [...line.attempts, { printerId, grams }],
    },
    stock: taken.stock,
    skus: input.skus.map((item) => ({ ...item })),
    warnings: taken.warnings,
    deducted: true,
  }
}

const REPLENISHMENT_NO_SHELF = "Produto sob encomenda não tem prateleira."
const REPLENISHMENT_QUANTITY = "Informe a quantidade da reposição."

export type Replenishment = {
  id: string
  productId: string
  availability: "for_sale"
  quantity: number
  status: ProductionStatus
  printerId: string | null
  attempts: ProductionAttempt[]
  stockPosted: boolean
  shelfPosted: boolean
  customerId: null
  orderId: null
  unpaidAlert: false
}

export function enqueueReplenishment(input: {
  id: string
  productId: string
  availability: ShelfAvailability
  quantity: number
}): { ok: true; replenishment: Replenishment } | { ok: false; message: string } {
  const id = input.id.trim()
  const productId = input.productId.trim()
  if (!id || !productId) return { ok: false, message: "Escolha um produto da loja." }
  if (input.availability !== "for_sale") return { ok: false, message: REPLENISHMENT_NO_SHELF }
  if (!Number.isSafeInteger(input.quantity) || input.quantity < 1) {
    return { ok: false, message: REPLENISHMENT_QUANTITY }
  }

  return {
    ok: true,
    replenishment: {
      id,
      productId,
      availability: "for_sale",
      quantity: input.quantity,
      status: "waiting",
      printerId: null,
      attempts: [],
      stockPosted: false,
      shelfPosted: false,
      customerId: null,
      orderId: null,
      unpaidAlert: false,
    },
  }
}

function copyReplenishment(item: Replenishment): Replenishment {
  return {
    ...item,
    attempts: item.attempts.map((attempt) => ({
      printerId: attempt.printerId,
      grams: attempt.grams.map((gram) => ({ ...gram })),
    })),
  }
}

export function startReplenishment(
  item: Replenishment,
  printerId: string,
): { ok: true; replenishment: Replenishment } | { ok: false; message: string } {
  if (item.status !== "waiting") return { ok: false, message: NEED_WAITING }
  const printer = printerId.trim()
  if (!printer) return { ok: false, message: CHOOSE_PRINTER }

  return {
    ok: true,
    replenishment: {
      ...copyReplenishment(item),
      status: "printing",
      printerId: printer,
    },
  }
}

export type ReplenishmentClose =
  | {
    ok: true
    replenishment: Replenishment
    stock: ProductionStock[]
    skus: ProductionSku[]
    shelfQuantity: number
    warnings: string[]
    deducted: boolean
  }
  | { ok: false; message: string }

export function completeReplenishment(input: {
  replenishment: Replenishment
  grams: readonly FilamentGrams[]
  packaging: readonly PackagingNeed[]
  stock: readonly ProductionStock[]
  skus: readonly ProductionSku[]
  shelfQuantity: number
}): ReplenishmentClose {
  if (!Number.isSafeInteger(input.shelfQuantity) || input.shelfQuantity < 0) {
    return { ok: false, message: "Não foi possível produzir." }
  }
  if (input.replenishment.stockPosted || input.replenishment.shelfPosted || input.replenishment.status === "ready") {
    return {
      ok: true,
      replenishment: copyReplenishment(input.replenishment),
      stock: input.stock.map((item) => ({ ...item })),
      skus: input.skus.map((item) => ({ ...item })),
      shelfQuantity: input.shelfQuantity,
      warnings: [],
      deducted: false,
    }
  }
  if (input.replenishment.status !== "printing") return { ok: false, message: NEED_PRINTING }

  const grams = readGrams(input.grams)
  if (!grams) return { ok: false, message: GRAMS_REQUIRED }

  const packaged = takePackaging(input.skus, input.packaging)
  if (!packaged.ok) return packaged

  const taken = takeGrams(input.stock, grams)
  const shelfQuantity = input.shelfQuantity + input.replenishment.quantity
  if (!Number.isSafeInteger(shelfQuantity)) return { ok: false, message: "Não foi possível produzir." }

  return {
    ok: true,
    replenishment: {
      ...copyReplenishment(input.replenishment),
      status: "ready",
      stockPosted: true,
      shelfPosted: true,
    },
    stock: taken.stock,
    skus: packaged.skus,
    shelfQuantity,
    warnings: [...taken.warnings, ...packaged.warnings],
    deducted: true,
  }
}

export function failReplenishment(input: {
  replenishment: Replenishment
  grams: readonly FilamentGrams[]
  stock: readonly ProductionStock[]
  skus: readonly ProductionSku[]
  shelfQuantity: number
}): ReplenishmentClose {
  if (!Number.isSafeInteger(input.shelfQuantity) || input.shelfQuantity < 0) {
    return { ok: false, message: "Não foi possível produzir." }
  }
  if (input.replenishment.status !== "printing") {
    return {
      ok: true,
      replenishment: copyReplenishment(input.replenishment),
      stock: input.stock.map((item) => ({ ...item })),
      skus: input.skus.map((item) => ({ ...item })),
      shelfQuantity: input.shelfQuantity,
      warnings: [],
      deducted: false,
    }
  }

  const printerId = input.replenishment.printerId?.trim() ?? ""
  if (!printerId) return { ok: false, message: CHOOSE_PRINTER }

  const grams = readGrams(input.grams)
  if (!grams) return { ok: false, message: GRAMS_REQUIRED }

  const taken = takeGrams(input.stock, grams)
  const item = copyReplenishment(input.replenishment)
  return {
    ok: true,
    replenishment: {
      ...item,
      status: "waiting",
      printerId: null,
      stockPosted: false,
      shelfPosted: false,
      attempts: [...item.attempts, { printerId, grams }],
    },
    stock: taken.stock,
    skus: input.skus.map((sku) => ({ ...sku })),
    shelfQuantity: input.shelfQuantity,
    warnings: taken.warnings,
    deducted: true,
  }
}

const SHOP_TIME_ZONE = "America/Sao_Paulo"

export type PanelPeriod = "today" | "seven_days" | "month"

export function shopCalendarDate(instant: Date): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: SHOP_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instant)
  const year = parts.find((part) => part.type === "year")?.value
  const month = parts.find((part) => part.type === "month")?.value
  const day = parts.find((part) => part.type === "day")?.value
  if (!year || !month || !day) return ""
  return `${year}-${month}-${day}`
}

export function stillToPrint(line: {
  canceled: boolean
  takenFromShelf: boolean
  productionStatus: ProductionStatus | null
}): boolean {
  if (line.canceled || line.takenFromShelf) return false
  return line.productionStatus == null || line.productionStatus === "waiting" || line.productionStatus === "printing"
}

export function workloadPrintMinutes(input: {
  lines: readonly {
    orderId: number | null
    canceled: boolean
    takenFromShelf: boolean
    productionStatus: ProductionStatus | null
    printMinutes: number
  }[]
  exceptOrderId: number | null
  orderMinutes: number
}): number {
  let total = 0
  for (const line of input.lines) {
    if (!stillToPrint(line)) continue
    if (input.exceptOrderId != null && line.orderId === input.exceptOrderId) continue
    if (!Number.isSafeInteger(line.printMinutes) || line.printMinutes <= 0) continue
    total += line.printMinutes
  }
  if (!Number.isSafeInteger(input.orderMinutes) || input.orderMinutes <= 0) return total
  return total + input.orderMinutes
}

export const DEFAULT_BUSINESS_DAYS = [1, 2, 3, 4, 5] as const

const BUSINESS_DAYS_MESSAGE = "Marque os dias úteis. Pelo menos um, de segunda a domingo."

export function businessDays(
  values: readonly number[],
): { ok: true; days: number[] } | { ok: false; message: string } {
  if (values.length === 0 || values.length > 7) {
    return { ok: false, message: BUSINESS_DAYS_MESSAGE }
  }
  const days = [...new Set(values)].sort((left, right) => left - right)
  if (days.some((day) => !Number.isSafeInteger(day) || day < 1 || day > 7)) {
    return { ok: false, message: BUSINESS_DAYS_MESSAGE }
  }
  return { ok: true, days }
}

function isoWeekday(iso: string): number {
  const [year, month, day] = iso.split("-").map(Number)
  const sunday = new Date(Date.UTC(year, month - 1, day)).getUTCDay()
  return sunday === 0 ? 7 : sunday
}

function nextOrSameOpenDay(iso: string, open: ReadonlySet<number>): string {
  let cursor = iso
  while (!open.has(isoWeekday(cursor))) cursor = shiftCalendarDate(cursor, 1)
  return cursor
}

function addOpenDays(iso: string, days: number, open: ReadonlySet<number>): string {
  let cursor = iso
  let left = days
  while (left > 0) {
    cursor = shiftCalendarDate(cursor, 1)
    if (open.has(isoWeekday(cursor))) left -= 1
  }
  return cursor
}

export function suggestDeliveryDate(input: {
  today: string
  printMinutes: number
  minimumDays: number
  hoursPerDay: number
  businessDays?: readonly number[]
}): { ok: true; date: string; printDays: number } | { ok: false; message: string } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.today)) {
    return { ok: false, message: "Informe a data prevista de entrega." }
  }
  if (!Number.isSafeInteger(input.printMinutes) || input.printMinutes < 0) {
    return { ok: false, message: "Informe o tempo de impressão." }
  }
  if (!Number.isSafeInteger(input.minimumDays) || input.minimumDays < 0 || input.minimumDays > 60) {
    return { ok: false, message: "Informe os dias de margem. De 0 a 60." }
  }
  if (!Number.isSafeInteger(input.hoursPerDay) || input.hoursPerDay < 1 || input.hoursPerDay > 24) {
    return { ok: false, message: "Informe as horas úteis por dia. De 1 a 24." }
  }
  const openDays = businessDays(input.businessDays ?? DEFAULT_BUSINESS_DAYS)
  if (!openDays.ok) return openDays

  const open = new Set(openDays.days)
  const printDays = input.printMinutes === 0 ? 0 : Math.ceil(input.printMinutes / (input.hoursPerDay * 60))
  let date = input.today
  if (printDays > 0) {
    date = nextOrSameOpenDay(date, open)
    date = addOpenDays(date, printDays - 1, open)
  }
  date = addOpenDays(date, input.minimumDays, open)
  return { ok: true, date, printDays }
}

function shiftCalendarDate(iso: string, days: number): string {
  const [year, month, day] = iso.split("-").map(Number)
  const shifted = new Date(Date.UTC(year, month - 1, day + days))
  const nextMonth = String(shifted.getUTCMonth() + 1).padStart(2, "0")
  const nextDay = String(shifted.getUTCDate()).padStart(2, "0")
  return `${shifted.getUTCFullYear()}-${nextMonth}-${nextDay}`
}

export function panelWindow(period: PanelPeriod, instant: Date): { start: string; end: string } {
  const today = shopCalendarDate(instant)
  if (period === "today") return { start: today, end: today }
  if (period === "seven_days") return { start: shiftCalendarDate(today, -6), end: today }
  const [year, month] = today.split("-").map(Number)
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const paddedMonth = String(month).padStart(2, "0")
  return {
    start: `${year}-${paddedMonth}-01`,
    end: `${year}-${paddedMonth}-${String(last).padStart(2, "0")}`,
  }
}

export type PanelBirthday = {
  name: string
  day: number
  month: number
}

export function upcomingBirthdays<T extends PanelBirthday>(people: readonly T[], today: string): T[] {
  const dates: { month: number; day: number; order: number }[] = []
  for (let offset = 0; offset < 7; offset += 1) {
    const [year, month, day] = shiftCalendarDate(today, offset).split("-")
    if (!year || !month || !day) continue
    dates.push({ month: Number(month), day: Number(day), order: offset })
  }

  const ranked = people.flatMap((person) => {
    const match = dates.find((date) => date.month === person.month && date.day === person.day)
    if (!match) return []
    return [{ person, order: match.order }]
  })
  ranked.sort((left, right) =>
    left.order - right.order || left.person.name.localeCompare(right.person.name, "pt-BR")
  )
  return ranked.map((item) => item.person)
}

export type PanelMoney = {
  on: string
  amountCents: number
}

export type PanelOrder = {
  status: string
  confirmedOn: string | null
  totalCents: number
  paidCents: number
  costCents: number
}

export type PanelFigures = {
  soldCents: number
  receivedCents: number
  receivableCents: number
  spentCents: number
  grossProfitCents: number
}

function moneyInWindow(rows: readonly PanelMoney[], start: string, end: string): number {
  let total = 0
  for (const row of rows) {
    if (!Number.isSafeInteger(row.amountCents)) continue
    if (row.on < start || row.on > end) continue
    total += row.amountCents
  }
  return total
}

export function daysInInclusiveRange(start: string, end: string): string[] {
  const days: string[] = []
  let current = start
  while (current <= end) {
    days.push(current)
    current = shiftCalendarDate(current, 1)
  }
  return days
}

export function panelCalendarMonth(month: string): { start: string; end: string } {
  const match = /^(\d{4})-(\d{2})$/.exec(month)
  if (!match) throw new Error("Mês inválido.")
  const year = Number(match[1])
  const monthNum = Number(match[2])
  if (!Number.isSafeInteger(year) || !Number.isSafeInteger(monthNum) || monthNum < 1 || monthNum > 12) {
    throw new Error("Mês inválido.")
  }
  const padded = String(monthNum).padStart(2, "0")
  const last = new Date(Date.UTC(year, monthNum, 0)).getUTCDate()
  return {
    start: `${year}-${padded}-01`,
    end: `${year}-${padded}-${String(last).padStart(2, "0")}`,
  }
}

export function panelCalendarMonthFromInstant(instant: Date): string {
  const today = shopCalendarDate(instant)
  return today.slice(0, 7)
}

export type PanelDailyPoint = {
  on: string
  through?: string
  soldCents: number
  receivedCents: number
  receivableCents: number
  spentCents: number
  grossProfitCents: number
}

export function panelDailySeries(
  input: Omit<Parameters<typeof panelFigures>[0], "start" | "end">,
  start: string,
  end: string,
): PanelDailyPoint[] {
  return daysInInclusiveRange(start, end).map((on) => {
    const day = panelFigures({ ...input, start: on, end: on })
    return {
      on,
      soldCents: day.soldCents,
      receivedCents: day.receivedCents,
      receivableCents: day.receivableCents,
      spentCents: day.spentCents,
      grossProfitCents: day.grossProfitCents,
    }
  })
}

export function panelFigureChangePercent(current: number, previous: number): number | null {
  if (previous === 0) return null
  return Math.trunc(((current - previous) / Math.abs(previous)) * 100)
}

/** Margem bruta média do período, em porcentagem inteira truncada. */
export function panelGrossMarginPercent(soldCents: number, grossProfitCents: number): number | null {
  if (!Number.isSafeInteger(soldCents) || !Number.isSafeInteger(grossProfitCents) || soldCents <= 0) {
    return null
  }
  return Math.trunc((grossProfitCents / soldCents) * 100)
}

export function panelPreviousCalendarMonth(month: string): string {
  const { start } = panelCalendarMonth(month)
  return shiftCalendarDate(start, -1).slice(0, 7)
}

export function panelNextCalendarMonth(month: string): string {
  const { end } = panelCalendarMonth(month)
  return shiftCalendarDate(end, 1).slice(0, 7)
}

export const panelSpans = [1, 3, 6] as const

export type PanelSpan = (typeof panelSpans)[number]

export function panelSpanMonths(endMonth: string, span: PanelSpan): string[] {
  panelCalendarMonth(endMonth)
  const months: string[] = []
  let current = endMonth
  for (let index = 0; index < span; index += 1) {
    months.push(current)
    current = panelPreviousCalendarMonth(current)
  }
  return months.reverse()
}

export function panelSpanWindow(endMonth: string, span: PanelSpan): {
  start: string
  end: string
  months: string[]
} {
  const months = panelSpanMonths(endMonth, span)
  const first = panelCalendarMonth(months[0] ?? endMonth)
  const last = panelCalendarMonth(months[months.length - 1] ?? endMonth)
  return { start: first.start, end: last.end, months }
}

export function panelVisibleEnd(start: string, end: string, today: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(today)) return end
  if (today < start || today > end) return end
  return today
}

export function panelComparisonWindow(endMonth: string, span: PanelSpan, today: string): {
  start: string
  end: string
} {
  const current = panelSpanWindow(endMonth, span)
  const previousEndMonth = panelPreviousCalendarMonth(current.months[0] ?? endMonth)
  const previous = panelSpanWindow(previousEndMonth, span)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(today) || today.slice(0, 7) !== endMonth) {
    return { start: previous.start, end: previous.end }
  }
  const day = Number(today.slice(8, 10))
  const previousLast = panelCalendarMonth(previous.months[previous.months.length - 1] ?? previousEndMonth)
  const lastDay = Number(previousLast.end.slice(8, 10))
  const clipped = String(Math.min(day, lastDay)).padStart(2, "0")
  return { start: previous.start, end: `${previousLast.start.slice(0, 8)}${clipped}` }
}

function weekdayFromMonday(iso: string): number {
  const [year, month, day] = iso.split("-").map(Number)
  const sunday = new Date(Date.UTC(year, month - 1, day)).getUTCDay()
  return (sunday + 6) % 7
}

export function panelWeekRanges(start: string, end: string): { start: string; end: string }[] {
  const weeks: { start: string; end: string }[] = []
  let cursor = start
  while (cursor <= end) {
    const remaining = 6 - weekdayFromMonday(cursor)
    const sunday = shiftCalendarDate(cursor, remaining)
    const weekEnd = sunday > end ? end : sunday
    weeks.push({ start: cursor, end: weekEnd })
    cursor = shiftCalendarDate(weekEnd, 1)
  }
  return weeks
}

export function panelWeeklySeries(
  input: Omit<Parameters<typeof panelFigures>[0], "start" | "end">,
  start: string,
  end: string,
): PanelDailyPoint[] {
  return panelWeekRanges(start, end).map((week) => {
    const figures = panelFigures({ ...input, start: week.start, end: week.end })
    return { on: week.start, through: week.end, ...figures }
  })
}

export type PanelRecentOrderChipKind =
  | "awaiting_payment"
  | "in_production"
  | "ready"
  | "delivered"
  | "draft"
  | "confirmed"

export function panelRecentOrderChip(order: {
  status: "draft" | "confirmed" | "ready" | "delivered" | "canceled"
  totalCents: number
  paidCents: number
  lines: readonly {
    sentToQueue: boolean
    canceled: boolean
    productionStatus: ProductionStatus | null
    takenFromShelf: boolean
  }[]
}): { kind: PanelRecentOrderChipKind; label: string } {
  const active = order.lines.filter((line) => !line.canceled)
  const inQueue = active.some(
    (line) => line.sentToQueue || line.takenFromShelf || line.productionStatus != null,
  )
  if (inQueue && order.paidCents < order.totalCents) {
    return { kind: "awaiting_payment", label: "Aguardando pagamento" }
  }
  if (order.status === "draft") return { kind: "draft", label: "Rascunho" }
  if (order.status === "delivered") return { kind: "delivered", label: "Entregue" }
  if (order.status === "ready") return { kind: "ready", label: "Pronto" }
  if (order.status === "canceled") return { kind: "draft", label: "Cancelado" }
  if (order.status === "confirmed") {
    const productionLines = active.map((line) => ({
      status: line.productionStatus,
      takenFromShelf: line.takenFromShelf,
    }))
    if (orderReady(productionLines)) return { kind: "ready", label: "Pronto" }
    const inProduction = active.some(
      (line) =>
        line.sentToQueue
        || line.productionStatus === "waiting"
        || line.productionStatus === "printing",
    )
    if (inProduction) return { kind: "in_production", label: "Em produção" }
    return { kind: "confirmed", label: "Confirmado" }
  }
  return { kind: "confirmed", label: "Confirmado" }
}

export function panelFigures(input: {
  start: string
  end: string
  orders: readonly PanelOrder[]
  payments: readonly PanelMoney[]
  filamentPurchases: readonly PanelMoney[]
  supplyPurchases: readonly PanelMoney[]
  looseExpenses: readonly PanelMoney[]
}): PanelFigures {
  let soldCents = 0
  let receivableCents = 0
  let costCents = 0
  for (const order of input.orders) {
    if (order.status === "draft" || order.status === "canceled") continue
    const confirmedOn = order.confirmedOn
    if (confirmedOn == null || confirmedOn < input.start || confirmedOn > input.end) continue
    if (!Number.isSafeInteger(order.totalCents) || !Number.isSafeInteger(order.paidCents)) continue
    if (!Number.isSafeInteger(order.costCents) || order.costCents < 0) continue
    soldCents += order.totalCents
    receivableCents += order.totalCents - order.paidCents
    costCents += order.costCents
  }

  return {
    soldCents,
    receivedCents: moneyInWindow(input.payments, input.start, input.end),
    receivableCents,
    spentCents: moneyInWindow(input.filamentPurchases, input.start, input.end)
      + moneyInWindow(input.supplyPurchases, input.start, input.end)
      + moneyInWindow(input.looseExpenses, input.start, input.end),
    grossProfitCents: soldCents - costCents,
  }
}

export const looseExpenseCategories = ["rent", "electricity", "internet", "maintenance", "marketing"] as const

export type LooseExpenseCategory = (typeof looseExpenseCategories)[number]

const looseExpenseNotes: Record<LooseExpenseCategory, string> = {
  rent: "Aluguel",
  electricity: "Luz da loja",
  internet: "Internet",
  maintenance: "Manutenção",
  marketing: "Marketing",
}

function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split("-").map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

export function promisedDeliveryDate(
  value: string,
): { ok: true; date: string | null } | { ok: false; message: string } {
  const text = value.trim()
  if (!text) return { ok: true, date: null }
  if (!isCalendarDate(text)) return { ok: false, message: "Informe a data prevista de entrega." }
  return { ok: true, date: text }
}

export function recordLooseExpense(input: {
  amountCents: number
  occurredOn: string
  category: string
}):
  | { ok: true; amountCents: number; occurredOn: string; category: LooseExpenseCategory; note: string }
  | { ok: false; message: string } {
  if (!Number.isSafeInteger(input.amountCents) || input.amountCents <= 0) {
    return { ok: false, message: "Informe o valor do gasto." }
  }
  if (!isCalendarDate(input.occurredOn)) return { ok: false, message: "Informe a data do gasto." }
  if (input.category === "filament" || input.category === "supply") {
    return { ok: false, message: "Compra de material entra pelo estoque." }
  }
  if (!looseExpenseCategories.includes(input.category as LooseExpenseCategory)) {
    return { ok: false, message: "Escolha a categoria do gasto." }
  }
  const category = input.category as LooseExpenseCategory
  return {
    ok: true,
    amountCents: input.amountCents,
    occurredOn: input.occurredOn,
    category,
    note: looseExpenseNotes[category],
  }
}

export function periodExpenseBuckets(rows: readonly { category: string; on: string; amountCents: number }[]): {
  filamentPurchases: PanelMoney[]
  supplyPurchases: PanelMoney[]
  looseExpenses: PanelMoney[]
} {
  const filamentPurchases: PanelMoney[] = []
  const supplyPurchases: PanelMoney[] = []
  const looseExpenses: PanelMoney[] = []
  for (const row of rows) {
    const item = { on: row.on, amountCents: row.amountCents }
    if (row.category === "filament") filamentPurchases.push(item)
    else if (row.category === "supply") supplyPurchases.push(item)
    else looseExpenses.push(item)
  }
  return { filamentPurchases, supplyPurchases, looseExpenses }
}

export type PanelExpenseCategoryItem = {
  category: string
  group: "production" | "structure"
  amountCents: number
  sharePercent: number
}

export type PanelExpenseBreakdown = {
  totalCents: number
  productionCents: number
  structureCents: number
  categories: PanelExpenseCategoryItem[]
}

export function panelExpenseBreakdown(
  rows: readonly { category: string; on: string; amountCents: number }[],
  start: string,
  end: string,
): PanelExpenseBreakdown {
  const byCategory = new Map<string, number>()
  let totalCents = 0
  let productionCents = 0
  let structureCents = 0

  for (const row of rows) {
    if (!Number.isSafeInteger(row.amountCents) || row.amountCents <= 0) continue
    if (row.on < start || row.on > end) continue
    totalCents += row.amountCents
    if (row.category === "filament" || row.category === "supply") {
      productionCents += row.amountCents
    } else {
      structureCents += row.amountCents
    }
    byCategory.set(row.category, (byCategory.get(row.category) ?? 0) + row.amountCents)
  }

  const categories: PanelExpenseCategoryItem[] = [...byCategory.entries()]
    .map(([category, amountCents]) => ({
      category,
      group: (category === "filament" || category === "supply" ? "production" : "structure") as
        | "production"
        | "structure",
      amountCents,
      sharePercent: totalCents > 0 ? Math.round((amountCents / totalCents) * 100) : 0,
    }))
    .sort((left, right) => right.amountCents - left.amountCents || left.category.localeCompare(right.category))

  return { totalCents, productionCents, structureCents, categories }
}

export type PanelPaymentMethodMix = {
  method: PaymentMethod
  grossCents: number
  netCents: number
  sharePercent: number
}

export type PanelPaymentMix = {
  grossInflowCents: number
  refundCents: number
  netReceivedCents: number
  byMethod: PanelPaymentMethodMix[]
}

export function panelPaymentMix(
  payments: readonly { on: string; method: PaymentMethod; amountCents: number }[],
  start: string,
  end: string,
): PanelPaymentMix {
  const grossByMethod: Record<PaymentMethod, number> = { pix: 0, card: 0, cash: 0 }
  const netByMethod: Record<PaymentMethod, number> = { pix: 0, card: 0, cash: 0 }
  let grossInflowCents = 0
  let refundCents = 0

  for (const payment of payments) {
    if (!Number.isSafeInteger(payment.amountCents) || payment.amountCents === 0) continue
    if (payment.on < start || payment.on > end) continue
    netByMethod[payment.method] += payment.amountCents
    if (payment.amountCents > 0) {
      grossInflowCents += payment.amountCents
      grossByMethod[payment.method] += payment.amountCents
    } else {
      refundCents += -payment.amountCents
    }
  }

  const methods: PaymentMethod[] = ["pix", "card", "cash"]
  const byMethod: PanelPaymentMethodMix[] = methods
    .map((method) => ({
      method,
      grossCents: grossByMethod[method],
      netCents: netByMethod[method],
      sharePercent: grossInflowCents > 0 ? Math.round((grossByMethod[method] / grossInflowCents) * 100) : 0,
    }))
    .sort((left, right) => right.grossCents - left.grossCents)

  return {
    grossInflowCents,
    refundCents,
    netReceivedCents: grossInflowCents - refundCents,
    byMethod,
  }
}

export type PanelProductProfitabilityItem = {
  productId: number
  productName: string
  units: number
  revenueCents: number
  costCents: number
  grossProfitCents: number
  marginPercent: number | null
  printMinutes: number
  profitPerHourCents: number | null
}

export type PanelCommercialSummary = {
  orderCount: number
  averageTicketCents: number | null
  grossBeforeDiscountCents: number
  totalDiscountCents: number
  discountRatePercent: number
  totalPrintMinutes: number
  overallProfitPerHourCents: number | null
  products: PanelProductProfitabilityItem[]
}

export function panelProductProfitability(
  orders: readonly {
    status: string
    confirmedOn: string | null
    discountCents: number
    lines: readonly {
      productId: number
      productName: string
      quantity: number
      unitPriceCents: number
      unitCostCents: number
      unitPrintMinutes: number
      canceled: boolean
    }[]
  }[],
  start: string,
  end: string,
): PanelCommercialSummary {
  let orderCount = 0
  let totalRevenueCents = 0
  let totalGrossProfitCents = 0
  let grossBeforeDiscountCents = 0
  let totalDiscountCents = 0
  let totalPrintMinutes = 0

  const byProduct = new Map<
    number,
    {
      productId: number
      productName: string
      units: number
      revenueCents: number
      costCents: number
      printMinutes: number
    }
  >()

  for (const order of orders) {
    if (order.status === "draft" || order.status === "canceled") continue
    if (order.confirmedOn == null || order.confirmedOn < start || order.confirmedOn > end) continue
    const activeLines = order.lines.filter((line) => !line.canceled && line.quantity > 0)
    if (activeLines.length === 0) continue

    orderCount += 1
    const lineGrossValues = activeLines.map((line) => line.quantity * line.unitPriceCents)
    const orderGross = lineGrossValues.reduce((sum, value) => sum + value, 0)
    const safeDiscount = Math.max(0, Math.min(orderGross, order.discountCents))
    const orderNet = orderGross - safeDiscount

    grossBeforeDiscountCents += orderGross
    totalDiscountCents += safeDiscount
    totalRevenueCents += orderNet

    // Rateia o desconto do pedido proporcionalmente nas linhas para que Σ receita = total líquido.
    const allocated: number[] = []
    let allocatedSum = 0
    let largestIndex = 0
    for (let index = 0; index < activeLines.length; index += 1) {
      const gross = lineGrossValues[index] ?? 0
      if (gross > (lineGrossValues[largestIndex] ?? 0)) largestIndex = index
      const net = orderGross > 0 ? Math.floor((gross * orderNet) / orderGross) : 0
      allocated.push(net)
      allocatedSum += net
    }
    const remainder = orderNet - allocatedSum
    if (remainder !== 0 && allocated.length > 0) {
      allocated[largestIndex] = (allocated[largestIndex] ?? 0) + remainder
    }

    for (let index = 0; index < activeLines.length; index += 1) {
      const line = activeLines[index]
      const revenueCents = allocated[index] ?? 0
      const costCents = Math.max(0, line.unitCostCents) * line.quantity
      const printMinutes = Math.max(0, line.unitPrintMinutes) * line.quantity

      totalGrossProfitCents += revenueCents - costCents
      totalPrintMinutes += printMinutes

      const current = byProduct.get(line.productId)
      if (current) {
        current.units += line.quantity
        current.revenueCents += revenueCents
        current.costCents += costCents
        current.printMinutes += printMinutes
      } else {
        byProduct.set(line.productId, {
          productId: line.productId,
          productName: line.productName,
          units: line.quantity,
          revenueCents,
          costCents,
          printMinutes,
        })
      }
    }
  }

  const products: PanelProductProfitabilityItem[] = [...byProduct.values()]
    .map((item) => {
      const grossProfitCents = item.revenueCents - item.costCents
      return {
        ...item,
        grossProfitCents,
        marginPercent: panelGrossMarginPercent(item.revenueCents, grossProfitCents),
        profitPerHourCents:
          item.printMinutes > 0 ? Math.round((grossProfitCents * 60) / item.printMinutes) : null,
      }
    })
    .sort((left, right) => right.grossProfitCents - left.grossProfitCents || right.revenueCents - left.revenueCents)

  return {
    orderCount,
    averageTicketCents: orderCount > 0 ? Math.round(totalRevenueCents / orderCount) : null,
    grossBeforeDiscountCents,
    totalDiscountCents,
    discountRatePercent:
      grossBeforeDiscountCents > 0 ? Math.round((totalDiscountCents / grossBeforeDiscountCents) * 100) : 0,
    totalPrintMinutes,
    overallProfitPerHourCents:
      totalPrintMinutes > 0 ? Math.round((totalGrossProfitCents * 60) / totalPrintMinutes) : null,
    products,
  }
}

export type PanelQuoteSummary = {
  waitingCount: number
  waitingCents: number
  acceptedInPeriodCount: number
  rejectedInPeriodCount: number
  conversionPercent: number | null
}

export function panelQuoteSummary(
  quotes: readonly {
    status: "waiting" | "accepted" | "rejected"
    totalCents: number
    decidedOn: string | null
  }[],
  start: string,
  end: string,
): PanelQuoteSummary {
  let waitingCount = 0
  let waitingCents = 0
  let acceptedInPeriodCount = 0
  let rejectedInPeriodCount = 0

  for (const quote of quotes) {
    if (!Number.isSafeInteger(quote.totalCents) || quote.totalCents < 0) continue
    if (quote.status === "waiting") {
      waitingCount += 1
      waitingCents += quote.totalCents
      continue
    }
    if (quote.decidedOn == null || quote.decidedOn < start || quote.decidedOn > end) continue
    if (quote.status === "accepted") acceptedInPeriodCount += 1
    else if (quote.status === "rejected") rejectedInPeriodCount += 1
  }

  const decided = acceptedInPeriodCount + rejectedInPeriodCount
  return {
    waitingCount,
    waitingCents,
    acceptedInPeriodCount,
    rejectedInPeriodCount,
    conversionPercent: decided > 0 ? Math.round((acceptedInPeriodCount / decided) * 100) : null,
  }
}

export type PanelCumulativePoint = {
  on: string
  through?: string
  soldCents: number
  receivedCents: number
  spentCents: number
  costCents: number
  grossProfitCents: number
  netCashCents: number
}

export function panelCumulativeSeries(points: readonly PanelDailyPoint[]): PanelCumulativePoint[] {
  let soldCents = 0
  let receivedCents = 0
  let spentCents = 0
  let grossProfitCents = 0

  return points.map((point) => {
    soldCents += point.soldCents
    receivedCents += point.receivedCents
    spentCents += point.spentCents
    grossProfitCents += point.grossProfitCents
    return {
      on: point.on,
      through: point.through,
      soldCents,
      receivedCents,
      spentCents,
      costCents: soldCents - grossProfitCents,
      grossProfitCents,
      netCashCents: receivedCents - spentCents,
    }
  })
}

export type ShelfLevel = {
  name: string
  quantity: number
  minimum: number | null
}

export function shelvesBelowMinimum(
  shelves: readonly ShelfLevel[],
): { name: string; quantity: number; minimum: number }[] {
  return shelves.flatMap((shelf) => {
    if (shelf.minimum == null) return []
    if (!Number.isSafeInteger(shelf.quantity) || !Number.isSafeInteger(shelf.minimum)) return []
    if (shelf.quantity >= shelf.minimum) return []
    return [{ name: shelf.name, quantity: shelf.quantity, minimum: shelf.minimum }]
  })
}

export type MaterialStock = {
  shelves: ShelfBalance[]
  filament: ProductionStock[]
  packaging: ProductionSku[]
}

export type SettlementLine = {
  id: string
  productId: string
  quantity: number
  unitPriceCents: number
  takenFromShelf: boolean
  productionStatus: ProductionStatus | null
  canceled: boolean
  availability: ShelfAvailability
}

export type SettlementOrder = {
  status: "draft" | "confirmed" | "ready" | "delivered" | "canceled"
  totalCents: number
  lines: SettlementLine[]
  payments: Payment[]
}

export type SettlementDecision =
  | { ok: true; order: SettlementOrder; stock: MaterialStock }
  | { ok: false; message: string }

function copyStock(stock: MaterialStock): MaterialStock {
  return {
    shelves: stock.shelves.map((item) => ({ productId: item.productId, quantity: item.quantity })),
    filament: stock.filament.map((item) => ({ type: item.type, color: item.color, grams: item.grams })),
    packaging: stock.packaging.map((item) => ({ id: item.id, quantity: item.quantity })),
  }
}

function copySettlement(order: SettlementOrder): SettlementOrder {
  return {
    status: order.status,
    totalCents: order.totalCents,
    payments: order.payments.map((payment) => ({ method: payment.method, amountCents: payment.amountCents })),
    lines: order.lines.map((line) => ({ ...line })),
  }
}

export function deliverOrder(input: {
  order: SettlementOrder
  stock: MaterialStock
  deliveredOn: string
}): SettlementDecision {
  if (input.order.status !== "confirmed" && input.order.status !== "ready") {
    return { ok: false, message: "Não foi possível entregar o pedido." }
  }
  if (!input.deliveredOn.trim()) return { ok: false, message: "Não foi possível entregar o pedido." }

  const order = copySettlement(input.order)
  order.status = "delivered"
  return { ok: true, order, stock: copyStock(input.stock) }
}

export function cancelOrderLine(input: {
  order: SettlementOrder
  lineId: string
  stock: MaterialStock
}): SettlementDecision {
  if (input.order.status === "delivered") return { ok: false, message: ALREADY_DELIVERED }
  if (input.order.status === "draft") return { ok: false, message: "Confirme o pedido antes de cancelar." }
  if (input.order.status === "canceled") return { ok: false, message: "Esse pedido já foi cancelado." }
  if (input.order.status !== "confirmed" && input.order.status !== "ready") {
    return { ok: false, message: "Não foi possível cancelar a linha." }
  }

  const order = copySettlement(input.order)
  const stock = copyStock(input.stock)
  const line = order.lines.find((item) => item.id === input.lineId)
  if (!line) return { ok: false, message: "Essa linha não está no pedido." }
  if (line.canceled) return { ok: false, message: "Essa linha já foi cancelada." }

  if (
    line.availability === "for_sale"
    && (line.takenFromShelf || line.productionStatus === "ready" || line.productionStatus === "handling")
  ) {
    const shelf = stock.shelves.find((item) => item.productId === line.productId)
    if (shelf) shelf.quantity += line.quantity
    else stock.shelves.push({ productId: line.productId, quantity: line.quantity })
  }

  line.canceled = true
  const active = order.lines.filter((item) => !item.canceled)
  if (active.length === 0) order.status = "canceled"
  else if (active.every((item) => item.takenFromShelf || item.productionStatus === "ready")) {
    order.status = "ready"
  } else {
    order.status = "confirmed"
  }

  return { ok: true, order, stock }
}
