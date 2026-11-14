import type { Metadata } from "next"
import { AdjustForm, MinimumForm, PurchaseForm } from "@/app/(loja)/estoque/insumo/insumo-forms"
import { formatCents } from "@/lib/money"
import { createClient } from "@/lib/supabase/server"
import { listSkus, type Sku } from "@/supabase/functions/_shared/domain"

export const metadata: Metadata = {
  title: "Insumo",
}

type SkuRow = {
  id: number
  name: string
  quantity: number
  unit_cost_cents: number | string
  minimum: number | null
}

function todayInSaoPaulo(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date())
}

export default async function Page() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("skus")
    .select("id, name, quantity, unit_cost_cents, minimum")
    .order("name", { ascending: true })

  const rows = ((data ?? []) as SkuRow[]).map((row) => {
    const sku: Sku = {
      name: row.name,
      quantity: Number(row.quantity),
      unitCostCents: Number(row.unit_cost_cents),
      minimum: row.minimum === null ? null : Number(row.minimum),
    }
    return { id: row.id, ...listSkus([sku])[0] }
  })

  return (
    <article className="enter">
      <h1 className="font-serif text-[2rem] leading-[1.1] tracking-[-0.03em] text-ink">Insumo</h1>
      {error ? (
        <p className="mt-4 text-sm text-muted" role="alert">
          Não foi possível ler o insumo. Atualize a página.
        </p>
      ) : rows.length === 0 ? (
        <p className="mt-4 max-w-xl text-base leading-relaxed text-muted">
          Nenhum insumo ainda. Lance a primeira compra para ter saldo e custo.
        </p>
      ) : (
        <table className="mt-8 w-full border-collapse text-sm">
          <caption className="sr-only">Insumos</caption>
          <thead>
            <tr className="text-left text-muted">
              <th scope="col" className="pb-2 font-normal">
                Insumo
              </th>
              <th scope="col" className="pb-2 text-right font-normal">
                Quantidade
              </th>
              <th scope="col" className="pb-2 text-right font-normal">
                Custo unitário
              </th>
              <th scope="col" className="pb-2 text-right font-normal">
                Mínimo
              </th>
              <th scope="col" className="pb-2 font-normal">
                Situação
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-t border-line">
                <th scope="row" className="py-3 text-left font-normal text-ink">
                  {row.name}
                </th>
                <td className="py-3 text-right font-mono text-ink">{row.quantity}</td>
                <td className="py-3 text-right font-mono text-ink">{formatCents(row.unitCostCents)}</td>
                <td className="py-3 text-right font-mono text-ink">{row.minimum === null ? "—" : row.minimum}</td>
                <td className="py-3">
                  {row.belowMinimum ? (
                    <span className="inline-flex rounded-[4px] bg-attention-bg px-2 py-0.5 text-xs text-attention">
                      Abaixo do mínimo
                    </span>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <PurchaseForm today={todayInSaoPaulo()} />
      <AdjustForm skus={rows.map((row) => ({ id: row.id, name: row.name }))} />
      <MinimumForm skus={rows.map((row) => ({ id: row.id, name: row.name }))} />
    </article>
  )
}
