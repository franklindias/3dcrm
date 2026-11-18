import Link from "next/link"
import { readFlow, type FlowOrder, type FlowPiece, type FlowQuote } from "@/app/(loja)/fluxo/read"
import { Card } from "@/components/card"
import { formatCents } from "@/lib/money"
import { usePageBody } from "@/lib/page"
import { sections } from "@/lib/sections"
import { printUrgency, urgencyRankOf, type PrintUrgency } from "@/app/(loja)/producao/priority"
import { orderFlowColumn, type FlowColumn } from "@/supabase/functions/_shared/domain"

const section = sections.find((item) => item.href === "/fluxo") ?? sections[1]

const columns: { id: FlowColumn; label: string; empty: string }[] = [
  { id: "quote", label: "Orçamento", empty: "Nenhum orçamento em aberto." },
  { id: "waiting_print", label: "Aguardando impressão", empty: "Nenhum pedido esperando impressão." },
  { id: "printing", label: "Imprimindo", empty: "Nenhuma impressão em curso." },
  {
    id: "handling",
    label: "Manipulação",
    empty: "A peça sai da impressora e fica pronta. Não há etapa de manipulação gravada.",
  },
  { id: "ready", label: "Pronto", empty: "Nenhum pedido pronto para entregar." },
  { id: "delivered", label: "Entregue", empty: "Nenhum pedido entregue." },
]

type PaymentMark = "paid" | "partial" | "unpaid"

type FlowCard = {
  id: number
  column: Exclude<FlowColumn, "handling">
  kind: "quote" | "order"
  customerName: string
  pieces: string
  totalCents: number
  payment: PaymentMark | null
  promisedOn: string | null
  urgency: PrintUrgency
  href: string
}

function pieceLabel(pieces: FlowPiece[]): string {
  const visible = pieces.filter((piece) => piece.quantity > 0)
  if (visible.length === 0) return "Sem peças"
  const first = `${visible[0].quantity}× ${visible[0].name}`
  if (visible.length === 1) return first
  const rest = visible.length - 1
  return `${first} e mais ${rest}`
}

function formatDay(value: string | null): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? "")
  if (!match) return ""
  return `${match[3]}/${match[2]}`
}

function paymentOf(totalCents: number, paidCents: number): PaymentMark {
  if (paidCents <= 0) return "unpaid"
  if (paidCents >= totalCents) return "paid"
  return "partial"
}

function quoteCard(quote: FlowQuote): FlowCard {
  return {
    id: quote.id,
    column: "quote",
    kind: "quote",
    customerName: quote.customerName,
    pieces: pieceLabel(quote.pieces),
    totalCents: quote.totalCents,
    payment: null,
    promisedOn: null,
    urgency: "open",
    href: `/orcamentos/${quote.id}`,
  }
}

function orderCard(order: FlowOrder): FlowCard | null {
  const column = orderFlowColumn({
    status: order.status,
    lines: order.lines,
  })
  if (!column) return null
  return {
    id: order.id,
    column,
    kind: "order",
    customerName: order.customerName,
    pieces: pieceLabel(order.lines.filter((line) => !line.canceled)),
    totalCents: order.totalCents,
    payment: paymentOf(order.totalCents, order.paidCents),
    promisedOn: order.promisedOn,
    urgency: order.status === "delivered" ? "clear" : printUrgency(order.promisedOn),
    href: `/pedidos/${order.id}`,
  }
}

function sortCards(column: FlowColumn, cards: FlowCard[]): FlowCard[] {
  if (column === "delivered" || column === "quote") {
    return cards.toSorted((left, right) => right.id - left.id)
  }
  return cards.toSorted(
    (left, right) => urgencyRankOf(left.urgency) - urgencyRankOf(right.urgency) || right.id - left.id,
  )
}

function BoardSkeleton() {
  return (
    <div aria-busy="true" className="flex min-h-0 flex-1 gap-3 overflow-hidden">
      <p className="sr-only" role="status">
        Carregando…
      </p>
      {columns.map((column) => (
        <section key={column.id} className="flex h-full w-72 shrink-0 flex-col rounded-[16px] border border-line bg-canvas">
          <header className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
            <h2 className="text-sm font-medium text-ink">{column.label}</h2>
          </header>
          <div className="flex flex-col gap-3 p-3">
            <div className="skeleton h-20 w-full" />
            <div className="skeleton h-20 w-full" />
          </div>
        </section>
      ))}
    </div>
  )
}

function DeliveryDate({ card }: { card: FlowCard }) {
  if (card.column === "quote") return null
  const date = formatDay(card.promisedOn)
  if (card.column === "delivered") {
    if (!date) return null
    return <span className="mt-0.5 block text-[12px] leading-4 text-muted">Entrega {date}</span>
  }
  if (card.urgency === "late") {
    return (
      <span className="mt-0.5 inline-flex rounded-[6px] bg-failure-bg px-1.5 py-0.5 text-[12px] font-medium text-failure">
        Atrasado{date ? ` ${date}` : ""}
      </span>
    )
  }
  if (card.urgency === "risk") {
    return (
      <span className="mt-0.5 inline-flex rounded-[6px] bg-attention-bg px-1.5 py-0.5 text-[12px] font-medium text-attention">
        Em risco{date ? ` ${date}` : ""}
      </span>
    )
  }
  if (card.urgency === "open") {
    return <span className="mt-0.5 block text-[12px] leading-4 text-muted">Sem prazo</span>
  }
  if (!date) return null
  return <span className="mt-0.5 block text-[12px] leading-4 text-muted">{date}</span>
}

function PaymentLabel({ payment }: { payment: PaymentMark }) {
  if (payment === "paid") {
    return (
      <span className="mt-0.5 inline-flex rounded-[6px] bg-[#EDF3EC] px-1.5 py-0.5 text-[11px] font-medium text-[#346538]">
        Pago
      </span>
    )
  }
  if (payment === "partial") {
    return (
      <span className="mt-0.5 inline-flex rounded-[6px] bg-attention-bg px-1.5 py-0.5 text-[11px] font-medium text-attention">
        Parcial
      </span>
    )
  }
  return (
    <span className="mt-0.5 inline-flex rounded-[6px] bg-failure-bg px-1.5 py-0.5 text-[11px] font-medium text-failure">
      Não pago
    </span>
  )
}

function FlowBoard({ cards }: { cards: FlowCard[] }) {
  return (
    <div className="flex min-h-0 flex-1 gap-3 overflow-x-auto" aria-label="Etapas do pedido">
      {columns.map((column) => {
        const items = sortCards(column.id, cards.filter((card) => card.column === column.id))
        return (
          <section
            key={column.id}
            aria-labelledby={`fluxo-${column.id}`}
            className="flex h-full w-72 shrink-0 flex-col overflow-hidden rounded-[16px] border border-line bg-canvas"
          >
            <header className="flex shrink-0 items-center justify-between gap-2 border-b border-line px-3 py-2">
              <h2 id={`fluxo-${column.id}`} className="text-sm font-medium text-ink">
                {column.label}
              </h2>
              <p className="font-mono text-[13px] text-muted">{items.length}</p>
            </header>
            {items.length === 0 ? (
              <p className="px-3 py-4 text-[13px] leading-relaxed text-muted">{column.empty}</p>
            ) : (
              <ul className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 [&>li]:shrink-0">
                {items.map((card) => {
                  const label = card.kind === "quote" ? `Orçamento ${card.id}` : `Pedido ${card.id}`
                  const showUrgency =
                    card.column !== "delivered" && (card.urgency === "late" || card.urgency === "risk")
                  return (
                    <li key={`${card.column}-${card.id}`}>
                      <Link
                        href={card.href}
                        aria-label={`${label}, ${card.customerName}`}
                        className="job-ticket block px-3 py-3"
                        data-urgency={showUrgency ? card.urgency : undefined}
                      >
                        <span className="flex items-start justify-between gap-3">
                          <span className="min-w-0 flex-1">
                            <span
                              className="block truncate text-sm font-medium leading-5 text-ink"
                              title={card.customerName}
                            >
                              {card.customerName}
                            </span>
                            <DeliveryDate card={card} />
                          </span>
                          <span className="flex shrink-0 flex-col items-end">
                            <span className="font-mono text-[13px] leading-5 text-ink">
                              {formatCents(card.totalCents)}
                            </span>
                            {card.payment ? <PaymentLabel payment={card.payment} /> : null}
                          </span>
                        </span>
                        <span className="mt-2 block truncate text-[13px] leading-5 text-ink" title={card.pieces}>
                          {card.pieces}
                        </span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        )
      })}
    </div>
  )
}

export default function Page() {
  const body = usePageBody(() => renderBoard(), [], <BoardSkeleton />)
  return (
    <article className="enter flex min-h-0 flex-1 flex-col">
      <h1 className="mb-3 shrink-0 text-xl font-medium text-ink">{section.label}</h1>
      {body}
    </article>
  )
}

async function renderBoard() {
  const flow = await readFlow()
  if (flow.error) {
    return (
      <Card>
        <p role="alert" className="text-sm text-failure">
          {flow.error}
        </p>
      </Card>
    )
  }
  const cards = [
    ...flow.quotes.map(quoteCard),
    ...flow.orders.flatMap((order) => {
      const card = orderCard(order)
      return card ? [card] : []
    }),
  ]
  return <FlowBoard cards={cards} />
}
