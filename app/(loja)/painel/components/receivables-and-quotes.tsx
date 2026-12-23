import Link from "next/link"
import { Card } from "@/components/card"
import { formatCents } from "@/lib/money"
import type { PanelReceivableOrder } from "@/app/(loja)/painel/read"
import type { PanelQuoteSummary } from "@/supabase/functions/_shared/domain"

export function ReceivablesAndQuotes({
  openReceivables,
  priorOpenReceivableCents,
  priorOpenReceivableCount,
  quotes,
  className = "",
}: {
  openReceivables: readonly PanelReceivableOrder[]
  priorOpenReceivableCents: number
  priorOpenReceivableCount: number
  quotes: PanelQuoteSummary
  className?: string
}) {
  return (
    <Card
      ariaLabelledby="painel-recebiveis"
      className={["flex flex-col justify-between", className].filter(Boolean).join(" ")}
    >
      {/* Carteira a receber */}
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <div>
            <h2 id="painel-recebiveis" className="text-base font-medium text-ink">
              Carteira a receber
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              Pedidos do período com saldo em aberto
            </p>
          </div>
          <Link
            href="/pedidos"
            className="shrink-0 text-xs text-ink underline decoration-line underline-offset-4"
          >
            Ver pedidos
          </Link>
        </div>

        {openReceivables.length === 0 ? (
          <p className="mt-4 text-sm text-muted">
            Todos os pedidos confirmados neste período estão quitados.
          </p>
        ) : (
          <ul className="mt-4 flex flex-col divide-y divide-line">
            {openReceivables.slice(0, 5).map((order) => {
              const paidPercent =
                order.totalCents > 0
                  ? Math.max(0, Math.min(100, Math.round((order.paidCents / order.totalCents) * 100)))
                  : 0
              return (
                <li key={order.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Link
                          href={`/pedidos/${order.id}`}
                          className="truncate text-sm font-medium text-ink underline decoration-line underline-offset-4"
                        >
                          #{order.id} {order.customerName}
                        </Link>
                        {order.unpaidInProduction ? (
                          <span className="rounded-full bg-failure-bg px-2 py-0.5 text-[11px] font-medium text-failure">
                            Sem pagamento na fila
                          </span>
                        ) : order.overdue ? (
                          <span className="rounded-full bg-attention-bg px-2 py-0.5 text-[11px] font-medium text-attention">
                            Prazo vencido
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 font-mono text-xs tabular-nums text-muted">
                        Pago {formatCents(order.paidCents)} de {formatCents(order.totalCents)} ({paidPercent}%)
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-mono text-sm font-medium tabular-nums text-ink">
                        {formatCents(order.balanceCents)}
                      </p>
                      <p className="text-[11px] text-muted">faltam</p>
                    </div>
                  </div>
                  <div
                    className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-canvas"
                    role="progressbar"
                    aria-label={`Pagamento do pedido ${order.id}`}
                    aria-valuenow={paidPercent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <div
                      className={[
                        "h-full rounded-full",
                        order.unpaidInProduction ? "bg-[#9f2f2d]" : "bg-primary",
                      ].join(" ")}
                      style={{ width: `${paidPercent}%` }}
                    />
                  </div>
                </li>
              )
            })}
          </ul>
        )}

        {openReceivables.length > 5 ? (
          <p className="mt-3 text-xs text-muted">
            Mais {openReceivables.length - 5}{" "}
            {openReceivables.length - 5 === 1 ? "pedido em aberto" : "pedidos em aberto"} neste período.
          </p>
        ) : null}

        {priorOpenReceivableCents > 0 ? (
          <div className="mt-3 rounded-[8px] border border-line bg-canvas px-3 py-2 text-xs text-muted">
            Há ainda{" "}
            <strong className="font-mono font-medium tabular-nums text-ink">
              {formatCents(priorOpenReceivableCents)}
            </strong>{" "}
            em aberto de {priorOpenReceivableCount}{" "}
            {priorOpenReceivableCount === 1 ? "pedido anterior" : "pedidos anteriores"}.{" "}
            <Link href="/pedidos" className="text-ink underline decoration-line underline-offset-4">
              Conferir
            </Link>
          </div>
        ) : null}
      </div>

      {/* Pipeline de orçamentos */}
      <div className="mt-6 border-t border-line pt-4">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="text-sm font-medium text-ink">Orçamentos</h3>
          <Link
            href="/orcamentos"
            className="text-xs text-ink underline decoration-line underline-offset-4"
          >
            Ver orçamentos
          </Link>
        </div>

        <dl className="mt-3 grid grid-cols-2 gap-3 rounded-[10px] bg-canvas p-3">
          <div>
            <dt className="text-xs text-muted">Aguardando resposta</dt>
            <dd className="mt-1 font-mono text-base font-medium tabular-nums text-ink">
              {formatCents(quotes.waitingCents)}
            </dd>
            <p className="mt-0.5 text-xs text-muted">
              {quotes.waitingCount} {quotes.waitingCount === 1 ? "proposta" : "propostas"}
            </p>
          </div>
          <div className="border-l border-line pl-3">
            <dt className="text-xs text-muted">Conversão no período</dt>
            <dd className="mt-1 font-mono text-base font-medium tabular-nums text-ink">
              {quotes.conversionPercent != null ? `${quotes.conversionPercent}%` : "—"}
            </dd>
            <p className="mt-0.5 text-xs text-muted">
              {quotes.acceptedInPeriodCount + quotes.rejectedInPeriodCount > 0
                ? `${quotes.acceptedInPeriodCount} aceitos · ${quotes.rejectedInPeriodCount} recusados`
                : "Sem decisões no período"}
            </p>
          </div>
        </dl>
      </div>
    </Card>
  )
}
