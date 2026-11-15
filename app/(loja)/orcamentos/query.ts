import type { QuoteView } from "@/app/(loja)/orcamentos/read"

export type QuoteFilter = "todos" | QuoteView["status"]
export type QuoteSortColumn = "numero" | "cliente" | "total" | "situacao"

export type QuoteListParams = {
  filtro?: string
  q?: string
  aviso?: string
  novo?: string
  orcamento?: string
  pagina?: string
  ordem?: string
  direcao?: string
}

export type QuoteListState = {
  filter: QuoteFilter
  search: string
  notice?: string
  creating: boolean
  quoteId: number | null
  page: number
  sort: { column: QuoteSortColumn; direction: "asc" | "desc" }
}

const sortColumns: Record<string, QuoteSortColumn> = {
  numero: "numero",
  cliente: "cliente",
  total: "total",
  situacao: "situacao",
}

function pageNumber(raw: string | undefined): number {
  if (!raw || !/^[1-9]\d*$/.test(raw)) return 1
  const page = Number(raw)
  return Number.isSafeInteger(page) ? page : 1
}

function quoteIdFrom(raw: string | undefined): number | null {
  if (!raw || !/^[1-9]\d*$/.test(raw)) return null
  const id = Number(raw)
  return Number.isSafeInteger(id) ? id : null
}

export function parseQuoteList(params: QuoteListParams): QuoteListState {
  const filter: QuoteFilter =
    params.filtro === "aguardando"
      ? "waiting"
      : params.filtro === "aceito"
        ? "accepted"
        : params.filtro === "recusado"
          ? "rejected"
          : "todos"
  const creating = params.novo === "1"
  return {
    filter,
    search: (params.q ?? "").trim(),
    notice: params.aviso,
    creating,
    quoteId: creating ? null : quoteIdFrom(params.orcamento),
    page: pageNumber(params.pagina),
    sort: {
      column: sortColumns[params.ordem ?? ""] ?? "numero",
      direction: params.direcao === "asc" ? "asc" : "desc",
    },
  }
}

export function quoteHref(state: QuoteListState, patch: Partial<QuoteListState> = {}): string {
  const next = { ...state, ...patch, sort: patch.sort ?? state.sort }
  const params = new URLSearchParams()
  if (next.filter === "waiting") params.set("filtro", "aguardando")
  else if (next.filter === "accepted") params.set("filtro", "aceito")
  else if (next.filter === "rejected") params.set("filtro", "recusado")
  if (next.search) params.set("q", next.search)
  if (next.sort.column !== "numero") params.set("ordem", next.sort.column)
  if (next.sort.direction === "asc") params.set("direcao", "asc")
  if (next.page > 1) params.set("pagina", String(next.page))
  if (next.creating) params.set("novo", "1")
  else if (next.quoteId) params.set("orcamento", String(next.quoteId))
  if (next.notice) params.set("aviso", next.notice)
  const query = params.toString()
  return query ? `/orcamentos?${query}` : "/orcamentos"
}
