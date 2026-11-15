import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.119.0"
import { z } from "npm:zod@3.25.76"
import {
  quoteUnit,
  ratesForNewProduct,
  staleCost,
  type PriceMemory,
  type PricedInputs,
  type QuoteInput,
  type QuoteRefusal,
  type ShopRates,
} from "../_shared/pricing.ts"
import { corsHeaders, preflight } from "../_shared/cors.ts"

const knownErrors = [
  "Entre de novo para salvar o produto.",
  "Informe o nome do produto.",
  "Escolha se o produto está à venda ou sob encomenda.",
  "Escolha uma impressora da loja.",
  "Informe ao menos uma linha de filamento.",
  "Confira as embalagens.",
  "Escolha uma embalagem da loja.",
  "Não foi possível salvar o produto.",
  "Não foi possível recalcular o preço.",
  "Não foi possível ler os parâmetros da loja.",
  "Não foi possível ler o filamento.",
  "ainda não tem compra",
  "A taxa de falha precisa ser menor que 1.",
  "A carga tributária precisa ser menor que 1.",
  "A vida útil da impressora precisa ser maior que zero.",
  "Confira nome, composição e impressora.",
  "Informe a taxa de falha como fração.",
  "Informe a carga tributária como fração.",
  "Informe a taxa de lucro como fração.",
  "Não foi possível ler o custo.",
]

const filamentLine = z.object({
  type: z.string().trim().min(1).max(80),
  color: z.string().trim().min(1).max(80),
  grams: z.number().int().positive(),
})

const packagingLine = z.object({
  skuId: z.number().int().positive(),
  quantity: z.number().int().positive(),
})

const composition = {
  productId: z.number().int().positive().nullable(),
  name: z.string().trim().min(1).max(120),
  availability: z.enum(["for_sale", "made_to_order"]),
  filaments: z.array(filamentLine).min(1).max(12),
  minutes: z.number().int().nonnegative(),
  printerId: z.number().int().positive(),
  packaging: z.array(packagingLine).max(12),
  handlingMinutes: z.number().int().nonnegative(),
}

const requestBody = z.union([
  z.object({ action: z.literal("preview"), ...composition, name: z.string().trim().max(120) }),
  z.object({ action: z.literal("calculate"), ...composition }),
  z.object({
    action: z.literal("save"),
    ...composition,
    baseCents: z.number().int().nonnegative().nullable(),
  }),
  z.object({ action: z.literal("recalculate"), productId: z.number().int().positive() }),
  z.object({
    action: z.literal("marks"),
    productIds: z.array(z.number().int().positive()).max(200),
  }),
])

type Command = z.infer<typeof requestBody>

type DbError = { message: string }

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: corsHeaders })
}

function publicMessage(message: string, fallback: string): string {
  const known = knownErrors.find((item) => message.includes(item))
  if (!known) return fallback
  if (known === "ainda não tem compra") return message
  return known
}

function asInt(value: number | string, label: string): number {
  const parsed = typeof value === "number" ? value : Number(value)
  if (!Number.isSafeInteger(parsed)) throw new Error(label)
  return parsed
}

function rateText(value: unknown): string {
  if (typeof value === "string" && value.trim()) return value.trim()
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) return String(value)
  return "0"
}

function publishableKey(): string | null {
  const direct = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY")
  if (direct) return direct
  const raw = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS")
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as Record<string, string>
    return parsed.default ?? Object.values(parsed)[0] ?? null
  } catch {
    return null
  }
}

function refusalMessage(reason: QuoteRefusal, missing: { type: string; color: string } | undefined): string {
  if (reason === "filament_without_purchase") {
    const name = missing ? `${missing.type} ${missing.color}` : "Esse filamento"
    return `${name} ainda não tem compra. Lance a compra para calcular.`
  }
  if (reason === "failure_rate") {
    return "A taxa de falha precisa ser menor que 1. Ajuste os parâmetros da loja."
  }
  if (reason === "tax_rate") {
    return "A carga tributária precisa ser menor que 1. Ajuste os parâmetros da loja."
  }
  return "A vida útil da impressora precisa ser maior que zero."
}

async function storedCentsPerKg(supabase: SupabaseClient, type: string, color: string): Promise<number | null> {
  const { data, error } = await supabase
    .from("filaments")
    .select("average_cents_per_kg")
    .eq("type_key", type.trim().toLocaleLowerCase("pt-BR"))
    .eq("color_key", color.trim().toLocaleLowerCase("pt-BR"))
    .maybeSingle()

  if (error) throw new Error("Não foi possível ler o filamento.")
  if (!data || data.average_cents_per_kg == null) return null
  return asInt(data.average_cents_per_kg, "Não foi possível ler o filamento.")
}

async function loadPrinter(supabase: SupabaseClient, printerId: number) {
  const { data, error } = await supabase
    .from("printers")
    .select("purchase_price_centavos, useful_life_hours, watts")
    .eq("id", printerId)
    .maybeSingle()

  if (error || !data) throw new Error("Escolha uma impressora da loja.")
  return {
    machineCents: asInt(data.purchase_price_centavos, "Escolha uma impressora da loja."),
    usefulLifeHours: asInt(data.useful_life_hours, "Escolha uma impressora da loja."),
    watts: asInt(data.watts, "Escolha uma impressora da loja."),
  }
}

async function loadShop(supabase: SupabaseClient) {
  const { data, error } = await supabase
    .from("shop_settings")
    .select("kwh_centavos, failure_rate, profit_rate, tax_rate, labor_centavos_per_hour")
    .maybeSingle()

  if (error) throw new Error("Não foi possível ler os parâmetros da loja.")
  return {
    kwhCents: data ? asInt(data.kwh_centavos, "Não foi possível ler os parâmetros da loja.") : 0,
    laborCentsPerHour: data ? asInt(data.labor_centavos_per_hour, "Não foi possível ler os parâmetros da loja.") : 0,
    rates: ratesForNewProduct({
      failureRate: rateText(data?.failure_rate),
      profitRate: rateText(data?.profit_rate),
      taxRate: rateText(data?.tax_rate),
    }),
  }
}

async function ratesForQuote(
  supabase: SupabaseClient,
  productId: number | null,
  shopRates: ShopRates,
): Promise<ShopRates> {
  if (productId == null) return shopRates
  const { data, error } = await supabase
    .from("products")
    .select("profit_rate, tax_rate")
    .eq("id", productId)
    .maybeSingle()

  if (error || !data) throw new Error("Não foi possível salvar o produto.")
  return {
    failureRate: shopRates.failureRate,
    profitRate: rateText(data.profit_rate),
    taxRate: rateText(data.tax_rate),
  }
}

async function packagingCosts(
  supabase: SupabaseClient,
  lines: readonly { skuId: number; quantity: number }[],
) {
  if (lines.length === 0) return []
  const { data, error } = await supabase
    .from("skus")
    .select("id, unit_cost_cents")
    .in("id", lines.map((line) => line.skuId))

  if (error) throw new Error("Escolha uma embalagem da loja.")
  const costs = new Map<number, number>()
  for (const row of data ?? []) {
    costs.set(Number(row.id), asInt(row.unit_cost_cents, "Escolha uma embalagem da loja."))
  }
  return lines.map((line) => {
    const unitCostCents = costs.get(line.skuId)
    if (unitCostCents == null) throw new Error("Escolha uma embalagem da loja.")
    return { quantity: line.quantity, unitCostCents }
  })
}

async function persist(
  supabase: SupabaseClient,
  command: Extract<Command, { action: "calculate" | "save" }>,
  quote: { suggestedCents: number; memory: PriceMemory } | null,
  baseCents: number | null,
  rates: ShopRates,
  inputs: PricedInputs | null,
  keepBase: boolean,
): Promise<number> {
  const { data, error } = await supabase.rpc("save_priced_product", {
    p_id: command.productId,
    p_name: command.name,
    p_availability: command.availability,
    p_print_minutes: command.minutes,
    p_printer_id: command.printerId,
    p_handling_minutes: command.handlingMinutes,
    p_failure_rate: rates.failureRate,
    p_profit_rate: rates.profitRate,
    p_tax_rate: rates.taxRate,
    p_suggested_cents: quote?.suggestedCents ?? null,
    p_base_cents: quote && !keepBase ? quote.suggestedCents : baseCents,
    p_memory: quote?.memory ?? null,
    p_filaments: command.filaments,
    p_packaging: command.packaging,
    p_keep_quote: quote == null,
    p_quote_inputs: inputs,
    p_keep_base: keepBase,
  })

  if (error) throw new Error((error as DbError).message)
  const saved = data as { productId?: number | string } | null
  const productId = typeof saved?.productId === "number" ? saved.productId : Number(saved?.productId)
  if (!Number.isSafeInteger(productId) || productId <= 0) {
    throw new Error("Não foi possível salvar o produto.")
  }
  return productId
}

type Composition = Extract<Command, { action: "calculate" | "save" | "preview" }>

async function loadQuote(supabase: SupabaseClient, command: Composition) {
  const shop = await loadShop(supabase)
  const [printer, rates, packaging, filamentCosts] = await Promise.all([
    loadPrinter(supabase, command.printerId),
    ratesForQuote(supabase, command.productId, shop.rates),
    packagingCosts(supabase, command.packaging),
    Promise.all(
      command.filaments.map(async (line) => ({
        line,
        centsPerKg: await storedCentsPerKg(supabase, line.type, line.color),
      })),
    ),
  ])

  const missing = filamentCosts.find((item) => item.centsPerKg == null)?.line
  const quote = quoteUnit({
    filaments: filamentCosts.map((item) => ({ grams: item.line.grams, centsPerKg: item.centsPerKg })),
    minutes: command.minutes,
    watts: printer.watts,
    machineCents: printer.machineCents,
    usefulLifeHours: printer.usefulLifeHours,
    kwhCents: shop.kwhCents,
    handlingMinutes: command.handlingMinutes,
    laborCentsPerHour: shop.laborCentsPerHour,
    packaging,
    failureRate: rates.failureRate,
    profitRate: rates.profitRate,
    taxRate: rates.taxRate,
  })

  if (!quote.ok) return { error: refusalMessage(quote.reason, missing) }

  const inputs: PricedInputs = {
    filaments: filamentCosts.map((item) => {
      if (item.centsPerKg == null) throw new Error("Não foi possível ler o filamento.")
      return {
        type: item.line.type,
        color: item.line.color,
        grams: item.line.grams,
        centsPerKg: item.centsPerKg,
      }
    }),
    minutes: command.minutes,
    watts: printer.watts,
    machineCents: printer.machineCents,
    usefulLifeHours: printer.usefulLifeHours,
    kwhCents: shop.kwhCents,
    handlingMinutes: command.handlingMinutes,
    laborCentsPerHour: shop.laborCentsPerHour,
    packaging: command.packaging.map((line, index) => ({
      skuId: line.skuId,
      quantity: line.quantity,
      unitCostCents: packaging[index].unitCostCents,
    })),
    failureRate: rates.failureRate,
    profitRate: rates.profitRate,
    taxRate: rates.taxRate,
  }

  return { quote, inputs, rates }
}

async function calculate(supabase: SupabaseClient, command: Extract<Command, { action: "calculate" }>): Promise<Response> {
  const loaded = await loadQuote(supabase, command)
  if ("error" in loaded) return json({ error: loaded.error }, 400)

  const productId = await persist(supabase, command, loaded.quote, loaded.quote.suggestedCents, loaded.rates, loaded.inputs, false)
  return json({ productId, suggestedCents: loaded.quote.suggestedCents, baseCents: loaded.quote.suggestedCents })
}

async function preview(supabase: SupabaseClient, command: Extract<Command, { action: "preview" }>): Promise<Response> {
  const loaded = await loadQuote(supabase, command)
  if ("error" in loaded) return json({ error: loaded.error }, 400)
  return json({ suggestedCents: loaded.quote.suggestedCents, memory: loaded.quote.memory })
}

async function save(supabase: SupabaseClient, command: Extract<Command, { action: "save" }>): Promise<Response> {
  const shop = await loadShop(supabase)
  const productId = await persist(supabase, command, null, command.baseCents, shop.rates, null, false)
  return json({ productId })
}

async function recalculate(supabase: SupabaseClient, productId: number): Promise<Response> {
  const refused = "Não foi possível recalcular o preço."
  const [{ data: product, error: productError }, { data: filaments, error: filamentError }, { data: packaging, error: packagingError }] =
    await Promise.all([
      supabase
        .from("products")
        .select("name, availability, print_minutes, printer_id, handling_minutes, base_cents")
        .eq("id", productId)
        .maybeSingle(),
      supabase.from("product_filaments").select("type, color, grams, position").eq("product_id", productId).order("position"),
      supabase.from("product_packaging").select("sku_id, quantity, position").eq("product_id", productId).order("position"),
    ])

  if (productError || filamentError || packagingError || !product || !filaments?.length) throw new Error(refused)
  if (product.availability !== "for_sale" && product.availability !== "made_to_order") throw new Error(refused)

  const command: Extract<Command, { action: "calculate" }> = {
    action: "calculate",
    productId,
    name: String(product.name),
    availability: product.availability,
    filaments: filaments.map((row) => ({
      type: String(row.type),
      color: String(row.color),
      grams: asInt(row.grams, refused),
    })),
    minutes: asInt(product.print_minutes, refused),
    printerId: asInt(product.printer_id, refused),
    packaging: (packaging ?? []).map((row) => ({
      skuId: asInt(row.sku_id, refused),
      quantity: asInt(row.quantity, refused),
    })),
    handlingMinutes: asInt(product.handling_minutes, refused),
  }

  const loaded = await loadQuote(supabase, command)
  if ("error" in loaded) return json({ error: loaded.error }, 400)

  const baseCents = product.base_cents == null ? null : asInt(product.base_cents, refused)
  const savedId = await persist(supabase, command, loaded.quote, baseCents, loaded.rates, loaded.inputs, true)
  return json({ productId: savedId, suggestedCents: loaded.quote.suggestedCents, baseCents })
}

type StoredQuote = {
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

type LiveCosts = {
  kwhCents: number
  laborCentsPerHour: number
  failureRate: string
  printer: (id: number) => { watts: number; machineCents: number; usefulLifeHours: number } | null
  filamentCents: (type: string, color: string) => number | null
  skuCents: (skuId: number) => number | null
}

function nullableInt(value: unknown): number | null {
  if (typeof value === "number" && Number.isSafeInteger(value)) return value
  if (typeof value === "string" && /^-?\d+$/.test(value.trim())) {
    const parsed = Number(value.trim())
    return Number.isSafeInteger(parsed) ? parsed : null
  }
  return null
}

function optionalRate(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value.trim()
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) return String(value)
  return null
}

function filamentKey(type: string, color: string): string {
  return `${type.trim().toLocaleLowerCase("pt-BR")}\u0000${color.trim().toLocaleLowerCase("pt-BR")}`
}

function readStored(value: unknown): StoredQuote | null {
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
  const minutes = nullableInt(row.minutes)
  const watts = nullableInt(row.watts)
  const machineCents = nullableInt(row.machineCents)
  const usefulLifeHours = nullableInt(row.usefulLifeHours)
  const kwhCents = nullableInt(row.kwhCents)
  const handlingMinutes = nullableInt(row.handlingMinutes)
  const laborCentsPerHour = nullableInt(row.laborCentsPerHour)
  const failureRate = optionalRate(row.failureRate)
  const profitRate = optionalRate(row.profitRate)
  const taxRate = optionalRate(row.taxRate)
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

  const filaments: StoredQuote["filaments"] = []
  for (const item of row.filaments) {
    if (!item || typeof item !== "object") return null
    const line = item as Record<string, unknown>
    const type = typeof line.type === "string" ? line.type.trim() : ""
    const color = typeof line.color === "string" ? line.color.trim() : ""
    const grams = nullableInt(line.grams)
    const centsPerKg = nullableInt(line.centsPerKg)
    if (!type || !color || grams == null || grams <= 0 || centsPerKg == null || centsPerKg < 0) return null
    filaments.push({ type, color, grams, centsPerKg })
  }

  const packaging: StoredQuote["packaging"] = []
  for (const item of row.packaging) {
    if (!item || typeof item !== "object") return null
    const line = item as Record<string, unknown>
    const skuId = nullableInt(line.skuId)
    const quantity = nullableInt(line.quantity)
    const unitCostCents = nullableInt(line.unitCostCents)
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
  stored: StoredQuote,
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

function costMark(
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

async function markProducts(supabase: SupabaseClient, productIds: number[]): Promise<Response> {
  const ids = [...new Set(productIds)]
  if (ids.length === 0) return json({ marks: [] })

  const [productsResult, settingsResult, printersResult, filamentsResult, skusResult] = await Promise.all([
    supabase.from("products").select("id, suggested_cents, printer_id, quote_inputs").in("id", ids),
    supabase.from("shop_settings").select("kwh_centavos, labor_centavos_per_hour, failure_rate").maybeSingle(),
    supabase.from("printers").select("id, purchase_price_centavos, useful_life_hours, watts"),
    supabase.from("filaments").select("type, color, average_cents_per_kg"),
    supabase.from("skus").select("id, unit_cost_cents"),
  ])
  if (productsResult.error || settingsResult.error || printersResult.error || filamentsResult.error || skusResult.error) {
    throw new Error("Não foi possível ler o custo.")
  }

  const printerMap = new Map<number, { watts: number; machineCents: number; usefulLifeHours: number }>()
  for (const row of printersResult.data ?? []) {
    const id = nullableInt(row.id)
    const watts = nullableInt(row.watts)
    const machineCents = nullableInt(row.purchase_price_centavos)
    const usefulLifeHours = nullableInt(row.useful_life_hours)
    if (id == null || watts == null || machineCents == null || usefulLifeHours == null) continue
    printerMap.set(id, { watts, machineCents, usefulLifeHours })
  }
  const filamentMap = new Map<string, number | null>()
  for (const row of filamentsResult.data ?? []) {
    filamentMap.set(filamentKey(String(row.type), String(row.color)), nullableInt(row.average_cents_per_kg))
  }
  const skuMap = new Map<number, number>()
  for (const row of skusResult.data ?? []) {
    const id = nullableInt(row.id)
    const cost = nullableInt(row.unit_cost_cents)
    if (id == null || cost == null) continue
    skuMap.set(id, cost)
  }
  const settings = settingsResult.data
  const live: LiveCosts = {
    kwhCents: nullableInt(settings?.kwh_centavos) ?? 0,
    laborCentsPerHour: nullableInt(settings?.labor_centavos_per_hour) ?? 0,
    failureRate: optionalRate(settings?.failure_rate) ?? "0",
    printer: (id) => printerMap.get(id) ?? null,
    filamentCents: (type, color) => filamentMap.get(filamentKey(type, color)) ?? null,
    skuCents: (skuId) => skuMap.get(skuId) ?? null,
  }

  const byId = new Map<number, { suggested_cents: unknown; printer_id: unknown; quote_inputs: unknown }>()
  for (const row of productsResult.data ?? []) {
    const id = nullableInt(row.id)
    if (id == null) continue
    byId.set(id, row)
  }

  return json({
    marks: ids.map((productId) => {
      const row = byId.get(productId)
      return {
        productId,
        staleCost: row
          ? costMark(row.quote_inputs, nullableInt(row.suggested_cents), nullableInt(row.printer_id), live)
          : null,
      }
    }),
  })
}

Deno.serve(async (req) => {
  const options = preflight(req)
  if (options) return options
  if (req.method !== "POST") return json({ error: "Confira nome, composição e impressora." }, 405)

  const authorization = req.headers.get("Authorization") ?? ""
  const token = authorization.replace(/^Bearer\s+/i, "")
  const url = Deno.env.get("SUPABASE_URL")
  const key = publishableKey()
  if (!authorization.toLowerCase().startsWith("bearer ") || !token || !url || !key) {
    return json({ error: "Entre de novo para salvar o produto." }, 401)
  }

  const supabase = createClient(url, key, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
  const { data: userData, error: userError } = await supabase.auth.getUser(token)
  if (userError || !userData.user) return json({ error: "Entre de novo para salvar o produto." }, 401)

  let payload: unknown
  try {
    payload = await req.json()
  } catch {
    return json({ error: "Confira nome, composição e impressora." }, 400)
  }

  const parsed = requestBody.safeParse(payload)
  if (!parsed.success) return json({ error: "Confira nome, composição e impressora." }, 400)

  try {
    if (parsed.data.action === "preview") return await preview(supabase, parsed.data)
    if (parsed.data.action === "marks") return await markProducts(supabase, parsed.data.productIds)
    if (parsed.data.action === "calculate") return await calculate(supabase, parsed.data)
    if (parsed.data.action === "recalculate") return await recalculate(supabase, parsed.data.productId)
    return await save(supabase, parsed.data)
  } catch (error) {
    const message = error instanceof Error ? error.message : ""
    const status = knownErrors.some((item) => message.includes(item)) ? 400 : 500
    return json({ error: publicMessage(message, "Não foi possível salvar o produto.") }, status)
  }
})
