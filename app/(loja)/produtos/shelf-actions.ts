import { clientAction } from "@/lib/nav"
import { FunctionsHttpError } from "@supabase/supabase-js"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"

export type ShelfFormState = { error: string } | null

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

function productIdOf(formData: FormData): number | null {
  const id = Number(String(formData.get("product_id") ?? ""))
  if (!Number.isInteger(id) || id <= 0) return null
  return id
}

function pieceDelta(raw: string): number | null {
  const text = raw.trim()
  if (!/^-?[1-9]\d*$/.test(text)) return null
  const value = Number(text)
  if (!Number.isSafeInteger(value) || value === 0) return null
  return value
}

export const adjustShelfAction = clientAction(async function adjustShelfAction(
  _state: ShelfFormState,
  formData: FormData,
): Promise<ShelfFormState> {
  const productId = productIdOf(formData)
  const delta = pieceDelta(String(formData.get("delta") ?? ""))
  const reason = String(formData.get("reason") ?? "").trim()
  if (productId == null) return { error: "Escolha um produto da loja." }
  if (delta == null) return { error: "Informe quantas peças entram ou saem." }
  if (!reason) return { error: "Informe o motivo do ajuste." }

  const { supabase, accessToken } = await requireSession()
  const { error } = await supabase.functions.invoke("inventory", {
    body: { action: "adjust_shelf", productId, delta, reason },
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (error) return { error: await invokeError(error, "Não foi possível ajustar a prateleira.") }

  revalidatePath(`/produtos/${productId}`)
  revalidatePath("/produtos")
  revalidatePath("/painel")
  redirect(`/produtos/${productId}?parte=prateleira&ok=ajustada`)
})

export const setShelfMinimumAction = clientAction(async function setShelfMinimumAction(
  _state: ShelfFormState,
  formData: FormData,
): Promise<ShelfFormState> {
  const productId = productIdOf(formData)
  const raw = String(formData.get("minimum") ?? "").trim()
  const minimum = Number(raw)
  if (productId == null) return { error: "Escolha um produto da loja." }
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(minimum) || minimum < 0) {
    return { error: "Informe o mínimo da prateleira." }
  }

  const { supabase, accessToken } = await requireSession()
  const { error } = await supabase.functions.invoke("inventory", {
    body: { action: "set_shelf_minimum", productId, minimum },
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (error) return { error: await invokeError(error, "Não foi possível marcar o mínimo.") }

  revalidatePath(`/produtos/${productId}`)
  revalidatePath("/painel")
  redirect(`/produtos/${productId}?parte=prateleira&ok=minimo`)
})

export const archiveProductAction = clientAction(async function archiveProductAction(
  _state: ShelfFormState,
  formData: FormData,
): Promise<ShelfFormState> {
  const productId = productIdOf(formData)
  if (productId == null) return { error: "Escolha um produto da loja." }

  const { supabase, accessToken } = await requireSession()
  const { error } = await supabase.functions.invoke("inventory", {
    body: { action: "archive_product", productId },
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (error) return { error: await invokeError(error, "Não foi possível arquivar o produto.") }

  revalidatePath(`/produtos/${productId}`)
  revalidatePath("/produtos")
  revalidatePath("/pedidos")
  redirect(`/produtos/${productId}?ok=arquivado`)
})

export const deleteProductAction = clientAction(async function deleteProductAction(
  _state: ShelfFormState,
  formData: FormData,
): Promise<ShelfFormState> {
  const productId = productIdOf(formData)
  if (productId == null) return { error: "Escolha um produto da loja." }

  const { supabase, accessToken } = await requireSession()
  const { error } = await supabase.functions.invoke("inventory", {
    body: { action: "delete_product", productId },
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (error) return { error: await invokeError(error, "Não foi possível apagar o produto.") }

  revalidatePath("/produtos")
  revalidatePath("/pedidos")
  revalidatePath("/painel")
  redirect("/produtos?ok=apagado")
})
