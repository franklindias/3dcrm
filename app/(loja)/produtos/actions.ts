import { clientAction } from "@/lib/nav"
import { FunctionsHttpError } from "@supabase/supabase-js"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { formatCents, parseGrams, parseReaisToCents } from "@/lib/money"

export type ProductFormState = { error: string } | null

type FilamentLine = { type: string; color: string; grams: number }
type PackagingLine = { skuId: number; quantity: number }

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

function parseMinutes(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s/g, "")
  if (!/^\d+$/.test(cleaned)) return null
  const value = Number(cleaned)
  if (!Number.isSafeInteger(value)) return null
  return value
}

function readFilaments(formData: FormData): FilamentLine[] | { error: string } {
  const types = formData.getAll("filamento_tipo").map((value) => String(value).trim())
  const colors = formData.getAll("filamento_cor").map((value) => String(value).trim())
  const grams = formData.getAll("filamento_gramas").map((value) => String(value))
  if (types.length === 0 || types.length !== colors.length || types.length !== grams.length) {
    return { error: "Informe ao menos uma linha de filamento." }
  }

  const lines: FilamentLine[] = []
  for (let index = 0; index < types.length; index += 1) {
    const type = types[index]
    const color = colors[index]
    const parsed = parseGrams(grams[index] ?? "", false)
    if (!type || !color) return { error: "Escolha um filamento cadastrado." }
    if (parsed == null) return { error: "Informe as gramas de cada filamento." }
    lines.push({ type, color, grams: parsed })
  }
  return lines
}

function readPackaging(formData: FormData): PackagingLine[] | { error: string } {
  const skus = formData.getAll("embalagem_sku").map((value) => String(value).trim())
  const quantities = formData.getAll("embalagem_quantidade").map((value) => String(value).trim())
  if (skus.length !== quantities.length) return { error: "Confira as embalagens." }

  const lines: PackagingLine[] = []
  for (let index = 0; index < skus.length; index += 1) {
    const sku = skus[index] ?? ""
    const quantityRaw = quantities[index] ?? ""
    if (!sku && !quantityRaw) continue
    const skuId = Number(sku)
    const quantity = parseGrams(quantityRaw, false)
    if (!Number.isInteger(skuId) || skuId <= 0 || quantity == null) {
      return { error: "Confira a embalagem e a quantidade." }
    }
    lines.push({ skuId, quantity })
  }
  return lines
}

function readProductId(data: unknown): number | null {
  if (!data || typeof data !== "object" || !("productId" in data)) return null
  const value = (data as { productId?: unknown }).productId
  const id = typeof value === "number" ? value : Number(value)
  if (!Number.isInteger(id) || id <= 0) return null
  return id
}

export const saveProduct = clientAction(async function saveProduct(_state: ProductFormState, formData: FormData): Promise<ProductFormState> {
  const action = String(formData.get("acao") ?? "")
  if (action !== "calcular" && action !== "salvar") {
    return { error: "Não foi possível salvar o produto." }
  }

  const name = String(formData.get("nome") ?? "").trim()
  if (!name || name.length > 120) return { error: "Informe o nome do produto." }

  const availability = String(formData.get("disponibilidade") ?? "")
  if (availability !== "for_sale" && availability !== "made_to_order") {
    return { error: "Escolha se o produto está à venda ou sob encomenda." }
  }

  const filaments = readFilaments(formData)
  if ("error" in filaments) return filaments

  const minutes = parseMinutes(String(formData.get("minutos") ?? ""))
  if (minutes == null) return { error: "Informe os minutos de impressão." }

  const printerId = Number(String(formData.get("impressora") ?? ""))
  if (!Number.isInteger(printerId) || printerId <= 0) {
    return { error: "Escolha uma impressora da loja." }
  }

  const packaging = readPackaging(formData)
  if ("error" in packaging) return packaging

  const handlingMinutes = parseMinutes(String(formData.get("manipulacao") ?? ""))
  if (handlingMinutes == null) return { error: "Informe os minutos de manipulação." }

  const rawId = String(formData.get("produto") ?? "").trim()
  const productId = rawId ? Number(rawId) : null
  if (rawId && (!Number.isInteger(productId) || (productId ?? 0) <= 0)) {
    return { error: "Não foi possível salvar o produto." }
  }

  let baseCents: number | null = null
  if (action === "salvar") {
    const rawBase = String(formData.get("preco_base") ?? "").trim()
    if (rawBase) {
      baseCents = parseReaisToCents(rawBase)
      if (baseCents == null) return { error: "Informe o preço base em reais. Exemplo: 29,27." }
    }
  }

  const { supabase, accessToken } = await requireSession()
  const stock = await supabase.from("filaments").select("type, color")
  if (stock.error) return { error: "Não foi possível salvar o produto." }
  const known = new Set(
    (stock.data ?? []).map((row) => `${String(row.type).trim().toLocaleLowerCase("pt-BR")}\u0000${String(row.color).trim().toLocaleLowerCase("pt-BR")}`),
  )
  if (filaments.some((line) => !known.has(`${line.type.trim().toLocaleLowerCase("pt-BR")}\u0000${line.color.trim().toLocaleLowerCase("pt-BR")}`))) {
    return { error: "Escolha um filamento cadastrado." }
  }
  const body = {
    action: action === "calcular" ? "calculate" : "save",
    productId,
    name,
    availability,
    filaments,
    minutes,
    printerId,
    packaging,
    handlingMinutes,
    ...(action === "salvar" ? { baseCents } : {}),
  }
  const { data, error } = await supabase.functions.invoke("pricing", {
    body,
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (error) return { error: await invokeError(error, "Não foi possível salvar o produto.") }

  const savedId = readProductId(data)
  if (savedId == null) return { error: "Não foi possível salvar o produto." }

  revalidatePath("/produtos")
  revalidatePath(`/produtos/${savedId}`)
  redirect(`/produtos/${savedId}?ok=${action === "calcular" ? "calculado" : "salvo"}`)
})

export const recalculateProduct = clientAction(async function recalculateProduct(_state: ProductFormState, formData: FormData): Promise<ProductFormState> {
  const productId = Number(String(formData.get("produto") ?? ""))
  if (!Number.isInteger(productId) || productId <= 0) {
    return { error: "Não foi possível recalcular o preço." }
  }

  const { supabase, accessToken } = await requireSession()
  const { data, error } = await supabase.functions.invoke("pricing", {
    body: { action: "recalculate", productId },
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (error) return { error: await invokeError(error, "Não foi possível recalcular o preço.") }

  const savedId = readProductId(data)
  if (savedId == null) return { error: "Não foi possível recalcular o preço." }

  revalidatePath("/produtos")
  revalidatePath(`/produtos/${savedId}`)
  redirect(`/produtos/${savedId}?ok=recalculado`)
})

const memoryFields = [
  ["materialCents", "Material"],
  ["energyCents", "Energia"],
  ["depreciationCents", "Depreciação"],
  ["packagingCents", "Embalagem"],
  ["handlingCents", "Manipulação"],
  ["failureCents", "Falha"],
  ["profitCents", "Lucro"],
  ["taxCents", "Tributo"],
] as const

export type PricePreview =
  | { suggested: string; memory: { label: string; amount: string }[] }
  | { error: string }

function previewMemory(value: unknown): { label: string; amount: string }[] | null {
  if (!value || typeof value !== "object") return null
  const record = value as Record<string, unknown>
  const lines: { label: string; amount: string }[] = []
  for (const [key, label] of memoryFields) {
    const raw = record[key]
    const cents = typeof raw === "number" ? raw : Number(raw)
    if (!Number.isSafeInteger(cents)) return null
    lines.push({ label, amount: formatCents(cents) })
  }
  return lines
}

export async function previewProductPrice(input: {
  productId: number | null
  name: string
  availability: "for_sale" | "made_to_order"
  filaments: { type: string; color: string; grams: number }[]
  minutes: number
  printerId: number
  packaging: { skuId: number; quantity: number }[]
  handlingMinutes: number
}): Promise<PricePreview> {
  const { supabase, accessToken } = await requireSession()
  const { data, error } = await supabase.functions.invoke("pricing", {
    body: { action: "preview", ...input },
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (error) return { error: await invokeError(error, "Não foi possível calcular o preço.") }
  if (!data || typeof data !== "object") return { error: "Não foi possível calcular o preço." }
  const suggestedCents = (data as { suggestedCents?: unknown }).suggestedCents
  const memory = previewMemory((data as { memory?: unknown }).memory)
  if (typeof suggestedCents !== "number" || !Number.isSafeInteger(suggestedCents) || !memory) {
    return { error: "Não foi possível calcular o preço." }
  }
  return { suggested: formatCents(suggestedCents), memory }
}
