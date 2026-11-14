import { downloadableFiles } from "@/supabase/functions/_shared/domain"
import { createClient } from "@/lib/supabase/server"

export type ProductFileLink = {
  id: number
  name: string
}

function asInt(value: number | string | null | undefined): number | null {
  if (value == null || value === "") return null
  const parsed = typeof value === "number" ? value : Number(value)
  if (!Number.isSafeInteger(parsed)) return null
  return parsed
}

export async function readProductFileLinks(
  productIds: readonly number[],
): Promise<{ links: Record<string, ProductFileLink[]>; error: string | null }> {
  const unique = [...new Set(productIds.filter((id) => Number.isInteger(id) && id > 0))]
  if (unique.length === 0) return { links: {}, error: null }

  const supabase = await createClient()
  const { data, error } = await supabase
    .from("product_files")
    .select("id, product_id, file_name")
    .in("product_id", unique)
    .order("id", { ascending: true })

  if (error) return { links: {}, error: "Não foi possível abrir os arquivos. Atualize a página." }

  const grouped = new Map<number, { id: string; name: string }[]>()
  for (const row of data ?? []) {
    const productId = asInt(row.product_id)
    const id = asInt(row.id)
    const name = typeof row.file_name === "string" ? row.file_name : ""
    if (productId == null || id == null) continue
    const list = grouped.get(productId) ?? []
    list.push({ id: String(id), name })
    grouped.set(productId, list)
  }

  const links: Record<string, ProductFileLink[]> = {}
  for (const productId of unique) {
    const visible = downloadableFiles(grouped.get(productId) ?? []).flatMap((file) => {
      const id = Number(file.id)
      if (!Number.isSafeInteger(id) || id <= 0) return []
      return [{ id, name: file.name }]
    })
    if (visible.length > 0) links[String(productId)] = visible
  }
  return { links, error: null }
}
