"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { Card } from "@/components/card"
import { formatCents } from "@/lib/money"
import type { PanelCommercialSummary } from "@/supabase/functions/_shared/domain"

type SortKey = "profit" | "hourly" | "revenue" | "margin"

const sortOptions: { id: SortKey; label: string }[] = [
  { id: "profit", label: "Lucro" },
  { id: "hourly", label: "R$/hora" },
  { id: "revenue", label: "Vendido" },
  { id: "margin", label: "Margem" },
]

function formatDuration(totalMinutes: number): string {
  if (totalMinutes <= 0) return "0h"
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  if (hours === 0) return `${minutes} min`
  if (minutes === 0) return `${hours}h`
  return `${hours}h ${minutes}m`
}

export function ProductProfitability({
  commercial,
  className = "",
}: {
  commercial: PanelCommercialSummary
  className?: string
}) {
  const [sortBy, setSortBy] = useState<SortKey>("profit")
  const [expanded, setExpanded] = useState(false)
  const countFmt = useMemo(() => new Intl.NumberFormat("pt-BR"), [])

  const sorted = useMemo(() => {
    const items = [...commercial.products]
    items.sort((left, right) => {
      if (sortBy === "hourly") {
        return (right.profitPerHourCents ?? -Infinity) - (left.profitPerHourCents ?? -Infinity)
      }
      if (sortBy === "revenue") {
        return right.revenueCents - left.revenueCents
      }
      if (sortBy === "margin") {
        return (right.marginPercent ?? -Infinity) - (left.marginPercent ?? -Infinity)
      }
      return right.grossProfitCents - left.grossProfitCents
    })
    return items
  }, [commercial.products, sortBy])

  const visible = expanded ? sorted : sorted.slice(0, 6)

  return (
    <Card
      ariaLabelledby="painel-rentabilidade"
      className={["flex flex-col justify-between", className].filter(Boolean).join(" ")}
    >
      <div>
        <div className="flex flex-col gap-3 min-[720px]:flex-row min-[720px]:items-start min-[720px]:justify-between">
          <div>
            <h2 id="painel-rentabilidade" className="text-base font-medium text-ink">
              Rentabilidade por produto
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              Lucro bruto líquido de descontos e retorno por hora de impressora
            </p>
          </div>
          {sorted.length > 1 ? (
            <div
              role="group"
              aria-label="Ordenar produtos por"
              className="inline-flex shrink-0 flex-wrap gap-1 rounded-[10px] bg-canvas p-1"
            >
              {sortOptions.map((option) => {
                const active = option.id === sortBy
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSortBy(option.id)}
                    className={[
                      "inline-flex min-h-8 items-center rounded-[7px] px-2.5 text-xs transition-colors",
                      active
                        ? "bg-surface font-medium text-ink shadow-xs"
                        : "text-muted hover:text-ink",
                    ].join(" ")}
                  >
                    {option.label}
                  </button>
                )
              })}
            </div>
          ) : null}
        </div>

        {sorted.length === 0 ? (
          <p className="mt-5 text-sm text-muted">
            Nenhuma peça vendida neste período. Os produtos mais rentáveis e o retorno por hora de máquina aparecem aqui.
          </p>
        ) : (
          <>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[30rem] border-collapse text-left text-sm">
                <caption className="sr-only">Rentabilidade por produto no período</caption>
                <thead className="text-xs text-muted">
                  <tr>
                    <th scope="col" className="border-b border-line py-2 pe-3 font-normal">
                      Produto
                    </th>
                    <th scope="col" className="border-b border-line py-2 pe-3 text-right font-normal">
                      Un.
                    </th>
                    <th scope="col" className="border-b border-line py-2 pe-3 text-right font-normal">
                      Vendido
                    </th>
                    <th scope="col" className="border-b border-line py-2 pe-3 text-right font-normal">
                      Lucro
                    </th>
                    <th scope="col" className="border-b border-line py-2 pe-3 text-right font-normal">
                      Margem
                    </th>
                    <th scope="col" className="border-b border-line py-2 text-right font-normal">
                      Retorno/h
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((product) => {
                    const marginTone =
                      product.marginPercent == null
                        ? "text-muted"
                        : product.marginPercent >= 45
                          ? "text-primary"
                          : product.marginPercent >= 25
                            ? "text-attention dark:text-[#f0c05a]"
                            : "text-failure dark:text-[#f28b82]"
                    return (
                      <tr key={product.productId} className="hover:bg-canvas/60">
                        <td className="border-b border-line py-2.5 pe-3">
                          <Link
                            href={`/produtos/${product.productId}`}
                            className="font-medium text-ink underline decoration-line underline-offset-4"
                          >
                            {product.productName}
                          </Link>
                        </td>
                        <td className="border-b border-line py-2.5 pe-3 text-right font-mono text-xs tabular-nums text-muted">
                          {countFmt.format(product.units)}
                        </td>
                        <td className="border-b border-line py-2.5 pe-3 text-right font-mono text-xs tabular-nums text-ink">
                          {formatCents(product.revenueCents)}
                        </td>
                        <td
                          className={[
                            "border-b border-line py-2.5 pe-3 text-right font-mono text-xs font-medium tabular-nums",
                            product.grossProfitCents < 0 ? "text-failure dark:text-[#f28b82]" : "text-ink",
                          ].join(" ")}
                        >
                          {formatCents(product.grossProfitCents)}
                        </td>
                        <td
                          className={[
                            "border-b border-line py-2.5 pe-3 text-right font-mono text-xs font-medium tabular-nums",
                            marginTone,
                          ].join(" ")}
                        >
                          {product.marginPercent != null ? `${product.marginPercent}%` : "—"}
                        </td>
                        <td className="border-b border-line py-2.5 text-right font-mono text-xs tabular-nums text-ink">
                          {product.profitPerHourCents != null
                            ? `${formatCents(product.profitPerHourCents)}/h`
                            : "—"}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {sorted.length > 6 ? (
              <div className="mt-3">
                <button
                  type="button"
                  onClick={() => setExpanded((current) => !current)}
                  className="text-xs font-medium text-ink underline decoration-line underline-offset-4"
                >
                  {expanded ? "Mostrar menos" : `Mostrar todos os ${sorted.length} produtos`}
                </button>
              </div>
            ) : null}
          </>
        )}
      </div>

      {/* Rodapé com métricas comerciais e eficiência da máquina */}
      <dl className="mt-5 grid grid-cols-1 gap-3 border-t border-line pt-4 min-[560px]:grid-cols-3">
        <div>
          <dt className="text-xs text-muted">Ticket médio</dt>
          <dd className="mt-0.5 font-mono text-sm font-medium tabular-nums text-ink">
            {commercial.averageTicketCents != null ? formatCents(commercial.averageTicketCents) : "—"}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Descontos concedidos</dt>
          <dd className="mt-0.5 font-mono text-sm font-medium tabular-nums text-ink">
            {formatCents(commercial.totalDiscountCents)}{" "}
            {commercial.totalDiscountCents > 0 ? (
              <span className="text-xs font-normal text-muted">({commercial.discountRatePercent}%)</span>
            ) : null}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Tempo de máquina vendido</dt>
          <dd className="mt-0.5 font-mono text-sm font-medium tabular-nums text-ink">
            {formatDuration(commercial.totalPrintMinutes)}
            {commercial.overallProfitPerHourCents != null ? (
              <span className="text-xs font-normal text-muted">
                {" "}
                · {formatCents(commercial.overallProfitPerHourCents)}/h
              </span>
            ) : null}
          </dd>
        </div>
      </dl>
    </Card>
  )
}
