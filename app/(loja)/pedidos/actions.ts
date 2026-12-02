import { clientAction } from "@/lib/nav"
import { FunctionsHttpError } from "@supabase/supabase-js"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { orderNote, prepareCustomer, promisedDeliveryDate, type BirthdayDraft } from "@/supabase/functions/_shared/domain"
import { createClient } from "@/lib/supabase/server"
import { parsePercentToBasisPoints, parseReaisToCents, parseSignedReaisToCents } from "@/lib/money"

export type OrderFormState = { error: string } | null

type OrderItemPayload = {
  id: number | null
  productId: number
  quantity: number
  unitPriceCents: number
  staleCost: boolean
  note: string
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

async function invokeError(error: unknown, fallback = "Não foi possível salvar o pedido."): Promise<string> {
  if (!(error instanceof FunctionsHttpError) || !error.context || typeof error.context !== "object") {
    return fallback
  }
  const read = "json" in error.context ? error.context.json : null
  if (typeof read !== "function") return fallback
  try {
    const payload = (await read.call(error.context)) as { error?: unknown }
    if (typeof payload?.error === "string" && payload.error.trim()) return payload.error
  } catch {
    return fallback
  }
  return fallback
}

function orderReturnPath(
  raw: FormDataEntryValue | null,
  orderId: number,
  notice: string,
  extras: Record<string, string> = {},
): string | null {
  const value = String(raw ?? "").trim()
  if (!value.startsWith("/") || value.startsWith("//")) return null
  let url: URL
  try {
    url = new URL(value, "http://local")
  } catch {
    return null
  }
  const allowed =
    url.pathname === "/fluxo"
    || url.pathname === "/pedidos"
    || /^\/pedidos\/[1-9]\d*$/.test(url.pathname)
  if (!allowed) return null
  if (url.pathname === "/fluxo" || url.pathname === "/pedidos") {
    url.searchParams.set("pedido", String(orderId))
  }
  url.searchParams.delete("pagar")
  url.searchParams.set("aviso", notice)
  for (const [key, next] of Object.entries(extras)) url.searchParams.set(key, next)
  const query = url.searchParams.toString()
  return query ? `${url.pathname}?${query}` : url.pathname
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

function readLines(formData: FormData): OrderItemPayload[] | { error: string } {
  const ids = formData.getAll("line_id").map((value) => String(value).trim())
  const products = formData.getAll("line_product").map((value) => String(value).trim())
  const quantities = formData.getAll("line_quantity").map((value) => String(value))
  const prices = formData.getAll("line_price").map((value) => String(value))
  const notes = formData.getAll("line_note").map((value) => String(value))
  if (
    products.length === 0
    || products.length !== quantities.length
    || products.length !== prices.length
    || products.length !== notes.length
  ) {
    return { error: "Inclua ao menos uma linha." }
  }

  const lines: OrderItemPayload[] = []
  for (let index = 0; index < products.length; index += 1) {
    const productId = Number(products[index])
    const quantity = parseQuantity(quantities[index] ?? "")
    const unitPriceCents = parseReaisToCents(prices[index] ?? "")
    if (!Number.isInteger(productId) || productId <= 0) return { error: "Escolha um produto da loja." }
    if (quantity == null) return { error: "Informe a quantidade da linha." }
    if (unitPriceCents == null) return { error: "Informe o preço da linha. Exemplo: 3,33." }
    const noted = orderNote(notes[index] ?? "")
    if (!noted.ok) return { error: noted.message }
    const idRaw = ids[index] ?? ""
    const id = idRaw ? Number(idRaw) : null
    if (idRaw && (!Number.isInteger(id) || (id ?? 0) <= 0)) return { error: "Não foi possível salvar o pedido." }
    lines.push({
      id,
      productId,
      quantity,
      unitPriceCents,
      staleCost: String(formData.getAll("line_stale")[index] ?? "") === "true",
      note: noted.note,
    })
  }
  return lines
}

function readId(data: unknown, key: "orderId" | "customerId"): number | null {
  if (!data || typeof data !== "object" || !(key in data)) return null
  const value = (data as Record<string, unknown>)[key]
  const id = typeof value === "number" ? value : Number(value)
  if (!Number.isInteger(id) || id <= 0) return null
  return id
}

export const saveOrder = clientAction(async function saveOrder(_state: OrderFormState, formData: FormData): Promise<OrderFormState> {
  const acao = String(formData.get("acao") ?? "salvar")
  if (acao !== "salvar" && acao !== "confirmar") return { error: "Não foi possível salvar o pedido." }

  const orderRaw = String(formData.get("order_id") ?? "").trim()
  const orderId = orderRaw ? Number(orderRaw) : null
  if (orderRaw && (!Number.isInteger(orderId) || (orderId ?? 0) <= 0)) {
    return { error: "Não foi possível salvar o pedido." }
  }

  const mode = String(formData.get("customer_mode") ?? "")
  let customerId: number | null = null
  let customer: { name: string; phone: string; birthday: BirthdayDraft | null } | null = null
  if (orderId == null && mode === "new") {
    const prepared = prepareCustomer({
      name: String(formData.get("name") ?? ""),
      phone: String(formData.get("phone") ?? ""),
      birthday: birthdayFromForm(formData),
    })
    if (!prepared.ok) return { error: prepared.message }
    customer = prepared.customer
  } else if (orderId == null) {
    const rawCustomer = String(formData.get("customer_id") ?? "").trim()
    customerId = rawCustomer ? Number(rawCustomer) : null
    if (!Number.isInteger(customerId) || (customerId ?? 0) <= 0) {
      return { error: "Cadastre o cliente antes de gravar a venda." }
    }
  } else {
    const rawCustomer = String(formData.get("customer_id") ?? "").trim()
    customerId = rawCustomer ? Number(rawCustomer) : null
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

  const promised = promisedDeliveryDate(String(formData.get("promised_on") ?? ""))
  if (!promised.ok) return { error: promised.message }
  const noted = orderNote(String(formData.get("note") ?? ""))
  if (!noted.ok) return { error: noted.message }

  const { supabase, accessToken } = await requireSession()
  const headers = { Authorization: `Bearer ${accessToken}` }
  const { data, error } = await supabase.functions.invoke("orders", {
    body: {
      action: "save",
      orderId,
      customerId,
      customer,
      lines,
      note: noted.note,
      reaisCents,
      basisPoints,
      promisedOn: promised.date,
    },
    headers,
  })
  if (error) return { error: await invokeError(error) }

  const savedId = readId(data, "orderId")
  const savedCustomerId = readId(data, "customerId") ?? customerId
  if (savedId == null) return { error: "Não foi possível salvar o pedido." }
  const backToList = formData.get("voltar") === "lista"

  if (acao === "confirmar") {
    const confirmed = await supabase.functions.invoke("orders", {
      body: { action: "confirm", orderId: savedId },
      headers,
    })
    if (confirmed.error) {
      revalidatePath("/pedidos")
      revalidatePath("/fluxo")
      revalidatePath(`/pedidos/${savedId}`)
      if (savedCustomerId) revalidatePath(`/clientes/${savedCustomerId}`)
      const failed =
        orderReturnPath(formData.get("return_to"), savedId, "falha")
        ?? (backToList ? `/pedidos?pedido=${savedId}&aviso=falha` : `/pedidos/${savedId}?erro=confirmar`)
      redirect(failed)
    }
  }

  revalidatePath("/pedidos")
  revalidatePath("/fluxo")
  revalidatePath(`/pedidos/${savedId}`)
  if (savedCustomerId) revalidatePath(`/clientes/${savedCustomerId}`)
  const notice = acao === "confirmar" ? "confirmado" : "salvo"
  redirect(
    orderReturnPath(formData.get("return_to"), savedId, notice)
      ?? (backToList ? `/pedidos?pedido=${savedId}&aviso=${notice}` : `/pedidos/${savedId}?aviso=${notice}`),
  )
})

export const launchPayment = clientAction(async function launchPayment(_state: OrderFormState, formData: FormData): Promise<OrderFormState> {
  const orderRaw = String(formData.get("order_id") ?? "").trim()
  const orderId = Number(orderRaw)
  if (!Number.isInteger(orderId) || orderId <= 0) return { error: "Não foi possível lançar o pagamento." }

  const method = String(formData.get("method") ?? "")
  if (method !== "pix" && method !== "cash" && method !== "card") {
    return { error: "Escolha pix, dinheiro ou cartão." }
  }

  const amountCents = parseSignedReaisToCents(String(formData.get("amount") ?? ""))
  if (amountCents == null || amountCents === 0) {
    return { error: "Informe o valor do pagamento. Exemplo: 10,00." }
  }

  const { supabase, accessToken } = await requireSession()
  const { error } = await supabase.functions.invoke("orders", {
    body: { action: "pay", orderId, method, amountCents },
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (error) return { error: await invokeError(error, "Não foi possível lançar o pagamento.") }

  revalidatePath("/pedidos")
  revalidatePath("/fluxo")
  revalidatePath(`/pedidos/${orderId}`)
  redirect(
    orderReturnPath(formData.get("return_to"), orderId, "lancado")
      ?? `/pedidos/${orderId}?aviso=lancado`,
  )
})

export const takeFromShelf = clientAction(async function takeFromShelf(formData: FormData): Promise<void> {
  const orderId = Number(String(formData.get("order_id") ?? ""))
  const lineId = Number(String(formData.get("line_id") ?? ""))
  if (!Number.isInteger(orderId) || orderId <= 0 || !Number.isInteger(lineId) || lineId <= 0) {
    redirect("/pedidos")
  }

  const { supabase, accessToken } = await requireSession()
  const { data, error } = await supabase.functions.invoke("orders", {
    body: { action: "take_from_shelf", orderId, lineId },
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (error) {
    const message = await invokeError(error)
    redirect(
      orderReturnPath(formData.get("return_to"), orderId, "falha", { erro: message })
        ?? `/pedidos/${orderId}?erro=${encodeURIComponent(message)}`,
    )
  }

  revalidatePath("/pedidos")
  revalidatePath("/fluxo")
  revalidatePath(`/pedidos/${orderId}`)
  revalidatePath("/produtos")
  const ready = data && typeof data === "object" && "status" in data && data.status === "ready"
  const notice = ready ? "pronto" : "atendida"
  redirect(
    orderReturnPath(formData.get("return_to"), orderId, notice)
      ?? `/pedidos/${orderId}?aviso=${notice}`,
  )
})

export const deliverOrder = clientAction(async function deliverOrder(formData: FormData): Promise<void> {
  const orderId = Number(String(formData.get("order_id") ?? ""))
  if (!Number.isInteger(orderId) || orderId <= 0) redirect("/pedidos")

  const { supabase, accessToken } = await requireSession()
  const { error } = await supabase.functions.invoke("orders", {
    body: { action: "deliver", orderId },
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (error) {
    const message = await invokeError(error, "Não foi possível entregar o pedido.")
    redirect(
      orderReturnPath(formData.get("return_to"), orderId, "falha", { erro: message })
        ?? `/pedidos/${orderId}?erro=${encodeURIComponent(message)}`,
    )
  }

  revalidatePath("/pedidos")
  revalidatePath("/fluxo")
  revalidatePath(`/pedidos/${orderId}`)
  redirect(
    orderReturnPath(formData.get("return_to"), orderId, "entregue")
      ?? `/pedidos/${orderId}?aviso=entregue`,
  )
})

export const cancelOrderLine = clientAction(async function cancelOrderLine(formData: FormData): Promise<void> {
  const orderId = Number(String(formData.get("order_id") ?? ""))
  const lineId = Number(String(formData.get("line_id") ?? ""))
  if (!Number.isInteger(orderId) || orderId <= 0 || !Number.isInteger(lineId) || lineId <= 0) {
    redirect("/pedidos")
  }

  const { supabase, accessToken } = await requireSession()
  const { error } = await supabase.functions.invoke("orders", {
    body: { action: "cancel_line", orderId, lineId },
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (error) {
    const message = await invokeError(error, "Não foi possível cancelar a linha.")
    redirect(
      orderReturnPath(formData.get("return_to"), orderId, "falha", { erro: message })
        ?? `/pedidos/${orderId}?erro=${encodeURIComponent(message)}`,
    )
  }

  revalidatePath("/pedidos")
  revalidatePath("/fluxo")
  revalidatePath(`/pedidos/${orderId}`)
  revalidatePath("/producao")
  revalidatePath("/produtos")
  redirect(
    orderReturnPath(formData.get("return_to"), orderId, "cancelada")
      ?? `/pedidos/${orderId}?aviso=cancelada`,
  )
})
