import { readUnpaidProduction } from "@/app/(loja)/painel/read"
import { createClient } from "@/lib/supabase/server"
import { listSkus, shelvesBelowMinimum } from "@/supabase/functions/_shared/domain"

export type AttentionItem = {
  key: string
  label: string
  href: string
}

function asInt(value: number | string | null | undefined): number | null {
  if (value == null || value === "") return null
  const parsed = typeof value === "number" ? value : Number(value)
  if (!Number.isSafeInteger(parsed)) return null
  return parsed
}

function embeddedProduct(value: unknown): { name: string; archived: boolean } | null {
  const row = Array.isArray(value) ? value[0] : value
  if (!row || typeof row !== "object" || !("name" in row)) return null
  const name = (row as { name?: unknown }).name
  const archivedAt = (row as { archived_at?: unknown }).archived_at
  if (typeof name !== "string" || !name.trim()) return null
  return { name: name.trim(), archived: archivedAt != null }
}

export async function readAttentionItems(): Promise<AttentionItem[]> {
  const items: AttentionItem[] = []
  const unpaid = await readUnpaidProduction()
  for (const order of unpaid.orders) {
    items.push({
      key: `pedido-${order.orderId}`,
      label: order.sentence,
      href: `/pedidos/${order.orderId}`,
    })
  }

  const supabase = await createClient()
  const [productsResult, filamentsResult, skusResult, shelfResult] = await Promise.all([
    supabase.from("products").select("id, name, archived_at").is("archived_at", null),
    supabase.from("filaments").select("type, color, grams"),
    supabase.from("skus").select("name, quantity, unit_cost_cents, minimum"),
    supabase.from("shelf_stock").select("product_id, quantity, minimum, products(name, archived_at)"),
  ])

  const productIds = (productsResult.data ?? []).flatMap((row) => {
    const id = asInt((row as { id: number | string }).id)
    return id == null ? [] : [id]
  })

  if (productIds.length > 0) {
    const { data: sessionData } = await supabase.auth.getSession()
    const accessToken = sessionData.session?.access_token
    if (accessToken) {
      const { data } = await supabase.functions.invoke("pricing", {
        body: { action: "marks", productIds },
        headers: { Authorization: `Bearer ${accessToken}` },
      })
      const marks = (data as { marks?: { productId?: number; staleCost?: string }[] } | null)?.marks ?? []
      const names = new Map(
        (productsResult.data ?? []).flatMap((row) => {
          const id = asInt((row as { id: number | string }).id)
          const name = String((row as { name: string }).name)
          return id == null ? [] : [[id, name] as const]
        }),
      )
      for (const mark of marks) {
        const productId = asInt(mark.productId)
        if (productId == null || !mark.staleCost?.trim()) continue
        items.push({
          key: `produto-${productId}`,
          label: `${names.get(productId) ?? "Produto"} com custo desatualizado`,
          href: `/produtos?custo=desatualizado`,
        })
      }
    }
  }

  for (const row of (filamentsResult.data ?? []) as { type: string; color: string; grams: number | string }[]) {
    const grams = asInt(row.grams)
    if (grams == null || grams >= 0) continue
    items.push({
      key: `filamento-${row.type}-${row.color}`,
      label: `Filamento ${row.type} ${row.color} com saldo negativo`,
      href: "/estoque/filamento",
    })
  }

  const skuRows = (skusResult.data ?? []).flatMap((row) => {
    const quantity = asInt((row as { quantity: number | string }).quantity)
    const unitCostCents = asInt((row as { unit_cost_cents: number | string }).unit_cost_cents)
    const minimumRaw = (row as { minimum: number | string | null }).minimum
    const minimum = minimumRaw == null || minimumRaw === "" ? null : asInt(minimumRaw)
    if (quantity == null || unitCostCents == null) return []
    return [{
      name: String((row as { name: string }).name),
      quantity,
      unitCostCents,
      minimum,
    }]
  })
  for (const sku of listSkus(skuRows)) {
    if (!sku.belowMinimum || sku.minimum == null) continue
    items.push({
      key: `insumo-${sku.name}`,
      label: `Insumo ${sku.name} abaixo do mínimo`,
      href: "/estoque/insumo",
    })
  }

  const shelfLevels = (shelfResult.data ?? []).flatMap((row) => {
    const product = embeddedProduct((row as { products: unknown }).products)
    if (!product || product.archived) return []
    const id = asInt((row as { product_id: number | string }).product_id)
    const quantity = asInt((row as { quantity: number | string }).quantity)
    const minimumRaw = (row as { minimum: number | string | null }).minimum
    const minimum = minimumRaw == null || minimumRaw === "" ? null : asInt(minimumRaw)
    if (id == null || quantity == null) return []
    return [{ id, name: product.name, quantity, minimum }]
  })
  for (const shelf of shelfLevels) {
    const [below] = shelvesBelowMinimum([shelf])
    if (!below) continue
    items.push({
      key: `prateleira-${shelf.id}`,
      label: `Prateleira de ${below.name} abaixo do mínimo`,
      href: `/produtos/${shelf.id}?parte=prateleira`,
    })
  }

  return items
}