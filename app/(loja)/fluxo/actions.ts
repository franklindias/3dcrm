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

function orderIdFrom(formData: FormData): number | null {
  const orderId = Number(String(formData.get("order_id") ?? ""))
  if (!Number.isInteger(orderId) || orderId <= 0) return null
  return orderId
}

function refreshOrder(orderId: number) {
  revalidatePath("/fluxo")
  revalidatePath("/producao")
  revalidatePath("/pedidos")
  revalidatePath(`/pedidos/${orderId}`)
  revalidatePath("/painel")
  revalidatePath("/produtos")
  revalidatePath("/estoque/filamento")
  revalidatePath("/estoque/insumo")
}

export const finishHandlingAction = clientAction(async function finishHandlingAction(
  _state: FlowFormState,
  formData: FormData,
): Promise<FlowFormState> {
  const orderId = orderIdFrom(formData)
  if (orderId == null) return { error: "Escolha um pedido da loja." }

  const { supabase, accessToken } = await requireSession()
  const { error } = await supabase.functions.invoke("production", {
    body: { action: "finishHandling", orderId },
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (error) return { error: await invokeError(error, "Não foi possível marcar o pedido como pronto.") }

  refreshOrder(orderId)
  redirect("/fluxo?ok=pronto")
})

export const printOrderAction = clientAction(async function printOrderAction(
  _state: FlowFormState,
  formData: FormData,
): Promise<FlowFormState> {
  const orderId = orderIdFrom(formData)
  const printerId = Number(String(formData.get("printer_id") ?? ""))
  if (orderId == null) return { error: "Escolha um pedido da loja." }
  if (!Number.isInteger(printerId) || printerId <= 0) return { error: "Escolha a impressora." }

  const { supabase, accessToken } = await requireSession()
  const { error } = await supabase.functions.invoke("production", {
    body: { action: "printOrder", orderId, printerId },
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (error) return { error: await invokeError(error, "Não foi possível imprimir o pedido.") }

  refreshOrder(orderId)
  redirect("/fluxo?ok=impressao")
})

export const finishPrintingAction = clientAction(async function finishPrintingAction(
  _state: FlowFormState,
  formData: FormData,
): Promise<FlowFormState> {
  const orderId = orderIdFrom(formData)
  if (orderId == null) return { error: "Escolha um pedido da loja." }

  const { supabase, accessToken } = await requireSession()
  const { data, error } = await supabase.functions.invoke("production", {
    body: { action: "finishPrinting", orderId },
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (error) return { error: await invokeError(error, "Não foi possível concluir a impressão.") }

  refreshOrder(orderId)
  const warnings = Array.isArray(data?.warnings)
    ? data.warnings.filter((item: unknown): item is string => typeof item === "string" && item.trim().length > 0)
    : []
  if (warnings.length > 0) {
    redirect(`/fluxo?ok=manipulacao&texto=${encodeURIComponent(warnings.join(" "))}`)
  }
  redirect("/fluxo?ok=manipulacao")
})

export const deliverFromFlow = clientAction(async function deliverFromFlow(
  _state: FlowFormState,
  formData: FormData,
): Promise<FlowFormState> {
  const orderId = orderIdFrom(formData)
  if (orderId == null) return { error: "Escolha um pedido da loja." }

  const { supabase, accessToken } = await requireSession()
  const { error } = await supabase.functions.invoke("orders", {
    body: { action: "deliver", orderId },
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (error) return { error: await invokeError(error, "Não foi possível entregar o pedido.") }

  refreshOrder(orderId)
  redirect("/fluxo?ok=entregue")
})
