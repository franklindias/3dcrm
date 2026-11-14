import { createClient } from "@/lib/supabase/server"
import { noPaymentYet } from "@/supabase/functions/_shared/domain"

export type UnpaidProduction = {
  orderId: number
  customerName: string
  sentence: string
}

const readError = "Não foi possível abrir o painel. Atualize a página."

function asInt(value: number | string | null | undefined): number | null {
  if (value == null || value === "") return null
  const parsed = typeof value === "number" ? value : Number(value)
  if (!Number.isSafeInteger(parsed)) return null
  return parsed
}

function customerName(value: unknown): string {
  const row = Array.isArray(value) ? value[0] : value
  if (!row || typeof row !== "object" || !("name" in row)) return "Cliente"
  const name = (row as { name?: unknown }).name
  return typeof name === "string" && name.trim() ? name : "Cliente"
}

export async function readUnpaidProduction(): Promise<{
  orders: UnpaidProduction[]
  error: string | null
}> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("orders")
    .select("id, customers(name)")
    .in("status", ["confirmed", "ready"])
    .order("id", { ascending: true })

  if (error) return { orders: [], error: readError }

  const names = new Map<number, string>()
  for (const row of (data ?? []) as { id: number | string; customers: unknown }[]) {
    const id = asInt(row.id)
    if (id == null) return { orders: [], error: readError }
    names.set(id, customerName(row.customers))
  }
  const orderIds = [...names.keys()]
  if (orderIds.length === 0) return { orders: [], error: null }

  const [{ data: items, error: itemError }, { data: payments, error: paymentError }] = await Promise.all([
    supabase.from("order_items").select("order_id, sent_to_queue").in("order_id", orderIds),
    supabase.from("payments").select("order_id, amount_cents").in("order_id", orderIds),
  ])
  if (itemError || paymentError) return { orders: [], error: readError }

  const linesByOrder = new Map<number, { sentToQueue: boolean }[]>()
  for (const row of (items ?? []) as { order_id: number | string; sent_to_queue: boolean }[]) {
    const orderId = asInt(row.order_id)
    if (orderId == null || !names.has(orderId)) return { orders: [], error: readError }
    const lines = linesByOrder.get(orderId) ?? []
    lines.push({ sentToQueue: row.sent_to_queue })
    linesByOrder.set(orderId, lines)
  }

  const paymentsByOrder = new Map<number, { amountCents: number }[]>()
  for (const row of (payments ?? []) as { order_id: number | string; amount_cents: number | string }[]) {
    const orderId = asInt(row.order_id)
    const amountCents = asInt(row.amount_cents)
    if (orderId == null || amountCents == null || !names.has(orderId)) return { orders: [], error: readError }
    const list = paymentsByOrder.get(orderId) ?? []
    list.push({ amountCents })
    paymentsByOrder.set(orderId, list)
  }

  const orders: UnpaidProduction[] = []
  for (const orderId of orderIds) {
    const sentence = noPaymentYet({
      lines: linesByOrder.get(orderId) ?? [],
      payments: paymentsByOrder.get(orderId) ?? [],
    })
    if (!sentence) continue
    orders.push({
      orderId,
      customerName: names.get(orderId) ?? "Cliente",
      sentence,
    })
  }
  return { orders, error: null }
}
