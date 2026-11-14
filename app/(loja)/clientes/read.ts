import { createClient } from "@/lib/supabase/server"
import { customerById, type Customer } from "@/supabase/functions/_shared/domain"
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
