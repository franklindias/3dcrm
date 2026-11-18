import Link from "next/link"
import { OrderForm } from "@/app/(loja)/pedidos/order-form"
import { OrderHeaderActions } from "@/app/(loja)/pedidos/order-header-actions"
import { PaymentForm } from "@/app/(loja)/pedidos/payment-form"
import { ShelfTakeButton } from "@/app/(loja)/pedidos/shelf-fulfillment"
import {
  orderPanelSegments,
  parseOrderDetail,
  type OrderDetailPart,
  type OrderPanelHref,
} from "@/app/(loja)/pedidos/detail-query"
import { readOrder, readOrderProducts, type PaymentView } from "@/app/(loja)/pedidos/read"
import { readProductFileLinks } from "@/app/(loja)/produtos/file-links"
import { DownloadFiles } from "@/app/(loja)/produtos/download-files"
import { SendOrderLines } from "@/app/(loja)/producao/queue"
import { Card } from "@/components/card"
import { Drawer } from "@/components/drawer"
import { SegmentedControl } from "@/components/segmented-control"
import { centsToReaisInput, discountToInput, formatCents } from "@/lib/money"
import { usePageBody } from "@/lib/page"
import { noPaymentYet, orderReady } from "@/supabase/functions/_shared/domain"

const notices: Record<string, string> = {
  salvo: "Pedido salvo",
  confirmado: "Pedido confirmado",
  falha: "Não foi possível confirmar o pedido. Tente de novo.",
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

function ListNotice({ id, text }: { id: string; text: string }) {
  const failure = id === "falha"
  return (
    <p
      role={failure ? "alert" : "status"}
      className={
        failure
          ? "mb-4 rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure"
          : "mb-4 rounded-[6px] bg-[#EDF3EC] px-3 py-2 text-sm text-[#346538]"
      }
    >
      {text}
    </p>
  )
}

export function OrderRecordDrawer({
  orderId,
  closeHref,
  panelHref,
  part = "itens",
  paying = false,
  noticeId,
}: {
  orderId: string
  closeHref: string
  panelHref: OrderPanelHref
  part?: OrderDetailPart
  paying?: boolean
  noticeId?: string
}) {
  const notice = noticeId ? notices[noticeId] : undefined
  const body = usePageBody(
    () => renderOrderDrawer(orderId, panelHref, part),
    [orderId, part],
    <DrawerFormSkeleton />,
    ["pagar", "aviso", "ok"],
  )
  const payClose = panelHref({ part: "pagamento" })
  return (
    <>
      <Drawer title={`Pedido ${orderId}`} closeHref={closeHref} wide>
        <div className="mb-4">
          <SegmentedControl
            ariaLabel="Partes do pedido"
            activeId={part}
            options={[...orderPanelSegments(panelHref)]}
          />
        </div>
        {notice ? <ListNotice id={noticeId ?? ""} text={notice} /> : null}
        {body}
      </Drawer>
      {paying ? (
        <Drawer title="Lançar pagamento" closeHref={payClose}>
          <PaymentForm orderId={Number(orderId)} returnTo={payClose} />
        </Drawer>
      ) : null}
    </>
  )
}

async function renderOrderDrawer(orderId: string, panelHref: OrderPanelHref, part: OrderDetailPart) {
  const detail = parseOrderDetail({ parte: part }, Number(orderId))
  const [read, products] = await Promise.all([readOrder(orderId), readOrderProducts()])
  if (read.error || !read.order) {
    return (
      <p role="alert" className="text-sm text-failure">
        {read.error ?? "Não foi possível abrir o pedido. Atualize a página."}
      </p>
    )
  }
  const order = read.order
  const files = await readProductFileLinks([
    ...products.products.map((item) => item.id),
    ...order.lines.map((line) => line.productId),
  ])
  if (products.error || files.error) {
    return <p role="alert" className="text-sm text-failure">{products.error ?? files.error}</p>
  }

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
  const canPay = !sealed
  const queueLineIds = order.lines.flatMap((line) =>
    line.sentToQueue || line.takenFromShelf || line.canceled ? [] : [line.id],
  )
  const paymentOpen =
    order.status === "confirmed" || order.status === "ready" || order.status === "delivered" || order.status === "canceled"
  const returnTo = panelHref({ part: detail.part })
  const fileEntries = order.lines.flatMap((line) => {
    const productFiles = files.links[String(line.productId)] ?? []
    if (productFiles.length === 0) return []
    return [{ productName: line.productName, files: productFiles }]
  })

  return (
    <>
      {showReadyNotice ? (
        <p role="status" className="mb-4 rounded-[6px] bg-[#E1F3FE] px-3 py-2 text-sm text-[#1F6C9F]">
          Todos os produtos do pedido estão prontos. Marque o pedido como pronto na produção.
        </p>
      ) : null}
      {unpaid ? (
        <p className="mb-4 rounded-[6px] bg-attention-bg px-3 py-2 text-sm text-attention">{unpaid}</p>
      ) : null}

      {detail.part === "itens" ? (
        <OrderForm
          key={`${order.id}:${order.status}:${order.totalCents}:${order.promisedOn ?? ""}`}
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
          promisedOn={order.promisedOn ?? ""}
          confirmable={order.status === "draft"}
          receivedCents={order.receivedCents}
          sealed={sealed}
          embedded
          dockActions
          returnTo={returnTo}
        />
      ) : null}

      {detail.part === "pagamento" && paymentOpen ? (
        <Card ariaLabelledby="pagamento-titulo" className="!border-0 !p-0">
          <h2 id="pagamento-titulo" className="text-base font-medium text-ink">
            Pagamento
          </h2>
          {canPay ? (
            <Link
              href={panelHref({ part: "pagamento", paying: true })}
              scroll={false}
              className="btn-primary mt-4 inline-flex h-11 items-center px-4 text-sm"
            >
              Lançar pagamento
            </Link>
          ) : null}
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

      {detail.part === "pagamento" && !paymentOpen ? (
        <p className="text-sm text-muted">Confirme o pedido para lançar pagamentos.</p>
      ) : null}

      {detail.part === "producao" ? (
        <div className="flex flex-col gap-8">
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
                  <li
                    key={line.id}
                    className="flex flex-wrap items-center justify-between gap-3 border-t border-line py-3 text-sm"
                  >
                    <span className="text-ink">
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
                    </span>
                    {canTake ? (
                      <ShelfTakeButton orderId={order.id} lineId={line.id} returnTo={returnTo} />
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
              <p className="mt-2 text-sm text-muted">Os produtos fora da fila entram na impressão.</p>
              <div className="mt-4">
                <SendOrderLines lineIds={queueLineIds} returnTo={returnTo} />
              </div>
            </section>
          ) : null}
          {deliverable ? (
            <section aria-labelledby="entrega-resumo-titulo" className="flex flex-col gap-3">
              <h2 id="entrega-resumo-titulo" className="text-base text-ink">
                Entrega
              </h2>
              <p className="max-w-[36rem] text-sm leading-relaxed text-muted">
                Entregar não mexe na prateleira, no filamento nem na embalagem. Depois disso, o preço e o
                cancelamento ficam fechados.
              </p>
              <OrderHeaderActions
                orderId={order.id}
                status={order.status}
                confirmable={false}
                deliverable={deliverable}
                openLines={openLineActions}
                showConfirm={false}
                showCancel={false}
                returnTo={returnTo}
              />
            </section>
          ) : null}
          {openLineActions.length > 0 && deliverable ? (
            <OrderHeaderActions
              orderId={order.id}
              status={order.status}
              confirmable={false}
              deliverable={deliverable}
              openLines={openLineActions}
              showConfirm={false}
              showDeliver={false}
              returnTo={returnTo}
            />
          ) : null}
        </div>
      ) : null}

      {detail.part === "arquivos" ? (
        <Card ariaLabelledby="arquivos-titulo" className="!border-0 !p-0">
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
    </>
  )
}
