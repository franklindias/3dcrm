"use server"

import { clientAction } from "@/lib/nav"
import { FunctionsHttpError } from "@supabase/supabase-js"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"

export type FlowFormState = { error: string } | null

async function requireSession() {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  if (!data?.claims) redirect("/entrar")
  const { data: sessionData } = await supabase.auth.getSession()
  const accessToken = sessionData.session?.access_token
  if (!accessToken) redirect("/entrar")
  return { supabase, accessToken }
}

async function invokeError(error: unknown): Promise<string> {
  if (error instanceof FunctionsHttpError && error.context instanceof Response) {
    try {
      const payload = (await error.context.json()) as { error?: unknown }
      if (typeof payload.error === "string" && payload.error.trim()) return payload.error
    } catch {
      return "Não foi possível marcar o pedido como pronto."
    }
  }
  return "Não foi possível marcar o pedido como pronto."
}

export const finishHandlingAction = clientAction(async function finishHandlingAction(
  _state: FlowFormState,
  formData: FormData,
): Promise<FlowFormState> {
  const orderId = Number(String(formData.get("order_id") ?? ""))
  if (!Number.isInteger(orderId) || orderId <= 0) {
    return { error: "Escolha um pedido da loja." }
  }

  const { supabase, accessToken } = await requireSession()
  const { error } = await supabase.functions.invoke("production", {
    body: { action: "finishHandling", orderId },
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (error) return { error: await invokeError(error) }

  revalidatePath("/fluxo")
  revalidatePath("/producao")
  revalidatePath("/pedidos")
  revalidatePath(`/pedidos/${orderId}`)
  revalidatePath("/painel")
  redirect("/fluxo?ok=pronto")
})
