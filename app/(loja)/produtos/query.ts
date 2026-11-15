import type { CatalogFilter } from "@/app/(loja)/produtos/read"

export type ProductPart = "composicao" | "preco" | "arquivos" | "prateleira"

export type ProductSortColumn = "nome" | "sugerido" | "base"

export type ProductListParams = {
  filtro?: string
  q?: string
  ok?: string
  pagina?: string
  ordem?: string
  direcao?: string
}

export type ProductListState = {
  filter: CatalogFilter
  search: string
  page: number
  sort: { column: ProductSortColumn; direction: "asc" | "desc" }
}

export type ShelfDrawer = "ajuste" | "minimo"

export type ProductDetailParams = {
  parte?: string
  ok?: string
  gaveta?: string
}

export function parseShelfDrawer(gaveta?: string): ShelfDrawer | null {
  if (gaveta === "ajuste" || gaveta === "minimo") return gaveta
  return null
}

const sortColumns: Record<string, ProductSortColumn> = {
  nome: "nome",
  sugerido: "sugerido",
  base: "base",
}

function pageNumber(raw: string | undefined): number {
  if (!raw || !/^[1-9]\d*$/.test(raw)) return 1
  const page = Number(raw)
  return Number.isSafeInteger(page) ? page : 1
}

export function parseCatalogFilter(filtro?: string): CatalogFilter {
  if (filtro === "encomenda") return "made_to_order"
  if (filtro === "arquivados") return "archived"
  return "for_sale"
}

export function parseProductList(params: ProductListParams): ProductListState {
  return {
    filter: parseCatalogFilter(params.filtro),
    search: params.q?.trim() ?? "",
    page: pageNumber(params.pagina),
    sort: {
      column: sortColumns[params.ordem ?? ""] ?? "nome",
      direction: params.direcao === "desc" ? "desc" : "asc",
    },
  }
}

function filterQuery(filter: CatalogFilter): string | null {
  if (filter === "made_to_order") return "encomenda"
  if (filter === "archived") return "arquivados"
  return null
}

export function productListHref(current: ProductListState, patch: Partial<ProductListState> = {}): string {
  const next = { ...current, ...patch, sort: patch.sort ?? current.sort }
  const search = new URLSearchParams()
  const filtro = filterQuery(next.filter)
  if (filtro) search.set("filtro", filtro)
  if (next.search) search.set("q", next.search)
  if (next.sort.column !== "nome") search.set("ordem", next.sort.column)
  if (next.sort.direction === "desc") search.set("direcao", "desc")
  if (next.page > 1) search.set("pagina", String(next.page))
  const query = search.toString()
  return query ? `/produtos?${query}` : "/produtos"
}

export function parseProductPart(parte?: string): ProductPart {
  if (parte === "preco" || parte === "arquivos" || parte === "prateleira") return parte
  return "composicao"
}

export function catalogHref(
  params: ProductListParams,
  patch: Partial<ProductListParams> = {},
): string {
  const next = { ...params, ...patch }
  const search = new URLSearchParams()
  if (next.filtro) search.set("filtro", next.filtro)
  if (next.q) search.set("q", next.q)
  if (next.ok) search.set("ok", next.ok)
  const query = search.toString()
  return query ? `/produtos?${query}` : "/produtos"
}

export function productPartHref(
  productId: number,
  params: ProductDetailParams,
  parte: ProductPart,
): string {
  const search = new URLSearchParams()
  search.set("parte", parte)
  if (params.ok) search.set("ok", params.ok)
  return `/produtos/${productId}?${search}`
}

export function productShelfDrawerHref(
  productId: number,
  params: ProductDetailParams,
  gaveta: ShelfDrawer,
): string {
  const search = new URLSearchParams()
  search.set("parte", "prateleira")
  search.set("gaveta", gaveta)
  if (params.ok) search.set("ok", params.ok)
  return `/produtos/${productId}?${search}`
}

export function productShelfCloseHref(productId: number, params: ProductDetailParams): string {
  return productPartHref(productId, params, "prateleira")
}