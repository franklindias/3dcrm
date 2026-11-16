import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.119.0"
import { z } from "npm:zod@3.25.76"
import {
  adjustFilament,
  adjustShelf,
  adjustSku,
  archiveProduct,
  deleteProduct,
  purchaseSku,
  recordFilamentPurchase,
  setSkuMinimum,
  type FilamentLot,
  type FilamentStock,
  type ShelfAvailability,
  type Sku,
} from "../_shared/domain.ts"
import { corsHeaders, preflight } from "../_shared/cors.ts"

const knownErrors = [
  "Informe o tipo e a cor.",
  "Informe o motivo do ajuste.",
  "Informe quantos gramas entram ou saem.",
  "A compra precisa de gramas.",
  "Informe o valor da compra.",
  "A média precisa de ao menos uma compra.",
  "Não há saldo desse filamento para ajustar.",
  "Entre de novo para lançar.",
  "Confira tipo, cor, data, gramas e valor.",
  "Confira tipo, cor, gramas e motivo.",
  "Não foi possível ler os parâmetros da loja.",
  "Informe quantas peças entram ou saem.",
  "Produto sob encomenda não tem prateleira.",
  "A prateleira não cobre essa saída.",
  "A prateleira precisa estar em zero para arquivar.",
  "A prateleira precisa estar em zero para apagar.",
  "Esse produto já entrou em pedido, orçamento ou reposição. Arquive em vez de apagar.",
  "Esse produto está arquivado.",
  "Escolha um produto da loja.",
  "Confira a quantidade e o motivo.",
  "Não foi possível ajustar a prateleira.",
  "Não foi possível arquivar o produto.",
  "Não foi possível apagar o produto.",
  "Ajuste a prateleira antes de marcar o mínimo.",
  "Informe o mínimo da prateleira.",
  "Não foi possível marcar o mínimo.",
]

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(isRealDate)

const filamentPurchase = z.object({
  action: z.literal("purchase"),
  type: z.string().trim().min(1),
  color: z.string().trim().min(1),
  purchasedOn: isoDate,
  grams: z.number().int().positive(),
  amountCents: z.number().int().positive(),
})

const filamentAdjustment = z.object({
  action: z.literal("adjust"),
  type: z.string().trim().min(1),
  color: z.string().trim().min(1),
  gramsDelta: z.number().int().refine((value) => value !== 0),
  reason: z.string().trim().min(1),
})

const skuPurchase = z.object({
  action: z.literal("purchase"),
  name: z.string().trim().min(1).max(120),
  quantity: z.number().int().positive(),
  unitCostCents: z.number().int().positive(),
  occurredOn: isoDate,
})

const skuAdjustment = z.object({
  action: z.literal("adjust"),
  skuId: z.number().int().positive(),
  quantity: z.number().int().nonnegative(),
  reason: z.string().trim().min(1).max(280),
})

const skuMinimum = z.object({
  action: z.literal("set_minimum"),
  skuId: z.number().int().positive(),
  minimum: z.number().int().nonnegative(),
})

const shelfAdjustment = z.object({
  action: z.literal("adjust_shelf"),
  productId: z.number().int().positive(),
  delta: z.number().int().refine((value) => value !== 0),
  reason: z.string().trim().min(1).max(280),
})

const productArchive = z.object({
  action: z.literal("archive_product"),
  productId: z.number().int().positive(),
})

const productDelete = z.object({
  action: z.literal("delete_product"),
  productId: z.number().int().positive(),
})

const shelfMinimum = z.object({
  action: z.literal("set_shelf_minimum"),
  productId: z.number().int().positive(),
  minimum: z.number().int().nonnegative(),
})

const requestBody = z.union([
  filamentPurchase,
  filamentAdjustment,
  skuPurchase,
  skuAdjustment,
  skuMinimum,
  shelfAdjustment,
  shelfMinimum,
  productArchive,
  productDelete,
])

type DbError = { code?: string; message: string }

type FilamentRow = {
  id: number
  type: string
  color: string
  grams: number
  average_cents_per_kg: number | string | null
}

type PurchaseRow = {
  purchased_on: string
  grams: number | string
  amount_cents: number | string
}

type SkuRow = {
  id: number
  name: string
  quantity: number
  unit_cost_cents: number | string
  minimum: number | null
}

function isRealDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split("-").map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: corsHeaders })
}

function publicMessage(message: string, fallback: string): string {
  return knownErrors.find((item) => message.includes(item)) ?? fallback
}

function asInt(value: number | string): number {
  const parsed = typeof value === "number" ? value : Number(value)
  if (!Number.isSafeInteger(parsed)) {
    throw new Error("Não foi possível ler o saldo do filamento.")
  }
  return parsed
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

function toSku(row: SkuRow): Sku {
  return {
    name: row.name,
    quantity: Number(row.quantity),
    unitCostCents: Number(row.unit_cost_cents),
    minimum: row.minimum === null ? null : Number(row.minimum),
  }
}

async function filamentPurchaseWindow(supabase: SupabaseClient): Promise<number> {
  const { data, error } = await supabase.from("shop_settings").select("filament_purchase_count").limit(1).maybeSingle()
  if (error) {
    const dbError = error as DbError
    const missing = dbError.code === "PGRST205" || dbError.code === "42P01" || dbError.code === "PGRST204" || dbError.code === "42703"
    if (missing || /shop_settings|filament_purchase_count|schema cache|does not exist|Could not find/i.test(dbError.message)) {
      return 3
    }
    throw new Error("Não foi possível ler os parâmetros da loja.")
  }
  if (!data) return 3
  const raw = data.filament_purchase_count
  if (raw == null || raw === "") return 3
  const window = typeof raw === "number" ? raw : Number(raw)
  if (!Number.isInteger(window) || window < 1) return 3
  return window
}

async function loadStock(
  supabase: SupabaseClient,
  type: string,
  color: string,
  purchaseWindow: number,
): Promise<FilamentStock[]> {
  const { data: filament, error } = await supabase
    .from("filaments")
    .select("id, type, color, grams, average_cents_per_kg")
    .eq("type_key", type.toLocaleLowerCase("pt-BR"))
    .eq("color_key", color.toLocaleLowerCase("pt-BR"))
    .maybeSingle()

  if (error) throw new Error("Não foi possível ler o saldo do filamento.")
  if (!filament) return []

  const row = filament as FilamentRow
  const { data: purchases, error: purchaseError } = await supabase
    .from("filament_purchases")
    .select("purchased_on, grams, amount_cents")
    .eq("filament_id", row.id)
    .order("purchased_on", { ascending: false })
    .order("id", { ascending: false })
    .limit(purchaseWindow)

  if (purchaseError) throw new Error("Não foi possível ler o saldo do filamento.")

  const lots: FilamentLot[] = ((purchases ?? []) as PurchaseRow[]).reverse().map((purchase) => ({
    purchasedOn: purchase.purchased_on,
    grams: asInt(purchase.grams),
    amountCents: asInt(purchase.amount_cents),
  }))

  return [
    {
      type: row.type,
      color: row.color,
      grams: asInt(row.grams),
      averageCentsPerKg: row.average_cents_per_kg == null ? null : asInt(row.average_cents_per_kg),
      purchases: lots,
    },
  ]
}

async function buyFilament(
  supabase: SupabaseClient,
  command: { type: string; color: string; purchasedOn: string; grams: number; amountCents: number },
): Promise<Response> {
  const purchaseWindow = await filamentPurchaseWindow(supabase)
  const stock = await loadStock(supabase, command.type, command.color, purchaseWindow)
  const result = recordFilamentPurchase(stock, command, purchaseWindow)
  const filament = result.stock.find(
    (item) =>
      item.type.toLocaleLowerCase("pt-BR") === command.type.toLocaleLowerCase("pt-BR") &&
      item.color.toLocaleLowerCase("pt-BR") === command.color.toLocaleLowerCase("pt-BR"),
  )
  if (!filament || filament.averageCentsPerKg == null) {
    return json({ error: "Não foi possível lançar a compra." }, 500)
  }

  const { data, error } = await supabase.rpc("record_filament_purchase", {
    p_type: command.type,
    p_color: command.color,
    p_purchased_on: command.purchasedOn,
    p_grams: command.grams,
    p_amount_cents: command.amountCents,
    p_average_cents_per_kg: filament.averageCentsPerKg,
  })
  if (error) return json({ error: publicMessage(error.message, "Não foi possível lançar a compra.") }, 400)
  const saved = data as { grams?: number; averageCentsPerKg?: number | null } | null
  return json({
    grams: saved?.grams ?? filament.grams,
    averageCentsPerKg: saved?.averageCentsPerKg ?? filament.averageCentsPerKg,
  })
}

async function changeFilament(
  supabase: SupabaseClient,
  command: { type: string; color: string; gramsDelta: number; reason: string },
): Promise<Response> {
  const stock = await loadStock(supabase, command.type, command.color, 1)
  adjustFilament(stock, command)
  const { data, error } = await supabase.rpc("adjust_filament", {
    p_type: command.type,
    p_color: command.color,
    p_grams_delta: command.gramsDelta,
    p_reason: command.reason,
  })
  if (error) return json({ error: publicMessage(error.message, "Não foi possível ajustar o saldo.") }, 400)
  const saved = data as { grams?: number; averageCentsPerKg?: number | null } | null
  return json({
    grams: saved?.grams ?? stock[0].grams + command.gramsDelta,
    averageCentsPerKg: saved?.averageCentsPerKg ?? stock[0].averageCentsPerKg,
  })
}

async function purchaseSupply(
  supabase: SupabaseClient,
  command: { name: string; quantity: number; unitCostCents: number; occurredOn: string },
): Promise<Response> {
  const pattern = command.name.replace(/[\\%_]/g, (char) => `\\${char}`)
  const { data, error } = await supabase
    .from("skus")
    .select("id, name, quantity, unit_cost_cents, minimum")
    .ilike("name", pattern)
    .limit(1)
    .maybeSingle()

  if (error) return json({ ok: false, error: "failed" })

  const decision = purchaseSku(data ? toSku(data as SkuRow) : null, command)
  if (!decision.ok) return json({ ok: false, error: decision.error })

  const { error: writeError } = await supabase.rpc("record_sku_purchase", {
    p_name: decision.sku.name,
    p_quantity: decision.sku.quantity,
    p_unit_cost_cents: decision.sku.unitCostCents,
    p_expense_cents: decision.expense.amountCents,
    p_occurred_on: decision.expense.occurredOn,
  })
  if (writeError) return json({ ok: false, error: "failed" })
  return json({ ok: true })
}

async function adjustSupply(
  supabase: SupabaseClient,
  command: { skuId: number; quantity: number; reason: string },
): Promise<Response> {
  const { data, error } = await supabase
    .from("skus")
    .select("id, name, quantity, unit_cost_cents, minimum")
    .eq("id", command.skuId)
    .maybeSingle()

  if (error) return json({ ok: false, error: "failed" })
  if (!data) return json({ ok: false, error: "not_found" })

  const decision = adjustSku(toSku(data as SkuRow), {
    quantity: command.quantity,
    reason: command.reason,
  })
  if (!decision.ok) return json({ ok: false, error: decision.error })

  const { error: writeError } = await supabase.rpc("record_sku_adjustment", {
    p_sku_id: command.skuId,
    p_quantity: decision.sku.quantity,
    p_reason: decision.reason,
  })
  if (writeError) {
    return json({ ok: false, error: writeError.message.includes("not_found") ? "not_found" : "failed" })
  }
  return json({ ok: true })
}

function availabilityOf(value: string): ShelfAvailability | null {
  if (value === "for_sale" || value === "made_to_order") return value
  return null
}

async function adjustShelfStock(
  supabase: SupabaseClient,
  command: { productId: number; delta: number; reason: string },
): Promise<Response> {
  const { data, error } = await supabase
    .from("products")
    .select("id, availability, archived_at")
    .eq("id", command.productId)
    .maybeSingle()

  if (error || !data) return json({ error: "Escolha um produto da loja." }, 400)
  if (data.archived_at) return json({ error: "Esse produto está arquivado." }, 400)
  const availability = availabilityOf(String(data.availability))
  if (!availability) return json({ error: "Escolha um produto da loja." }, 400)

  const { data: shelf, error: shelfError } = await supabase
    .from("shelf_stock")
    .select("quantity")
    .eq("product_id", command.productId)
    .maybeSingle()

  if (shelfError) return json({ error: "Não foi possível ajustar a prateleira." }, 400)

  const decision = adjustShelf(
    {
      productId: String(command.productId),
      availability,
      quantity: shelf?.quantity == null ? 0 : Number(shelf.quantity),
    },
    { delta: command.delta, reason: command.reason },
  )
  if (!decision.ok) return json({ error: decision.message }, 400)

  const { data: saved, error: writeError } = await supabase.rpc("adjust_shelf", {
    p_product_id: command.productId,
    p_delta: command.delta,
    p_reason: command.reason,
  })
  if (writeError) return json({ error: publicMessage(writeError.message, "Não foi possível ajustar a prateleira.") }, 400)
  return json({ quantity: saved })
}

async function archiveShelfProduct(
  supabase: SupabaseClient,
  productId: number,
): Promise<Response> {
  const { data, error } = await supabase
    .from("products")
    .select("id, availability")
    .eq("id", productId)
    .maybeSingle()

  if (error || !data) return json({ error: "Escolha um produto da loja." }, 400)
  const availability = availabilityOf(String(data.availability))
  if (!availability) return json({ error: "Escolha um produto da loja." }, 400)

  const { data: shelf, error: shelfError } = await supabase
    .from("shelf_stock")
    .select("quantity")
    .eq("product_id", productId)
    .maybeSingle()

  if (shelfError) return json({ error: "Não foi possível arquivar o produto." }, 400)

  const decision = archiveProduct({
    availability,
    quantity: shelf?.quantity == null ? 0 : Number(shelf.quantity),
  })
  if (!decision.ok) return json({ error: decision.message }, 400)

  const { error: writeError } = await supabase.rpc("archive_product", { p_product_id: productId })
  if (writeError) return json({ error: publicMessage(writeError.message, "Não foi possível arquivar o produto.") }, 400)
  return json({ archived: true })
}

async function deleteShelfProduct(
  supabase: SupabaseClient,
  productId: number,
): Promise<Response> {
  const { data, error } = await supabase
    .from("products")
    .select("id")
    .eq("id", productId)
    .maybeSingle()

  if (error || !data) return json({ error: "Escolha um produto da loja." }, 400)

  const [{ data: shelf, error: shelfError }, { count: orderCount, error: orderError }, { count: quoteCount, error: quoteError }, { count: replenishmentCount, error: replenishmentError }] =
    await Promise.all([
      supabase.from("shelf_stock").select("quantity").eq("product_id", productId).maybeSingle(),
      supabase.from("order_items").select("id", { count: "exact", head: true }).eq("product_id", productId),
      supabase.from("quote_items").select("id", { count: "exact", head: true }).eq("product_id", productId),
      supabase.from("replenishments").select("id", { count: "exact", head: true }).eq("product_id", productId),
    ])

  if (shelfError || orderError || quoteError || replenishmentError) {
    return json({ error: "Não foi possível apagar o produto." }, 400)
  }

  const decision = deleteProduct({
    quantity: shelf?.quantity == null ? 0 : Number(shelf.quantity),
    hasHistory: (orderCount ?? 0) > 0 || (quoteCount ?? 0) > 0 || (replenishmentCount ?? 0) > 0,
  })
  if (!decision.ok) return json({ error: decision.message }, 400)

  const { data: deleted, error: writeError } = await supabase.rpc("delete_product", { p_product_id: productId })
  if (writeError) return json({ error: publicMessage(writeError.message, "Não foi possível apagar o produto.") }, 400)

  const paths = Array.isArray((deleted as { storagePaths?: unknown } | null)?.storagePaths)
    ? ((deleted as { storagePaths: unknown[] }).storagePaths.filter((path): path is string => typeof path === "string" && path.length > 0))
    : []
  if (paths.length > 0) {
    await supabase.storage.from("product-files").remove(paths)
  }

  return json({ deleted: true })
}

async function saveMinimum(
  supabase: SupabaseClient,
  command: { skuId: number; minimum: number },
): Promise<Response> {
  const { data, error } = await supabase
    .from("skus")
    .select("id, name, quantity, unit_cost_cents, minimum")
    .eq("id", command.skuId)
    .maybeSingle()

  if (error) return json({ ok: false, error: "failed" })
  if (!data) return json({ ok: false, error: "not_found" })

  const sku = setSkuMinimum(toSku(data as SkuRow), command.minimum)
  const { error: writeError } = await supabase.from("skus").update({ minimum: sku.minimum }).eq("id", command.skuId)
  if (writeError) return json({ ok: false, error: "failed" })
  return json({ ok: true })
}

async function saveShelfMinimum(
  supabase: SupabaseClient,
  command: { productId: number; minimum: number },
): Promise<Response> {
  const { data, error } = await supabase
    .from("shelf_stock")
    .update({ minimum: command.minimum })
    .eq("product_id", command.productId)
    .select("product_id")

  if (error) return json({ error: "Não foi possível marcar o mínimo." }, 400)
  if (!data || data.length === 0) return json({ error: "Ajuste a prateleira antes de marcar o mínimo." }, 400)
  return json({ minimum: command.minimum })
}

Deno.serve(async (req) => {
  const options = preflight(req)
  if (options) return options
  if (req.method !== "POST") return json({ error: "Confira tipo, cor, data, gramas e valor." }, 405)

  const authorization = req.headers.get("Authorization") ?? ""
  const token = authorization.replace(/^Bearer\s+/i, "")
  const url = Deno.env.get("SUPABASE_URL")
  const key = publishableKey()
  if (!authorization.toLowerCase().startsWith("bearer ") || !token || !url || !key) {
    return json({ error: "Entre de novo para lançar." }, 401)
  }

  const supabase = createClient(url, key, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
  const { data: userData, error: userError } = await supabase.auth.getUser(token)
  if (userError || !userData.user) return json({ error: "Entre de novo para lançar." }, 401)

  let payload: unknown
  try {
    payload = await req.json()
  } catch {
    return json({ error: "Confira tipo, cor, data, gramas e valor." }, 400)
  }

  const parsed = requestBody.safeParse(payload)
  if (!parsed.success) {
    const action = payload && typeof payload === "object" && "action" in payload ? payload.action : ""
    if (action === "adjust_shelf") return json({ error: "Confira a quantidade e o motivo." }, 400)
    if (action === "archive_product") return json({ error: "Não foi possível arquivar o produto." }, 400)
    if (action === "delete_product") return json({ error: "Não foi possível apagar o produto." }, 400)
    if (action === "purchase" && payload && typeof payload === "object" && "name" in payload) {
      return json({ ok: false, error: "invalid_body" })
    }
    if (action === "adjust" && payload && typeof payload === "object" && "skuId" in payload) {
      return json({ ok: false, error: "invalid_body" })
    }
    if (action === "set_shelf_minimum") return json({ error: "Informe o mínimo da prateleira." }, 400)
    if (action === "set_minimum") return json({ ok: false, error: "invalid_body" })
    const fallback = action === "adjust"
      ? "Confira tipo, cor, gramas e motivo."
      : "Confira tipo, cor, data, gramas e valor."
    return json({ error: fallback }, 400)
  }

  try {
    if (parsed.data.action === "set_shelf_minimum") return await saveShelfMinimum(supabase, parsed.data)
    if (parsed.data.action === "adjust_shelf") return await adjustShelfStock(supabase, parsed.data)
    if (parsed.data.action === "archive_product") return await archiveShelfProduct(supabase, parsed.data.productId)
    if (parsed.data.action === "delete_product") return await deleteShelfProduct(supabase, parsed.data.productId)
    if ("grams" in parsed.data) return await buyFilament(supabase, parsed.data)
    if ("gramsDelta" in parsed.data) return await changeFilament(supabase, parsed.data)
    if ("name" in parsed.data) return await purchaseSupply(supabase, parsed.data)
    if ("reason" in parsed.data) return await adjustSupply(supabase, parsed.data)
    if (parsed.data.action === "set_minimum") return await saveMinimum(supabase, parsed.data)
    return json({ error: "Confira tipo, cor, data, gramas e valor." }, 400)
  } catch (error) {
    const message = error instanceof Error ? error.message : ""
    const status = knownErrors.some((item) => message.includes(item)) ? 400 : 500
    return json({ error: publicMessage(message, "Não foi possível lançar a compra.") }, status)
  }
})
