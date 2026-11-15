import { clientAction } from "@/lib/nav"
import { FunctionsHttpError } from "@supabase/supabase-js"
import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { parseGrams, parseReaisToCents } from "@/lib/money"

export type FilamentFormState = { error: string } | null

async function requireSession() {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  if (!data?.claims) redirect("/entrar")
  const { data: sessionData } = await supabase.auth.getSession()
  const accessToken = sessionData.session?.access_token
  if (!accessToken) redirect("/entrar")
  return { supabase, accessToken }
}

async function invokeInventory(
  body: Record<string, unknown>,
  fallback: string,
): Promise<FilamentFormState> {
  const { supabase, accessToken } = await requireSession()
  const { error } = await supabase.functions.invoke("inventory", {
    body,
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (!error) return null
  return { error: await invokeError(error, fallback) }
}

async function invokeError(error: unknown, fallback: string): Promise<string> {
  if (error instanceof FunctionsHttpError && error.context instanceof Response) {
    try {
      const payload = (await error.context.json()) as { error?: unknown }
      if (typeof payload.error === "string" && payload.error.trim()) return payload.error
    } catch {
      return fallback
    }
  }
  return fallback
}

export const buyFilament = clientAction(async function buyFilament(
  _state: FilamentFormState,
  formData: FormData,
): Promise<FilamentFormState> {
  const type = String(formData.get("tipo") ?? "").trim()
  const color = String(formData.get("cor") ?? "").trim()
  const purchasedOn = String(formData.get("data") ?? "").trim()
  const grams = parseGrams(String(formData.get("gramas") ?? ""), false)
  const amountCents = parseReaisToCents(String(formData.get("valor") ?? ""))

  if (!type || !color || !/^\d{4}-\d{2}-\d{2}$/.test(purchasedOn) || grams == null || amountCents == null) {
    return { error: "Confira tipo, cor, data, gramas e valor." }
  }

  const result = await invokeInventory(
    { action: "purchase", type, color, purchasedOn, grams, amountCents },
    "Não foi possível lançar a compra.",
  )
  if (result?.error) return result
  const returnTo = String(formData.get("return_to") ?? "/estoque").trim()
  const target = returnTo.startsWith("/estoque") ? returnTo : "/estoque"
  const url = new URL(target, "http://127.0.0.1")
  url.searchParams.set("ok", "compra")
  url.searchParams.delete("gaveta")
  redirect(`${url.pathname}?${url.searchParams.toString()}`)
})

export const adjustFilamentBalance = clientAction(async function adjustFilamentBalance(
  _state: FilamentFormState,
  formData: FormData,
): Promise<FilamentFormState> {
  const type = String(formData.get("tipo") ?? "").trim()
  const color = String(formData.get("cor") ?? "").trim()
  const gramsDelta = parseGrams(String(formData.get("gramas") ?? ""), true)
  const reason = String(formData.get("motivo") ?? "").trim()

  if (!type || !color || gramsDelta == null || !reason) {
    return { error: "Confira tipo, cor, gramas e motivo." }
  }

  const result = await invokeInventory(
    { action: "adjust", type, color, gramsDelta, reason },
    "Não foi possível ajustar o saldo.",
  )
  if (result?.error) return result
  const returnTo = String(formData.get("return_to") ?? "/estoque").trim()
  const target = returnTo.startsWith("/estoque") ? returnTo : "/estoque"
  const url = new URL(target, "http://127.0.0.1")
  url.searchParams.set("ok", "ajuste")
  url.searchParams.delete("gaveta")
  redirect(`${url.pathname}?${url.searchParams.toString()}`)
})
