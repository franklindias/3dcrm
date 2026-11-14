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

  let grams = 0n
  let cents = 0n
  for (const entry of recent) {
    grams += BigInt(entry.purchase.grams)
    cents += BigInt(entry.purchase.amountCents)
  }

  return Number((cents * 1000n + grams / 2n) / grams)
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
