import { clientAction } from "@/lib/nav"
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
  if (!raw.startsWith("/") || raw.startsWith("//")) return "/producao"
  let url: URL
  try {
    url = new URL(raw, "http://local")
  } catch {
    return "/producao"
  }
  if (url.pathname === "/producao") return `${url.pathname}${url.search}`
  if (url.pathname === "/fluxo") return `${url.pathname}${url.search}`
  if (url.pathname === "/pedidos") return `${url.pathname}${url.search}`
  if (/^\/pedidos\/[1-9]\d*$/.test(url.pathname)) return `${url.pathname}${url.search}`
  return "/producao"
}

function withAviso(path: string, notice: string): string {
  const url = new URL(path, "http://local")
  url.searchParams.set("aviso", notice)
  const query = url.searchParams.toString()
  return query ? `${url.pathname}?${query}` : url.pathname
}

function refreshShop(orderIds: number[]) {
  revalidatePath("/producao")
  revalidatePath("/pedidos")
  revalidatePath("/fluxo")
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

export const sendLinesToQueue = clientAction(async function sendLinesToQueue(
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
  redirect(withAviso(returnPath(String(formData.get("return_to") ?? "")), "enviada"))
})

export const dispatchLines = clientAction(async function dispatchLines(
  _state: ProductionFormState,
  formData: FormData,
): Promise<ProductionFormState> {
  const printerId = parseId(String(formData.get("printer_id") ?? ""))
  if (printerId == null) return { error: "Escolha a impressora." }
  const pendingIds = formData.getAll("pending_id").map((value) => parseId(String(value)))
  const waitingIds = formData.getAll("waiting_id").map((value) => parseId(String(value)))
  if (pendingIds.some((id) => id == null) || waitingIds.some((id) => id == null)) {
    return { error: "Escolha ao menos uma linha." }
  }
  const pending = pendingIds as number[]
  const waiting = waitingIds as number[]
  if (pending.length + waiting.length === 0) return { error: "Escolha ao menos uma linha." }
  if (new Set([...pending, ...waiting]).size !== pending.length + waiting.length) {
    return { error: "Essa linha já está na fila." }
  }

  const { supabase, accessToken } = await requireSession()
  const headers = { Authorization: `Bearer ${accessToken}` }
  if (pending.length > 0) {
    const enqueued = await supabase.functions.invoke("production", {
      body: { action: "enqueue", lineIds: pending },
      headers,
    })
    if (enqueued.error) return { error: await invokeError(enqueued.error) }
  }
  for (const lineId of [...pending, ...waiting]) {
    const started = await supabase.functions.invoke("production", {
      body: { action: "start", lineId, printerId },
      headers,
    })
    if (started.error) return { error: await invokeError(started.error) }
  }

  refreshShop([])
  redirect("/producao?aba=fila&aviso=comecada")
})

export const sendReplenishment = clientAction(async function sendReplenishment(
  _state: ProductionFormState,
  formData: FormData,
): Promise<ProductionFormState> {
  const productId = parseId(String(formData.get("product_id") ?? ""))
  const quantity = parseQuantity(String(formData.get("quantity") ?? ""))
  const printerId = parseId(String(formData.get("printer_id") ?? ""))
  if (productId == null) return { error: "Escolha um produto da loja." }
  if (quantity == null) return { error: "Informe a quantidade da reposição." }
  if (printerId == null) return { error: "Escolha a impressora." }

  const { supabase, accessToken } = await requireSession()
  const headers = { Authorization: `Bearer ${accessToken}` }
  const { data, error } = await supabase.functions.invoke("production", {
    body: { action: "replenish", productId, quantity },
    headers,
  })
  if (error) return { error: await invokeError(error) }

  const replenishmentId = typeof data?.replenishmentId === "number"
    ? data.replenishmentId
    : Number(data?.replenishmentId)
  if (!Number.isInteger(replenishmentId) || replenishmentId <= 0) {
    refreshReplenishment(productIdOf(data))
    return { error: "A reposição entrou na fila, mas não foi para a impressora. Comece a linha na aba Reposição." }
  }
  const started = await supabase.functions.invoke("production", {
    body: { action: "startReplenishment", replenishmentId, printerId },
    headers,
  })
  if (started.error) {
    refreshReplenishment(productIdOf(data))
    return { error: await invokeError(started.error) }
  }

  refreshReplenishment(productIdOf(data))
  redirect("/producao?aba=reposicao&aviso=comecada")
})

export const startLine = clientAction(async function startLine(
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
    redirect(shopReturn(formData, "comecada"))
  }

  const { supabase, accessToken } = await requireSession()
  const { data, error } = await supabase.functions.invoke("production", {
    body: { action: "start", lineId, printerId },
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (error) return { error: await invokeError(error) }

  const orderId = typeof data?.orderId === "number" ? data.orderId : Number(data?.orderId)
  refreshShop(Number.isInteger(orderId) && orderId > 0 ? [orderId] : [])
  redirect(shopReturn(formData, "comecada"))
})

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
    const aba = formData.get("aba") === "reposicao" ? "&aba=reposicao" : ""
    redirect(`/producao?aviso=saldo&texto=${encodeURIComponent(warnings.join(" "))}${aba}`)
  }
  redirect(shopReturn(formData, notice))
}

function shopReturn(formData: FormData, notice: string): string {
  const aba = formData.get("aba") === "reposicao" ? "&aba=reposicao" : ""
  return `/producao?aviso=${notice}${aba}`
}

export const completeLine = clientAction(async function completeLine(
  _state: ProductionFormState,
  formData: FormData,
): Promise<ProductionFormState> {
  return closeLine(formData, "complete", "concluida")
})

export const failLine = clientAction(async function failLine(
  _state: ProductionFormState,
  formData: FormData,
): Promise<ProductionFormState> {
  return closeLine(formData, "fail", "falha")
})
