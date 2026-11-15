import { clientAction } from "@/lib/nav"
import { FunctionsHttpError } from "@supabase/supabase-js"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { parseReaisToCents } from "@/lib/money"
import { createClient } from "@/lib/supabase/server"

export type ExpenseFormState = { error: string } | null

const categories = ["rent", "electricity", "internet", "maintenance", "marketing"] as const

async function requireSession() {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  if (!data?.claims) redirect("/entrar")
  const { data: sessionData } = await supabase.auth.getSession()
  const accessToken = sessionData.session?.access_token
  if (!accessToken) redirect("/entrar")
  return { supabase, accessToken }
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

export const recordExpense = clientAction(async function recordExpense(_state: ExpenseFormState, formData: FormData): Promise<ExpenseFormState> {
  const amountCents = parseReaisToCents(String(formData.get("valor") ?? ""))
  if (amountCents == null || amountCents <= 0) return { error: "Informe o valor do gasto." }

  const occurredOn = String(formData.get("data") ?? "").trim()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(occurredOn)) return { error: "Informe a data do gasto." }

  const category = String(formData.get("categoria") ?? "")
  if (!categories.includes(category as (typeof categories)[number])) {
    return { error: "Escolha a categoria do gasto." }
  }

  const { supabase, accessToken } = await requireSession()
  const { error } = await supabase.functions.invoke("expenses", {
    body: { amountCents, occurredOn, category },
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (error) return { error: await invokeError(error, "Não foi possível lançar o gasto.") }

  revalidatePath("/gastos")
  revalidatePath("/painel")
  const fallback = "/gastos?ok=lancado"
  const raw = String(formData.get("retorno") ?? "")
  if (
    !raw.startsWith("/gastos")
    || raw.startsWith("//")
    || raw.includes("\\")
    || raw.includes("://")
    || raw.includes("\n")
  ) {
    redirect(fallback)
  }
  let url: URL
  try {
    url = new URL(raw, "http://127.0.0.1")
  } catch {
    redirect(fallback)
  }
  if (url.pathname !== "/gastos") redirect(fallback)
  url.searchParams.set("ok", "lancado")
  redirect(`${url.pathname}?${url.searchParams.toString()}`)
})
