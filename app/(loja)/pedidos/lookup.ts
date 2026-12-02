import type { OrderProduct } from "@/app/(loja)/pedidos/read"
import { createClient } from "@/lib/supabase/server"

export type CustomerHit = {
  id: string
  name: string
  phone: string
}

function asInt(value: number | string | null | undefined): number | null {
  if (value == null || value === "") return null
  const parsed = typeof value === "number" ? value : Number(value)
  if (!Number.isSafeInteger(parsed)) return null
  return parsed
}

function ilikePattern(raw: string): string {
  const escaped = raw.trim().replace(/[%_\\,]/g, (ch) => `\\${ch}`)
  return `%${escaped}%`
}

export async function searchCustomers(query: string): Promise<CustomerHit[]> {
  const trimmed = query.trim()
  if (trimmed.length < 2) return []
  const supabase = await createClient()
  const pattern = ilikePattern(trimmed)
  const [byName, byPhone] = await Promise.all([
    supabase.from("customers").select("id, name, phone").is("archived_at", null).ilike("name", pattern).limit(8),
    supabase.from("customers").select("id, name, phone").is("archived_at", null).ilike("phone", pattern).limit(8),
  ])
  if (byName.error || byPhone.error) throw new Error("customer search failed")

  const hits = new Map<string, CustomerHit>()
  for (const row of [...(byName.data ?? []), ...(byPhone.data ?? [])]) {
    const id = asInt((row as { id: number | string }).id)
    if (id == null) continue
    hits.set(String(id), {
      id: String(id),
      name: String((row as { name: string }).name),
      phone: String((row as { phone: string }).phone),
    })
  }
  return [...hits.values()]
}

export async function searchProducts(query: string): Promise<OrderProduct[]> {
  const trimmed = query.trim()
  if (trimmed.length < 2) return []
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("products")
    .select("id, name, base_cents, print_minutes")
    .is("archived_at", null)
    .ilike("name", ilikePattern(trimmed))
    .order("name", { ascending: true })
    .limit(8)
  if (error) throw new Error("product search failed")

  const products: OrderProduct[] = []
  for (const row of data ?? []) {
    const id = asInt((row as { id: number | string }).id)
    if (id == null) continue
    const base = asInt((row as { base_cents: number | string | null }).base_cents)
    const printMinutes = asInt((row as { print_minutes: number | string | null }).print_minutes) ?? 0
    products.push({
      id,
      name: String((row as { name: string }).name),
      baseCents: base,
      printMinutes: Math.max(0, printMinutes),
      staleCost: null,
    })
  }

  const { data: sessionData } = await supabase.auth.getSession()
  const accessToken = sessionData.session?.access_token
  if (!accessToken || products.length === 0) return products

  const { data: marksBody, error: marksError } = await supabase.functions.invoke("pricing", {
    body: { action: "marks", productIds: products.map((product) => product.id) },
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (marksError || !marksBody || typeof marksBody !== "object" || !("marks" in marksBody)) return products
  const marks = (marksBody as { marks: unknown }).marks
  if (!Array.isArray(marks)) return products

  const stale = new Map<number, string | null>()
  for (const item of marks) {
    if (!item || typeof item !== "object") continue
    const row = item as { productId?: unknown; staleCost?: unknown }
    const productId = asInt(row.productId as number | string | null | undefined)
    if (productId == null) continue
    stale.set(productId, typeof row.staleCost === "string" && row.staleCost.trim() ? row.staleCost : null)
  }
  return products.map((product) => ({ ...product, staleCost: stale.get(product.id) ?? null }))
}
