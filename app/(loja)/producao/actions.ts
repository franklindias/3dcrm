"use server"

import { FunctionsHttpError } from "@supabase/supabase-js"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"

export type ProductionFormState = { error: string } | null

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
      return "Não foi possível produzir."
    }
  }
  return "Não foi possível produzir."
}

function parseId(raw: string): number | null {
  if (!/^[1-9]\d*$/.test(raw)) return null
  const value = Number(raw)
  if (!Number.isSafeInteger(value) || value < 1) return null
  return value
}

function parseUseGrams(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s/g, "").replace(/\./g, "")
  if (!/^\d+$/.test(cleaned)) return null
  const value = Number(cleaned)
  if (!Number.isSafeInteger(value)) return null
  return value
}

function returnPath(raw: string): string {
  if (raw === "/producao") return raw
  if (/^\/pedidos\/[1-9]\d*$/.test(raw)) return raw
  return "/producao"
}

function refreshShop(orderIds: number[]) {
  revalidatePath("/producao")
  revalidatePath("/pedidos")
  revalidatePath("/estoque/filamento")
  revalidatePath("/estoque/insumo")
  for (const orderId of orderIds) revalidatePath(`/pedidos/${orderId}`)
}

function refreshReplenishment(productId: number | null) {
  revalidatePath("/producao")
  revalidatePath("/estoque/filamento")
  revalidatePath("/estoque/insumo")
  revalidatePath("/produtos")
  if (productId != null) revalidatePath(`/produtos/${productId}`)
}

function productIdOf(data: { productId?: unknown } | null): number | null {
  const productId = typeof data?.productId === "number" ? data.productId : Number(data?.productId)
  return Number.isInteger(productId) && productId > 0 ? productId : null
}

function parseQuantity(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s/g, "").replace(/\./g, "")
  if (!/^[1-9]\d*$/.test(cleaned)) return null
  const value = Number(cleaned)
  if (!Number.isSafeInteger(value) || value < 1) return null
  return value
}

export async function sendLinesToQueue(
  _state: ProductionFormState,
  formData: FormData,
): Promise<ProductionFormState> {
  const lineIds = formData.getAll("line_id").map((value) => parseId(String(value)))
  if (lineIds.length === 0 || lineIds.some((id) => id == null)) {
    return { error: "Escolha ao menos uma linha." }
  }
  const ids = lineIds as number[]
  if (new Set(ids).size !== ids.length) return { error: "Essa linha já está na fila." }

  const { supabase, accessToken } = await requireSession()
  const { data, error } = await supabase.functions.invoke("production", {
    body: { action: "enqueue", lineIds: ids },
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (error) return { error: await invokeError(error) }

  const orderIds = Array.isArray(data?.orderIds)
    ? data.orderIds.flatMap((value: unknown) => {
      const id = typeof value === "number" ? value : Number(value)
      return Number.isInteger(id) && id > 0 ? [id] : []
    })
    : []
  refreshShop(orderIds)
  const next = returnPath(String(formData.get("return_to") ?? ""))
  redirect(`${next}?aviso=enviada`)
}

export async function sendReplenishment(
  _state: ProductionFormState,
  formData: FormData,
): Promise<ProductionFormState> {
  const productId = parseId(String(formData.get("product_id") ?? ""))
  const quantity = parseQuantity(String(formData.get("quantity") ?? ""))
  if (productId == null) return { error: "Escolha um produto da loja." }
  if (quantity == null) return { error: "Informe a quantidade da reposição." }

  const { supabase, accessToken } = await requireSession()
  const { data, error } = await supabase.functions.invoke("production", {
    body: { action: "replenish", productId, quantity },
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (error) return { error: await invokeError(error) }

  refreshReplenishment(productIdOf(data))
  redirect("/producao?aviso=reposicao")
}

export async function startLine(
  _state: ProductionFormState,
  formData: FormData,
): Promise<ProductionFormState> {
  const lineId = parseId(String(formData.get("line_id") ?? ""))
  const printerId = parseId(String(formData.get("printer_id") ?? ""))
  if (lineId == null) return { error: "Não foi possível produzir." }
  if (printerId == null) return { error: "Escolha a impressora." }

  if (String(formData.get("kind") ?? "") === "replenishment") {
    const { supabase, accessToken } = await requireSession()
    const { data, error } = await supabase.functions.invoke("production", {
      body: { action: "startReplenishment", replenishmentId: lineId, printerId },
      headers: { Authorization: `Bearer ${accessToken}` },
    })
    if (error) return { error: await invokeError(error) }
    refreshReplenishment(productIdOf(data))
    redirect("/producao?aviso=comecada")
  }

  const { supabase, accessToken } = await requireSession()
  const { data, error } = await supabase.functions.invoke("production", {
    body: { action: "start", lineId, printerId },
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (error) return { error: await invokeError(error) }

  const orderId = typeof data?.orderId === "number" ? data.orderId : Number(data?.orderId)
  refreshShop(Number.isInteger(orderId) && orderId > 0 ? [orderId] : [])
  redirect("/producao?aviso=comecada")
}

async function closeLine(
  formData: FormData,
  action: "complete" | "fail",
  notice: "concluida" | "falha",
): Promise<ProductionFormState> {
  const lineId = parseId(String(formData.get("line_id") ?? ""))
  if (lineId == null) return { error: "Não foi possível produzir." }

  const types = formData.getAll("filament_type").map((value) => String(value).trim())
  const colors = formData.getAll("filament_color").map((value) => String(value).trim())
  const amounts = formData.getAll("filament_grams").map((value) => String(value))
  if (types.length !== colors.length || types.length !== amounts.length) {
    return { error: "Informe os gramas." }
  }

  const grams = []
  for (let index = 0; index < types.length; index += 1) {
    const amount = parseUseGrams(amounts[index] ?? "")
    if (!types[index] || !colors[index] || amount == null) return { error: "Informe os gramas." }
    grams.push({ type: types[index], color: colors[index], grams: amount })
  }

  const kind = String(formData.get("kind") ?? "")
  const { supabase, accessToken } = await requireSession()
  const { data, error } = await supabase.functions.invoke("production", {
    body: kind === "replenishment"
      ? {
        action: action === "complete" ? "completeReplenishment" : "failReplenishment",
        replenishmentId: lineId,
        grams,
      }
      : { action, lineId, grams },
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (error) return { error: await invokeError(error) }

  if (kind === "replenishment") {
    refreshReplenishment(productIdOf(data))
  } else {
    const orderId = typeof data?.orderId === "number" ? data.orderId : Number(data?.orderId)
    refreshShop(Number.isInteger(orderId) && orderId > 0 ? [orderId] : [])
  }

  const warnings = Array.isArray(data?.warnings)
    ? data.warnings.filter((item: unknown): item is string => typeof item === "string" && item.trim().length > 0)
    : []
  if (warnings.length > 0) {
    redirect(`/producao?aviso=saldo&texto=${encodeURIComponent(warnings.join(" "))}`)
  }
  redirect(`/producao?aviso=${notice}`)
}

export async function completeLine(
  _state: ProductionFormState,
  formData: FormData,
): Promise<ProductionFormState> {
  return closeLine(formData, "complete", "concluida")
}

export async function failLine(
  _state: ProductionFormState,
  formData: FormData,
): Promise<ProductionFormState> {
  return closeLine(formData, "fail", "falha")
}
