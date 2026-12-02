import { formatCentavos, formatRate } from "@/app/(loja)/ajustes/money"
import { formatCents } from "@/lib/money"
import { createClient } from "@/lib/supabase/server"

export type Availability = "for_sale" | "made_to_order"
export type CatalogFilter = Availability | "archived"

export type CatalogItem = {
  id: number
  name: string
  suggested: string | null
  suggestedCents: number | null
  base: string | null
  baseCents: number | null
  printMinutes: number
  staleCost: string | null
  archived: boolean
}

export type Choice = {
  id: string
  label: string
}

export type FilamentOption = {
  id: string
  type: string
  color: string
  label: string
}

export type FilamentDraft = {
  filamentId: string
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
  filamentOptions: FilamentOption[]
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

const emptyFilament: FilamentDraft = { filamentId: "", type: "", color: "", grams: "" }

function filamentKey(type: string, color: string): string {
  return `${type.trim().toLocaleLowerCase("pt-BR")}\u0000${color.trim().toLocaleLowerCase("pt-BR")}`
}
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

async function fetchMarks(productIds: number[]): Promise<Map<number, string | null>> {
  const marks = new Map<number, string | null>()
  const ids = [...new Set(productIds.filter((id) => Number.isInteger(id) && id > 0))]
  if (ids.length === 0) return marks

  const supabase = await createClient()
  const { data: sessionData } = await supabase.auth.getSession()
  const accessToken = sessionData.session?.access_token
  if (!accessToken) return marks

  const { data, error } = await supabase.functions.invoke("pricing", {
    body: { action: "marks", productIds: ids },
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (error || !data || typeof data !== "object" || !("marks" in data) || !Array.isArray((data as { marks: unknown }).marks)) {
    return marks
  }

  for (const item of (data as { marks: unknown[] }).marks) {
    if (!item || typeof item !== "object") continue
    const row = item as { productId?: unknown; staleCost?: unknown }
    const productId = asInt(row.productId as number | string | null | undefined)
    if (productId == null) continue
    marks.set(productId, typeof row.staleCost === "string" && row.staleCost.trim() ? row.staleCost : null)
  }
  return marks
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

export async function readCatalog(
  filter: CatalogFilter,
): Promise<{ items: CatalogItem[]; error: string | null }> {
  const supabase = await createClient()
  let query = supabase
    .from("products")
    .select("id, name, suggested_cents, base_cents, print_minutes, archived_at")
    .order("name", { ascending: true })
    .order("id", { ascending: true })

  if (filter === "archived") {
    query = query.not("archived_at", "is", null)
  } else {
    query = query.eq("availability", filter).is("archived_at", null)
  }

  const productsResult = await query

  if (productsResult.error) {
    return { items: [], error: "Não foi possível carregar os produtos. Recarregue a página." }
  }

  const rows = productsResult.data ?? []
  const marks = await fetchMarks(rows.flatMap((row) => {
    const id = asInt(row.id)
    return id == null ? [] : [id]
  }))

  const items = rows.flatMap((row) => {
    const id = asInt(row.id)
    if (id == null) return []
    const suggestedCents = asInt(row.suggested_cents)
    const baseCents = asInt(row.base_cents)
    return [{
      id,
      name: String(row.name),
      suggested: money(suggestedCents),
      suggestedCents,
      base: money(baseCents),
      baseCents,
      printMinutes: Math.max(0, asInt(row.print_minutes) ?? 0),
      staleCost: marks.get(id) ?? null,
      archived: row.archived_at != null,
    }]
  })
  return { items, error: null }
}

type ProductRow = {
  id: number
  name: string
  availability: string
  print_minutes: number | string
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

export async function readProductDraft(productId: number | null): Promise<
  { draft: ProductDraft; error: null } | { draft: null; error: string } | { draft: null; error: null }
> {
  const supabase = await createClient()
  const productQuery = productId == null
    ? Promise.resolve({ data: null, error: null })
    : supabase
        .from("products")
        .select(
          "id, name, availability, print_minutes, handling_minutes, failure_rate, profit_rate, tax_rate, suggested_cents, base_cents, quote_memory, quote_inputs, archived_at",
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

  const [settingsResult, printersResult, skusResult, productResult, filamentsResult, stockResult, packagingResult, filesResult, shelfResult] =
    await Promise.all([
      supabase
        .from("shop_settings")
        .select("kwh_centavos, failure_rate, profit_rate, tax_rate, labor_centavos_per_hour")
        .maybeSingle(),
      supabase
        .from("printers")
        .select("id, name, purchase_price_centavos, useful_life_hours, watts")
        .order("name", { ascending: true }),
      supabase.from("skus").select("id, name, unit_cost_cents").order("name", { ascending: true }),
      productQuery,
      productId == null
        ? Promise.resolve({ data: [], error: null })
        : supabase
            .from("product_filaments")
            .select("position, type, color, grams")
            .eq("product_id", productId)
            .order("position", { ascending: true }),
      supabase.from("filaments").select("id, type, color").order("type", { ascending: true }).order("color", { ascending: true }),
      productId == null
        ? Promise.resolve({ data: [], error: null })
        : supabase
            .from("product_packaging")
            .select("position, sku_id, quantity")
            .eq("product_id", productId)
            .order("position", { ascending: true }),
      filesQuery,
      shelfQuery,
    ])

  if (
    settingsResult.error ||
    printersResult.error ||
    skusResult.error ||
    productResult.error ||
    filamentsResult.error ||
    stockResult.error ||
    packagingResult.error ||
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
  const marks = productId == null ? new Map<number, string | null>() : await fetchMarks([productId])

  const filamentOptions: FilamentOption[] = (stockResult.data ?? []).flatMap((row) => {
    const id = asInt(row.id)
    if (id == null) return []
    const type = String(row.type)
    const color = String(row.color)
    return [{ id: String(id), type, color, label: `${type} · ${color}` }]
  })
  const optionByKey = new Map(filamentOptions.map((option) => [filamentKey(option.type, option.color), option]))
  const filaments = (filamentsResult.data ?? []).map((row) => {
    const match = optionByKey.get(filamentKey(String(row.type), String(row.color)))
    return {
      filamentId: match?.id ?? "",
      type: match?.type ?? "",
      color: match?.color ?? "",
      grams: String(asInt(row.grams) ?? ""),
    }
  })
  const packaging = (packagingResult.data ?? []).map((row) => ({
    skuId: String(row.sku_id),
    quantity: String(asInt(row.quantity) ?? ""),
  }))

  const printers = (printersResult.data ?? []).map((row) => {
    const name = String(row.name ?? "").trim() || "Impressora"
    const hours = asInt(row.useful_life_hours)
    const watts = asInt(row.watts)
    const integer = new Intl.NumberFormat("pt-BR")
    return {
      id: String(row.id),
      label: `${name} · ${hours == null ? "—" : integer.format(hours)} h · ${watts == null ? "—" : integer.format(watts)} W`,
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
      filamentOptions,
      minutes: product ? String(asInt(product.print_minutes) ?? "") : "",
      printerId: printers[0]?.id ?? "",
      packaging: packaging.length > 0 ? packaging : [emptyPackaging],
      handlingMinutes: product ? String(asInt(product.handling_minutes) ?? "") : "",
      base: baseCents == null ? "" : formatCentavos(baseCents),
      ratesLabel: ratesLabel(failure, profit, tax, stored),
      suggested: money(suggestedCents),
      memory: readMemory(product?.quote_memory),
      staleCost: productId == null ? null : marks.get(productId) ?? null,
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
}
