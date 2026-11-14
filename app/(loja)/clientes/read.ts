import { createClient } from "@/lib/supabase/server"
import {
  customerById,
  lastSale,
  type Customer,
  type SaleRecord,
} from "@/supabase/functions/_shared/domain"
import { toCustomer, type CustomerRow } from "@/app/(loja)/clientes/customer"

const COLUMNS = "id, name, phone, birthday_day, birthday_month, archived_at"

export async function readCustomers(): Promise<{ customers: Customer[]; error: string | null }> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("customers")
    .select(COLUMNS)
    .order("name", { ascending: true })
    .order("id", { ascending: true })

  if (error || !data) {
    return { customers: [], error: "Não foi possível ler os clientes. Atualize a página." }
  }

  return { customers: (data as CustomerRow[]).map(toCustomer), error: null }
}

export async function readCustomer(
  id: string,
): Promise<{ customer: Customer | null; error: string | null }> {
  if (!/^[1-9]\d*$/.test(id)) return { customer: null, error: null }

  const supabase = await createClient()
  const { data, error } = await supabase
    .from("customers")
    .select(COLUMNS)
    .eq("id", id)
    .maybeSingle()

  if (error) {
    return { customer: null, error: "Não foi possível abrir o cliente. Atualize a página." }
  }
  if (!data) return { customer: null, error: null }

  return { customer: customerById([toCustomer(data as CustomerRow)], id), error: null }
}

export type CustomerOrder = {
  id: string
  status: SaleRecord["status"]
  confirmedOn: string | null
}

function saleStatus(status: string): SaleRecord["status"] {
  if (
    status === "confirmed"
    || status === "canceled"
    || status === "draft"
    || status === "ready"
    || status === "delivered"
  ) {
    return status
  }
  return "draft"
}

function confirmedOn(value: string | null): string | null {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return date.toISOString()
}

export async function readCustomerOrders(customerId: string): Promise<{
  orders: CustomerOrder[]
  sale: { id: string; confirmedOn: string } | null
  error: string | null
}> {
  if (!/^[1-9]\d*$/.test(customerId)) return { orders: [], sale: null, error: null }

  const supabase = await createClient()
  const { data, error } = await supabase
    .from("orders")
    .select("id, status, confirmed_at")
    .eq("customer_id", Number(customerId))
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })

  if (error) {
    return { orders: [], sale: null, error: "Não foi possível ler os pedidos. Atualize a página." }
  }

  const orders: CustomerOrder[] = []
  const records: SaleRecord[] = []
  for (const row of data ?? []) {
    const order: CustomerOrder = {
      id: String(row.id),
      status: saleStatus(String(row.status)),
      confirmedOn: confirmedOn(row.confirmed_at),
    }
    orders.push(order)
    records.push(order)
  }

  return { orders, sale: lastSale(records), error: null }
}
