import Link from "next/link"
import { Card } from "@/components/card"
import { StatusChip, type StatusChipTone } from "@/components/status-chip"
import type { AttentionItem } from "@/lib/attention-read"
import { formatCents } from "@/lib/money"
import type { PanelBirthdayItem, PanelQueueItem, PanelRecentOrder } from "@/app/(loja)/painel/read"
import type { PanelRecentOrderChipKind } from "@/supabase/functions/_shared/domain"

const queueTone = {
  waiting: "waiting",
  printing: "printing",
  handling: "waiting",
  ready: "ready",
} as const satisfies Record<"waiting" | "printing" | "handling" | "ready", StatusChipTone>

const queueLabel = {
  waiting: "Aguardando",
  printing: "Produzindo",
  handling: "Manipulação",
  ready: "Pronto",
} as const

function chipTone(kind: PanelRecentOrderChipKind): StatusChipTone {
  if (kind === "awaiting_payment") return "attention"
  if (kind === "in_production") return "printing"
  if (kind === "ready") return "ready"
  if (kind === "delivered") return "success"
  if (kind === "draft") return "draft"
  return "waiting"
}

function attentionDot(key: string): string {
  if (key.startsWith("pedido-") || key.startsWith("filamento-")) {
    return "bg-[#9f2f2d] dark:bg-[#f28b82]"
  }
  return "bg-[#956400] dark:bg-[#f0c05a]"
}

export function OperationsStrip({
  recentOrders,
  queue,
  queueError,
  attention,
  birthdays,
}: {
  recentOrders: readonly PanelRecentOrder[]
  queue: readonly PanelQueueItem[]
  queueError: string | null
  attention: readonly AttentionItem[]
  birthdays: readonly PanelBirthdayItem[]
}) {
  const count = new Intl.NumberFormat("pt-BR")

  return (
    <section aria-label="Pulso operacional" className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-2 pt-1">
        <h2 className="text-sm font-medium text-muted">Operação do dia</h2>
      </div>

      <div className="grid grid-cols-1 gap-4 min-[840px]:grid-cols-2 min-[1220px]:grid-cols-12">
        {/* Pedidos recentes */}
        <Card ariaLabelledby="painel-pedidos" className="min-[1220px]:col-span-5">
          <div className="flex items-baseline justify-between gap-4">
            <h3 id="painel-pedidos" className="text-base font-medium text-ink">
              Pedidos recentes
            </h3>
            <Link href="/pedidos" className="text-xs text-ink underline decoration-line underline-offset-4">
              Ver todos
            </Link>
          </div>
          {recentOrders.length === 0 ? (
            <p className="mt-4 text-sm text-muted">Nenhum pedido ainda. Registre a primeira venda.</p>
          ) : (
            <ul className="mt-4 flex flex-col divide-y divide-line">
              {recentOrders.map((order) => (
                <li key={order.id} className="flex items-center justify-between gap-3 py-2.5 text-sm first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2">
                      <Link
                        href={`/pedidos/${order.id}`}
                        className="truncate font-medium text-ink underline decoration-line underline-offset-4"
                      >
                        #{order.id} {order.customerName}
                      </Link>
                    </div>
                    <p className="mt-0.5 text-xs text-muted">
                      {order.confirmedLabel} ·{" "}
                      <span className="font-mono tabular-nums text-ink">{formatCents(order.totalCents)}</span>
                    </p>
                  </div>
                  <div className="shrink-0">
                    <StatusChip tone={chipTone(order.chip.kind)}>{order.chip.label}</StatusChip>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* Fila de produção */}
        <Card ariaLabelledby="painel-fila" className="min-[1220px]:col-span-4">
          <div className="flex items-baseline justify-between gap-4">
            <div className="flex items-baseline gap-2">
              <h3 id="painel-fila" className="text-base font-medium text-ink">
                Fila de produção
              </h3>
              {queue.length > 0 ? (
                <span className="rounded-full bg-canvas px-2 py-0.5 font-mono text-xs tabular-nums text-muted">
                  {queue.length}
                </span>
              ) : null}
            </div>
            <Link href="/producao" className="text-xs text-ink underline decoration-line underline-offset-4">
              Ver fila
            </Link>
          </div>
          {queueError ? (
            <p role="alert" className="mt-4 text-sm text-failure dark:text-[#f28b82]">
              {queueError}
            </p>
          ) : queue.length === 0 ? (
            <p className="mt-4 text-sm text-muted">Nenhuma linha na fila. Envie uma linha para imprimir.</p>
          ) : (
            <ul className="mt-4 flex flex-col divide-y divide-line">
              {queue.map((line) => (
                <li key={line.key} className="flex items-center justify-between gap-3 py-2.5 text-sm first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <Link
                      href={line.href}
                      className="block truncate font-medium text-ink underline decoration-line underline-offset-4"
                    >
                      {line.title}
                    </Link>
                    <p className="mt-0.5 font-mono text-xs tabular-nums text-muted">
                      {count.format(line.quantity)} un.
                    </p>
                  </div>
                  <div className="shrink-0">
                    <StatusChip tone={queueTone[line.status]}>{queueLabel[line.status]}</StatusChip>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* Atenção e Aniversariantes */}
        <div className="flex flex-col gap-4 min-[840px]:col-span-2 min-[1220px]:col-span-3">
          <Card ariaLabelledby="painel-atencao" className="flex-1">
            <div className="flex items-baseline justify-between gap-2">
              <h3 id="painel-atencao" className="text-base font-medium text-ink">
                Atenção
              </h3>
              {attention.length > 0 ? (
                <span className="rounded-full bg-attention-bg px-2 py-0.5 font-mono text-xs font-medium tabular-nums text-attention">
                  {attention.length}
                </span>
              ) : null}
            </div>
            {attention.length === 0 ? (
              <p className="mt-3 text-sm text-muted">Nada pendente agora.</p>
            ) : (
              <ul className="mt-3 flex flex-col divide-y divide-line">
                {attention.slice(0, 6).map((item) => (
                  <li key={item.key} className="flex items-start gap-2 py-2.5 text-xs first:pt-0 last:pb-0">
                    <span
                      aria-hidden="true"
                      className={["mt-1.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full", attentionDot(item.key)].join(" ")}
                    />
                    <Link
                      href={item.href}
                      className="leading-snug text-ink underline decoration-line underline-offset-4"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {attention.length > 6 ? (
              <p className="mt-2.5 text-xs text-muted">
                Mais {attention.length - 6} {attention.length - 6 === 1 ? "aviso" : "avisos"} no sino do topo.
              </p>
            ) : null}
          </Card>

          <Card ariaLabelledby="painel-aniversarios">
            <div className="flex items-baseline justify-between gap-2">
              <h3 id="painel-aniversarios" className="text-base font-medium text-ink">
                Aniversariantes
              </h3>
              <Link
                href="/clientes?aniversario=1"
                className="text-xs text-ink underline decoration-line underline-offset-4"
              >
                Ver todos
              </Link>
            </div>
            {birthdays.length === 0 ? (
              <p className="mt-3 text-xs text-muted">Nenhum aniversário nos próximos 7 dias.</p>
            ) : (
              <ul className="mt-3 flex flex-col divide-y divide-line">
                {birthdays.map((person) => (
                  <li key={person.id} className="py-2 text-xs first:pt-0 last:pb-0">
                    <Link
                      href={`/clientes/${person.id}`}
                      className="flex items-baseline justify-between gap-2 text-ink hover:underline hover:decoration-line hover:underline-offset-4"
                    >
                      <span className="truncate font-medium">{person.name}</span>
                      <span className="shrink-0 font-mono tabular-nums text-muted">
                        {String(person.day).padStart(2, "0")}/{String(person.month).padStart(2, "0")}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </section>
  )
}
