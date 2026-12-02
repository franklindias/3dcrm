import Link from "next/link"
import { Navigate } from "react-router"
import { notFound } from "next/navigation"
import { OrderForm } from "@/app/(loja)/pedidos/order-form"
import { OrderHeaderActions } from "@/app/(loja)/pedidos/order-header-actions"
import { DockItem, OrderDock } from "@/app/(loja)/pedidos/order-action-bar"
import { PaymentForm } from "@/app/(loja)/pedidos/payment-form"
import { ShelfTakeButton } from "@/app/(loja)/pedidos/shelf-fulfillment"
import {
  orderDetailHref,
  orderDetailSegments,
  parseOrderDetail,
  type OrderDetailParams,
} from "@/app/(loja)/pedidos/detail-query"
import { OrderStatusChip } from "@/app/(loja)/pedidos/order-status"
import { formatPromisedOn, readOrder, readOrderProducts, type PaymentView } from "@/app/(loja)/pedidos/read"
import { readProductFileLinks } from "@/app/(loja)/produtos/file-links"
import { DownloadFiles } from "@/app/(loja)/produtos/download-files"
import { SendOrderLines } from "@/app/(loja)/producao/queue"
import { Card } from "@/components/card"
import { stillToPrint } from "@/supabase/functions/_shared/domain"
import { Drawer } from "@/components/drawer"
import { InertWhenDrawer } from "@/components/drawer-lock"
import { PageHeader } from "@/components/page-header"
import { SegmentedControl } from "@/components/segmented-control"
import { centsToReaisInput, discountToInput, formatCents } from "@/lib/money"
import { onlyStrings, pageTitle, usePageBody, useRouteParam, useRouteSearch } from "@/lib/page"
import { noPaymentYet, orderReady } from "@/supabase/functions/_shared/domain"

const notices: Record<string, string> = {
  salvo: "Pedido salvo",
  confirmado: "Pedido confirmado",
  lancado: "Pagamento lançado",
  atendida: "Produto atendido pelo estoque",
  pronto: "Pedido pronto",
  enviada: "Produtos enviados para a fila",
  entregue: "Pedido entregue",
  cancelada: "Produto cancelado",
}

const paymentLabel: Record<PaymentView["method"], string> = {
  pix: "Pix",
  cash: "Dinheiro",
  card: "Cartão",
}

const productionLabel = {
  waiting: "Aguardando",
  printing: "Produzindo",
  handling: "Manipulação",
  ready: "Pronto",
} as const

export default function Page() {
  const id = useRouteParam("id")
  const searchParams = useRouteSearch()
  const params = onlyStrings(searchParams) as OrderDetailParams
  const orderId = Number(id)
  const body = usePageBody(() => renderPage(id, searchParams), [id, searchParams])
  if (
    Number.isInteger(orderId)
    && orderId > 0
    && params.parte
    && !["itens", "pagamento", "producao", "arquivos"].includes(params.parte)
  ) {
    const detail = parseOrderDetail(params, orderId)
    return (
      <Navigate
        replace
        to={orderDetailHref(orderId, { part: "itens", notice: detail.notice })}
      />
    )
  }
  return body
}

async function renderPage(id: string, raw: ReturnType<typeof useRouteSearch>) {
  const params = onlyStrings(raw) as OrderDetailParams
  const orderId = Number(id)
  if (!Number.isInteger(orderId) || orderId <= 0) notFound()

  const detail = parseOrderDetail(params, orderId)

  const [read, products] = await Promise.all([readOrder(id), readOrderProducts()])
  const files = await readProductFileLinks([
    ...products.products.map((item) => item.id),
    ...(read.order?.lines.map((line) => line.productId) ?? []),
  ])
  if (read.error || products.error || files.error) {
    return (
      <article className="enter">
        <PageHeader title="Pedido" />
        <Card>
          <p role="alert" className="text-sm text-failure">
            {read.error ?? products.error ?? files.error} Atualize a página ou tente de novo.
          </p>
        </Card>
      </article>
    )
  }
  if (!read.order) notFound()

  const order = read.order
  pageTitle(`Pedido ${order.id}`)
  const notice = detail.notice ? notices[detail.notice] : undefined
  const openLines = order.lines.flatMap((line) =>
    line.canceled ? [] : [{ status: line.productionStatus, takenFromShelf: line.takenFromShelf }],
  )
  const showReadyNotice =
    order.status !== "ready"
    && order.status !== "delivered"
    && order.status !== "canceled"
    && orderReady(openLines)
  const unpaid = noPaymentYet(order)
  const openLineActions = order.lines.flatMap((line) =>
    line.canceled ? [] : [{ id: line.id, productName: line.productName }],
  )
  const deliverable = order.status === "confirmed" || order.status === "ready"
  const sealed = order.status === "delivered" || order.status === "canceled"
  const queueLineIds = order.lines.flatMap((line) =>
    line.sentToQueue || line.takenFromShelf || line.canceled ? [] : [line.id],
  )
  const closeHref = orderDetailHref(orderId, { part: detail.part })
  const showBar =
    (detail.part === "itens" && !sealed)
    || deliverable
    || detail.part === "pagamento"
    || (order.status === "confirmed" && detail.part === "producao" && queueLineIds.length > 0)

  const fileEntries = order.lines.flatMap((line) => {
    const productFiles = files.links[String(line.productId)] ?? []
    if (productFiles.length === 0) return []
    return [{ productName: line.productName, files: productFiles }]
  })

  return (
    <>
      <InertWhenDrawer>
        <OrderDock active={showBar}>
        <article className={showBar ? "enter pb-24" : "enter"}>
          <p className="mb-4">
            <Link href="/pedidos" className="text-sm text-ink underline decoration-line underline-offset-4">
              Voltar aos pedidos
            </Link>
          </p>
          <PageHeader
            title={
              <span className="flex flex-col gap-1">
                <span className="flex flex-wrap items-center gap-3">
                  <span className="font-mono tabular-nums">{order.id}</span>
                  <OrderStatusChip status={order.status} />
                </span>
                <span className="text-base font-normal text-muted">
                  {order.customerName}
                  <span className="ms-3 font-mono tabular-nums">
                    {order.promisedOn ? `Entrega ${formatPromisedOn(order.promisedOn)}` : "Sem data prevista"}
                  </span>
                </span>
              </span>
            }
            filters={
              <SegmentedControl
                ariaLabel="Partes do pedido"
                activeId={detail.part}
                options={[...orderDetailSegments(orderId)]}
              />
            }
          />
          {openLineActions.length > 0 && deliverable ? (
            <DockItem order={10}>
              <OrderHeaderActions
                orderId={order.id}
                status={order.status}
                confirmable={false}
                deliverable={deliverable}
                openLines={openLineActions}
                showConfirm={false}
                showDeliver={false}
                menuUp
              />
            </DockItem>
          ) : null}
          {deliverable ? (
            <DockItem order={50}>
              <OrderHeaderActions
                orderId={order.id}
                status={order.status}
                confirmable={false}
                deliverable={deliverable}
                openLines={openLineActions}
                showConfirm={false}
                showCancel={false}
              />
            </DockItem>
          ) : null}
          {notice ? (
            <p role="status" className="mb-4 rounded-[6px] bg-[#EDF3EC] px-3 py-2 text-sm text-[#346538]">
              {notice}
            </p>
          ) : null}
          {showReadyNotice ? (
            <p role="status" className="mb-4 rounded-[6px] bg-[#E1F3FE] px-3 py-2 text-sm text-[#1F6C9F]">
              Todos os produtos do pedido estão prontos. Marque o pedido como pronto na produção.
            </p>
          ) : null}
          {unpaid ? (
            <p className="mb-4 rounded-[6px] bg-attention-bg px-3 py-2 text-sm text-attention">{unpaid}</p>
          ) : null}
          {detail.error === "confirmar" ? (
            <p role="alert" className="mb-4 rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure">
              Não foi possível confirmar o pedido. Tente de novo.
            </p>
          ) : null}
          {detail.error && detail.error !== "confirmar" ? (
            <p role="alert" className="mb-4 rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure">
              {detail.error}
            </p>
          ) : null}

          {detail.part === "itens" ? (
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
                note: line.note,
                locked: line.sentToQueue || line.takenFromShelf || line.canceled,
                fromShelf: line.takenFromShelf,
                toPrint: stillToPrint({
                  canceled: line.canceled,
                  takenFromShelf: line.takenFromShelf,
                  productionStatus: line.productionStatus,
                }),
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
              note={order.note}
              promisedOn={order.promisedOn ?? ""}
              confirmable={order.status === "draft"}
              receivedCents={order.receivedCents}
              sealed={sealed}
              cards
              pageBar
            />
          ) : null}

          {detail.part === "pagamento" ? (
            <Card ariaLabelledby="pagamento-titulo" className="max-w-[40rem]">
              <h2 id="pagamento-titulo" className="text-base font-medium text-ink">Pagamento</h2>
              <DockItem order={60}>
                <Link
                  href={orderDetailHref(orderId, { part: "pagamento", paying: true })}
                  className="btn-primary inline-flex h-11 items-center px-4 text-sm"
                >
                  Lançar pagamento
                </Link>
              </DockItem>
              <dl className="mt-4 border-b border-line text-sm">
                <div className="flex items-baseline justify-between gap-4 py-4">
                  <dt className="text-ink">Saldo</dt>
                  <dd className="font-mono text-2xl tabular-nums text-ink">{formatCents(order.balanceCents)}</dd>
                </div>
                <div className="flex justify-between gap-4 border-t border-line py-3">
                  <dt className="text-muted">Recebido</dt>
                  <dd className="font-mono tabular-nums text-ink">{formatCents(order.receivedCents)}</dd>
                </div>
                <div className="flex justify-between gap-4 border-t border-line py-3">
                  <dt className="text-muted">Total do pedido</dt>
                  <dd className="font-mono tabular-nums text-ink">{formatCents(order.totalCents)}</dd>
                </div>
              </dl>
              {order.payments.length === 0 ? (
                <p className="mt-4 text-sm text-muted">
                  Nenhum pagamento ainda. Lance a entrada ou o valor do pedido.
                </p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm">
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
                          <td className="border-b border-line py-3 text-right font-mono tabular-nums text-ink">
                            {formatCents(payment.amountCents)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          ) : null}

          {detail.part === "producao" ? (
            <div className="flex max-w-[40rem] flex-col gap-8">
              {order.note ? <p className="text-sm text-ink">{order.note}</p> : null}
              <section aria-labelledby="producao-titulo">
                <h2 id="producao-titulo" className="text-base text-ink">
                  Produção
                </h2>
                {order.status === "draft" && order.lines.some((line) => line.availability === "for_sale") ? (
                  <p className="mt-2 text-sm text-muted">O rascunho não mexe na prateleira.</p>
                ) : null}
                <ul className="mt-4">
                  {order.lines.map((line) => {
                    const canTake =
                      order.status === "confirmed"
                      && line.availability === "for_sale"
                      && !line.takenFromShelf
                      && !line.sentToQueue
                      && !line.canceled
                    return (
                      <li key={line.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-line py-3 text-sm">
                        <div className="min-w-0 text-ink">
                          <p>
                            {line.productName}
                            <span className="ms-2 font-mono tabular-nums text-muted">{line.quantity}</span>
                            {line.availability === "for_sale" ? (
                              <span className="ms-2 text-muted">
                                Na prateleira{" "}
                                <span className="font-mono tabular-nums text-ink">
                                  {line.shelfQuantity.toLocaleString("pt-BR")}
                                </span>
                              </span>
                            ) : null}
                          </p>
                          {line.note ? <p className="mt-1 text-[13px] text-muted">{line.note}</p> : null}
                        </div>
                        {canTake ? (
                          <ShelfTakeButton orderId={order.id} lineId={line.id} />
                        ) : line.canceled ? (
                          <span className="text-muted">Cancelado</span>
                        ) : line.productionStatus ? (
                          <span className="text-muted">{productionLabel[line.productionStatus]}</span>
                        ) : line.takenFromShelf ? (
                          <span className="text-[#346538]">Atendido pelo estoque</span>
                        ) : (
                          <span className="text-muted">Fora da fila</span>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </section>
              {order.status === "confirmed" && queueLineIds.length > 0 ? (
                <section aria-labelledby="fila-titulo">
                  <h2 id="fila-titulo" className="text-base text-ink">
                    Fila
                  </h2>
                  <p className="mt-2 text-sm text-muted">
                    Os produtos fora da fila entram na impressão.
                  </p>
                  <div className="mt-4">
                    <SendOrderLines
                      dock
                      lineIds={queueLineIds}
                      returnTo={orderDetailHref(orderId, { part: "producao" })}
                    />
                  </div>
                </section>
              ) : null}
              {deliverable ? (
                <section aria-labelledby="entrega-resumo-titulo">
                  <h2 id="entrega-resumo-titulo" className="text-base text-ink">
                    Entrega
                  </h2>
                  <p className="mt-2 max-w-[36rem] text-sm leading-relaxed text-muted">
                    Entregar não mexe na prateleira, no filamento nem na embalagem. Depois disso, o preço e o cancelamento ficam fechados.
                  </p>
                </section>
              ) : null}
            </div>
          ) : null}

          {detail.part === "arquivos" ? (
            <Card ariaLabelledby="arquivos-titulo" className="max-w-[40rem]">
              <h2 id="arquivos-titulo" className="text-base font-medium text-ink">
                Arquivos
              </h2>
              {fileEntries.length === 0 ? (
                <p className="mt-4 text-sm text-muted">Nenhum arquivo nos produtos deste pedido.</p>
              ) : (
                <ul className="mt-4 flex flex-col gap-6">
                  {fileEntries.map((entry) => (
                    <li key={entry.productName}>
                      <p className="text-sm font-medium text-ink">{entry.productName}</p>
                      <DownloadFiles files={entry.files} />
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          ) : null}
        </article>
        </OrderDock>
      </InertWhenDrawer>
      {detail.paying ? (
        <Drawer title="Lançar pagamento" closeHref={closeHref}>
          <PaymentForm orderId={order.id} />
        </Drawer>
      ) : null}
    </>
  )
}