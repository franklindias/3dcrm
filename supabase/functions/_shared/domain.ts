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
