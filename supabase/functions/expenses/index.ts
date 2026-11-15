import { createClient } from "npm:@supabase/supabase-js@2.119.0"
import { z } from "npm:zod@3.25.76"
import { corsHeaders, preflight } from "../_shared/cors.ts"
import { recordLooseExpense } from "../_shared/domain.ts"

const knownErrors = [
  "Entre de novo para lançar.",
  "Informe o valor do gasto.",
  "Informe a data do gasto.",
  "Escolha a categoria do gasto.",
  "Compra de material entra pelo estoque.",
  "Não foi possível lançar o gasto.",
]

const requestBody = z.object({
  amountCents: z.number().int().positive(),
  occurredOn: z.string(),
  category: z.enum(["rent", "electricity", "internet", "maintenance", "marketing"]),
})

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: corsHeaders })
}

function publicMessage(message: string): string {
  return knownErrors.find((item) => message.includes(item)) ?? "Não foi possível lançar o gasto."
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
  const options = preflight(req)
  if (options) return options
  if (req.method !== "POST") return json({ error: "Não foi possível lançar o gasto." }, 405)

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
    return json({ error: "Não foi possível lançar o gasto." }, 400)
  }

  const parsed = requestBody.safeParse(payload)
  if (!parsed.success) return json({ error: "Escolha a categoria do gasto." }, 400)

  const recorded = recordLooseExpense(parsed.data)
  if (!recorded.ok) return json({ error: recorded.message }, 400)

  const { error } = await supabase.from("expenses").insert({
    amount_cents: recorded.amountCents,
    category: recorded.category,
    occurred_on: recorded.occurredOn,
    note: recorded.note,
  })
  if (error) {
    const status = knownErrors.some((item) => error.message.includes(item)) ? 400 : 500
    return json({ error: publicMessage(error.message) }, status)
  }

  return json({ amountCents: recorded.amountCents })
})
