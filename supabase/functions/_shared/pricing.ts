// Única implementação da fórmula do ADR 0003.
// O custo do filamento entra como a média já gravada em centavos por kg
// (domain.ts). Esta função não recalcula essa média: converte gramas × média / 1000.

export type FilamentCost = {
  grams: number
  centsPerKg: number | null
}

export type PackagingCost = {
  quantity: number
  unitCostCents: number
}

export type QuoteInput = {
  filaments: readonly FilamentCost[]
  minutes: number
  watts: number
  machineCents: number
  usefulLifeHours: number
  kwhCents: number
  handlingMinutes: number
  laborCentsPerHour: number
  packaging: readonly PackagingCost[]
  failureRate: string
  profitRate: string
  taxRate: string
}

export type PriceMemory = {
  materialCents: number
  energyCents: number
  depreciationCents: number
  packagingCents: number
  handlingCents: number
  failureCents: number
  profitCents: number
  taxCents: number
}

export type QuoteRefusal = "filament_without_purchase" | "failure_rate" | "tax_rate" | "printer_life"

export type Quote =
  | { ok: true; suggestedCents: number; memory: PriceMemory }
  | { ok: false; reason: QuoteRefusal }

export type ShopRates = {
  failureRate: string
  profitRate: string
  taxRate: string
}

type Rational = {
  n: bigint
  d: bigint
}

const ONE: Rational = { n: 1n, d: 1n }
const ZERO: Rational = { n: 0n, d: 1n }

function gcd(left: bigint, right: bigint): bigint {
  let a = left < 0n ? -left : left
  let b = right < 0n ? -right : right
  while (b !== 0n) {
    const next = a % b
    a = b
    b = next
  }
  return a
}

function rat(numerator: bigint, denominator: bigint): Rational {
  if (denominator === 0n) throw new Error("Divisão por zero na fórmula.")
  let n = numerator
  let d = denominator
  if (d < 0n) {
    n = -n
    d = -d
  }
  const divisor = gcd(n, d)
  return { n: n / divisor, d: d / divisor }
}

function add(left: Rational, right: Rational): Rational {
  return rat(left.n * right.d + right.n * left.d, left.d * right.d)
}

function sub(left: Rational, right: Rational): Rational {
  return rat(left.n * right.d - right.n * left.d, left.d * right.d)
}

function mul(left: Rational, right: Rational): Rational {
  return rat(left.n * right.n, left.d * right.d)
}

function div(left: Rational, right: Rational): Rational {
  return rat(left.n * right.d, left.d * right.n)
}

function atLeastOne(rate: Rational): boolean {
  return rate.n >= rate.d
}

// Meio para cima, uma vez, no inteiro. Só valores não negativos.
function roundHalfUp(value: Rational): bigint {
  if (value.n < 0n) throw new Error("Parcela negativa na fórmula.")
  return (value.n * 2n + value.d) / (value.d * 2n)
}

function cents(value: bigint): number {
  if (value > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error("O preço não cabe em centavos.")
  return Number(value)
}

function whole(value: number, label: string): bigint {
  if (!Number.isSafeInteger(value)) throw new Error(`${label} precisa ser inteiro.`)
  return BigInt(value)
}

function parseRate(raw: string): Rational | null {
  const cleaned = raw.trim().replace(",", ".")
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null
  const [wholePart, fraction = ""] = cleaned.split(".")
  if (wholePart.length > 18 || fraction.length > 18) return null
  const denominator = 10n ** BigInt(fraction.length)
  return rat(BigInt(wholePart + fraction), denominator)
}

function requireRate(raw: string, label: string): Rational {
  const rate = parseRate(raw)
  if (!rate) throw new Error(`Informe ${label} como fração.`)
  return rate
}

export function ratesForNewProduct(shop: ShopRates): ShopRates {
  return {
    failureRate: shop.failureRate.trim(),
    profitRate: shop.profitRate.trim(),
    taxRate: shop.taxRate.trim(),
  }
}

export function quoteUnit(input: QuoteInput): Quote {
  for (const line of input.filaments) {
    if (line.centsPerKg == null) return { ok: false, reason: "filament_without_purchase" }
  }

  const failure = requireRate(input.failureRate, "a taxa de falha")
  if (atLeastOne(failure)) return { ok: false, reason: "failure_rate" }

  const tax = requireRate(input.taxRate, "a carga tributária")
  if (atLeastOne(tax)) return { ok: false, reason: "tax_rate" }

  const usefulLifeHours = whole(input.usefulLifeHours, "A vida útil")
  if (usefulLifeHours <= 0n) return { ok: false, reason: "printer_life" }

  const profit = requireRate(input.profitRate, "a taxa de lucro")
  const minutes = whole(input.minutes, "Os minutos")
  const watts = whole(input.watts, "A potência")
  const machineCents = whole(input.machineCents, "O preço da máquina")
  const kwhCents = whole(input.kwhCents, "O valor do kWh")
  const handlingMinutes = whole(input.handlingMinutes, "A manipulação")
  const laborCentsPerHour = whole(input.laborCentsPerHour, "O custo-hora")

  let material = ZERO
  for (const line of input.filaments) {
    const grams = whole(line.grams, "As gramas")
    const centsPerKg = whole(line.centsPerKg ?? 0, "O custo do filamento")
    material = add(material, rat(grams * centsPerKg, 1000n))
  }

  const energy = rat(watts * minutes * kwhCents, 60000n)
  const depreciation = rat(machineCents * minutes, usefulLifeHours * 60n)
  const handling = rat(handlingMinutes * laborCentsPerHour, 60n)

  let packagingTotal = 0n
  for (const line of input.packaging) {
    packagingTotal += whole(line.quantity, "A quantidade da embalagem") * whole(line.unitCostCents, "O custo da embalagem")
  }
  const packaging = rat(packagingTotal, 1n)

  const direct = [material, energy, depreciation, handling, packaging].reduce(add, ZERO)
  const withFailure = div(direct, sub(ONE, failure))
  const withProfit = mul(withFailure, add(ONE, profit))
  const exact = div(withProfit, sub(ONE, tax))

  return {
    ok: true,
    suggestedCents: cents(roundHalfUp(exact)),
    memory: {
      materialCents: cents(roundHalfUp(material)),
      energyCents: cents(roundHalfUp(energy)),
      depreciationCents: cents(roundHalfUp(depreciation)),
      packagingCents: cents(roundHalfUp(packaging)),
      handlingCents: cents(roundHalfUp(handling)),
      failureCents: cents(roundHalfUp(sub(withFailure, direct))),
      profitCents: cents(roundHalfUp(sub(withProfit, withFailure))),
      taxCents: cents(roundHalfUp(sub(exact, withProfit))),
    },
  }
}
