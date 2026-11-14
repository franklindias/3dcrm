import type { Metadata } from "next"
import { formatCents } from "@/lib/money"
import { createClient } from "@/lib/supabase/server"

export const metadata: Metadata = {
  title: "Gastos",
}

type ExpenseRow = {
  id: number
  amount_cents: number | string
  category: string
  occurred_on: string
  note: string
}

function categoryLabel(category: string): string {
  if (category === "filament") return "Compra de filamento"
  if (category === "supply") return "Compra de insumo"
  return category
}

function formatDate(iso: string): string {
  const [year, month, day] = iso.split("-")
  if (!year || !month || !day) return iso
  return `${day}/${month}/${year}`
}

export default async function Page() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("expenses")
    .select("id, amount_cents, category, occurred_on, note")
    .order("occurred_on", { ascending: false })
    .order("id", { ascending: false })

  const rows = (data ?? []) as ExpenseRow[]

  return (
    <article className="enter">
      <h1 className="font-serif text-[2rem] leading-[1.1] tracking-[-0.03em] text-ink">Gastos</h1>
      {error ? (
        <p className="mt-4 text-sm text-muted" role="alert">
          Não foi possível ler os gastos. Atualize a página.
        </p>
      ) : rows.length === 0 ? (
        <p className="mt-4 max-w-xl text-base leading-relaxed text-muted">
          Nenhum gasto ainda. A compra de material entra aqui.
        </p>
      ) : (
        <table className="mt-8 w-full border-collapse text-sm">
          <caption className="sr-only">Gastos</caption>
          <thead>
            <tr className="text-left text-muted">
              <th scope="col" className="pb-2 font-normal">
                Data
              </th>
              <th scope="col" className="pb-2 font-normal">
                Categoria
              </th>
              <th scope="col" className="pb-2 font-normal">
                Descrição
              </th>
              <th scope="col" className="pb-2 text-right font-normal">
                Valor
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-t border-line">
                <td className="py-3 font-mono text-ink">{formatDate(row.occurred_on)}</td>
                <td className="py-3 text-ink">{categoryLabel(row.category)}</td>
                <td className="py-3 text-ink">{row.note}</td>
                <td className="py-3 text-right font-mono text-ink">{formatCents(Number(row.amount_cents))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </article>
  )
}
