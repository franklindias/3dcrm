import type { Metadata } from "next"
import { ExpenseForm } from "@/app/(loja)/gastos/expense-form"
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
  if (category === "rent") return "Aluguel"
  if (category === "electricity") return "Luz da loja"
  if (category === "internet") return "Internet"
  if (category === "maintenance") return "Manutenção"
  if (category === "marketing") return "Marketing"
  return category
}

function todayInSaoPaulo(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date())
}

function formatDate(iso: string): string {
  const [year, month, day] = iso.split("-")
  if (!year || !month || !day) return iso
  return `${day}/${month}/${year}`
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string }>
}) {
  const { ok } = await searchParams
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
      {ok === "lancado" ? (
        <p role="status" className="mt-4 max-w-xl rounded-[6px] bg-[#EDF3EC] px-3 py-2 text-sm text-[#346538]">
          Gasto lançado
        </p>
      ) : null}
      <ExpenseForm today={todayInSaoPaulo()} />
      {error ? (
        <p className="mt-4 text-sm text-muted" role="alert">
          Não foi possível ler os gastos. Atualize a página.
        </p>
      ) : rows.length === 0 ? (
        <p className="mt-4 max-w-xl text-base leading-relaxed text-muted">
          Nenhum gasto ainda. Lance o aluguel, a luz da loja ou a compra de material.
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
