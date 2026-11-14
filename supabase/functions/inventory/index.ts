import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.119.0"
import { z } from "npm:zod@3.24.2"

import { adjustSku, purchaseSku, setSkuMinimum, type Sku } from "../_shared/domain.ts"

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const [year, month, day] = value.split("-").map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  )
})

const bodySchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("purchase"),
    name: z.string().trim().min(1).max(120),
    quantity: z.number().int().positive(),
    unitCostCents: z.number().int().positive(),
    occurredOn: isoDate,
  }),
  z.object({
    action: z.literal("adjust"),
    skuId: z.number().int().positive(),
    quantity: z.number().int().nonnegative(),
    reason: z.string().trim().min(1).max(280),
  }),
  z.object({
    action: z.literal("set_minimum"),
    skuId: z.number().int().positive(),
    minimum: z.number().int().nonnegative(),
  }),
])

type SkuRow = {
  id: number
  name: string
  quantity: number
  unit_cost_cents: number | string
  minimum: number | null
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  })
}

function anonKey(): string | undefined {
  return Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY")
}

function userClient(authorization: string): SupabaseClient | null {
  const url = Deno.env.get("SUPABASE_URL")
  const key = anonKey()
  if (!url || !key) return null
  return createClient(url, key, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

function toSku(row: SkuRow): Sku {
  return {
    name: row.name,
    quantity: Number(row.quantity),
    unitCostCents: Number(row.unit_cost_cents),
    minimum: row.minimum === null ? null : Number(row.minimum),
  }
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ ok: false, error: "invalid_body" }, 405)

  const authorization = req.headers.get("Authorization")
  if (!authorization?.startsWith("Bearer ")) return json({ ok: false, error: "unauthorized" }, 401)

  const supabase = userClient(authorization)
  if (!supabase) return json({ ok: false, error: "failed" }, 500)

  const { data: userData, error: userError } = await supabase.auth.getUser()
  if (userError || !userData.user) return json({ ok: false, error: "unauthorized" }, 401)

  let payload: unknown
  try {
    payload = await req.json()
  } catch {
    return json({ ok: false, error: "invalid_body" })
  }

  const parsed = bodySchema.safeParse(payload)
  if (!parsed.success) return json({ ok: false, error: "invalid_body" })

  const command = parsed.data
  if (command.action === "purchase") return purchase(supabase, command)
  if (command.action === "adjust") return adjust(supabase, command)
  return saveMinimum(supabase, command)
})

async function purchase(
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

  if (error) {
    console.error("inventory purchase lookup failed", error.message)
    return json({ ok: false, error: "failed" })
  }

  const decision = purchaseSku(data ? toSku(data as SkuRow) : null, command)
  if (!decision.ok) return json({ ok: false, error: decision.error })

  const { error: writeError } = await supabase.rpc("record_sku_purchase", {
    p_name: decision.sku.name,
    p_quantity: decision.sku.quantity,
    p_unit_cost_cents: decision.sku.unitCostCents,
    p_expense_cents: decision.expense.amountCents,
    p_occurred_on: decision.expense.occurredOn,
  })

  if (writeError) {
    console.error("inventory purchase write failed", writeError.message)
    return json({ ok: false, error: "failed" })
  }

  return json({ ok: true })
}

async function adjust(
  supabase: SupabaseClient,
  command: { skuId: number; quantity: number; reason: string },
): Promise<Response> {
  const { data, error } = await supabase
    .from("skus")
    .select("id, name, quantity, unit_cost_cents, minimum")
    .eq("id", command.skuId)
    .maybeSingle()

  if (error) {
    console.error("inventory adjustment lookup failed", error.message)
    return json({ ok: false, error: "failed" })
  }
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
    console.error("inventory adjustment write failed", writeError.message)
    return json({ ok: false, error: writeError.message.includes("not_found") ? "not_found" : "failed" })
  }

  return json({ ok: true })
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

  if (error) {
    console.error("inventory minimum lookup failed", error.message)
    return json({ ok: false, error: "failed" })
  }
  if (!data) return json({ ok: false, error: "not_found" })

  const sku = setSkuMinimum(toSku(data as SkuRow), command.minimum)
  const { error: writeError } = await supabase
    .from("skus")
    .update({ minimum: sku.minimum })
    .eq("id", command.skuId)

  if (writeError) {
    console.error("inventory minimum write failed", writeError.message)
    return json({ ok: false, error: "failed" })
  }

  return json({ ok: true })
}
