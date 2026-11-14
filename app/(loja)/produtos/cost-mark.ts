import { staleCost, type QuoteInput } from "@/supabase/functions/_shared/pricing"

type Stored = {
  filaments: { type: string; color: string; grams: number; centsPerKg: number }[]
  minutes: number
  watts: number
  machineCents: number
  usefulLifeHours: number
  kwhCents: number
  handlingMinutes: number
  laborCentsPerHour: number
  packaging: { skuId: number; quantity: number; unitCostCents: number }[]
  failureRate: string
  profitRate: string
  taxRate: string
}

export type LiveCosts = {
  kwhCents: number
  laborCentsPerHour: number
  failureRate: string
  printer: (id: number) => { watts: number; machineCents: number; usefulLifeHours: number } | null
  filamentCents: (type: string, color: string) => number | null
  skuCents: (skuId: number) => number | null
}

function integer(value: unknown): number | null {
  if (typeof value === "number" && Number.isSafeInteger(value)) return value
  if (typeof value === "string" && /^-?\d+$/.test(value.trim())) {
    const parsed = Number(value.trim())
    return Number.isSafeInteger(parsed) ? parsed : null
  }
  return null
}

function rate(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value.trim()
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) return String(value)
  return null
}

export function filamentKey(type: string, color: string): string {
  return `${type.trim().toLocaleLowerCase("pt-BR")}\u0000${color.trim().toLocaleLowerCase("pt-BR")}`
}

function readStored(value: unknown): Stored | null {
  let record = value
  if (typeof record === "string") {
    try {
      record = JSON.parse(record) as unknown
    } catch {
      return null
    }
  }
  if (!record || typeof record !== "object") return null
  const row = record as Record<string, unknown>
  const minutes = integer(row.minutes)
  const watts = integer(row.watts)
  const machineCents = integer(row.machineCents)
  const usefulLifeHours = integer(row.usefulLifeHours)
  const kwhCents = integer(row.kwhCents)
  const handlingMinutes = integer(row.handlingMinutes)
  const laborCentsPerHour = integer(row.laborCentsPerHour)
  const failureRate = rate(row.failureRate)
  const profitRate = rate(row.profitRate)
  const taxRate = rate(row.taxRate)
  if (
    minutes == null ||
    watts == null ||
    machineCents == null ||
    usefulLifeHours == null ||
    kwhCents == null ||
    handlingMinutes == null ||
    laborCentsPerHour == null ||
    !failureRate ||
    !profitRate ||
    !taxRate ||
    !Array.isArray(row.filaments) ||
    row.filaments.length === 0 ||
    !Array.isArray(row.packaging)
  ) {
    return null
  }

  const filaments: Stored["filaments"] = []
  for (const item of row.filaments) {
    if (!item || typeof item !== "object") return null
    const line = item as Record<string, unknown>
    const type = typeof line.type === "string" ? line.type.trim() : ""
    const color = typeof line.color === "string" ? line.color.trim() : ""
    const grams = integer(line.grams)
    const centsPerKg = integer(line.centsPerKg)
    if (!type || !color || grams == null || grams <= 0 || centsPerKg == null || centsPerKg < 0) return null
    filaments.push({ type, color, grams, centsPerKg })
  }

  const packaging: Stored["packaging"] = []
  for (const item of row.packaging) {
    if (!item || typeof item !== "object") return null
    const line = item as Record<string, unknown>
    const skuId = integer(line.skuId)
    const quantity = integer(line.quantity)
    const unitCostCents = integer(line.unitCostCents)
    if (skuId == null || skuId <= 0 || quantity == null || quantity <= 0 || unitCostCents == null || unitCostCents < 0) {
      return null
    }
    packaging.push({ skuId, quantity, unitCostCents })
  }

  return {
    filaments,
    minutes,
    watts,
    machineCents,
    usefulLifeHours,
    kwhCents,
    handlingMinutes,
    laborCentsPerHour,
    packaging,
    failureRate,
    profitRate,
    taxRate,
  }
}

function quoteOf(
  stored: Stored,
  costs: {
    kwhCents: number
    laborCentsPerHour: number
    failureRate: string
    watts: number
    machineCents: number
    usefulLifeHours: number
    filamentCents: (number | null)[]
    packagingCents: number[]
  },
): QuoteInput {
  return {
    filaments: stored.filaments.map((line, index) => ({
      grams: line.grams,
      centsPerKg: costs.filamentCents[index] ?? null,
    })),
    minutes: stored.minutes,
    watts: costs.watts,
    machineCents: costs.machineCents,
    usefulLifeHours: costs.usefulLifeHours,
    kwhCents: costs.kwhCents,
    handlingMinutes: stored.handlingMinutes,
    laborCentsPerHour: costs.laborCentsPerHour,
    packaging: stored.packaging.map((line, index) => ({
      quantity: line.quantity,
      unitCostCents: costs.packagingCents[index] ?? line.unitCostCents,
    })),
    failureRate: costs.failureRate,
    profitRate: stored.profitRate,
    taxRate: stored.taxRate,
  }
}

export function costMark(
  quoteInputs: unknown,
  suggestedCents: number | null,
  printerId: number | null,
  live: LiveCosts,
): string | null {
  if (suggestedCents == null || printerId == null) return null
  const stored = readStored(quoteInputs)
  const printer = live.printer(printerId)
  if (!stored || !printer) return null

  const packagingCents = stored.packaging.map((line) => live.skuCents(line.skuId))
  if (packagingCents.some((cents) => cents == null)) return null

  try {
    return staleCost(
      quoteOf(stored, {
        kwhCents: stored.kwhCents,
        laborCentsPerHour: stored.laborCentsPerHour,
        failureRate: stored.failureRate,
        watts: stored.watts,
        machineCents: stored.machineCents,
        usefulLifeHours: stored.usefulLifeHours,
        filamentCents: stored.filaments.map((line) => line.centsPerKg),
        packagingCents: stored.packaging.map((line) => line.unitCostCents),
      }),
      quoteOf(stored, {
        kwhCents: live.kwhCents,
        laborCentsPerHour: live.laborCentsPerHour,
        failureRate: live.failureRate,
        watts: printer.watts,
        machineCents: printer.machineCents,
        usefulLifeHours: printer.usefulLifeHours,
        filamentCents: stored.filaments.map((line) => live.filamentCents(line.type, line.color)),
        packagingCents: packagingCents as number[],
      }),
      suggestedCents,
    )
  } catch {
    return null
  }
}
