import Link from "next/link"
import { Card } from "@/components/card"
import { formatCents } from "@/lib/money"
import type { PanelExpenseBreakdown, PanelPaymentMix, PaymentMethod } from "@/supabase/functions/_shared/domain"

const categoryLabel: Record<string, string> = {
  filament: "Filamento",
  supply: "Insumo",
  rent: "Aluguel",
  electricity: "Luz da loja",
  internet: "Internet",
  maintenance: "Manutenção",
  marketing: "Marketing",
}

const methodLabel: Record<PaymentMethod, string> = {
  pix: "Pix",
  card: "Cartão",
  cash: "Dinheiro",
}

const methodColor: Record<PaymentMethod, string> = {
  pix: "bg-primary",
  card: "bg-[#1f6c9f]",
  cash: "bg-[#956400]",
}

export function BreakdownPanel({
  month,
  expenses,
  payments,
  className = "",
}: {
  month: string
  expenses: PanelExpenseBreakdown
  payments: PanelPaymentMix
  className?: string
}) {
  const maxCategoryCents = expenses.categories[0]?.amountCents ?? 0

  return (
    <Card
      ariaLabelledby="painel-composicao"
      className={["flex flex-col justify-between", className].filter(Boolean).join(" ")}
    >
      {/* Composição de gastos */}
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <div>
            <h2 id="painel-composicao" className="text-base font-medium text-ink">
              Onde vai o dinheiro
            </h2>
            <p className="mt-0.5 text-xs text-muted">Gastos por categoria no período</p>
          </div>
          <Link
            href={`/gastos?mes=${month}`}
            className="shrink-0 text-xs text-ink underline decoration-line underline-offset-4"
          >
            Ver gastos
          </Link>
        </div>

        {expenses.totalCents === 0 ? (
          <p className="mt-4 text-sm text-muted">
            Nenhum gasto lançado neste período. Compras de filamento, insumo e custos fixos aparecem aqui.
          </p>
        ) : (
          <>
            <div className="mt-3 grid grid-cols-2 gap-2 rounded-[10px] bg-canvas p-2.5 text-xs">
              <div>
                <span className="text-muted">Produção</span>
                <p className="mt-0.5 font-mono font-medium tabular-nums text-ink">
                  {formatCents(expenses.productionCents)}
                </p>
              </div>
              <div className="border-l border-line pl-2.5">
                <span className="text-muted">Estrutura</span>
                <p className="mt-0.5 font-mono font-medium tabular-nums text-ink">
                  {formatCents(expenses.structureCents)}
                </p>
              </div>
            </div>

            <ul className="mt-4 flex flex-col gap-3">
              {expenses.categories.slice(0, 6).map((item) => {
                const barWidth = maxCategoryCents > 0 ? Math.max(4, Math.round((item.amountCents / maxCategoryCents) * 100)) : 0
                return (
                  <li key={item.category}>
                    <Link
                      href={`/gastos?categoria=${item.category}&mes=${month}`}
                      className="group block rounded-[6px] focus-visible:outline-offset-4"
                    >
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="truncate font-medium text-ink group-hover:underline group-hover:decoration-line group-hover:underline-offset-4">
                          {categoryLabel[item.category] ?? item.category}
                        </span>
                        <span className="shrink-0 font-mono tabular-nums text-ink">
                          {formatCents(item.amountCents)}{" "}
                          <span className="text-muted">({item.sharePercent}%)</span>
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-canvas">
                        <div
                          className={[
                            "h-full rounded-full",
                            item.group === "production" ? "bg-primary" : "bg-[#b9504e]",
                          ].join(" ")}
                          style={{ width: `${barWidth}%` }}
                        />
                      </div>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </div>

      {/* Mix de meios de pagamento */}
      <div className="mt-6 border-t border-line pt-4">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-sm font-medium text-ink">Entradas por meio</h3>
          <span className="font-mono text-xs tabular-nums text-muted">
            {formatCents(payments.netReceivedCents)}
          </span>
        </div>

        {payments.grossInflowCents === 0 && payments.refundCents === 0 ? (
          <p className="mt-2.5 text-xs text-muted">Nenhum pagamento registrado neste período.</p>
        ) : (
          <>
            {payments.grossInflowCents > 0 ? (
              <div
                className="mt-3 flex h-2.5 w-full overflow-hidden rounded-full bg-canvas"
                role="img"
                aria-label={payments.byMethod
                  .filter((item) => item.grossCents > 0)
                  .map((item) => `${methodLabel[item.method]} ${item.sharePercent}%`)
                  .join(", ")}
              >
                {payments.byMethod
                  .filter((item) => item.grossCents > 0)
                  .map((item) => (
                    <div
                      key={item.method}
                      className={["h-full", methodColor[item.method]].join(" ")}
                      style={{ width: `${item.sharePercent}%` }}
                    />
                  ))}
              </div>
            ) : null}

            <ul className="mt-3 flex flex-col gap-1.5 text-xs">
              {payments.byMethod.map((item) => (
                <li key={item.method} className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-muted">
                    <span
                      aria-hidden="true"
                      className={["inline-block h-2 w-2 rounded-full", methodColor[item.method]].join(" ")}
                    />
                    {methodLabel[item.method]}
                  </span>
                  <span className="font-mono tabular-nums text-ink">
                    {formatCents(item.grossCents)}{" "}
                    <span className="text-muted">({item.sharePercent}%)</span>
                  </span>
                </li>
              ))}
            </ul>

            {payments.refundCents > 0 ? (
              <p className="mt-2.5 flex items-center justify-between border-t border-line pt-2 text-xs text-failure dark:text-[#f28b82]">
                <span>Devoluções no período</span>
                <span className="font-mono font-medium tabular-nums">
                  -{formatCents(payments.refundCents)}
                </span>
              </p>
            ) : null}
          </>
        )}
      </div>
    </Card>
  )
}
