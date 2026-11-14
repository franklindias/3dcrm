import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.119.0"
import { z } from "npm:zod@3.25.76"
import {
  completeProduction,
  enqueueProduction,
  failProduction,
  startProduction,
  suggestFilamentGrams,
  suggestPackaging,
  type FilamentGrams,
  type PackagingNeed,
  type ProductionLine,
  type ProductionSku,
  type ProductionStock,
} from "../_shared/domain.ts"

const knownErrors = [
  "Entre de novo para produzir.",
  "Escolha ao menos uma linha.",
  "Confirme o pedido antes de enviar para a fila.",
  "Essa linha já está na fila.",
  "Essa linha saiu da prateleira.",
  "A linha precisa estar aguardando.",
  "A linha precisa estar produzindo.",
  "Escolha a impressora.",
  "Informe os gramas.",
  "A embalagem não cobre a quantidade.",
  "Não foi possível produzir.",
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
])

type LineRow = {
  id: number | string
  order_id: number | string
  product_id: number | string
  quantity: number | string
  unit_price_cents: number | string
  sent_to_queue: boolean
  taken_from_shelf: boolean
  production_status: "waiting" | "printing" | "ready" | null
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

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status })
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
  const { data, error } = await supabase.from("skus").select("id, quantity").in("id", ids)
  if (error || !data) throw new Error("Não foi possível produzir.")
  return (data as { id: number | string; quantity: number | string }[]).map((item) => ({
    id: String(item.id),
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

Deno.serve(async (req) => {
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
    return await closeLine(supabase, parsed.data.lineId, parsed.data.grams, parsed.data.action)
  } catch (error) {
    const message = error instanceof Error ? error.message : ""
    const status = knownErrors.some((item) => message.includes(item)) ? 400 : 500
    return json({ error: publicMessage(message) }, status)
  }
})
