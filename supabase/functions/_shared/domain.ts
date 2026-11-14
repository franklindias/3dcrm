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
