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
