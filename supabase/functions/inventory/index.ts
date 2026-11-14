import { createClient } from "npm:@supabase/supabase-js@2.119.0"
import { z } from "npm:zod@3.25.76"
import {
  adjustFilament,
  recordFilamentPurchase,
  type FilamentLot,
  type FilamentStock,
} from "../_shared/domain.ts"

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
]

const purchaseBody = z.object({
  action: z.literal("purchase"),
  type: z.string().trim().min(1),
  color: z.string().trim().min(1),
  purchasedOn: z.string().refine(isRealDate),
  grams: z.number().int().positive(),
  amountCents: z.number().int().positive(),
})

const adjustmentBody = z.object({
  action: z.literal("adjust"),
  type: z.string().trim().min(1),
  color: z.string().trim().min(1),
  gramsDelta: z.number().int().refine((value) => value !== 0),
  reason: z.string().trim().min(1),
})

const requestBody = z.discriminatedUnion("action", [purchaseBody, adjustmentBody])

type ShopDb = {
  from: (table: string) => {
    select: (columns: string) => {
      limit: (count: number) => {
        maybeSingle: () => Promise<{ data: Record<string, unknown> | null; error: DbError | null }>
      }
      eq: (column: string, value: string | number) => ShopQuery
      order: (column: string, options: { ascending: boolean }) => ShopQuery
    }
  }
  rpc: (
    fn: string,
    args: Record<string, unknown>,
  ) => Promise<{ data: { grams?: number; averageCentsPerKg?: number | null } | null; error: DbError | null }>
}

type ShopQuery = {
  eq: (column: string, value: string | number) => ShopQuery
  order: (column: string, options: { ascending: boolean }) => ShopQuery
  limit: (count: number) => Promise<{ data: PurchaseRow[] | null; error: DbError | null }>
  maybeSingle: () => Promise<{ data: FilamentRow | null; error: DbError | null }>
}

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

function isRealDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split("-").map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

function json(body: { error: string } | { grams: number; averageCentsPerKg: number | null }, status = 200) {
  return Response.json(body, { status })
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

async function filamentPurchaseWindow(supabase: ShopDb): Promise<number> {
  const { data, error } = await supabase.from("shop_settings").select("filament_purchase_count").limit(1).maybeSingle()
  if (error) {
    const missing = error.code === "PGRST205" || error.code === "42P01" || error.code === "PGRST204" || error.code === "42703"
    if (missing || /shop_settings|filament_purchase_count|schema cache|does not exist|Could not find/i.test(error.message)) return 3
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
  supabase: ShopDb,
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

  const { data: purchases, error: purchaseError } = await supabase
    .from("filament_purchases")
    .select("purchased_on, grams, amount_cents")
    .eq("filament_id", filament.id)
    .order("purchased_on", { ascending: false })
    .order("id", { ascending: false })
    .limit(purchaseWindow)

  if (purchaseError) throw new Error("Não foi possível ler o saldo do filamento.")

  const lots: FilamentLot[] = (purchases ?? []).reverse().map((purchase) => ({
    purchasedOn: purchase.purchased_on,
    grams: asInt(purchase.grams),
    amountCents: asInt(purchase.amount_cents),
  }))

  return [
    {
      type: filament.type,
      color: filament.color,
      grams: asInt(filament.grams),
      averageCentsPerKg:
        filament.average_cents_per_kg == null ? null : asInt(filament.average_cents_per_kg),
      purchases: lots,
    },
  ]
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

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return json({ error: "Confira tipo, cor, data, gramas e valor." }, 405)
  }

  const authorization = req.headers.get("Authorization") ?? ""
  const url = Deno.env.get("SUPABASE_URL")
  const key = publishableKey()
  const token = authorization.replace(/^Bearer\s+/i, "")
  if (!authorization.toLowerCase().startsWith("bearer ") || !token || !url || !key) {
    return json({ error: "Entre de novo para lançar." }, 401)
  }

  const userClient = createClient(url, key, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
  const { data: userData, error: userError } = await userClient.auth.getUser(token)
  if (userError || !userData.user) {
    return json({ error: "Entre de novo para lançar." }, 401)
  }

  const supabase = userClient as unknown as ShopDb

  let payload: unknown
    try {
      payload = await req.json()
    } catch {
      return json({ error: "Confira tipo, cor, data, gramas e valor." }, 400)
    }

    const parsed = requestBody.safeParse(payload)
    if (!parsed.success) {
      const fallback = payload && typeof payload === "object" && "action" in payload && payload.action === "adjust"
        ? "Confira tipo, cor, gramas e motivo."
        : "Confira tipo, cor, data, gramas e valor."
      return json({ error: fallback }, 400)
    }

    try {
      if (parsed.data.action === "purchase") {
        const purchaseWindow = await filamentPurchaseWindow(supabase)
        const stock = await loadStock(supabase, parsed.data.type, parsed.data.color, purchaseWindow)
        const result = recordFilamentPurchase(
          stock,
          {
            type: parsed.data.type,
            color: parsed.data.color,
            purchasedOn: parsed.data.purchasedOn,
            grams: parsed.data.grams,
            amountCents: parsed.data.amountCents,
          },
          purchaseWindow,
        )
        const filament = result.stock.find(
          (item) =>
            item.type.toLocaleLowerCase("pt-BR") === parsed.data.type.toLocaleLowerCase("pt-BR") &&
            item.color.toLocaleLowerCase("pt-BR") === parsed.data.color.toLocaleLowerCase("pt-BR"),
        )
        if (!filament || filament.averageCentsPerKg == null) {
          return json({ error: "Não foi possível lançar a compra." }, 500)
        }

        const { data, error } = await supabase.rpc("record_filament_purchase", {
          p_type: parsed.data.type,
          p_color: parsed.data.color,
          p_purchased_on: parsed.data.purchasedOn,
          p_grams: parsed.data.grams,
          p_amount_cents: parsed.data.amountCents,
          p_average_cents_per_kg: filament.averageCentsPerKg,
        })
        if (error) return json({ error: publicMessage(error.message, "Não foi possível lançar a compra.") }, 400)
        return json({
          grams: data?.grams ?? filament.grams,
          averageCentsPerKg: data?.averageCentsPerKg ?? filament.averageCentsPerKg,
        })
      }

      const stock = await loadStock(supabase, parsed.data.type, parsed.data.color, 1)
      adjustFilament(stock, {
        type: parsed.data.type,
        color: parsed.data.color,
        gramsDelta: parsed.data.gramsDelta,
        reason: parsed.data.reason,
      })
      const { data, error } = await supabase.rpc("adjust_filament", {
        p_type: parsed.data.type,
        p_color: parsed.data.color,
        p_grams_delta: parsed.data.gramsDelta,
        p_reason: parsed.data.reason,
      })
      if (error) return json({ error: publicMessage(error.message, "Não foi possível ajustar o saldo.") }, 400)
      return json({
        grams: data?.grams ?? stock[0].grams + parsed.data.gramsDelta,
        averageCentsPerKg: data?.averageCentsPerKg ?? stock[0].averageCentsPerKg,
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : ""
      const fallback = parsed.data.action === "adjust"
        ? "Não foi possível ajustar o saldo."
        : "Não foi possível lançar a compra."
      const status = knownErrors.some((item) => message.includes(item)) ? 400 : 500
      return json({ error: publicMessage(message, fallback) }, status)
    }
})
