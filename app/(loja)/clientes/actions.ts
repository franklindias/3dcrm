import { clientAction } from "@/lib/nav"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { readCustomers } from "@/app/(loja)/clientes/read"
import { createClient } from "@/lib/supabase/server"
import {
  customerById,
  prepareCustomer,
  type BirthdayDraft,
} from "@/supabase/functions/_shared/domain"

export type CustomerFormState = { error: string } | null

async function shopClient() {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  if (!data?.claims) redirect("/entrar")
  return supabase
}

function listAfterSave(formData: FormData): string {
  const fallback = "/clientes?aviso=salvo"
  const raw = String(formData.get("retorno") ?? "")
  if (
    !raw.startsWith("/clientes")
    || raw.startsWith("//")
    || raw.includes("\\")
    || raw.includes("://")
    || raw.includes("\n")
  ) {
    return fallback
  }

  let url: URL
  try {
    url = new URL(raw, "http://127.0.0.1")
  } catch {
    return fallback
  }
  if (url.pathname !== "/clientes") return fallback

  url.searchParams.delete("novo")
  url.searchParams.delete("editar")
  url.searchParams.set("aviso", "salvo")
  const query = url.searchParams.toString()
  return query ? `/clientes?${query}` : "/clientes"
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

export const saveCustomer = clientAction(async function saveCustomer(
  _state: CustomerFormState,
  formData: FormData,
): Promise<CustomerFormState> {
  const supabase = await shopClient()
  const id = String(formData.get("id") ?? "").trim()
  if (id && !/^[1-9]\d*$/.test(id)) return { error: "Esse cliente não está na loja." }

  const prepared = prepareCustomer({
    name: String(formData.get("name") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    birthday: birthdayFromForm(formData),
  })
  if (!prepared.ok) return { error: prepared.message }

  const { birthday } = prepared.customer
  const payload = {
    name: prepared.customer.name,
    phone: prepared.customer.phone,
    birthday_day: birthday?.day ?? null,
    birthday_month: birthday?.month ?? null,
  }
  const saved = id
    ? await supabase.from("customers").update(payload).eq("id", id).select("id")
    : await supabase.from("customers").insert(payload).select("id")

  if (saved.error || !saved.data?.length) {
    return { error: "Não foi possível salvar o cliente. Tente de novo." }
  }

  revalidatePath("/clientes")
  if (id) revalidatePath(`/clientes/${id}`)
  redirect(listAfterSave(formData))
})

export const archiveCustomer = clientAction(async function archiveCustomer(
  _state: CustomerFormState,
  formData: FormData,
): Promise<CustomerFormState> {
  const id = String(formData.get("id") ?? "")
  const supabase = await shopClient()
  const read = await readCustomers()
  if (read.error) return { error: read.error }

  const customer = customerById(read.customers, id)
  if (!customer) return { error: "Esse cliente não está na loja." }
  if (customer.archived) redirect(`/clientes/${id}`)

  const { data, error } = await supabase
    .from("customers")
    .update({ archived_at: new Date().toISOString() })
    .eq("id", id)
    .select("id")

  if (error || !data?.length) {
    return { error: "Não foi possível arquivar o cliente. Tente de novo." }
  }

  revalidatePath("/clientes")
  revalidatePath(`/clientes/${id}`)
  redirect(`/clientes/${id}?aba=dados&aviso=arquivado`)
})
