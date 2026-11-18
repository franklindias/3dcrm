import type { Availability, FilamentDraft, FilamentOption, PackagingDraft, ProductDraft } from "@/app/(loja)/produtos/read"

export type CalculatorSeed = {
  printerId: string
  minutes: string
  handlingMinutes: string
  availability: Availability
  filaments: { filamentId: string; grams: string }[]
  packaging: { skuId: string; quantity: string }[]
}

function allValues(value: string | string[] | undefined): string[] {
  if (value == null) return []
  return Array.isArray(value) ? value : [value]
}

function whole(raw: string): string {
  const text = raw.trim()
  return /^\d+$/.test(text) ? text : ""
}

export function productCreateHref(seed: CalculatorSeed): string {
  const query = new URLSearchParams()
  if (seed.printerId) query.set("impressora", seed.printerId)
  if (seed.minutes) query.set("minutos", seed.minutes)
  if (seed.handlingMinutes) query.set("manipulacao", seed.handlingMinutes)
  if (seed.availability === "made_to_order") query.set("disponibilidade", "made_to_order")
  for (const line of seed.filaments) {
    if (!line.filamentId && !line.grams) continue
    query.append("filamento", line.filamentId)
    query.append("gramas", line.grams)
  }
  for (const line of seed.packaging) {
    if (!line.skuId && !line.quantity) continue
    query.append("sku", line.skuId)
    query.append("qtd", line.quantity)
  }
  const text = query.toString()
  return text ? `/produtos/novo?${text}` : "/produtos/novo"
}

export function parseCalculatorSeed(
  params: Record<string, string | string[] | undefined>,
): CalculatorSeed | null {
  const filamentIds = allValues(params.filamento)
  const grams = allValues(params.gramas)
  const skuIds = allValues(params.sku)
  const quantities = allValues(params.qtd)
  const printerId = typeof params.impressora === "string" ? params.impressora.trim() : ""
  const minutes = typeof params.minutos === "string" ? whole(params.minutos) : ""
  const handlingMinutes = typeof params.manipulacao === "string" ? whole(params.manipulacao) : ""
  const availability =
    params.disponibilidade === "made_to_order" ? "made_to_order" : "for_sale"

  const filaments: CalculatorSeed["filaments"] = []
  const count = Math.max(filamentIds.length, grams.length)
  for (let index = 0; index < count; index += 1) {
    const filamentId = (filamentIds[index] ?? "").trim()
    const lineGrams = whole(grams[index] ?? "")
    if (!filamentId && !lineGrams) continue
    filaments.push({ filamentId, grams: lineGrams })
  }

  const packaging: CalculatorSeed["packaging"] = []
  const packCount = Math.max(skuIds.length, quantities.length)
  for (let index = 0; index < packCount; index += 1) {
    const skuId = (skuIds[index] ?? "").trim()
    const quantity = whole(quantities[index] ?? "")
    if (!skuId && !quantity) continue
    packaging.push({ skuId, quantity })
  }

  if (
    !printerId
    && !minutes
    && !handlingMinutes
    && filaments.length === 0
    && packaging.length === 0
    && availability === "for_sale"
  ) {
    return null
  }

  return {
    printerId,
    minutes,
    handlingMinutes,
    availability,
    filaments,
    packaging,
  }
}

function filamentLines(
  seed: CalculatorSeed,
  options: FilamentOption[],
): FilamentDraft[] {
  if (seed.filaments.length === 0) return [{ filamentId: "", type: "", color: "", grams: "" }]
  const byId = new Map(options.map((option) => [option.id, option]))
  return seed.filaments.map((line) => {
    const option = byId.get(line.filamentId)
    return {
      filamentId: option?.id ?? "",
      type: option?.type ?? "",
      color: option?.color ?? "",
      grams: line.grams,
    }
  })
}

function packagingLines(seed: CalculatorSeed): PackagingDraft[] {
  if (seed.packaging.length === 0) return [{ skuId: "", quantity: "" }]
  return seed.packaging.map((line) => ({ skuId: line.skuId, quantity: line.quantity }))
}

export function applyCalculatorSeed(draft: ProductDraft, seed: CalculatorSeed | null): ProductDraft {
  if (!seed) return draft
  const printerOk = seed.printerId && draft.printers.some((item) => item.id === seed.printerId)
  return {
    ...draft,
    availability: seed.availability,
    printerId: printerOk ? seed.printerId : draft.printerId,
    minutes: seed.minutes || draft.minutes,
    handlingMinutes: seed.handlingMinutes || draft.handlingMinutes,
    filaments: filamentLines(seed, draft.filamentOptions),
    packaging: packagingLines(seed),
  }
}
