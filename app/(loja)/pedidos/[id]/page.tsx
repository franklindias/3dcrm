import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { OrderClose } from "@/app/(loja)/pedidos/order-close"
import { OrderForm } from "@/app/(loja)/pedidos/order-form"
import { PaymentForm } from "@/app/(loja)/pedidos/payment-form"
import { ShelfFulfillment } from "@/app/(loja)/pedidos/shelf-fulfillment"
import { readOrder, readOrderProducts, type PaymentView } from "@/app/(loja)/pedidos/read"
import { readProductFileLinks } from "@/app/(loja)/produtos/file-links"
import { SendOrderLines } from "@/app/(loja)/producao/queue"
import { centsToReaisInput, discountToInput, formatCents } from "@/lib/money"
import { noPaymentYet, orderReady } from "@/supabase/functions/_shared/domain"

type PageProps = {
  params: Promise<{ id: string }>
  searchParams: Promise<{ aviso?: string; erro?: string }>
}

const notices: Record<string, string> = {
  salvo: "Pedido salvo",
  confirmado: "Pedido confirmado",
  lancado: "Pagamento lançado",
  atendida: "Linha atendida pelo estoque",
  pronto: "Pedido pronto",
  enviada: "Linhas enviadas",
  entregue: "Pedido entregue",
  cancelada: "Linha cancelada",
}

const paymentLabel: Record<PaymentView["method"], string> = {
  pix: "Pix",
  cash: "Dinheiro",
  card: "Cartão",
}

const productionLabel = {
  waiting: "Aguardando",
  printing: "Produzindo",
  ready: "Pronto",
} as const

const statusLabel = {
  draft: "Rascunho",
  confirmed: "Confirmado",
  canceled: "Cancelado",
  ready: "Pronto",
  delivered: "Entregue",
} as const

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params
  const read = await readOrder(id)
  return { title: read.order ? `Pedido de ${read.order.customerName}` : "Pedido" }
}

export const dynamic = "force-dynamic"

export default async function Page({ params, searchParams }: PageProps) {
  const { id } = await params
  const { aviso, erro } = await searchParams
  const [read, products] = await Promise.all([readOrder(id), readOrderProducts()])
  const files = await readProductFileLinks([
    ...products.products.map((item) => item.id),
    ...(read.order?.lines.map((line) => line.productId) ?? []),
  ])
  if (read.error || products.error || files.error) {
    return (
      <article className="enter max-w-[720px]">
        <h1 className="font-serif text-[2rem] leading-[1.1] tracking-[-0.03em] text-ink">Pedido</h1>
        <p role="alert" className="mt-4 rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure">
          {read.error ?? products.error ?? files.error}
        </p>
      </article>
    )
  }
  if (!read.order) notFound()

  const order = read.order
  const notice = aviso ? notices[aviso] : undefined
  const openLines = order.lines.flatMap((line) =>
    line.canceled ? [] : [{ status: line.productionStatus, takenFromShelf: line.takenFromShelf }],
  )
  const showReady = order.status !== "ready"
    && order.status !== "delivered"
    && order.status !== "canceled"
    && orderReady(openLines)
  const unpaid = noPaymentYet(order)

  return (
    <article className="enter">
      <Link href="/pedidos" className="text-sm text-ink underline decoration-line underline-offset-4">
        Voltar aos pedidos
      </Link>
      <h1 className="mt-4 font-serif text-[2rem] leading-[1.1] tracking-[-0.03em] text-balance text-ink">
        Pedido de {order.customerName}
      </h1>
      <p className="mt-3 text-sm text-muted">{statusLabel[order.status]}</p>
      {showReady ? <p className="mt-2 text-sm text-ink">Pronto</p> : null}
      {unpaid ? <p className="mt-2 text-sm text-ink">{unpaid}</p> : null}
      {notice ? (
        <p role="status" className="mt-4 max-w-xl rounded-[6px] bg-[#EDF3EC] px-3 py-2 text-sm text-[#346538]">
          {notice}
        </p>
      ) : null}
      {erro === "confirmar" ? (
        <p role="alert" className="mt-4 max-w-xl rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure">
          Não foi possível confirmar o pedido. Tente de novo.
        </p>
      ) : null}
      {erro && erro !== "confirmar" ? (
        <p role="alert" className="mt-4 max-w-xl rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure">
          {erro}
        </p>
      ) : null}
      <OrderForm
        orderId={order.id}
        customers={[]}
        products={products.products}
        customer={{ id: order.customerId, name: order.customerName }}
        lines={order.lines.map((line) => ({
          key: `linha-${line.id}`,
          id: line.id,
          productId: String(line.productId),
          quantity: String(line.quantity),
          price: centsToReaisInput(line.unitPriceCents),
          locked: line.sentToQueue || line.takenFromShelf || line.canceled,
          fromShelf: line.takenFromShelf,
          productName: line.productName,
          statusLabel: line.canceled
            ? "Cancelada"
            : line.productionStatus
            ? productionLabel[line.productionStatus]
            : undefined,
        }))}
        filesByProduct={files.links}
        discountKind={order.discountKind}
        discountValue={discountToInput(order.discountKind, order.reaisCents, order.basisPoints)}
        confirmable={order.status === "draft"}
        receivedCents={order.receivedCents}
        sealed={order.status === "delivered" || order.status === "canceled"}
      />
      <OrderClose
        orderId={order.id}
        status={order.status}
        lines={order.lines.map((line) => ({
          id: line.id,
          productName: line.productName,
          canceled: line.canceled,
        }))}
      />
      <ShelfFulfillment
        orderId={order.id}
        status={order.status}
        lines={order.lines.map((line) => ({
          id: line.id,
          productName: line.productName,
          quantity: line.quantity,
          availability: line.availability,
          shelfQuantity: line.shelfQuantity,
          takenFromShelf: line.takenFromShelf,
          sentToQueue: line.sentToQueue,
          canceled: line.canceled,
        }))}
      />
      {order.status === "confirmed" ? (
        <SendOrderLines
          lineIds={order.lines.flatMap((line) =>
            line.sentToQueue || line.takenFromShelf || line.canceled ? [] : [line.id],
          )}
          returnTo={`/pedidos/${order.id}`}
        />
      ) : null}
      {order.status === "confirmed" || order.status === "ready" || order.status === "delivered" || order.status === "canceled" ? (
        <section className="mt-12 max-w-[720px]">
          <h2 className="text-base text-ink">Pagamento</h2>
          {order.payments.length === 0 ? (
            <p className="mt-3 text-sm text-muted">
              Nenhum pagamento ainda. Lance a entrada ou o valor do pedido.
            </p>
          ) : (
            <table className="mt-4 w-full border-collapse text-left text-sm">
              <caption className="sr-only">Pagamentos do pedido</caption>
              <thead className="text-muted">
                <tr>
                  <th scope="col" className="border-b border-line py-2 pe-4 font-normal">
                    Meio
                  </th>
                  <th scope="col" className="border-b border-line py-2 text-right font-normal">
                    Valor
                  </th>
                </tr>
              </thead>
              <tbody>
                {order.payments.map((payment) => (
                  <tr key={payment.id}>
                    <td className="border-b border-line py-3 pe-4 text-ink">{paymentLabel[payment.method]}</td>
                    <td className="border-b border-line py-3 text-right font-mono text-ink">
                      {formatCents(payment.amountCents)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <dl className="mt-4 border-t border-line text-sm">
            <div className="flex justify-between gap-4 border-b border-line py-3">
              <dt className="text-muted">Recebido</dt>
              <dd className="font-mono text-ink">{formatCents(order.receivedCents)}</dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-line py-3">
              <dt className="text-ink">Saldo</dt>
              <dd className="font-mono text-ink">{formatCents(order.balanceCents)}</dd>
            </div>
          </dl>
          <PaymentForm orderId={order.id} />
        </section>
      ) : null}
    </article>
  )
}
