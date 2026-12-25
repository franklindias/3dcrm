import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.119.0"
import { z } from "npm:zod@3.25.76"
import {
  completeProduction,
  completeReplenishment,
  enqueueProduction,
  enqueueReplenishment,
  failProduction,
  failReplenishment,
  finishHandling,
  startProduction,
  startReplenishment,
  suggestFilamentGrams,
  suggestPackaging,
  type FilamentGrams,
  type PackagingNeed,
  type ProductionLine,
  type ProductionSku,
  type ProductionStock,
  type ProductionStatus,
  type Replenishment,
  type ShelfAvailability,
} from "../_shared/domain.ts"
import { corsHeaders, preflight } from "../_shared/cors.ts"

const knownErrors = [
  "Entre de novo para produzir.",
  "Escolha ao menos uma linha.",
  "Confirme o pedido antes de enviar para a fila.",
  "Essa linha já está na fila.",
  "Essa linha saiu da prateleira.",
  "A linha precisa estar aguardando.",
  "A linha precisa estar produzindo.",
  "A linha precisa estar em manipulação.",
  "Escolha a impressora.",
  "Informe os gramas.",
  "A embalagem não cobre a quantidade.",
  "Produto sob encomenda não tem prateleira.",
  "Informe a quantidade da reposição.",
  "Escolha um produto da loja.",
  "Não foi possível produzir.",
  "Esse pedido já foi entregue.",
  "Essa linha já foi cancelada.",
]

const gramsSchema = z.object({
  type: z.string(),
  color: z.string(),
  grams: z.number().int().nonnegative(),
})

const requestBody = z.union([
  z.object({
    action: z.literal("enqueue"),
    lineIds: z.array(z.number().int().positive()).min(1).max(40),
  }),
  z.object({
    action: z.literal("start"),
    lineId: z.number().int().positive(),
    printerId: z.number().int().positive(),
  }),
  z.object({
    action: z.literal("complete"),
    lineId: z.number().int().positive(),
    grams: z.array(gramsSchema).max(20),
  }),
  z.object({
    action: z.literal("fail"),
    lineId: z.number().int().positive(),
    grams: z.array(gramsSchema).max(20),
  }),
  z.object({
    action: z.literal("replenish"),
    productId: z.number().int().positive(),
    quantity: z.number().int().positive(),
  }),
  z.object({
    action: z.literal("startReplenishment"),
    replenishmentId: z.number().int().positive(),
    printerId: z.number().int().positive(),
  }),
  z.object({
    action: z.literal("completeReplenishment"),
    replenishmentId: z.number().int().positive(),
    grams: z.array(gramsSchema).max(20),
  }),
  z.object({
    action: z.literal("failReplenishment"),
    replenishmentId: z.number().int().positive(),
    grams: z.array(gramsSchema).max(20),
  }),
  z.object({
    action: z.literal("finishHandling"),
    orderId: z.number().int().positive(),
  }),
  z.object({
    action: z.literal("printOrder"),
    orderId: z.number().int().positive(),
    printerId: z.number().int().positive(),
  }),
  z.object({
    action: z.literal("finishPrinting"),
    orderId: z.number().int().positive(),
  }),
])

type LineRow = {
  id: number | string
  order_id: number | string
  product_id: number | string
  quantity: number | string
  unit_price_cents: number | string
  sent_to_queue: boolean
  taken_from_shelf: boolean
  production_status: ProductionStatus | null
  printer_id: number | string | null
  stock_posted: boolean
  orders: { status: string } | { status: string }[] | null
}

type FilamentRow = {
  type: string
  color: string
  grams: number | string
  position: number | string
}

type PackagingRow = {
  sku_id: number | string
  quantity: number | string
  position: number | string
}

type ReplenishmentRow = {
  id: number | string
  product_id: number | string
  quantity: number | string
  production_status: Exclude<ProductionStatus, "handling">
  printer_id: number | string | null
  stock_posted: boolean
  shelf_posted: boolean
}

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: corsHeaders })
}

function publicMessage(message: string): string {
  return knownErrors.find((item) => message.includes(item)) ?? "Não foi possível produzir."
}

function asInt(value: number | string | null | undefined, label: string): number {
  if (value == null || value === "") throw new Error(label)
  const parsed = typeof value === "number" ? value : Number(value)
  if (!Number.isSafeInteger(parsed)) throw new Error(label)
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

function orderStatus(value: LineRow["orders"]): string {
  const row = Array.isArray(value) ? value[0] : value
  return row?.status ?? ""
}

function filamentKey(type: string, color: string): string {
  return `${type.trim().toLocaleLowerCase("pt-BR")}\u0000${color.trim().toLocaleLowerCase("pt-BR")}`
}

function toLine(row: LineRow): ProductionLine {
  return {
    id: String(row.id),
    orderId: String(row.order_id),
    orderConfirmed: orderStatus(row.orders) === "confirmed",
    quantity: asInt(row.quantity, "Não foi possível produzir."),
    unitPriceCents: asInt(row.unit_price_cents, "Não foi possível produzir."),
    status: row.production_status,
    takenFromShelf: row.taken_from_shelf,
    printerId: row.printer_id == null ? null : String(row.printer_id),
    attempts: [],
    stockPosted: row.stock_posted,
  }
}

async function loadLines(supabase: SupabaseClient, lineIds: number[]): Promise<LineRow[]> {
  const { data, error } = await supabase
    .from("order_items")
    .select(
      "id, order_id, product_id, quantity, unit_price_cents, sent_to_queue, taken_from_shelf, production_status, printer_id, stock_posted, orders(status)",
    )
    .in("id", lineIds)

  if (error || !data || data.length !== lineIds.length) throw new Error("Não foi possível produzir.")
  return data as LineRow[]
}

async function composition(supabase: SupabaseClient, productId: number): Promise<{
  filaments: FilamentGrams[]
  packaging: PackagingNeed[]
}> {
  const [{ data: filaments, error: filamentError }, { data: packaging, error: packagingError }] = await Promise.all([
    supabase
      .from("product_filaments")
      .select("type, color, grams, position")
      .eq("product_id", productId)
      .order("position", { ascending: true }),
    supabase
      .from("product_packaging")
      .select("sku_id, quantity, position")
      .eq("product_id", productId)
      .order("position", { ascending: true }),
  ])
  if (filamentError || packagingError || !filaments) throw new Error("Não foi possível produzir.")

  return {
    filaments: (filaments as FilamentRow[]).map((item) => ({
      type: item.type,
      color: item.color,
      grams: asInt(item.grams, "Informe os gramas."),
    })),
    packaging: ((packaging ?? []) as PackagingRow[]).map((item) => ({
      skuId: String(item.sku_id),
      quantity: asInt(item.quantity, "A embalagem não cobre a quantidade."),
    })),
  }
}

function alignGrams(compositionGrams: readonly FilamentGrams[], submitted: readonly FilamentGrams[]): FilamentGrams[] | null {
  if (submitted.length !== compositionGrams.length) return null
  const used = new Set<number>()
  const aligned: FilamentGrams[] = []
  for (const item of compositionGrams) {
    const key = filamentKey(item.type, item.color)
    const index = submitted.findIndex((row, position) => !used.has(position) && filamentKey(row.type, row.color) === key)
    if (index < 0) return null
    used.add(index)
    aligned.push({ type: item.type, color: item.color, grams: submitted[index].grams })
  }
  return aligned
}

async function loadStock(supabase: SupabaseClient, filaments: readonly FilamentGrams[]): Promise<ProductionStock[]> {
  const stock: ProductionStock[] = []
  for (const item of filaments) {
    const { data, error } = await supabase
      .from("filaments")
      .select("type, color, grams")
      .eq("type_key", item.type.toLocaleLowerCase("pt-BR"))
      .eq("color_key", item.color.toLocaleLowerCase("pt-BR"))
      .maybeSingle()
    if (error) throw new Error("Não foi possível produzir.")
    if (!data) {
      stock.push({ type: item.type, color: item.color, grams: 0 })
      continue
    }
    stock.push({
      type: String(data.type),
      color: String(data.color),
      grams: asInt(data.grams, "Não foi possível produzir."),
    })
  }
  return stock
}

async function loadSkus(supabase: SupabaseClient, packaging: readonly PackagingNeed[]): Promise<ProductionSku[]> {
  if (packaging.length === 0) return []
  const ids = packaging.map((item) => asInt(item.skuId, "A embalagem não cobre a quantidade."))
  const { data, error } = await supabase.from("skus").select("id, name, quantity").in("id", ids)
  if (error || !data) throw new Error("Não foi possível produzir.")
  return (data as { id: number | string; name?: string | null; quantity: number | string }[]).map((item) => ({
    id: String(item.id),
    name: typeof item.name === "string" && item.name.trim() ? item.name.trim() : undefined,
    quantity: asInt(item.quantity, "A embalagem não cobre a quantidade."),
  }))
}

async function enqueue(supabase: SupabaseClient, lineIds: number[]): Promise<Response> {
  const unique = [...new Set(lineIds)]
  if (unique.length !== lineIds.length) throw new Error("Essa linha já está na fila.")
  const rows = await loadLines(supabase, unique)
  const decision = enqueueProduction(rows.map(toLine))
  if (!decision.ok) throw new Error(decision.message)

  const { error } = await supabase.rpc("enqueue_order_items", { p_line_ids: unique })
  if (error) throw new Error(error.message)

  return json({
    count: unique.length,
    orderIds: [...new Set(rows.map((row) => asInt(row.order_id, "Não foi possível produzir.")))],
  })
}

async function start(supabase: SupabaseClient, lineId: number, printerId: number): Promise<Response> {
  const [row] = await loadLines(supabase, [lineId])
  const decision = startProduction(toLine(row), String(printerId))
  if (!decision.ok) throw new Error(decision.message)

  const { data, error } = await supabase.rpc("start_order_item", {
    p_line_id: lineId,
    p_printer_id: printerId,
  })
  if (error) throw new Error(error.message)

  const saved = data as { unitPriceCents?: number; status?: string } | null
  return json({
    status: saved?.status ?? "printing",
    unitPriceCents: saved?.unitPriceCents ?? decision.line.unitPriceCents,
    orderId: asInt(row.order_id, "Não foi possível produzir."),
  })
}

const orderLineSelect =
  "id, order_id, product_id, quantity, unit_price_cents, sent_to_queue, taken_from_shelf, production_status, printer_id, stock_posted, orders(status)"

async function loadOrderLines(supabase: SupabaseClient, orderId: number): Promise<LineRow[]> {
  const { data, error } = await supabase
    .from("order_items")
    .select(orderLineSelect)
    .eq("order_id", orderId)
    .eq("canceled", false)
  if (error || !data) throw new Error("Não foi possível produzir.")
  return data as LineRow[]
}

async function printOrder(supabase: SupabaseClient, orderId: number, printerId: number): Promise<Response> {
  const rows = await loadOrderLines(supabase, orderId)
  const idle = rows.filter((row) =>
    !row.taken_from_shelf
    && !row.sent_to_queue
    && !row.stock_posted
    && row.production_status == null
  )
  if (idle.length > 0) {
    const decision = enqueueProduction(idle.map(toLine))
    if (!decision.ok) throw new Error(decision.message)
    const { error } = await supabase.rpc("enqueue_order_items", {
      p_line_ids: idle.map((row) => asInt(row.id, "Não foi possível produzir.")),
    })
    if (error) throw new Error(error.message)
  }

  const waitingIds = [
    ...idle.map((row) => asInt(row.id, "Não foi possível produzir.")),
    ...rows
      .filter((row) => row.production_status === "waiting")
      .map((row) => asInt(row.id, "Não foi possível produzir.")),
  ]
  if (waitingIds.length === 0) throw new Error("A linha precisa estar aguardando.")

  for (const lineId of waitingIds) {
    await start(supabase, lineId, printerId)
  }

  return json({ orderId, updated: waitingIds.length, status: "printing" })
}

async function finishOrderPrinting(supabase: SupabaseClient, orderId: number): Promise<Response> {
  const rows = await loadOrderLines(supabase, orderId)
  const printing = rows.filter((row) => row.production_status === "printing")
  if (printing.length === 0) throw new Error("A linha precisa estar produzindo.")

  const warnings: string[] = []
  for (const row of printing) {
    const line = toLine(row)
    const productId = asInt(row.product_id, "Não foi possível produzir.")
    const recipe = await composition(supabase, productId)
    const suggested = suggestFilamentGrams(recipe.filaments, line.quantity)
    const response = await closeLine(supabase, asInt(row.id, "Não foi possível produzir."), suggested, "complete")
    const payload = await response.json() as { warnings?: unknown }
    if (Array.isArray(payload.warnings)) {
      for (const warning of payload.warnings) {
        if (typeof warning === "string" && warning.trim()) warnings.push(warning)
      }
    }
  }

  return json({ orderId, updated: printing.length, warnings })
}

async function finishOrderHandling(supabase: SupabaseClient, orderId: number): Promise<Response> {
  const { data, error } = await supabase
    .from("order_items")
    .select("id, order_id, product_id, quantity, unit_price_cents, sent_to_queue, taken_from_shelf, production_status, printer_id, stock_posted, orders(status)")
    .eq("order_id", orderId)
    .eq("canceled", false)
  if (error || !data) throw new Error("Não foi possível produzir.")

  const rows = data as LineRow[]
  if (rows.length === 0) throw new Error("Não foi possível produzir.")

  const handling = rows.filter((row) => row.production_status === "handling")
  if (handling.length === 0) {
    return json({ orderId, updated: 0, status: orderStatus(rows[0].orders) || "confirmed" })
  }

  for (const row of handling) {
    const decision = finishHandling(toLine(row))
    if (!decision.ok) throw new Error(decision.message)
  }

  const { data: saved, error: writeError } = await supabase.rpc("finish_order_handling", {
    p_order_id: orderId,
  })
  if (writeError) throw new Error(writeError.message)

  const result = saved as { orderId?: number; updated?: number; status?: string } | null
  return json({
    orderId: result?.orderId ?? orderId,
    updated: result?.updated ?? handling.length,
    status: result?.status ?? "ready",
  })
}

async function closeLine(
  supabase: SupabaseClient,
  lineId: number,
  submitted: readonly FilamentGrams[],
  outcome: "complete" | "fail",
): Promise<Response> {
  const [row] = await loadLines(supabase, [lineId])
  const line = toLine(row)
  const productId = asInt(row.product_id, "Não foi possível produzir.")
  const recipe = await composition(supabase, productId)
  const suggested = suggestFilamentGrams(recipe.filaments, line.quantity)
  const grams = alignGrams(suggested, submitted)
  if (!grams) throw new Error("Informe os gramas.")

  const packaging = suggestPackaging(recipe.packaging, line.quantity)
  const [stock, skus] = await Promise.all([
    loadStock(supabase, suggested),
    loadSkus(supabase, packaging),
  ])

  const decision = outcome === "complete"
    ? completeProduction({ line, grams, packaging, stock, skus })
    : failProduction({ line, grams, stock, skus })
  if (!decision.ok) throw new Error(decision.message)
  if (!decision.deducted) {
    return json({
      deducted: false,
      warnings: [],
      status: decision.line.status,
      unitPriceCents: decision.line.unitPriceCents,
      orderId: asInt(row.order_id, "Não foi possível produzir."),
    })
  }

  const { data, error } = await supabase.rpc("post_production", {
    p_line_id: lineId,
    p_outcome: outcome,
    p_grams: grams,
    p_packaging: outcome === "complete"
      ? packaging.map((item) => ({ skuId: asInt(item.skuId, "A embalagem não cobre a quantidade."), quantity: item.quantity }))
      : [],
  })
  if (error) throw new Error(error.message)

  const saved = data as { deducted?: boolean; status?: string; unitPriceCents?: number } | null
  const deducted = saved?.deducted === true
  return json({
    deducted,
    warnings: deducted ? decision.warnings : [],
    status: saved?.status ?? decision.line.status,
    unitPriceCents: saved?.unitPriceCents ?? decision.line.unitPriceCents,
    orderId: asInt(row.order_id, "Não foi possível produzir."),
  })
}

function toReplenishment(row: ReplenishmentRow): Replenishment {
  return {
    id: String(row.id),
    productId: String(row.product_id),
    availability: "for_sale",
    quantity: asInt(row.quantity, "Informe a quantidade da reposição."),
    status: row.production_status,
    printerId: row.printer_id == null ? null : String(row.printer_id),
    attempts: [],
    stockPosted: row.stock_posted,
    shelfPosted: row.shelf_posted,
    customerId: null,
    orderId: null,
    unpaidAlert: false,
  }
}

async function loadReplenishment(supabase: SupabaseClient, replenishmentId: number): Promise<ReplenishmentRow> {
  const { data, error } = await supabase
    .from("replenishments")
    .select("id, product_id, quantity, production_status, printer_id, stock_posted, shelf_posted")
    .eq("id", replenishmentId)
    .maybeSingle()
  if (error || !data) throw new Error("Não foi possível produzir.")
  return data as ReplenishmentRow
}

async function loadAvailability(supabase: SupabaseClient, productId: number): Promise<ShelfAvailability> {
  const { data, error } = await supabase
    .from("products")
    .select("availability")
    .eq("id", productId)
    .maybeSingle()
  if (error || !data) throw new Error("Escolha um produto da loja.")
  if (data.availability !== "for_sale" && data.availability !== "made_to_order") {
    throw new Error("Escolha um produto da loja.")
  }
  return data.availability
}

async function loadShelfQuantity(supabase: SupabaseClient, productId: number): Promise<number> {
  const { data, error } = await supabase
    .from("shelf_stock")
    .select("quantity")
    .eq("product_id", productId)
    .maybeSingle()
  if (error) throw new Error("Não foi possível produzir.")
  if (!data) return 0
  return asInt(data.quantity, "Não foi possível produzir.")
}

async function replenish(supabase: SupabaseClient, productId: number, quantity: number): Promise<Response> {
  const availability = await loadAvailability(supabase, productId)
  const decision = enqueueReplenishment({
    id: "nova",
    productId: String(productId),
    availability,
    quantity,
  })
  if (!decision.ok) throw new Error(decision.message)

  const { data, error } = await supabase.rpc("enqueue_replenishment", {
    p_product_id: productId,
    p_quantity: quantity,
  })
  if (error) throw new Error(error.message)

  const saved = data as { replenishmentId?: number; quantity?: number; status?: string } | null
  return json({
    replenishmentId: saved?.replenishmentId ?? null,
    productId,
    quantity: saved?.quantity ?? decision.replenishment.quantity,
    status: saved?.status ?? "waiting",
    customerId: null,
    orderId: null,
    unpaidAlert: false,
  })
}

async function beginReplenishment(
  supabase: SupabaseClient,
  replenishmentId: number,
  printerId: number,
): Promise<Response> {
  const row = await loadReplenishment(supabase, replenishmentId)
  const decision = startReplenishment(toReplenishment(row), String(printerId))
  if (!decision.ok) throw new Error(decision.message)

  const { data, error } = await supabase.rpc("start_replenishment", {
    p_id: replenishmentId,
    p_printer_id: printerId,
  })
  if (error) throw new Error(error.message)

  const saved = data as { status?: string; quantity?: number; productId?: number } | null
  return json({
    status: saved?.status ?? "printing",
    replenishmentId,
    productId: saved?.productId ?? asInt(row.product_id, "Não foi possível produzir."),
    quantity: saved?.quantity ?? decision.replenishment.quantity,
    customerId: null,
    orderId: null,
    unpaidAlert: false,
  })
}

async function closeReplenishment(
  supabase: SupabaseClient,
  replenishmentId: number,
  submitted: readonly FilamentGrams[],
  outcome: "complete" | "fail",
): Promise<Response> {
  const row = await loadReplenishment(supabase, replenishmentId)
  const item = toReplenishment(row)
  const productId = asInt(row.product_id, "Não foi possível produzir.")
  const recipe = await composition(supabase, productId)
  const suggested = suggestFilamentGrams(recipe.filaments, item.quantity)
  const grams = alignGrams(suggested, submitted)
  if (!grams) throw new Error("Informe os gramas.")

  const packaging = suggestPackaging(recipe.packaging, item.quantity)
  const [stock, skus, shelfQuantity] = await Promise.all([
    loadStock(supabase, suggested),
    loadSkus(supabase, packaging),
    loadShelfQuantity(supabase, productId),
  ])

  const decision = outcome === "complete"
    ? completeReplenishment({ replenishment: item, grams, packaging, stock, skus, shelfQuantity })
    : failReplenishment({ replenishment: item, grams, stock, skus, shelfQuantity })
  if (!decision.ok) throw new Error(decision.message)
  if (!decision.deducted) {
    return json({
      deducted: false,
      warnings: [],
      status: decision.replenishment.status,
      replenishmentId,
      productId,
      quantity: decision.replenishment.quantity,
      shelfQuantity: decision.shelfQuantity,
      customerId: null,
      orderId: null,
      unpaidAlert: false,
    })
  }

  const { data, error } = await supabase.rpc("post_replenishment", {
    p_id: replenishmentId,
    p_outcome: outcome,
    p_grams: grams,
    p_packaging: outcome === "complete"
      ? packaging.map((pack) => ({
        skuId: asInt(pack.skuId, "A embalagem não cobre a quantidade."),
        quantity: pack.quantity,
      }))
      : [],
  })
  if (error) throw new Error(error.message)

  const saved = data as {
    deducted?: boolean
    status?: string
    quantity?: number
    productId?: number
    shelfQuantity?: number
  } | null
  const deducted = saved?.deducted === true
  return json({
    deducted,
    warnings: deducted ? decision.warnings : [],
    status: saved?.status ?? decision.replenishment.status,
    replenishmentId,
    productId: saved?.productId ?? productId,
    quantity: saved?.quantity ?? decision.replenishment.quantity,
    shelfQuantity: saved?.shelfQuantity ?? decision.shelfQuantity,
    customerId: null,
    orderId: null,
    unpaidAlert: false,
  })
}

Deno.serve(async (req) => {
  const options = preflight(req)
  if (options) return options
  if (req.method !== "POST") return json({ error: "Não foi possível produzir." }, 405)

  const authorization = req.headers.get("Authorization") ?? ""
  const token = authorization.replace(/^Bearer\s+/i, "")
  const url = Deno.env.get("SUPABASE_URL")
  const key = publishableKey()
  if (!authorization.toLowerCase().startsWith("bearer ") || !token || !url || !key) {
    return json({ error: "Entre de novo para produzir." }, 401)
  }

  const supabase = createClient(url, key, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
  const { data: userData, error: userError } = await supabase.auth.getUser(token)
  if (userError || !userData.user) return json({ error: "Entre de novo para produzir." }, 401)

  let payload: unknown
  try {
    payload = await req.json()
  } catch {
    return json({ error: "Não foi possível produzir." }, 400)
  }

  const parsed = requestBody.safeParse(payload)
  if (!parsed.success) return json({ error: "Não foi possível produzir." }, 400)

  try {
    if (parsed.data.action === "enqueue") return await enqueue(supabase, parsed.data.lineIds)
    if (parsed.data.action === "start") return await start(supabase, parsed.data.lineId, parsed.data.printerId)
    if (parsed.data.action === "replenish") return await replenish(supabase, parsed.data.productId, parsed.data.quantity)
    if (parsed.data.action === "startReplenishment") {
      return await beginReplenishment(supabase, parsed.data.replenishmentId, parsed.data.printerId)
    }
    if (parsed.data.action === "completeReplenishment" || parsed.data.action === "failReplenishment") {
      const outcome = parsed.data.action === "completeReplenishment" ? "complete" : "fail"
      return await closeReplenishment(supabase, parsed.data.replenishmentId, parsed.data.grams, outcome)
    }
    if (parsed.data.action === "finishHandling") {
      return await finishOrderHandling(supabase, parsed.data.orderId)
    }
    if (parsed.data.action === "printOrder") {
      return await printOrder(supabase, parsed.data.orderId, parsed.data.printerId)
    }
    if (parsed.data.action === "finishPrinting") {
      return await finishOrderPrinting(supabase, parsed.data.orderId)
    }
    return await closeLine(supabase, parsed.data.lineId, parsed.data.grams, parsed.data.action)
  } catch (error) {
    const message = error instanceof Error ? error.message : ""
    const status = knownErrors.some((item) => message.includes(item)) ? 400 : 500
    return json({ error: publicMessage(message) }, status)
  }
})
