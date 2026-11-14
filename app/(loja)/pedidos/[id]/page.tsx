import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { OrderForm } from "@/app/(loja)/pedidos/order-form"
import { ShelfFulfillment } from "@/app/(loja)/pedidos/shelf-fulfillment"
import { readOrder, readOrderProducts } from "@/app/(loja)/pedidos/read"
import { readProductFileLinks } from "@/app/(loja)/produtos/file-links"
import { SendOrderLines } from "@/app/(loja)/producao/queue"
import { centsToReaisInput, discountToInput } from "@/lib/money"
import { orderReady } from "@/supabase/functions/_shared/domain"

type PageProps = {
  params: Promise<{ id: string }>
  searchParams: Promise<{ aviso?: string; erro?: string }>
}

const notices: Record<string, string> = {
  salvo: "Pedido salvo",
  confirmado: "Pedido confirmado",
  atendida: "Linha atendida pelo estoque",
  pronto: "Pedido pronto",
  enviada: "Linhas enviadas",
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

  return (
    <article className="enter">
      <Link href="/pedidos" className="text-sm text-ink underline decoration-line underline-offset-4">
        Voltar aos pedidos
      </Link>
      <h1 className="mt-4 font-serif text-[2rem] leading-[1.1] tracking-[-0.03em] text-balance text-ink">
        Pedido de {order.customerName}
      </h1>
      <p className="mt-3 text-sm text-muted">{statusLabel[order.status]}</p>
      {order.status !== "ready" && orderReady(order.lines.map((line) => ({
        status: line.productionStatus,
        takenFromShelf: line.takenFromShelf,
      }))) ? <p className="mt-2 text-sm text-ink">Pronto</p> : null}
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
          locked: line.sentToQueue || line.takenFromShelf,
          fromShelf: line.takenFromShelf,
          productName: line.productName,
          statusLabel: line.productionStatus ? productionLabel[line.productionStatus] : undefined,
        }))}
        filesByProduct={files.links}
        discountKind={order.discountKind}
        discountValue={discountToInput(order.discountKind, order.reaisCents, order.basisPoints)}
        confirmable={order.status === "draft"}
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
        }))}
      />
      {order.status === "confirmed" ? (
        <SendOrderLines
          lineIds={order.lines.flatMap((line) =>
            line.sentToQueue || line.takenFromShelf ? [] : [line.id],
          )}
          returnTo={`/pedidos/${order.id}`}
        />
      ) : null}
    </article>
  )
}
