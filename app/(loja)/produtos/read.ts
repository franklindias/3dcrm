import { cache } from "react"
import { formatCentavos, formatRate } from "@/app/(loja)/ajustes/money"
import { costMark, filamentKey, type LiveCosts } from "@/app/(loja)/produtos/cost-mark"
import { formatCents } from "@/lib/money"
import { createClient } from "@/lib/supabase/server"

export type Availability = "for_sale" | "made_to_order"

export type CatalogItem = {
  id: number
  name: string
  suggested: string | null
  base: string | null
  staleCost: string | null
  archived: boolean
}

export type Choice = {
  id: string
  label: string
}

export type FilamentDraft = {
  type: string
  color: string
  grams: string
}

export type PackagingDraft = {
  skuId: string
  quantity: string
}

export type MemoryLine = {
  label: string
  amount: string
}

export type ProductFileItem = {
  id: number
  name: string
  size: string
}

export type ProductDraft = {
  productId: number | null
  title: string
  backHref: string
  name: string
  availability: Availability
  filaments: FilamentDraft[]
  minutes: string
  printerId: string
  packaging: PackagingDraft[]
  handlingMinutes: string
  base: string
  ratesLabel: string
  suggested: string | null
  memory: MemoryLine[] | null
  staleCost: string | null
  printers: Choice[]
  skus: Choice[]
  files: ProductFileItem[]
  shelfQuantity: number
  shelfMinimum: number | null
  archived: boolean
}

const memoryFields = [
  ["materialCents", "Material"],
  ["energyCents", "Energia"],
  ["depreciationCents", "Depreciação"],
  ["packagingCents", "Embalagem"],
  ["handlingCents", "Manipulação"],
  ["failureCents", "Falha"],
  ["profitCents", "Lucro"],
  ["taxCents", "Tributo"],
] as const

const emptyFilament: FilamentDraft = { type: "", color: "", grams: "" }
const emptyPackaging: PackagingDraft = { skuId: "", quantity: "" }

function asInt(value: number | string | null | undefined): number | null {
  if (value == null || value === "") return null
  const parsed = typeof value === "number" ? value : Number(value)
  if (!Number.isSafeInteger(parsed)) return null
  return parsed
}

function money(cents: number | null): string | null {
  if (cents == null) return null
  return formatCents(cents)
}

function formatBytes(bytes: number): string {
  const format = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 })
  if (bytes < 1024) return `${new Intl.NumberFormat("pt-BR").format(bytes)} B`
  if (bytes < 1048576) return `${format.format(bytes / 1024)} KB`
  return `${format.format(bytes / 1048576)} MB`
}

function rateText(value: unknown): string {
  if (typeof value === "string" && value.trim()) return value.trim()
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) return String(value)
  return "0"
}

type SettingsCostRow = {
  kwh_centavos?: number | string | null
  labor_centavos_per_hour?: number | string | null
  failure_rate?: number | string | null
} | null

type PrinterCostRow = {
  id: number | string
  purchase_price_centavos: number | string
  useful_life_hours: number | string
  watts: number | string
}

type FilamentCostRow = {
  type: string
  color: string
  average_cents_per_kg: number | string | null
}

type SkuCostRow = {
  id: number | string
  unit_cost_cents: number | string
}

function liveCosts(
  settings: SettingsCostRow,
  printers: readonly PrinterCostRow[],
  filaments: readonly FilamentCostRow[],
  skus: readonly SkuCostRow[],
): LiveCosts {
  const printerMap = new Map<number, { watts: number; machineCents: number; usefulLifeHours: number }>()
  for (const row of printers) {
    const id = asInt(row.id)
    const watts = asInt(row.watts)
    const machineCents = asInt(row.purchase_price_centavos)
    const usefulLifeHours = asInt(row.useful_life_hours)
    if (id == null || watts == null || machineCents == null || usefulLifeHours == null) continue
    printerMap.set(id, { watts, machineCents, usefulLifeHours })
  }

  const filamentMap = new Map<string, number | null>()
  for (const row of filaments) {
    filamentMap.set(filamentKey(row.type, row.color), asInt(row.average_cents_per_kg))
  }

  const skuMap = new Map<number, number>()
  for (const row of skus) {
    const id = asInt(row.id)
    const cost = asInt(row.unit_cost_cents)
    if (id == null || cost == null) continue
    skuMap.set(id, cost)
  }

  return {
    kwhCents: asInt(settings?.kwh_centavos) ?? 0,
    laborCentsPerHour: asInt(settings?.labor_centavos_per_hour) ?? 0,
    failureRate: rateText(settings?.failure_rate),
    printer: (id) => printerMap.get(id) ?? null,
    filamentCents: (type, color) => filamentMap.get(filamentKey(type, color)) ?? null,
    skuCents: (skuId) => skuMap.get(skuId) ?? null,
  }
}

function readMemory(value: unknown): MemoryLine[] | null {
  if (!value || typeof value !== "object") return null
  const record = value as Record<string, unknown>
  const lines: MemoryLine[] = []
  for (const [key, label] of memoryFields) {
    const cents = asInt(record[key] as number | string | null | undefined)
    if (cents == null) return null
    lines.push({ label, amount: formatCents(cents) })
  }
  return lines
}

function ratesLabel(
  failure: unknown,
  profit: unknown,
  tax: unknown,
  stored: boolean,
): string {
  const origin = stored ? "Gravadas neste produto." : "Copiadas dos parâmetros da loja."
  return `Taxa de falha ${formatRate(failure as number | string)}. Taxa de lucro ${formatRate(profit as number | string)}. Carga tributária ${formatRate(tax as number | string)}. ${origin}`
}

export async function readCatalog(availability: Availability): Promise<{ items: CatalogItem[]; error: string | null }> {
  const supabase = await createClient()
  const [productsResult, settingsResult, printersResult, filamentsResult, skusResult] = await Promise.all([
    supabase
      .from("products")
      .select("id, name, suggested_cents, base_cents, printer_id, quote_inputs, archived_at")
      .eq("availability", availability)
      .order("name", { ascending: true })
      .order("id", { ascending: true }),
    supabase.from("shop_settings").select("kwh_centavos, labor_centavos_per_hour, failure_rate").maybeSingle(),
    supabase.from("printers").select("id, purchase_price_centavos, useful_life_hours, watts"),
    supabase.from("filaments").select("type, color, average_cents_per_kg"),
    supabase.from("skus").select("id, unit_cost_cents"),
  ])

  if (productsResult.error || settingsResult.error || printersResult.error || filamentsResult.error || skusResult.error) {
    return { items: [], error: "Não foi possível carregar os produtos. Recarregue a página." }
  }

  const live = liveCosts(
    settingsResult.data,
    (printersResult.data ?? []) as PrinterCostRow[],
    (filamentsResult.data ?? []) as FilamentCostRow[],
    (skusResult.data ?? []) as SkuCostRow[],
  )

  const items = (productsResult.data ?? []).map((row) => {
    const suggestedCents = asInt(row.suggested_cents)
    return {
      id: Number(row.id),
      name: String(row.name),
      suggested: money(suggestedCents),
      base: money(asInt(row.base_cents)),
      staleCost: costMark(row.quote_inputs, suggestedCents, asInt(row.printer_id), live),
      archived: row.archived_at != null,
    }
  })
  return { items, error: null }
}

type ProductRow = {
  id: number
  name: string
  availability: string
  print_minutes: number | string
  printer_id: number | string
  handling_minutes: number | string
  failure_rate: number | string
  profit_rate: number | string
  tax_rate: number | string
  suggested_cents: number | string | null
  base_cents: number | string | null
  quote_memory: unknown
  quote_inputs: unknown
  archived_at: string | null
}

export const readProductDraft = cache(async function readProductDraft(productId: number | null): Promise<
  { draft: ProductDraft; error: null } | { draft: null; error: string } | { draft: null; error: null }
> {
  const supabase = await createClient()
  const productQuery = productId == null
    ? Promise.resolve({ data: null, error: null })
    : supabase
        .from("products")
        .select(
          "id, name, availability, print_minutes, printer_id, handling_minutes, failure_rate, profit_rate, tax_rate, suggested_cents, base_cents, quote_memory, quote_inputs, archived_at",
        )
        .eq("id", productId)
        .maybeSingle()

  const filesQuery = productId == null
    ? Promise.resolve({ data: [], error: null })
    : supabase
        .from("product_files")
        .select("id, file_name, byte_size")
        .eq("product_id", productId)
        .order("id", { ascending: true })

  const shelfQuery = productId == null
    ? Promise.resolve({ data: null, error: null })
    : supabase.from("shelf_stock").select("quantity, minimum").eq("product_id", productId).maybeSingle()

  const [settingsResult, printersResult, skusResult, productResult, filamentsResult, packagingResult, averagesResult, filesResult, shelfResult] =
    await Promise.all([
      supabase
        .from("shop_settings")
        .select("kwh_centavos, failure_rate, profit_rate, tax_rate, labor_centavos_per_hour")
        .maybeSingle(),
      supabase
        .from("printers")
        .select("id, purchase_price_centavos, useful_life_hours, watts")
        .order("id", { ascending: true }),
      supabase.from("skus").select("id, name, unit_cost_cents").order("name", { ascending: true }),
      productQuery,
      productId == null
        ? Promise.resolve({ data: [], error: null })
        : supabase
            .from("product_filaments")
            .select("position, type, color, grams")
            .eq("product_id", productId)
            .order("position", { ascending: true }),
      productId == null
        ? Promise.resolve({ data: [], error: null })
        : supabase
            .from("product_packaging")
            .select("position, sku_id, quantity")
            .eq("product_id", productId)
            .order("position", { ascending: true }),
      supabase.from("filaments").select("type, color, average_cents_per_kg"),
      filesQuery,
      shelfQuery,
    ])

  if (
    settingsResult.error ||
    printersResult.error ||
    skusResult.error ||
    productResult.error ||
    filamentsResult.error ||
    packagingResult.error ||
    averagesResult.error ||
    filesResult.error ||
    shelfResult.error
  ) {
    return { draft: null, error: "Não foi possível abrir o produto. Recarregue a página." }
  }

  if (productId != null && !productResult.data) return { draft: null, error: null }

  const product = productResult.data as ProductRow | null
  const settings = settingsResult.data
  const stored = product != null
  const failure = stored ? product.failure_rate : (settings?.failure_rate ?? 0)
  const profit = stored ? product.profit_rate : (settings?.profit_rate ?? 0)
  const tax = stored ? product.tax_rate : (settings?.tax_rate ?? 0)
  const availability: Availability = product?.availability === "made_to_order" ? "made_to_order" : "for_sale"
  const suggestedCents = asInt(product?.suggested_cents)
  const baseCents = asInt(product?.base_cents)
  const live = liveCosts(
    settings,
    (printersResult.data ?? []) as PrinterCostRow[],
    (averagesResult.data ?? []) as FilamentCostRow[],
    (skusResult.data ?? []) as SkuCostRow[],
  )

  const filaments = (filamentsResult.data ?? []).map((row) => ({
    type: String(row.type),
    color: String(row.color),
    grams: String(asInt(row.grams) ?? ""),
  }))
  const packaging = (packagingResult.data ?? []).map((row) => ({
    skuId: String(row.sku_id),
    quantity: String(asInt(row.quantity) ?? ""),
  }))

  const printers = (printersResult.data ?? []).map((row) => {
    const price = asInt(row.purchase_price_centavos)
    const hours = asInt(row.useful_life_hours)
    const watts = asInt(row.watts)
    const integer = new Intl.NumberFormat("pt-BR")
    return {
      id: String(row.id),
      label: `${price == null ? "—" : formatCents(price)} · ${hours == null ? "—" : integer.format(hours)} h · ${watts == null ? "—" : integer.format(watts)} W`,
    }
  })
  const skus = (skusResult.data ?? []).map((row) => {
    const cost = asInt(row.unit_cost_cents)
    return {
      id: String(row.id),
      label: `${row.name} · ${cost == null ? "—" : formatCents(cost)}`,
    }
  })

  return {
    error: null,
    draft: {
      productId,
      title: product?.name ?? "Novo produto",
      backHref: availability === "made_to_order" ? "/produtos?filtro=encomenda" : "/produtos",
      name: product?.name ?? "",
      availability,
      filaments: filaments.length > 0 ? filaments : [emptyFilament],
      minutes: product ? String(asInt(product.print_minutes) ?? "") : "",
      printerId: product ? String(product.printer_id) : "",
      packaging: packaging.length > 0 ? packaging : [emptyPackaging],
      handlingMinutes: product ? String(asInt(product.handling_minutes) ?? "") : "",
      base: baseCents == null ? "" : formatCentavos(baseCents),
      ratesLabel: ratesLabel(failure, profit, tax, stored),
      suggested: money(suggestedCents),
      memory: readMemory(product?.quote_memory),
      staleCost: product
        ? costMark(product.quote_inputs, suggestedCents, asInt(product.printer_id), live)
        : null,
      printers,
      skus,
      shelfQuantity: asInt(shelfResult.data?.quantity) ?? 0,
      shelfMinimum: asInt(shelfResult.data?.minimum),
      archived: product?.archived_at != null,
      files: (filesResult.data ?? []).flatMap((row) => {
        const id = asInt(row.id)
        const size = asInt(row.byte_size)
        if (id == null || size == null) return []
        return [{ id, name: String(row.file_name), size: formatBytes(size) }]
      }),
    },
  }
})
