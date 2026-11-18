import Link from "next/link"
import { createPortal } from "react-dom"
import { QuoteForm } from "@/app/(loja)/orcamentos/quote-form"
import { readQuote, type QuoteView } from "@/app/(loja)/orcamentos/read"
import { readOrderProducts } from "@/app/(loja)/pedidos/read"
import { Drawer, useDrawerFooterElement } from "@/components/drawer"
import { StatusChip, type StatusChipTone } from "@/components/status-chip"
import { centsToReaisInput, discountToInput, formatBasisPoints, formatCents } from "@/lib/money"
import { usePageBody } from "@/lib/page"

const notices: Record<string, string> = {
  salvo: "Orçamento salvo",
  aceito: "Orçamento aceito",
  recusado: "Orçamento recusado",
}

const statusLabel = {
  waiting: "Aguardando",
  accepted: "Aceito",
  rejected: "Recusado",
} as const

function quoteTone(status: keyof typeof statusLabel): StatusChipTone {
  return status === "waiting" ? "waiting" : status === "accepted" ? "success" : "canceled"
}

function DrawerFormSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-4">
      <p className="sr-only" role="status">
        Carregando…
      </p>
      <div className="skeleton h-11 w-full" />
      <div className="skeleton h-11 w-40" />
      <div className="skeleton h-28 w-full" />
    </div>
  )
}

function ListNotice({ text }: { text: string }) {
  return (
    <p role="status" className="mb-4 rounded-[6px] bg-[#EDF3EC] px-3 py-2 text-sm text-[#346538]">
      {text}
    </p>
  )
}

export function QuoteRecordDrawer({
  quoteId,
  closeHref,
  noticeId,
  orderHref,
}: {
  quoteId: string
  closeHref: string
  noticeId?: string
  orderHref?: (orderId: number) => string
}) {
  const notice = noticeId ? notices[noticeId] : undefined
  const body = usePageBody(
    () => renderQuote(quoteId, closeHref, orderHref),
    [quoteId, closeHref],
    <DrawerFormSkeleton />,
    ["aviso", "ok"],
  )
  return (
    <Drawer title={`Orçamento ${quoteId}`} closeHref={closeHref} wide>
      {notice ? <ListNotice text={notice} /> : null}
      {body}
    </Drawer>
  )
}

async function renderQuote(
  quoteId: string,
  closeHref: string,
  orderHref?: (orderId: number) => string,
) {
  const read = await readQuote(quoteId)
  if (read.error || !read.quote) {
    return (
      <p role="alert" className="text-sm text-failure">
        {read.error ?? "Esse orçamento não está na loja."}
      </p>
    )
  }
  const quote = read.quote
  if (quote.status !== "waiting") {
    return <ClosedQuote quote={quote} orderHref={orderHref} />
  }

  const products = await readOrderProducts()
  if (products.error) return <p role="alert" className="text-sm text-failure">{products.error}</p>
  return (
    <>
      <p className="mb-4 text-sm text-muted">
        {quote.customerName}. Enquanto aguarda, dá para editar, aceitar ou recusar.
      </p>
      <QuoteForm
        key={`${quote.id}:${quote.status}:${quote.totalCents}`}
        quoteId={quote.id}
        customers={[]}
        products={products.products}
        customer={{ id: quote.customerId, name: quote.customerName }}
        lines={quote.lines.map((line) => ({
          key: `linha-${line.id}`,
          productId: String(line.productId),
          quantity: String(line.quantity),
          price: centsToReaisInput(line.unitPriceCents),
        }))}
        discountKind={quote.discountKind}
        discountValue={discountToInput(quote.discountKind, quote.reaisCents, quote.basisPoints)}
        embedded
        dockActions
        returnTo={closeHref}
      />
    </>
  )
}

function ClosedQuote({
  quote,
  orderHref,
}: {
  quote: QuoteView
  orderHref?: (orderId: number) => string
}) {
  const footer = useDrawerFooterElement()
  const href =
    quote.orderId != null
      ? (orderHref?.(quote.orderId) ?? `/pedidos/${quote.orderId}`)
      : null
  const openOrder = href ? (
    <Link href={href} scroll={false} className="btn-primary inline-flex h-11 items-center px-4 text-sm">
      Abrir pedido
    </Link>
  ) : null
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-sm text-ink">{quote.customerName}</p>
        <StatusChip tone={quoteTone(quote.status)}>{statusLabel[quote.status]}</StatusChip>
      </div>
      <p className="text-sm text-muted">Este orçamento ficou como foi enviado.</p>
      <dl className="text-sm">
        {quote.lines.map((line) => (
          <div key={line.id} className="flex justify-between gap-4 border-b border-line py-3">
            <dt className="text-ink">
              {line.productName} ·{" "}
              <span className="font-mono tabular-nums text-muted">
                {line.quantity} × {formatCents(line.unitPriceCents)}
              </span>
            </dt>
            <dd className="shrink-0 font-mono tabular-nums text-ink">
              {formatCents(line.quantity * line.unitPriceCents)}
            </dd>
          </div>
        ))}
        <div className="flex justify-between gap-4 border-b border-line py-3">
          <dt className="text-muted">Soma</dt>
          <dd className="font-mono tabular-nums text-ink">{formatCents(quote.linesCents)}</dd>
        </div>
        <div className="flex justify-between gap-4 border-b border-line py-3">
          <dt className="text-muted">
            Desconto
            {quote.discountKind === "percent" && quote.basisPoints != null
              ? ` (${formatBasisPoints(quote.basisPoints)})`
              : ""}
          </dt>
          <dd className="font-mono tabular-nums text-ink">{formatCents(quote.discountCents)}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-4 py-4">
          <dt className="text-ink">Total</dt>
          <dd className="font-mono text-2xl tabular-nums text-ink">{formatCents(quote.totalCents)}</dd>
        </div>
      </dl>
      {openOrder && footer ? createPortal(openOrder, footer) : openOrder}
    </div>
  )
}
