import {
  daysInInclusiveRange,
  panelFigureChangePercent,
  panelFigures,
  periodExpenseBuckets,
} from "@/supabase/functions/_shared/domain"
import type { ExpenseCategoryFilter } from "@/app/(loja)/gastos/query"
import { expenseMatchesCategory, monthWindow, previousMonth } from "@/app/(loja)/gastos/query"
import { createClient } from "@/lib/supabase/server"

export type ExpenseListRow = {
  id: number
  amountCents: number
  category: string
  occurredOn: string
  note: string
}

export type GastosSnapshot = {
  totalCents: number
  changePercent: number | null
  series: { on: string; spentCents: number }[]
  rows: ExpenseListRow[]
  error: string | null
}

const readError = "Não foi possível ler os gastos. Atualize a página."

function asInt(value: number | string | null | undefined): number | null {
  if (value == null || value === "") return null
  const parsed = typeof value === "number" ? value : Number(value)
  return Number.isSafeInteger(parsed) ? parsed : null
}

function filterRows(rows: ExpenseListRow[], category: ExpenseCategoryFilter): ExpenseListRow[] {
  return rows.filter((row) => expenseMatchesCategory(row.category, category))
}

function figuresForMonth(
  rows: ExpenseListRow[],
  start: string,
  end: string,
  category: ExpenseCategoryFilter,
): number {
  const filtered = filterRows(rows, category)
  const buckets = periodExpenseBuckets(
    filtered.map((row) => ({ category: row.category, on: row.occurredOn, amountCents: row.amountCents })),
  )
  return panelFigures({
    start,
    end,
    orders: [],
    payments: [],
    filamentPurchases: buckets.filamentPurchases,
    supplyPurchases: buckets.supplyPurchases,
    looseExpenses: buckets.looseExpenses,
  }).spentCents
}

function dailySeries(
  rows: ExpenseListRow[],
  start: string,
  end: string,
  category: ExpenseCategoryFilter,
): { on: string; spentCents: number }[] {
  return daysInInclusiveRange(start, end).map((on) => ({
    on,
    spentCents: figuresForMonth(rows, on, on, category),
  }))
}

export async function readGastos(month: string, category: ExpenseCategoryFilter): Promise<GastosSnapshot> {
  const { start, end } = monthWindow(month)
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("expenses")
    .select("id, amount_cents, category, occurred_on, note")
    .gte("occurred_on", start)
    .lte("occurred_on", end)
    .order("occurred_on", { ascending: false })
    .order("id", { ascending: false })

  if (error) {
    return { totalCents: 0, changePercent: null, series: [], rows: [], error: readError }
  }

  const allRows: ExpenseListRow[] = []
  for (const row of (data ?? []) as {
    id: number | string
    amount_cents: number | string
    category: string
    occurred_on: string
    note: string
  }[]) {
    const id = asInt(row.id)
    const amountCents = asInt(row.amount_cents)
    if (id == null || amountCents == null || !/^\d{4}-\d{2}-\d{2}$/.test(row.occurred_on)) {
      return { totalCents: 0, changePercent: null, series: [], rows: [], error: readError }
    }
    allRows.push({
      id,
      amountCents,
      category: row.category,
      occurredOn: row.occurred_on,
      note: row.note,
    })
  }

  const { data: previousData, error: previousError } = await supabase
    .from("expenses")
    .select("amount_cents, category, occurred_on")
    .gte("occurred_on", monthWindow(previousMonth(month)).start)
    .lte("occurred_on", monthWindow(previousMonth(month)).end)

  if (previousError) {
    return { totalCents: 0, changePercent: null, series: [], rows: [], error: readError }
  }

  const previousRows: ExpenseListRow[] = []
  for (const row of (previousData ?? []) as {
    amount_cents: number | string
    category: string
    occurred_on: string
  }[]) {
    const amountCents = asInt(row.amount_cents)
    if (amountCents == null || !/^\d{4}-\d{2}-\d{2}$/.test(row.occurred_on)) {
      return { totalCents: 0, changePercent: null, series: [], rows: [], error: readError }
    }
    previousRows.push({
      id: 0,
      amountCents,
      category: row.category,
      occurredOn: row.occurred_on,
      note: "",
    })
  }

  const totalCents = figuresForMonth(allRows, start, end, category)
  const previousTotal = figuresForMonth(
    previousRows,
    monthWindow(previousMonth(month)).start,
    monthWindow(previousMonth(month)).end,
    category,
  )

  return {
    totalCents,
    changePercent: panelFigureChangePercent(totalCents, previousTotal),
    series: dailySeries(allRows, start, end, category),
    rows: filterRows(allRows, category),
    error: null,
  }
}