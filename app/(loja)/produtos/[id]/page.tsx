import { ProductEditor } from "@/app/(loja)/produtos/editor"
import { onlyStrings, useRouteParam, useRouteSearch } from "@/lib/page"
import NotFound from "@/app/not-found"

const notices: Record<string, string> = {
  calculado: "Preço calculado",
  salvo: "Produto salvo",
  recalculado: "Preço recalculado",
  ajustada: "Prateleira ajustada",
  minimo: "Mínimo marcado",
  arquivado: "Produto arquivado",
}

export default function Page() {
  const id = useRouteParam("id")
  const { ok } = onlyStrings(useRouteSearch())
  const productId = Number(id)
  if (!Number.isInteger(productId) || productId <= 0) return <NotFound />
  return <ProductEditor productId={productId} notice={ok ? (notices[ok] ?? null) : null} />
}
