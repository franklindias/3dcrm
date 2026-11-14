export const LIST_PAGE_SIZE = 20
export const SEARCH_FILTER_ID = "busca"

export type ListSort = {
  column: string
  direction: "asc" | "desc"
}

export type ListQuery = {
  search: string
  filters: readonly string[]
  sort: ListSort
  page: number
  pageSize: 20
}

export type ActiveFilter = {
  id: string
  label: string
}

export type ListPage<Row> = {
  rows: Row[]
  total: number
  activeFilters: ActiveFilter[]
}

export type ListColumn<Row> = {
  id: string
  text: (row: Row) => string
  compare?: (left: Row, right: Row) => number
}

export type ListFilter<Row> = {
  id: string
  label: string
  match: (row: Row) => boolean
}

export type ListSource<Row> = {
  search: (row: Row) => readonly string[]
  filters: readonly ListFilter<Row>[]
  columns: readonly ListColumn<Row>[]
}

export function listPage<Row>(
  rows: readonly Row[],
  query: ListQuery,
  source: ListSource<Row>,
): ListPage<Row> {
  const term = query.search.trim().toLocaleLowerCase("pt-BR")
  const requested = new Set(query.filters)
  const selected = source.filters.filter((filter) => requested.has(filter.id))
  const activeFilters: ActiveFilter[] = term
    ? [{ id: SEARCH_FILTER_ID, label: query.search.trim() }]
    : []
  for (const filter of selected) activeFilters.push({ id: filter.id, label: filter.label })

  const matched = rows.filter((row) => {
    if (term && !source.search(row).some((field) => field.toLocaleLowerCase("pt-BR").includes(term))) {
      return false
    }
    return selected.every((filter) => filter.match(row))
  })

  const column = source.columns.find((item) => item.id === query.sort.column)
  const direction = query.sort.direction === "desc" ? -1 : 1
  const sorted = column
    ? matched
        .map((row, index) => ({ row, index }))
        .sort((left, right) => {
          const compared = column.compare
            ? column.compare(left.row, right.row)
            : column.text(left.row).localeCompare(column.text(right.row), "pt-BR")
          if (compared !== 0) return compared * direction
          return left.index - right.index
        })
        .map((entry) => entry.row)
    : [...matched]

  const page = Number.isInteger(query.page) && query.page > 0 ? query.page : 1
  const start = (page - 1) * LIST_PAGE_SIZE
  return {
    rows: sorted.slice(start, start + LIST_PAGE_SIZE),
    total: sorted.length,
    activeFilters,
  }
}

export function listRangeLabel(page: number, total: number): string {
  if (total <= 0) return "0 de 0"
  const current = Number.isInteger(page) && page > 0 ? page : 1
  const start = (current - 1) * LIST_PAGE_SIZE + 1
  if (start > total) return `0 de ${total}`
  const end = Math.min(current * LIST_PAGE_SIZE, total)
  return `${start}–${end} de ${total}`
}
