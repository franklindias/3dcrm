import Link from "next/link"
import { ArrowDownRight, ArrowUpRight, Minus } from "@phosphor-icons/react"
import { Card } from "@/components/card"
import { formatCents } from "@/lib/money"
import type { PanelSnapshot } from "@/app/(loja)/painel/read"

function TrendDelta({
  percent,
  compareLabel,
  invert = false,
}: {
  percent: number | null
  compareLabel: string
  invert?: boolean
}) {
  if (percent == null) {
    return (
      <p className="mt-2 inline-flex items-center gap-1 text-xs text-muted">
        <Minus size={14} weight="bold" aria-hidden="true" />
        <span className="font-mono tabular-nums">—</span>
        <span>{compareLabel}</span>
      </p>
    )
  }

  const isUp = percent > 0
  const isDown = percent < 0
  const isHealthy = invert ? isDown : isUp
  const isRisk = invert ? isUp : isDown
  const sign = isUp ? "+" : ""
  const toneClass = isRisk
    ? "text-failure dark:text-[#f28b82]"
    : isHealthy
      ? "text-primary"
      : "text-muted"

  return (
    <p className="mt-2 inline-flex flex-wrap items-center gap-1 text-xs">
      <span className={["inline-flex items-center gap-0.5 font-mono font-medium tabular-nums", toneClass].join(" ")}>
        {isUp ? (
          <ArrowUpRight size={14} weight="bold" aria-hidden="true" />
        ) : isDown ? (
          <ArrowDownRight size={14} weight="bold" aria-hidden="true" />
        ) : (
          <Minus size={14} weight="bold" aria-hidden="true" />
        )}
        {sign}
        {percent}%
      </span>
      <span className="text-muted">{compareLabel}</span>
    </p>
  )
}

export function FinancialHero({
  panel,
  compareLabel,
}: {
  panel: PanelSnapshot
  compareLabel: string
}) {
  const { figures, changes, commercial, expenseBreakdown } = panel
  const sold = figures.soldCents
  const profit = figures.grossProfitCents
  const cost = panel.productionCostCents
  const profitShare = sold > 0 ? Math.max(0, Math.min(100, Math.round((profit / sold) * 100))) : 0
  const costShare = sold > 0 ? Math.max(0, 100 - profitShare) : 0

  const marginDeltaPp =
    panel.grossMarginPercent != null && panel.previousGrossMarginPercent != null
      ? panel.grossMarginPercent - panel.previousGrossMarginPercent
      : null

  const productionExpenseShare =
    expenseBreakdown.totalCents > 0
      ? Math.round((expenseBreakdown.productionCents / expenseBreakdown.totalCents) * 100)
      : null

  const ordersCountLabel =
    commercial.orderCount === 0
      ? "Sem pedidos confirmados"
      : `${commercial.orderCount} ${commercial.orderCount === 1 ? "pedido" : "pedidos"}${
          commercial.averageTicketCents != null ? ` · ticket ${formatCents(commercial.averageTicketCents)}` : ""
        }`

  const receivedContext =
    panel.collectionRatePercent != null
      ? `${panel.collectionRatePercent}% do vendido já recebido`
      : panel.paymentMix.refundCents > 0
        ? `Inclui ${formatCents(panel.paymentMix.refundCents)} em devoluções`
        : "Pagamentos lançados no período"

  const receivableContext =
    panel.openReceivables.length === 0
      ? panel.priorOpenReceivableCount > 0
        ? `Quitado · ${panel.priorOpenReceivableCount} de períodos anteriores`
        : "Nenhum saldo pendente no período"
      : `${panel.openReceivables.length} ${panel.openReceivables.length === 1 ? "pedido" : "pedidos"} com saldo aberto`

  const spentContext =
    productionExpenseShare != null
      ? `${productionExpenseShare}% produção · ${100 - productionExpenseShare}% estrutura`
      : "Sem gastos lançados no período"

  return (
    <div className="grid grid-cols-1 gap-4 min-[1040px]:grid-cols-12">
      {/* Bloco âncora: Lucro bruto + composição de custo + caixa líquido */}
      <Card
        ariaLabelledby="painel-grossProfitCents"
        className="flex flex-col justify-between min-[1040px]:col-span-5"
      >
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="painel-grossProfitCents" className="text-sm font-medium text-muted">
              Lucro bruto
            </h2>
            {panel.grossMarginPercent != null ? (
              <span
                className={[
                  "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-xs font-medium tabular-nums",
                  panel.grossMarginPercent >= 45
                    ? "bg-[#EDF3EC] text-[#346538]"
                    : panel.grossMarginPercent >= 25
                      ? "bg-attention-bg text-attention"
                      : "bg-failure-bg text-failure",
                ].join(" ")}
              >
                {panel.grossMarginPercent}% de margem
                {marginDeltaPp != null && marginDeltaPp !== 0 ? (
                  <span>
                    ({marginDeltaPp > 0 ? `+${marginDeltaPp}` : marginDeltaPp} p.p.)
                  </span>
                ) : null}
              </span>
            ) : null}
          </div>

          <p
            className={[
              "mt-3 font-mono text-3xl font-medium tabular-nums leading-none min-[960px]:text-[2.125rem]",
              profit < 0 ? "text-failure dark:text-[#f28b82]" : "text-ink",
            ].join(" ")}
          >
            {formatCents(profit)}
          </p>

          <TrendDelta percent={changes.grossProfitCents} compareLabel={compareLabel} />

          {/* Ponte visual do vendido -> custo de produção + lucro bruto */}
          <div className="mt-5">
            <div className="flex items-baseline justify-between gap-2 text-xs text-muted">
              <span>Composição do vendido</span>
              <span className="font-mono tabular-nums text-ink">{formatCents(sold)}</span>
            </div>
            <div
              className="mt-2 flex h-2.5 w-full overflow-hidden rounded-full bg-canvas"
              role="img"
              aria-label={
                sold > 0
                  ? `Lucro bruto representa ${profitShare}% e custo de produção ${costShare}% do vendido`
                  : "Sem vendas para compor margem"
              }
            >
              {sold > 0 ? (
                <>
                  <div
                    className="h-full bg-primary"
                    style={{ width: `${profitShare}%` }}
                  />
                  <div
                    className="h-full bg-[#c9c5bc] dark:bg-[#4a4640]"
                    style={{ width: `${costShare}%` }}
                  />
                </>
              ) : null}
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 text-muted">
                <span aria-hidden="true" className="inline-block h-2 w-2 rounded-full bg-primary" />
                Lucro <strong className="font-mono font-medium tabular-nums text-ink">{profitShare}%</strong>
              </span>
              <span className="inline-flex items-center gap-1.5 text-muted">
                <span aria-hidden="true" className="inline-block h-2 w-2 rounded-full bg-[#c9c5bc] dark:bg-[#4a4640]" />
                Custo peças{" "}
                <strong className="font-mono font-medium tabular-nums text-ink">{formatCents(cost)}</strong>
              </span>
            </div>
          </div>
        </div>

        {/* Caixa líquido separado explicitamente da margem (ADR 0003) */}
        <div className="mt-5 border-t border-line pt-4">
          <div className="flex items-baseline justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-ink">Saldo de caixa do período</p>
              <p className="mt-0.5 text-xs text-muted">Recebido menos gastos totais</p>
            </div>
            <p
              className={[
                "shrink-0 font-mono text-lg font-medium tabular-nums",
                panel.netCashCents < 0
                  ? "text-failure dark:text-[#f28b82]"
                  : panel.netCashCents > 0
                    ? "text-primary"
                    : "text-ink",
              ].join(" ")}
            >
              {panel.netCashCents > 0 ? "+" : ""}
              {formatCents(panel.netCashCents)}
            </p>
          </div>
        </div>
      </Card>

      {/* Matriz 2x2 dos demais indicadores financeiros do PRD */}
      <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1040px]:col-span-7">
        <Card ariaLabelledby="painel-soldCents" className="flex flex-col justify-between">
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <h2 id="painel-soldCents" className="text-sm text-muted">
                Vendido
              </h2>
              <Link
                href="/pedidos"
                className="text-xs text-muted underline decoration-line underline-offset-4 hover:text-ink"
              >
                Pedidos
              </Link>
            </div>
            <p className="mt-2 font-mono text-2xl font-medium tabular-nums leading-none text-ink min-[960px]:text-[1.75rem]">
              {formatCents(figures.soldCents)}
            </p>
            <TrendDelta percent={changes.soldCents} compareLabel={compareLabel} />
          </div>
          <p className="mt-4 border-t border-line pt-3 text-xs tabular-nums text-muted">
            {ordersCountLabel}
          </p>
        </Card>

        <Card ariaLabelledby="painel-receivedCents" className="flex flex-col justify-between">
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <h2 id="painel-receivedCents" className="text-sm text-muted">
                Recebido
              </h2>
              {panel.collectionRatePercent != null ? (
                <span className="font-mono text-xs tabular-nums text-muted">
                  {panel.collectionRatePercent}%
                </span>
              ) : null}
            </div>
            <p className="mt-2 font-mono text-2xl font-medium tabular-nums leading-none text-ink min-[960px]:text-[1.75rem]">
              {formatCents(figures.receivedCents)}
            </p>
            <TrendDelta percent={changes.receivedCents} compareLabel={compareLabel} />
          </div>
          <p className="mt-4 border-t border-line pt-3 text-xs tabular-nums text-muted">
            {receivedContext}
          </p>
        </Card>

        <Card ariaLabelledby="painel-receivableCents" className="flex flex-col justify-between">
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <h2 id="painel-receivableCents" className="text-sm text-muted">
                A receber
              </h2>
              {figures.receivableCents > 0 ? (
                <span className="rounded-full bg-attention-bg px-2 py-0.5 text-[11px] font-medium text-attention">
                  Em aberto
                </span>
              ) : null}
            </div>
            <p className="mt-2 font-mono text-2xl font-medium tabular-nums leading-none text-ink min-[960px]:text-[1.75rem]">
              {formatCents(figures.receivableCents)}
            </p>
            <TrendDelta percent={changes.receivableCents} compareLabel={compareLabel} invert />
          </div>
          <p className="mt-4 border-t border-line pt-3 text-xs tabular-nums text-muted">
            {receivableContext}
          </p>
        </Card>

        <Card ariaLabelledby="painel-spentCents" className="flex flex-col justify-between">
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <h2 id="painel-spentCents" className="text-sm text-muted">
                Gastos
              </h2>
              <Link
                href={`/gastos?mes=${panel.month}`}
                className="text-xs text-muted underline decoration-line underline-offset-4 hover:text-ink"
              >
                Detalhar
              </Link>
            </div>
            <p className="mt-2 font-mono text-2xl font-medium tabular-nums leading-none text-ink min-[960px]:text-[1.75rem]">
              {formatCents(figures.spentCents)}
            </p>
            <TrendDelta percent={changes.spentCents} compareLabel={compareLabel} invert />
          </div>
          <p className="mt-4 border-t border-line pt-3 text-xs tabular-nums text-muted">
            {spentContext}
          </p>
        </Card>
      </div>
    </div>
  )
}
