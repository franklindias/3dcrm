import type { ListQuery, ListSort } from "@/lib/list"

export type CustomerTab = "ativos" | "arquivados"
export type CustomerColumn = "nome" | "telefone" | "aniversario"

export type CustomerListParams = {
  aviso?: string
  q?: string
  aba?: string
  aniversario?: string
  ordem?: string
  direcao?: string
  pagina?: string
  novo?: string
  editar?: string
}

export type CustomerListState = {
  tab: CustomerTab
  search: string
  birthday: boolean
  sort: ListSort
  page: number
  notice?: string
  creating: boolean
  editing: string | null
}

export function parseCustomerList(params: CustomerListParams): CustomerListState {
  const column: CustomerColumn =
    params.ordem === "telefone" || params.ordem === "aniversario" ? params.ordem : "nome"
  const page = Number(params.pagina)
  return {
    tab: params.aba === "arquivados" ? "arquivados" : "ativos",
    search: (params.q ?? "").trim(),
    birthday: params.aniversario === "1",
    sort: { column, direction: params.direcao === "desc" ? "desc" : "asc" },
    page: Number.isInteger(page) && page > 0 ? page : 1,
    notice: params.aviso,
    creating: params.novo === "1",
    editing: params.editar && /^[1-9]\d*$/.test(params.editar) ? params.editar : null,
  }
}

export function customerListQuery(state: CustomerListState): ListQuery {
  return {
    search: state.search,
    filters: state.birthday ? ["aniversario"] : [],
    sort: state.sort,
    page: state.page,
    pageSize: 20,
  }
}

type CustomerHrefPatch = {
  tab?: CustomerTab
  search?: string
  birthday?: boolean
  sort?: ListSort
  page?: number
  creating?: boolean
  editing?: string | null
}

export function customerHref(current: CustomerListState, patch: CustomerHrefPatch = {}): string {
  const tab = patch.tab ?? current.tab
  const search = (patch.search ?? current.search).trim()
  const birthday = patch.birthday ?? current.birthday
  const sort = patch.sort ?? current.sort
  const page = patch.page ?? current.page
  const creating = patch.creating ?? false
  const editing = patch.editing === undefined ? null : patch.editing
  const params = new URLSearchParams()
  params.set("aba", tab)
  if (search) params.set("q", search)
  if (birthday) params.set("aniversario", "1")
  if (sort.column !== "nome") params.set("ordem", sort.column)
  if (sort.direction !== "asc") params.set("direcao", sort.direction)
  params.set("pagina", String(page > 0 ? page : 1))
  if (creating) params.set("novo", "1")
  if (editing) params.set("editar", editing)
  const query = params.toString()
  return query ? `/clientes?${query}` : "/clientes"
}
