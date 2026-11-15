import {
  panelCalendarMonth,
  panelCalendarMonthFromInstant,
  panelPreviousCalendarMonth,
  type LooseExpenseCategory,
} from "@/supabase/functions/_shared/domain"

export const expenseCategories = [
  "todas",
  "filament",
  "supply",
  "rent",
  "electricity",
  "internet",
  "maintenance",
  "marketing",
] as const

export type ExpenseCategoryFilter = (typeof expenseCategories)[number]

export type GastosListParams = {
  mes?: string
  categoria?: string
  ok?: string
  novo?: string
}

export type GastosListState = {
  month: string
  category: ExpenseCategoryFilter
  notice: boolean
  creating: boolean
}

function isMonth(value: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
}

export function parseGastosList(params: GastosListParams): GastosListState {
  const defaultMonth = panelCalendarMonthFromInstant(new Date())
  const month = params.mes && isMonth(params.mes) ? params.mes : defaultMonth
  const rawCategory = params.categoria ?? "todas"
  const category = expenseCategories.includes(rawCategory as ExpenseCategoryFilter)
    ? (rawCategory as ExpenseCategoryFilter)
    : "todas"
  return {
    month,
    category,
    notice: params.ok === "lancado",
    creating: params.novo === "1",
  }
}

export function gastosHref(
  state: GastosListState,
  patch: Partial<Pick<GastosListState, "month" | "category" | "creating">> = {},
): string {
  const month = patch.month ?? state.month
  const category = patch.category ?? state.category
  const creating = patch.creating ?? false
  const params = new URLSearchParams()
  const defaultMonth = panelCalendarMonthFromInstant(new Date())
  if (month !== defaultMonth) params.set("mes", month)
  if (category !== "todas") params.set("categoria", category)
  if (creating) params.set("novo", "1")
  const query = params.toString()
  return query ? `/gastos?${query}` : "/gastos"
}

export function expenseMatchesCategory(category: string, filter: ExpenseCategoryFilter): boolean {
  if (filter === "todas") return true
  return category === filter
}

export function monthWindow(month: string): { start: string; end: string } {
  return panelCalendarMonth(month)
}

export function previousMonth(month: string): string {
  return panelPreviousCalendarMonth(month)
}

export function isLooseCategory(category: string): category is LooseExpenseCategory {
  return category === "rent"
    || category === "electricity"
    || category === "internet"
    || category === "maintenance"
    || category === "marketing"
}