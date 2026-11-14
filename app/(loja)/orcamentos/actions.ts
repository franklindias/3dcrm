"use server"

import { FunctionsHttpError } from "@supabase/supabase-js"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { prepareCustomer, type BirthdayDraft } from "@/supabase/functions/_shared/domain"
import { createClient } from "@/lib/supabase/server"
import { parsePercentToBasisPoints, parseReaisToCents } from "@/lib/money"

export type QuoteFormState = { error: string } | null

type QuoteLinePayload = {
  productId: number
  quantity: number
  unitPriceCents: number
}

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

function birthdayFromForm(formData: FormData): BirthdayDraft | null {
  const dayRaw = String(formData.get("birthday_day") ?? "").trim()
  const monthRaw = String(formData.get("birthday_month") ?? "").trim()
  if (!dayRaw && !monthRaw) return null
  return {
    day: dayRaw ? Number(dayRaw) : null,
    month: monthRaw ? Number(monthRaw) : null,
  }
}

function parseQuantity(raw: string): number | null {
  const cleaned = raw.trim()
  if (!/^[1-9]\d*$/.test(cleaned)) return null
  const value = Number(cleaned)
  if (!Number.isSafeInteger(value) || value < 1) return null
  return value
}

function readLines(formData: FormData): QuoteLinePayload[] | { error: string } {
  const products = formData.getAll("line_product").map((value) => String(value).trim())
  const quantities = formData.getAll("line_quantity").map((value) => String(value))
  const prices = formData.getAll("line_price").map((value) => String(value))
  if (products.length === 0 || products.length !== quantities.length || products.length !== prices.length) {
    return { error: "Inclua ao menos uma linha." }
  }

  const lines: QuoteLinePayload[] = []
  for (let index = 0; index < products.length; index += 1) {
    const productId = Number(products[index])
    const quantity = parseQuantity(quantities[index] ?? "")
    const unitPriceCents = parseReaisToCents(prices[index] ?? "")
    if (!Number.isInteger(productId) || productId <= 0) return { error: "Escolha um produto da loja." }
    if (quantity == null) return { error: "Informe a quantidade da linha." }
    if (unitPriceCents == null) return { error: "Informe o preço da linha. Exemplo: 3,33." }
    lines.push({ productId, quantity, unitPriceCents })
  }
  return lines
}

function readId(data: unknown, key: "quoteId" | "orderId" | "customerId"): number | null {
  if (!data || typeof data !== "object" || !(key in data)) return null
  const value = (data as Record<string, unknown>)[key]
  if (value == null) return null
  const id = typeof value === "number" ? value : Number(value)
  if (!Number.isInteger(id) || id <= 0) return null
  return id
}

function quoteIdFromForm(formData: FormData): number | null | { error: string } {
  const raw = String(formData.get("quote_id") ?? "").trim()
  if (!raw) return null
  const quoteId = Number(raw)
  if (!Number.isInteger(quoteId) || quoteId <= 0) return { error: "Não foi possível salvar o orçamento." }
  return quoteId
}

export async function saveQuote(_state: QuoteFormState, formData: FormData): Promise<QuoteFormState> {
  const acao = String(formData.get("acao") ?? "salvar")
  if (acao === "recusar") return rejectQuote(formData)
  if (acao !== "salvar" && acao !== "aceitar") return { error: "Não foi possível salvar o orçamento." }

  const quoteId = quoteIdFromForm(formData)
  if (quoteId && typeof quoteId === "object") return quoteId

  const fallback = acao === "aceitar"
    ? "Não foi possível aceitar o orçamento."
    : "Não foi possível salvar o orçamento."

  const mode = String(formData.get("customer_mode") ?? "")
  let customerId: number | null = null
  let customer: { name: string; phone: string; birthday: BirthdayDraft | null } | null = null
  if (quoteId == null && mode === "new") {
    const prepared = prepareCustomer({
      name: String(formData.get("name") ?? ""),
      phone: String(formData.get("phone") ?? ""),
      birthday: birthdayFromForm(formData),
    })
    if (!prepared.ok) return { error: prepared.message }
    customer = prepared.customer
  } else if (quoteId == null) {
    const rawCustomer = String(formData.get("customer_id") ?? "").trim()
    customerId = rawCustomer ? Number(rawCustomer) : null
    if (!Number.isInteger(customerId) || (customerId ?? 0) <= 0) {
      return { error: "Cadastre o cliente antes de gravar a venda." }
    }
  }

  const lines = readLines(formData)
  if ("error" in lines) return lines

  const kind = String(formData.get("discount_kind") ?? "")
  const discountRaw = String(formData.get("discount_value") ?? "")
  let reaisCents: number | null = null
  let basisPoints: number | null = null
  if (kind === "reais") {
    reaisCents = discountRaw.trim() ? parseReaisToCents(discountRaw) : 0
    if (reaisCents == null) return { error: "Informe o desconto em reais. Exemplo: 10,00." }
  } else if (kind === "percent") {
    basisPoints = discountRaw.trim() ? parsePercentToBasisPoints(discountRaw) : 0
    if (basisPoints == null) return { error: "Informe a porcentagem. Exemplo: 10 ou 10,5." }
  } else {
    return { error: "Use um desconto só, em reais ou em porcentagem." }
  }

  const { supabase, accessToken } = await requireSession()
  const body = {
    action: acao === "aceitar" ? "accept-quote" : "save-quote",
    quoteId,
    customerId,
    customer,
    lines,
    reaisCents,
    basisPoints,
  }
  const { data, error } = await supabase.functions.invoke("orders", {
    body,
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (error) {
    return { error: await invokeError(error, fallback) }
  }

  const savedId = readId(data, "quoteId")
  const savedCustomerId = readId(data, "customerId") ?? customerId
  const orderId = readId(data, "orderId")
  if (savedId == null) return { error: fallback }
  if (acao === "aceitar" && orderId == null) return { error: fallback }

  revalidatePath("/orcamentos")
  revalidatePath(`/orcamentos/${savedId}`)
  revalidatePath("/pedidos")
  if (orderId) revalidatePath(`/pedidos/${orderId}`)
  if (savedCustomerId) revalidatePath(`/clientes/${savedCustomerId}`)
  redirect(`/orcamentos/${savedId}?aviso=${acao === "aceitar" ? "aceito" : "salvo"}`)
}

async function rejectQuote(formData: FormData): Promise<QuoteFormState> {
  const quoteId = quoteIdFromForm(formData)
  if (quoteId == null || typeof quoteId === "object") {
    return { error: "Não foi possível recusar o orçamento." }
  }

  const { supabase, accessToken } = await requireSession()
  const { data, error } = await supabase.functions.invoke("orders", {
    body: { action: "reject-quote", quoteId },
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (error) return { error: await invokeError(error, "Não foi possível recusar o orçamento.") }

  const savedId = readId(data, "quoteId") ?? quoteId
  const savedCustomerId = readId(data, "customerId")
  revalidatePath("/orcamentos")
  revalidatePath(`/orcamentos/${savedId}`)
  if (savedCustomerId) revalidatePath(`/clientes/${savedCustomerId}`)
  redirect(`/orcamentos/${savedId}?aviso=recusado`)
}
