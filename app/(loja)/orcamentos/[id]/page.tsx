import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { QuoteForm } from "@/app/(loja)/orcamentos/quote-form"
import { readQuote } from "@/app/(loja)/orcamentos/read"
import { readOrderProducts } from "@/app/(loja)/pedidos/read"
import { centsToReaisInput, discountToInput, formatBasisPoints, formatCents } from "@/lib/money"

type PageProps = {
  params: Promise<{ id: string }>
  searchParams: Promise<{ aviso?: string }>
}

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

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params
  const read = await readQuote(id)
  return { title: read.quote ? `Orçamento de ${read.quote.customerName}` : "Orçamento" }
}

export const dynamic = "force-dynamic"

export default async function Page({ params, searchParams }: PageProps) {
  const { id } = await params
  const { aviso } = await searchParams
  const [read, products] = await Promise.all([readQuote(id), readOrderProducts()])
  if (read.error || products.error) {
    return (
      <article className="enter max-w-[720px]">
        <h1 className="font-serif text-[2rem] leading-[1.1] tracking-[-0.03em] text-ink">Orçamento</h1>
        <p role="alert" className="mt-4 rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure">
          {read.error ?? products.error}
        </p>
      </article>
    )
  }
  if (!read.quote) notFound()

  const quote = read.quote
  const notice = aviso ? notices[aviso] : undefined
  const closed = quote.status !== "waiting"

  return (
    <article className="enter">
      <Link href="/orcamentos" className="text-sm text-ink underline decoration-line underline-offset-4">
        Voltar aos orçamentos
      </Link>
      <h1 className="mt-4 font-serif text-[2rem] leading-[1.1] tracking-[-0.03em] text-balance text-ink">
        Orçamento de {quote.customerName}
      </h1>
      <p className="mt-3 text-sm text-muted">{statusLabel[quote.status]}</p>
      {notice ? (
        <p role="status" className="mt-4 max-w-xl rounded-[6px] bg-[#EDF3EC] px-3 py-2 text-sm text-[#346538]">
          {notice}
        </p>
      ) : null}
      {closed ? (
        <div className="mt-8 max-w-[720px]">
          <p className="text-sm text-ink">Este orçamento ficou como foi enviado.</p>
          {quote.orderId ? (
            <p className="mt-4">
              <Link
                href={`/pedidos/${quote.orderId}`}
                className="text-sm text-ink underline decoration-line underline-offset-4"
              >
                Abrir pedido
              </Link>
            </p>
          ) : null}
          <dl className="mt-6 border-t border-line text-sm">
            {quote.lines.map((line) => (
              <div key={line.id} className="border-b border-line py-3">
                <dt className="text-ink">{line.productName}</dt>
                <dd className="mt-1 flex justify-between gap-4 font-mono text-ink">
                  <span>
                    {line.quantity} × {formatCents(line.unitPriceCents)}
                  </span>
                  <span>{formatCents(line.quantity * line.unitPriceCents)}</span>
                </dd>
              </div>
            ))}
            <div className="flex justify-between gap-4 border-b border-line py-3">
              <dt className="text-muted">Soma</dt>
              <dd className="font-mono text-ink">{formatCents(quote.linesCents)}</dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-line py-3">
              <dt className="text-muted">
                Desconto
                {quote.discountKind === "percent" && quote.basisPoints != null
                  ? ` (${formatBasisPoints(quote.basisPoints)})`
                  : ""}
              </dt>
              <dd className="font-mono text-ink">{formatCents(quote.discountCents)}</dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-line py-3">
              <dt className="text-ink">Total</dt>
              <dd className="font-mono text-ink">{formatCents(quote.totalCents)}</dd>
            </div>
          </dl>
        </div>
      ) : (
        <QuoteForm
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
        />
      )}
    </article>
  )
}
