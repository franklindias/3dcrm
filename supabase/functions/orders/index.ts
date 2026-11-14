import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.119.0"
import { z } from "npm:zod@3.25.76"
import {
  confirmOrder,
  customersForNewSale,
  draftOrder,
  prepareCustomer,
  recordPayment,
  takeLineFromShelf,
  type ExistingOrderItem,
  type OrderItemInput,
  type Payment,
  type ShelfAvailability,
  type ShelfLine,
} from "../_shared/domain.ts"

const knownErrors = [
  "Entre de novo para salvar o pedido.",
  "Cadastre o cliente antes de gravar a venda.",
  "Esse cliente está arquivado e fica fora da venda nova.",
  "Informe o nome do cliente.",
  "Informe o telefone do cliente.",
  "Aniversário precisa de dia e mês, ou de nenhum dos dois.",
  "Esse aniversário não é um dia válido.",
  "Use um desconto só, em reais ou em porcentagem.",
  "O desconto não pode passar da soma das linhas.",
  "Inclua ao menos uma linha.",
  "Informe a quantidade da linha.",
  "Informe o preço da linha.",
  "Escolha um produto da loja.",
  "Essa linha já foi enviada ou saiu da prateleira.",
  "Essa linha não está no pedido.",
  "Esse pedido já está confirmado.",
  "Não foi possível confirmar o pedido.",
  "Não foi possível salvar o pedido.",
  "O rascunho não recebe pagamento.",
  "Escolha pix, dinheiro ou cartão.",
  "Informe o valor do pagamento.",
  "O total não pode ficar menor do que já foi pago.",
  "Não foi possível lançar o pagamento.",
  "O rascunho não mexe na prateleira.",
  "A prateleira não cobre a quantidade da linha.",
  "Produto sob encomenda não tem prateleira.",
  "Esse pedido já está pronto.",
  "Esse pedido não está confirmado.",
  "Esse produto está arquivado e fica fora da venda nova.",
]

const lineSchema = z.object({
  id: z.number().int().positive().nullable(),
  productId: z.number().int().positive(),
  quantity: z.number().int().positive(),
  unitPriceCents: z.number().int().nonnegative(),
  staleCost: z.boolean(),
})

const requestBody = z.union([
  z.object({
    action: z.literal("save"),
    orderId: z.number().int().positive().nullable(),
    customerId: z.number().int().positive().nullable(),
    customer: z.object({
      name: z.string(),
      phone: z.string(),
      birthday: z.object({
        day: z.number().int().nullable(),
        month: z.number().int().nullable(),
      }).nullable(),
    }).nullable(),
    lines: z.array(lineSchema).min(1).max(40),
    reaisCents: z.number().int().nonnegative().nullable(),
    basisPoints: z.number().int().nonnegative().nullable(),
  }),
  z.object({
    action: z.literal("confirm"),
    orderId: z.number().int().positive(),
  }),
  z.object({
    action: z.literal("pay"),
    orderId: z.number().int().positive(),
    method: z.string(),
    amountCents: z.number().int(),
  }),
  z.object({
    action: z.literal("take_from_shelf"),
    orderId: z.number().int().positive(),
    lineId: z.number().int().positive(),
  }),
])

type SaveCommand = Extract<z.infer<typeof requestBody>, { action: "save" }>
type PayCommand = Extract<z.infer<typeof requestBody>, { action: "pay" }>

type OrderRow = {
  id: number | string
  customer_id: number | string
  status: string
  confirmed_at: string | null
  discount_kind: string
  discount_cents: number | string | null
  discount_bps: number | string | null
}

type LineRow = {
  id: number | string
  product_id: number | string
  quantity: number | string
  unit_price_cents: number | string
  sent_to_queue: boolean
  taken_from_shelf: boolean
}

type PaymentRow = {
  method: string
  amount_cents: number | string
}

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status })
}

function publicMessage(message: string, fallback = "Não foi possível salvar o pedido."): string {
  return knownErrors.find((item) => message.includes(item)) ?? fallback
}

function asInt(value: number | string | null | undefined, label: string): number {
  if (value == null || value === "") throw new Error(label)
  const parsed = typeof value === "number" ? value : Number(value)
  if (!Number.isSafeInteger(parsed)) throw new Error(label)
  return parsed
}

function publishableKey(): string | null {
  const direct = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY")
  if (direct) return direct
  const raw = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS")
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as Record<string, string>
    return parsed.default ?? Object.values(parsed)[0] ?? null
  } catch {
    return null
  }
}

function lineInput(row: LineRow): OrderItemInput {
  return {
    id: String(row.id),
    productId: String(row.product_id),
    quantity: asInt(row.quantity, "Informe a quantidade da linha."),
    unitPriceCents: asInt(row.unit_price_cents, "Informe o preço da linha."),
    staleCost: false,
  }
}

function existingLine(row: LineRow): ExistingOrderItem {
  return {
    id: String(row.id),
    productId: String(row.product_id),
    quantity: asInt(row.quantity, "Informe a quantidade da linha."),
    unitPriceCents: asInt(row.unit_price_cents, "Informe o preço da linha."),
    sentToQueue: row.sent_to_queue,
    takenFromShelf: row.taken_from_shelf,
  }
}

async function loadOrder(
  supabase: SupabaseClient,
  orderId: number,
  label = "Não foi possível salvar o pedido.",
): Promise<{ order: OrderRow; lines: LineRow[] }> {
  const { data, error } = await supabase
    .from("orders")
    .select("id, customer_id, status, confirmed_at, discount_kind, discount_cents, discount_bps")
    .eq("id", orderId)
    .maybeSingle()

  if (error || !data) throw new Error(label)

  const { data: lines, error: lineError } = await supabase
    .from("order_items")
    .select("id, product_id, quantity, unit_price_cents, sent_to_queue, taken_from_shelf")
    .eq("order_id", orderId)
    .order("position", { ascending: true })

  if (lineError || !lines) throw new Error(label)
  return { order: data as OrderRow, lines: lines as LineRow[] }
}

async function loadPayments(supabase: SupabaseClient, orderId: number, label: string): Promise<Payment[]> {
  const { data, error } = await supabase
    .from("payments")
    .select("method, amount_cents")
    .eq("order_id", orderId)
    .order("id", { ascending: true })

  if (error || !data) throw new Error(label)
  return (data as PaymentRow[]).map((row) => {
    if (row.method !== "pix" && row.method !== "cash" && row.method !== "card") throw new Error(label)
    return {
      method: row.method,
      amountCents: asInt(row.amount_cents, label),
    }
  })
}

async function assertProducts(
  supabase: SupabaseClient,
  lines: readonly { id: number | null; productId: number }[],
  existing: readonly ExistingOrderItem[],
): Promise<void> {
  const ids = [...new Set(lines.map((line) => line.productId))]
  const { data, error } = await supabase.from("products").select("id, archived_at").in("id", ids)
  if (error || (data?.length ?? 0) !== ids.length) throw new Error("Escolha um produto da loja.")
  const archived = new Set(
    (data ?? [])
      .filter((row) => row.archived_at != null)
      .map((row) => Number(row.id)),
  )
  for (const line of lines) {
    if (!archived.has(line.productId)) continue
    const current = line.id == null ? undefined : existing.find((item) => item.id === String(line.id))
    if (!current || current.productId !== String(line.productId)) {
      throw new Error("Esse produto está arquivado e fica fora da venda nova.")
    }
  }
}

function persistedLines(lines: readonly OrderItemInput[]) {
  return lines.map((line) => ({
    id: line.id == null ? null : asInt(line.id, "Essa linha não está no pedido."),
    productId: asInt(line.productId, "Escolha um produto da loja."),
    quantity: line.quantity,
    unitPriceCents: line.unitPriceCents,
  }))
}

async function save(supabase: SupabaseClient, command: SaveCommand): Promise<Response> {
  let customerId: string | null = null
  let status: "draft" | "confirmed" = "draft"
  let confirmedOn: string | null = null
  let existing: ExistingOrderItem[] = []
  let payments: Payment[] = []
  let createCustomer: {
    name: string
    phone: string
    birthdayDay: number | null
    birthdayMonth: number | null
  } | null = null

  if (command.orderId != null) {
    const loaded = await loadOrder(supabase, command.orderId)
    if (loaded.order.status === "draft") status = "draft"
    else if (loaded.order.status === "confirmed" || loaded.order.status === "ready") status = "confirmed"
    else throw new Error("Não foi possível salvar o pedido.")
    confirmedOn = loaded.order.confirmed_at ? new Date(loaded.order.confirmed_at).toISOString() : null
    customerId = String(loaded.order.customer_id)
    existing = loaded.lines.map(existingLine)
    payments = await loadPayments(supabase, command.orderId, "Não foi possível salvar o pedido.")
  } else if (command.customer) {
    const prepared = prepareCustomer(command.customer)
    if (!prepared.ok) throw new Error(prepared.message)
    customerId = "novo"
    createCustomer = {
      name: prepared.customer.name,
      phone: prepared.customer.phone,
      birthdayDay: prepared.customer.birthday?.day ?? null,
      birthdayMonth: prepared.customer.birthday?.month ?? null,
    }
  } else if (command.customerId != null) {
    const { data, error } = await supabase
      .from("customers")
      .select("id, name, phone, archived_at")
      .eq("id", command.customerId)
      .maybeSingle()
    if (error || !data) throw new Error("Cadastre o cliente antes de gravar a venda.")
    const offered = customersForNewSale([{
      id: String(data.id),
      name: String(data.name),
      phone: String(data.phone),
      birthday: null,
      archived: data.archived_at != null,
    }])
    if (offered.length === 0) throw new Error("Esse cliente está arquivado e fica fora da venda nova.")
    customerId = String(data.id)
  }

  await assertProducts(supabase, command.lines, existing)

  const decision = draftOrder({
    customerId,
    lines: command.lines.map((line) => ({
      id: line.id == null ? null : String(line.id),
      productId: String(line.productId),
      quantity: line.quantity,
      unitPriceCents: line.unitPriceCents,
      staleCost: line.staleCost,
    })),
    reaisCents: command.reaisCents,
    basisPoints: command.basisPoints,
    existing,
    status,
    confirmedOn,
    payments,
  })
  if (!decision.ok) throw new Error(decision.message)

  const discount = decision.order.discount
  const { data, error } = await supabase.rpc("save_order", {
    p_order_id: command.orderId,
    p_customer_id: createCustomer ? null : command.orderId == null ? command.customerId : null,
    p_customer_name: createCustomer?.name ?? null,
    p_customer_phone: createCustomer?.phone ?? null,
    p_birthday_day: createCustomer?.birthdayDay ?? null,
    p_birthday_month: createCustomer?.birthdayMonth ?? null,
    p_discount_kind: discount.kind,
    p_discount_cents: discount.kind === "reais" ? discount.cents : null,
    p_discount_bps: discount.kind === "percent" ? discount.basisPoints : null,
    p_lines: persistedLines(decision.order.lines),
  })

  if (error) throw new Error(error.message)
  return json(data)
}

async function pay(supabase: SupabaseClient, command: PayCommand): Promise<Response> {
  const label = "Não foi possível lançar o pagamento."
  const loaded = await loadOrder(supabase, command.orderId, label)
  if (loaded.order.status !== "draft" && loaded.order.status !== "confirmed") throw new Error(label)
  const status = loaded.order.status === "confirmed" ? "confirmed" : "draft"

  const reaisCents = loaded.order.discount_kind === "reais"
    ? asInt(loaded.order.discount_cents, label)
    : null
  const basisPoints = loaded.order.discount_kind === "percent"
    ? asInt(loaded.order.discount_bps, label)
    : null
  const decision = draftOrder({
    customerId: String(loaded.order.customer_id),
    lines: loaded.lines.map(lineInput),
    reaisCents,
    basisPoints,
    existing: loaded.lines.map(existingLine),
    status,
    confirmedOn: loaded.order.confirmed_at ? new Date(loaded.order.confirmed_at).toISOString() : null,
    payments: await loadPayments(supabase, command.orderId, label),
  })
  if (!decision.ok) throw new Error(decision.message)

  const recorded = recordPayment(decision.order, {
    method: command.method,
    amountCents: command.amountCents,
  })
  if (!recorded.ok) throw new Error(recorded.message)

  const payment = recorded.order.payments[recorded.order.payments.length - 1]
  const { error } = await supabase.from("payments").insert({
    order_id: command.orderId,
    method: payment.method,
    amount_cents: payment.amountCents,
  })
  if (error) throw new Error(error.message)
  return json({ orderId: command.orderId })
}

function shelfAvailability(value: string): ShelfAvailability | null {
  if (value === "for_sale" || value === "made_to_order") return value
  return null
}

async function takeFromShelf(supabase: SupabaseClient, orderId: number, lineId: number): Promise<Response> {
  const loaded = await loadOrder(supabase, orderId)
  const productIds = [...new Set(loaded.lines.map((line) => Number(line.product_id)))]
  const { data: products, error: productError } = await supabase
    .from("products")
    .select("id, name, availability")
    .in("id", productIds)
  if (productError || !products) throw new Error("Não foi possível salvar o pedido.")

  const { data: shelves, error: shelfError } = await supabase
    .from("shelf_stock")
    .select("product_id, quantity")
    .in("product_id", productIds)
  if (shelfError) throw new Error("Não foi possível salvar o pedido.")

  const byProduct = new Map(products.map((row) => [Number(row.id), row]))
  const lines: ShelfLine[] = loaded.lines.map((row) => {
    const product = byProduct.get(Number(row.product_id))
    const availability = shelfAvailability(String(product?.availability ?? ""))
    if (!availability || !product) throw new Error("Escolha um produto da loja.")
    return {
      id: String(row.id),
      productId: String(row.product_id),
      productName: String(product.name),
      unitPriceCents: asInt(row.unit_price_cents, "Informe o preço da linha."),
      quantity: asInt(row.quantity, "Informe a quantidade da linha."),
      availability,
      takenFromShelf: row.taken_from_shelf,
      sentToQueue: row.sent_to_queue,
    }
  })
  const status = loaded.order.status === "draft"
    ? "draft"
    : loaded.order.status === "confirmed"
    ? "confirmed"
    : loaded.order.status === "ready"
    ? "ready"
    : "canceled"

  const decision = takeLineFromShelf({
    order: { status, lines },
    lineId: String(lineId),
    shelves: (shelves ?? []).map((row) => ({
      productId: String(row.product_id),
      quantity: Number(row.quantity),
    })),
  })
  if (!decision.ok) throw new Error(decision.message)

  const { data, error } = await supabase.rpc("take_order_item_from_shelf", {
    p_order_id: orderId,
    p_line_id: lineId,
  })
  if (error) throw new Error(error.message)
  return json(data)
}

async function confirm(supabase: SupabaseClient, orderId: number): Promise<Response> {
  const loaded = await loadOrder(supabase, orderId)
  const status = loaded.order.status === "confirmed" ? "confirmed" : "draft"
  const reaisCents = loaded.order.discount_kind === "reais"
    ? asInt(loaded.order.discount_cents, "Não foi possível confirmar o pedido.")
    : null
  const basisPoints = loaded.order.discount_kind === "percent"
    ? asInt(loaded.order.discount_bps, "Não foi possível confirmar o pedido.")
    : null

  const decision = draftOrder({
    customerId: String(loaded.order.customer_id),
    lines: loaded.lines.map(lineInput),
    reaisCents,
    basisPoints,
    existing: loaded.lines.map(existingLine),
    status,
    confirmedOn: loaded.order.confirmed_at ? new Date(loaded.order.confirmed_at).toISOString() : null,
  })
  if (!decision.ok) throw new Error(decision.message)

  const confirmed = confirmOrder(decision.order, new Date().toISOString())
  if (!confirmed.ok) throw new Error(confirmed.message)

  const { data, error } = await supabase.rpc("confirm_order", { p_order_id: orderId })
  if (error) throw new Error(error.message)
  return json(data)
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Não foi possível salvar o pedido." }, 405)

  const authorization = req.headers.get("Authorization") ?? ""
  const token = authorization.replace(/^Bearer\s+/i, "")
  const url = Deno.env.get("SUPABASE_URL")
  const key = publishableKey()
  if (!authorization.toLowerCase().startsWith("bearer ") || !token || !url || !key) {
    return json({ error: "Entre de novo para salvar o pedido." }, 401)
  }

  const supabase = createClient(url, key, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
  const { data: userData, error: userError } = await supabase.auth.getUser(token)
  if (userError || !userData.user) return json({ error: "Entre de novo para salvar o pedido." }, 401)

  let payload: unknown
  try {
    payload = await req.json()
  } catch {
    return json({ error: "Não foi possível salvar o pedido." }, 400)
  }

  const parsed = requestBody.safeParse(payload)
  if (!parsed.success) return json({ error: "Não foi possível salvar o pedido." }, 400)

  try {
    if (parsed.data.action === "confirm") return await confirm(supabase, parsed.data.orderId)
    if (parsed.data.action === "pay") return await pay(supabase, parsed.data)
    if (parsed.data.action === "take_from_shelf") {
      return await takeFromShelf(supabase, parsed.data.orderId, parsed.data.lineId)
    }
    return await save(supabase, parsed.data)
  } catch (error) {
    const message = error instanceof Error ? error.message : ""
    const status = knownErrors.some((item) => message.includes(item)) ? 400 : 500
    const fallback = parsed.data.action === "pay"
      ? "Não foi possível lançar o pagamento."
      : "Não foi possível salvar o pedido."
    return json({ error: publicMessage(message, fallback) }, status)
  }
})
