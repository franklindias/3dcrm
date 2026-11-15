import { clientAction } from "@/lib/nav"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { reaisToCents } from "@/lib/money"

export type InsumoFormState = { error?: string; notice?: string } | null

const messages: Record<string, string> = {
  invalid_quantity: "Informe uma quantidade inteira.",
  invalid_unit_cost: "Informe o custo unitário. Exemplo: 2,50.",
  invalid_body: "Confira os campos e tente de novo.",
  reason_required: "O ajuste precisa de um motivo.",
  not_found: "Esse insumo não está na lista.",
  unauthorized: "Entre de novo para gravar o insumo.",
  failed: "Não foi possível gravar. Tente de novo.",
}

function message(code: string | undefined): string {
  return messages[code ?? ""] ?? messages.failed
}

type InventoryBody =
  | { action: "purchase"; name: string; quantity: number; unitCostCents: number; occurredOn: string }
  | { action: "adjust"; skuId: number; quantity: number; reason: string }
  | { action: "set_minimum"; skuId: number; minimum: number }

async function inventory(body: InventoryBody): Promise<InsumoFormState> {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  if (!data?.claims) return { error: messages.unauthorized }

  const { data: result, error } = await supabase.functions.invoke("inventory", { body })
  if (error || !result?.ok) return { error: message(result?.error) }

  revalidatePath("/estoque")
  revalidatePath("/estoque/insumo")
  revalidatePath("/gastos")
  return null
}

function redirectAfterSave(formData: FormData, ok: "compra" | "ajuste" | "minimo") {
  const returnTo = String(formData.get("return_to") ?? "").trim()
  if (!returnTo.startsWith("/estoque")) return
  const url = new URL(returnTo, "http://127.0.0.1")
  url.searchParams.set("ok", ok)
  url.searchParams.delete("gaveta")
  redirect(`${url.pathname}?${url.searchParams.toString()}`)
}

function integerField(value: FormDataEntryValue | null): number | null {
  const text = String(value ?? "").trim()
  if (!/^\d+$/.test(text)) return null
  return Number(text)
}

export const purchaseSkuAction = clientAction(async function purchaseSkuAction(
  _state: InsumoFormState,
  formData: FormData,
): Promise<InsumoFormState> {
  const name = String(formData.get("name") ?? "").trim()
  const quantity = integerField(formData.get("quantity"))
  const unitCostCents = reaisToCents(String(formData.get("unitCost") ?? ""))
  const occurredOn = String(formData.get("occurredOn") ?? "")

  if (name === "") return { error: "Informe o nome do insumo." }
  if (quantity === null || quantity <= 0) return { error: "Informe a quantidade inteira da compra." }
  if (unitCostCents === null || unitCostCents <= 0) {
    return { error: "Informe o custo unitário. Exemplo: 2,50." }
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(occurredOn)) return { error: "Informe a data da compra." }

  const result = await inventory({
    action: "purchase",
    name,
    quantity,
    unitCostCents,
    occurredOn,
  })
  if (result) return result
  redirectAfterSave(formData, "compra")
  return { notice: "Compra lançada" }
})

export const adjustSkuAction = clientAction(async function adjustSkuAction(
  _state: InsumoFormState,
  formData: FormData,
): Promise<InsumoFormState> {
  const skuId = integerField(formData.get("skuId"))
  const quantity = integerField(formData.get("quantity"))
  const reason = String(formData.get("reason") ?? "").trim()

  if (skuId === null) return { error: "Escolha o insumo." }
  if (quantity === null) return { error: "Informe a nova quantidade inteira." }
  if (reason === "") return { error: "O ajuste precisa de um motivo." }

  const result = await inventory({ action: "adjust", skuId, quantity, reason })
  if (result) return result
  redirectAfterSave(formData, "ajuste")
  return { notice: "Quantidade ajustada" }
})

export const setSkuMinimumAction = clientAction(async function setSkuMinimumAction(
  _state: InsumoFormState,
  formData: FormData,
): Promise<InsumoFormState> {
  const skuId = integerField(formData.get("skuId"))
  const minimum = integerField(formData.get("minimum"))

  if (skuId === null) return { error: "Escolha o insumo." }
  if (minimum === null) return { error: "Informe o mínimo inteiro." }

  const result = await inventory({ action: "set_minimum", skuId, minimum })
  if (result) return result
  redirectAfterSave(formData, "minimo")
  return { notice: "Mínimo salvo" }
})
