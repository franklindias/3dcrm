import type { Metadata } from "next"
import { formatCents, formatDate } from "@/lib/money"
import { sections } from "@/lib/sections"
import { createClient } from "@/lib/supabase/server"

const section = sections[7]

export const metadata: Metadata = {
  title: section.label,
}

type ExpenseRow = {
  id: number
  occurred_on: string
  amount_cents: number | string
  category: string
  note: string | null
}

function categoryLabel(category: string): string {
  if (category === "filament") return "Compra de filamento"
  if (category === "supply") return "Compra de insumo"
  return category
}

export default async function Page() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("expenses")
    .select("id, occurred_on, amount_cents, category, note")
    .order("occurred_on", { ascending: false })
    .order("id", { ascending: false })

  const rows = (data ?? []) as ExpenseRow[]

  return (
    <article className="enter">
      <h1 className="font-serif text-[2rem] leading-[1.1] tracking-[-0.03em] text-balance text-ink">
        {section.label}
      </h1>
      {error ? (
        <p role="alert" className="mt-4 max-w-xl rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure">
          Não foi possível carregar os gastos. Recarregue a página.
        </p>
      ) : rows.length === 0 ? (
        <p className="mt-4 max-w-xl text-base leading-relaxed text-muted">{section.empty}</p>
      ) : (
        <div className="mt-8 overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="text-muted">
                <th scope="col" className="border-b border-line py-2 text-left font-normal">Data</th>
                <th scope="col" className="border-b border-line py-2 text-left font-normal">Categoria</th>
                <th scope="col" className="border-b border-line py-2 text-left font-normal">Descrição</th>
                <th scope="col" className="border-b border-line py-2 text-right font-normal">Valor</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="border-b border-line py-2 text-ink">{formatDate(row.occurred_on)}</td>
                  <td className="border-b border-line py-2 text-ink">{categoryLabel(row.category)}</td>
                  <td className="border-b border-line py-2 text-ink">{row.note?.trim() || categoryLabel(row.category)}</td>
                  <td className="border-b border-line py-2 text-right font-mono text-ink">
                    {formatCents(typeof row.amount_cents === "number" ? row.amount_cents : Number(row.amount_cents))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </article>
  )
}
