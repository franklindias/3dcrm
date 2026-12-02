import { readProductFileLinks } from "@/app/(loja)/produtos/file-links"
import { formatCents } from "@/lib/money"
import { createClient } from "@/lib/supabase/server"
import {
  noPaymentYet,
  suggestFilamentGrams,
  suggestPackaging,
  type ProductionStatus,
} from "@/supabase/functions/_shared/domain"

export type PrinterOption = {
  id: number
  label: string
}

export type GramField = {
  type: string
  color: string
  grams: number
}

export type PendingLine = {
  id: number
  orderId: number
  customerName: string
  productName: string
  quantity: number
  unitPriceCents: number
  note: string
  orderNote: string
  printMinutes: number
  promisedOn: string | null
  unpaidAlert: string | null
  files: { id: number; name: string }[]
}

export type AttemptView = {
  printerLabel: string
  gramsLabel: string
}

export type OrderProgress = {
  done: number
  total: number
}

export type QueueLine = {
  id: number
  kind: "order" | "replenishment"
  orderId: number | null
  customerName: string | null
  productName: string
  quantity: number
  note: string
  orderNote: string
  unitPriceCents: number | null
  status: ProductionStatus
  printMinutes: number
  promisedOn: string | null
  printerLabel: string | null
  grams: GramField[]
  packagingLabel: string
  attempts: AttemptView[]
  files: { id: number; name: string }[]
  unpaidAlert: string | null
  orderProgress: OrderProgress | null
}

export type ShelfProduct = {
  id: number
  name: string
  printMinutes: number
}

const readError = "Não foi possível abrir a fila. Atualize a página."

const statusRank: Record<ProductionStatus, number> = {
  waiting: 0,
  printing: 1,
  handling: 2,
  ready: 3,
}

function asInt(value: number | string | null | undefined): number | null {
  if (value == null || value === "") return null
  const parsed = typeof value === "number" ? value : Number(value)
  if (!Number.isSafeInteger(parsed)) return null
  return parsed
}

function embeddedName(value: unknown): string {
  const row = Array.isArray(value) ? value[0] : value
  if (!row || typeof row !== "object" || !("name" in row)) return ""
  const name = (row as { name?: unknown }).name
  return typeof name === "string" ? name : ""
}

function printerLabel(printer: { name?: string; watts: number; purchase_price_centavos: number } | undefined): string {
  if (!printer) return "Impressora"
  const name = printer.name?.trim()
  if (name) return name
  return `${printer.watts} W · ${formatCents(printer.purchase_price_centavos)}`
}

function gramsLabel(grams: GramField[]): string {
  if (grams.length === 0) return "Nenhum grama"
  return grams.map((item) => `${item.grams} g de ${item.type} ${item.color}`).join(", ")
}

function readAttemptGrams(grams: unknown): GramField[] {
  if (!Array.isArray(grams)) return []
  return grams.flatMap((item) => {
    if (!item || typeof item !== "object") return []
    const record = item as { type?: unknown; color?: unknown; grams?: unknown }
    const amount = typeof record.grams === "number" ? record.grams : Number(record.grams)
    if (typeof record.type !== "string" || typeof record.color !== "string" || !Number.isSafeInteger(amount)) return []
    return [{ type: record.type, color: record.color, grams: amount }]
  })
}

type ItemRow = {
  id: number | string
  order_id: number | string
  product_id: number | string
  quantity: number | string
  unit_price_cents: number | string
  note: string | null
  sent_to_queue: boolean
  taken_from_shelf: boolean
  production_status: ProductionStatus | null
  printer_id: number | string | null
  canceled: boolean
}

type OrderRow = {
  id: number | string
  customer_id: number | string
  promised_on: string | null
  note: string | null
  customers: unknown
}

const failedRead = {
  pending: [] as PendingLine[],
  queue: [] as QueueLine[],
  printers: [] as PrinterOption[],
  products: [] as ShelfProduct[],
  error: readError,
}

export async function readProduction(): Promise<{
  pending: PendingLine[]
  queue: QueueLine[]
  printers: PrinterOption[]
  products: ShelfProduct[]
  error: string | null
}> {
  const supabase = await createClient()
  const { data: orders, error: orderError } = await supabase
    .from("orders")
    .select("id, customer_id, promised_on, note, customers(name)")
    .eq("status", "confirmed")

  if (orderError) return failedRead

  const orderRows = (orders ?? []) as OrderRow[]
  const orderIds = orderRows.flatMap((row) => {
    const id = asInt(row.id)
    return id == null ? [] : [id]
  })
  const [
    { data: items, error: itemError },
    { data: replenishmentRows, error: replenishmentError },
    { data: shelfRows, error: shelfProductError },
  ] = await Promise.all([
    orderIds.length === 0
      ? Promise.resolve({ data: [], error: null })
      : supabase
        .from("order_items")
        .select("id, order_id, product_id, quantity, unit_price_cents, note, sent_to_queue, taken_from_shelf, production_status, printer_id, canceled")
        .in("order_id", orderIds)
        .order("id", { ascending: true }),
    supabase
      .from("replenishments")
      .select("id, product_id, quantity, production_status, printer_id")
      .order("id", { ascending: true }),
    supabase
      .from("products")
      .select("id, name, print_minutes")
      .eq("availability", "for_sale")
      .is("archived_at", null)
      .order("name", { ascending: true }),
  ])

  if (itemError || replenishmentError || shelfProductError) return failedRead

  const rows = (items ?? []) as ItemRow[]
  const replenishments = (replenishmentRows ?? []) as {
    id: number | string
    product_id: number | string
    quantity: number | string
    production_status: ProductionStatus
    printer_id: number | string | null
  }[]
  const shelfProducts: ShelfProduct[] = []
  for (const product of (shelfRows ?? []) as { id: number | string; name: string; print_minutes: number | string }[]) {
    const id = asInt(product.id)
    const printMinutes = asInt(product.print_minutes) ?? 0
    if (id != null && product.name.trim()) shelfProducts.push({ id, name: product.name, printMinutes })
  }
  const productIds = [...new Set([
    ...rows.flatMap((row) => {
      const id = asInt(row.product_id)
      return id == null ? [] : [id]
    }),
    ...replenishments.flatMap((row) => {
      const id = asInt(row.product_id)
      return id == null ? [] : [id]
    }),
  ])]
  const lineIds = rows.flatMap((row) => {
    const id = asInt(row.id)
    return id == null ? [] : [id]
  })
  const replenishmentIds = replenishments.flatMap((row) => {
    const id = asInt(row.id)
    return id == null ? [] : [id]
  })

  const [
    { data: products, error: productError },
    { data: filaments, error: filamentError },
    { data: packaging, error: packagingError },
    { data: attempts, error: attemptError },
    { data: replenishmentAttempts, error: replenishmentAttemptError },
    { data: printers, error: printerError },
    { data: payments, error: paymentError },
    fileLinks,
  ] = await Promise.all([
    productIds.length === 0
      ? Promise.resolve({ data: [], error: null })
      : supabase.from("products").select("id, name, print_minutes").in("id", productIds),
    productIds.length === 0
      ? Promise.resolve({ data: [], error: null })
      : supabase.from("product_filaments").select("product_id, type, color, grams, position").in("product_id", productIds),
    productIds.length === 0
      ? Promise.resolve({ data: [], error: null })
      : supabase.from("product_packaging").select("product_id, sku_id, quantity, position").in("product_id", productIds),
    lineIds.length === 0
      ? Promise.resolve({ data: [], error: null })
      : supabase.from("production_attempts").select("order_item_id, printer_id, grams, created_at").in("order_item_id", lineIds),
    replenishmentIds.length === 0
      ? Promise.resolve({ data: [], error: null })
      : supabase.from("production_attempts").select("replenishment_id, printer_id, grams, created_at").in("replenishment_id", replenishmentIds),
    supabase.from("printers").select("id, name, watts, purchase_price_centavos").order("name", { ascending: true }),
    orderIds.length === 0
      ? Promise.resolve({ data: [], error: null })
      : supabase.from("payments").select("order_id, amount_cents").in("order_id", orderIds),
    readProductFileLinks(productIds),
  ])

  if (
    productError || filamentError || packagingError || attemptError || replenishmentAttemptError
    || printerError || paymentError || fileLinks.error
  ) {
    return failedRead
  }

  const skuIds = [...new Set(((packaging ?? []) as { sku_id: number | string }[]).flatMap((row) => {
    const id = asInt(row.sku_id)
    return id == null ? [] : [id]
  }))]
  const { data: skus, error: skuError } = skuIds.length === 0
    ? { data: [], error: null }
    : await supabase.from("skus").select("id, name").in("id", skuIds)
  if (skuError) return failedRead

  const customerByOrder = new Map<number, string>()
  const promisedByOrder = new Map<number, string | null>()
  const noteByOrder = new Map<number, string>()
  for (const order of orderRows) {
    const id = asInt(order.id)
    if (id == null) continue
    customerByOrder.set(id, embeddedName(order.customers) || "Cliente")
    const promised = /^(\d{4}-\d{2}-\d{2})/.exec(order.promised_on ?? "")
    promisedByOrder.set(id, promised ? promised[1] : null)
    noteByOrder.set(id, order.note?.trim() ?? "")
  }
  const productName = new Map<number, string>()
  const minutesByProduct = new Map<number, number>()
  for (const product of (products ?? []) as { id: number | string; name: string; print_minutes: number | string }[]) {
    const id = asInt(product.id)
    if (id == null) continue
    productName.set(id, product.name)
    minutesByProduct.set(id, asInt(product.print_minutes) ?? 0)
  }
  const printerById = new Map<number, { name: string; watts: number; purchase_price_centavos: number }>()
  const printerOptions: PrinterOption[] = []
  for (const printer of (printers ?? []) as { id: number; name?: string; watts: number; purchase_price_centavos: number | string }[]) {
    const price = asInt(printer.purchase_price_centavos)
    if (price == null) continue
    const machine = {
      name: String(printer.name ?? "").trim() || `Impressora ${printer.id}`,
      watts: printer.watts,
      purchase_price_centavos: price,
    }
    printerById.set(printer.id, machine)
    printerOptions.push({ id: printer.id, label: printerLabel(machine) })
  }
  const skuName = new Map<number, string>()
  for (const sku of (skus ?? []) as { id: number | string; name: string }[]) {
    const id = asInt(sku.id)
    if (id != null) skuName.set(id, sku.name)
  }

  const filamentsByProduct = new Map<number, { type: string; color: string; grams: number; position: number }[]>()
  for (const row of (filaments ?? []) as { product_id: number | string; type: string; color: string; grams: number | string; position: number | string }[]) {
    const productId = asInt(row.product_id)
    const grams = asInt(row.grams)
    const position = asInt(row.position)
    if (productId == null || grams == null || position == null) continue
    const list = filamentsByProduct.get(productId) ?? []
    list.push({ type: row.type, color: row.color, grams, position })
    filamentsByProduct.set(productId, list)
  }
  const packagingByProduct = new Map<number, { skuId: string; quantity: number; position: number }[]>()
  for (const row of (packaging ?? []) as { product_id: number | string; sku_id: number | string; quantity: number | string; position: number | string }[]) {
    const productId = asInt(row.product_id)
    const quantity = asInt(row.quantity)
    const position = asInt(row.position)
    if (productId == null || quantity == null || position == null) continue
    const list = packagingByProduct.get(productId) ?? []
    list.push({ skuId: String(row.sku_id), quantity, position })
    packagingByProduct.set(productId, list)
  }

  const attemptsByLine = new Map<number, AttemptView[]>()
  const attemptRows = ((attempts ?? []) as {
    order_item_id: number | string
    printer_id: number | string
    grams: unknown
    created_at: string
  }[]).slice().sort((left, right) => left.created_at.localeCompare(right.created_at))
  for (const attempt of attemptRows) {
    const lineId = asInt(attempt.order_item_id)
    const printerId = asInt(attempt.printer_id)
    if (lineId == null) continue
    const grams = readAttemptGrams(attempt.grams)
    const list = attemptsByLine.get(lineId) ?? []
    list.push({
      printerLabel: printerLabel(printerId == null ? undefined : printerById.get(printerId)),
      gramsLabel: gramsLabel(grams),
    })
    attemptsByLine.set(lineId, list)
  }

  const paymentsByOrder = new Map<number, { amountCents: number }[]>()
  for (const payment of (payments ?? []) as { order_id: number | string; amount_cents: number | string }[]) {
    const orderId = asInt(payment.order_id)
    const amountCents = asInt(payment.amount_cents)
    if (orderId == null || amountCents == null) return failedRead
    const list = paymentsByOrder.get(orderId) ?? []
    list.push({ amountCents })
    paymentsByOrder.set(orderId, list)
  }

  const attemptsByReplenishment = new Map<number, AttemptView[]>()
  const replenishmentAttemptRows = ((replenishmentAttempts ?? []) as {
    replenishment_id: number | string
    printer_id: number | string
    grams: unknown
    created_at: string
  }[]).slice().sort((left, right) => left.created_at.localeCompare(right.created_at))
  for (const attempt of replenishmentAttemptRows) {
    const replenishmentId = asInt(attempt.replenishment_id)
    const printerId = asInt(attempt.printer_id)
    if (replenishmentId == null) continue
    const list = attemptsByReplenishment.get(replenishmentId) ?? []
    list.push({
      printerLabel: printerLabel(printerId == null ? undefined : printerById.get(printerId)),
      gramsLabel: gramsLabel(readAttemptGrams(attempt.grams)),
    })
    attemptsByReplenishment.set(replenishmentId, list)
  }

  const pending: PendingLine[] = []
  const queue: QueueLine[] = []
  const linesByOrder = new Map<number, { status: ProductionStatus | null; takenFromShelf: boolean; sentToQueue: boolean }[]>()

  for (const row of rows) {
    const id = asInt(row.id)
    const orderId = asInt(row.order_id)
    const productId = asInt(row.product_id)
    const quantity = asInt(row.quantity)
    const unitPriceCents = asInt(row.unit_price_cents)
    if (id == null || orderId == null || productId == null || quantity == null || unitPriceCents == null) continue
    if (row.canceled) continue

    const group = linesByOrder.get(orderId) ?? []
    group.push({
      status: row.production_status,
      takenFromShelf: row.taken_from_shelf,
      sentToQueue: row.sent_to_queue,
    })
    linesByOrder.set(orderId, group)

    const customerName = customerByOrder.get(orderId) ?? "Cliente"
    const name = productName.get(productId) ?? "Peça"
    const printMinutes = Math.max(0, (minutesByProduct.get(productId) ?? 0) * quantity)
    const promisedOn = promisedByOrder.get(orderId) ?? null
    const lineNote = row.note?.trim() ?? ""
    const orderNote = noteByOrder.get(orderId) ?? ""
    if (!row.sent_to_queue && !row.taken_from_shelf) {
      pending.push({
        id,
        orderId,
        customerName,
        productName: name,
        quantity,
        note: lineNote,
        orderNote,
        unitPriceCents,
        printMinutes,
        promisedOn,
        unpaidAlert: noPaymentYet({
          lines: linesByOrder.get(orderId) ?? [],
          payments: paymentsByOrder.get(orderId) ?? [],
        }),
        files: fileLinks.links[String(productId)] ?? [],
      })
      continue
    }
    if (!row.sent_to_queue || row.production_status == null) continue

    const recipe = (filamentsByProduct.get(productId) ?? []).slice().sort((left, right) => left.position - right.position)
    const packs = (packagingByProduct.get(productId) ?? []).slice().sort((left, right) => left.position - right.position)
    const grams = suggestFilamentGrams(recipe, quantity)
    const needs = suggestPackaging(packs, quantity)
    const printerId = asInt(row.printer_id)
    const orderLines = linesByOrder.get(orderId) ?? []
    const orderProgress = {
      done: orderLines.filter((item) => item.takenFromShelf || item.status === "ready").length,
      total: orderLines.length,
    }
    queue.push({
      id,
      kind: "order",
      orderId,
      customerName,
      productName: name,
      quantity,
      note: lineNote,
      orderNote,
      unitPriceCents,
      status: row.production_status,
      printMinutes,
      promisedOn,
      printerLabel: printerId == null ? null : printerLabel(printerById.get(printerId)),
      grams,
      packagingLabel: needs.map((item) => `${item.quantity} ${skuName.get(Number(item.skuId)) ?? "embalagem"}`).join(", "),
      attempts: attemptsByLine.get(id) ?? [],
      files: fileLinks.links[String(productId)] ?? [],
      unpaidAlert: noPaymentYet({
        lines: orderLines,
        payments: paymentsByOrder.get(orderId) ?? [],
      }),
      orderProgress,
    })
  }

  for (const row of replenishments) {
    const id = asInt(row.id)
    const productId = asInt(row.product_id)
    const quantity = asInt(row.quantity)
    if (id == null || productId == null || quantity == null) continue
    const recipe = (filamentsByProduct.get(productId) ?? []).slice().sort((left, right) => left.position - right.position)
    const packs = (packagingByProduct.get(productId) ?? []).slice().sort((left, right) => left.position - right.position)
    const grams = suggestFilamentGrams(recipe, quantity)
    const needs = suggestPackaging(packs, quantity)
    const printerId = asInt(row.printer_id)
    queue.push({
      id,
      kind: "replenishment",
      orderId: null,
      customerName: null,
      productName: productName.get(productId) ?? "Peça",
      quantity,
      note: "",
      orderNote: "",
      unitPriceCents: null,
      status: row.production_status,
      printMinutes: Math.max(0, (minutesByProduct.get(productId) ?? 0) * quantity),
      promisedOn: null,
      printerLabel: printerId == null ? null : printerLabel(printerById.get(printerId)),
      grams,
      packagingLabel: needs.map((item) => `${item.quantity} ${skuName.get(Number(item.skuId)) ?? "embalagem"}`).join(", "),
      attempts: attemptsByReplenishment.get(id) ?? [],
      files: fileLinks.links[String(productId)] ?? [],
      unpaidAlert: null,
      orderProgress: null,
    })
  }

  queue.sort((left, right) =>
    statusRank[left.status] - statusRank[right.status]
    || (left.kind === right.kind ? 0 : left.kind === "order" ? -1 : 1)
    || (left.orderId ?? 0) - (right.orderId ?? 0)
    || left.id - right.id
  )

  return { pending, queue, printers: printerOptions, products: shelfProducts, error: null }
}
