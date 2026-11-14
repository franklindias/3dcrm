import type { Metadata } from "next"
import { FilamentForms } from "@/app/(loja)/estoque/filamento/filament-forms"
import { formatCents, formatGrams } from "@/lib/money"
import { createClient } from "@/lib/supabase/server"

export const metadata: Metadata = {
  title: "Filamento",
}

type FilamentRow = {
  id: number
  type: string
  color: string
  grams: number
  average_cents_per_kg: number | null
}

function todayInSaoPaulo(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date())
}

function asInt(value: number | string): number {
  return typeof value === "number" ? value : Number(value)
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string }>
}) {
  const params = await searchParams
  const notice = params.ok === "compra" ? "Compra lançada" : params.ok === "ajuste" ? "Saldo ajustado" : null
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("filaments")
    .select("id, type, color, grams, average_cents_per_kg")
    .order("type", { ascending: true })
    .order("color", { ascending: true })

  const rows = ((data ?? []) as FilamentRow[]).map((row) => ({
    ...row,
    grams: asInt(row.grams),
    average_cents_per_kg: row.average_cents_per_kg == null ? null : asInt(row.average_cents_per_kg),
  }))

  return (
    <article className="enter">
      <h1 className="font-serif text-[2rem] leading-[1.1] tracking-[-0.03em] text-balance text-ink">Filamento</h1>
      {notice ? (
        <p role="status" className="mt-4 max-w-xl rounded-[6px] bg-[#EDF3EC] px-3 py-2 text-sm text-[#346538]">
          {notice}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="mt-4 max-w-xl rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure">
          Não foi possível carregar o saldo. Recarregue a página.
        </p>
      ) : rows.length === 0 ? (
        <p className="mt-4 max-w-xl text-base leading-relaxed text-muted">
          Nenhum PLA branco ainda. Lance a primeira compra para calcular.
        </p>
      ) : (
        <div className="mt-8 overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="text-muted">
                <th scope="col" className="border-b border-line py-2 text-left font-normal">Tipo</th>
                <th scope="col" className="border-b border-line py-2 text-left font-normal">Cor</th>
                <th scope="col" className="border-b border-line py-2 text-right font-normal">Gramas</th>
                <th scope="col" className="border-b border-line py-2 text-right font-normal">Média por kg</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="border-b border-line py-2 text-ink">{row.type}</td>
                  <td className="border-b border-line py-2 text-ink">{row.color}</td>
                  <td className="border-b border-line py-2 text-right font-mono text-ink">{formatGrams(row.grams)}</td>
                  <td className="border-b border-line py-2 text-right font-mono text-ink">
                    {row.average_cents_per_kg == null ? (
                      <span className="font-sans text-muted">Sem média</span>
                    ) : (
                      formatCents(row.average_cents_per_kg)
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <FilamentForms today={todayInSaoPaulo()} />
    </article>
  )
}
