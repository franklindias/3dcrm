import type { ReactNode } from "react"
import Link from "next/link"
import { createPortal } from "react-dom"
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
import { OrderStatusChip } from "@/app/(loja)/pedidos/order-status"
import { formatPromisedOn, readOrder, readOrderProducts, type PaymentView } from "@/app/(loja)/pedidos/read"
import { readProductFileLinks } from "@/app/(loja)/produtos/file-links"
import { DownloadFiles } from "@/app/(loja)/produtos/download-files"
import { SendOrderLines } from "@/app/(loja)/producao/queue"
import { Drawer, useDrawerFooterElement } from "@/components/drawer"
import { stillToPrint } from "@/supabase/functions/_shared/domain"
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
      <div className="skeleton h-12 w-full" />
      <div className="skeleton h-11 w-48" />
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
          ? "rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure"
          : "rounded-[6px] bg-[#EDF3EC] px-3 py-2 text-sm text-[#346538]"
      }
    >
      {text}
    </p>
  )
}

function PanelSection({
  title,
  titleId,
  hint,
  children,
}: {
  title: string
  titleId: string
  hint?: string
  children: ReactNode
}) {
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id={titleId} className="text-base font-medium text-ink">
          {title}
        </h2>
        {hint ? <p className="text-sm text-muted">{hint}</p> : null}
      </div>
      {children}
    </section>
  )
}

function OrderReadyDeliverFooter({
  orderId,
  status,
  returnTo,
}: {
  orderId: number
  status: "draft" | "confirmed" | "ready" | "canceled" | "delivered"
  returnTo?: string
}) {
  const footer = useDrawerFooterElement()
  if (status !== "ready") return null
  const action = (
    <OrderHeaderActions
      orderId={orderId}
      status={status}
      confirmable={false}
      deliverable
      openLines={[]}
      showConfirm={false}
      showCancel={false}
      returnTo={returnTo}
    />
  )
  return footer ? createPortal(action, footer) : action
}

function OrderDrawerMeta({
  status,
  customerName,
  promisedOn,
}: {
  status: "draft" | "confirmed" | "ready" | "canceled" | "delivered"
  customerName: string
  promisedOn: string | null
}) {
  return (
    <div className="flex flex-col gap-2 border-b border-line pb-4">
      <div className="flex flex-wrap items-center gap-2">
        <OrderStatusChip status={status} />
        <p className="min-w-0 truncate text-base font-medium text-ink">{customerName}</p>
      </div>
      <p className="font-mono text-[13px] tabular-nums text-muted">
        {promisedOn ? `Entrega ${formatPromisedOn(promisedOn)}` : "Sem data prevista"}
      </p>
    </div>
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
        <div className="sticky top-0 z-[1] -mx-4 mb-4 border-b border-line bg-surface px-4 pb-3">
          <SegmentedControl
            ariaLabel="Partes do pedido"
            activeId={part}
            stretch
            options={[...orderPanelSegments(panelHref)]}
          />
        </div>
        {notice ? <div className="mb-4"><ListNotice id={noticeId ?? ""} text={notice} /></div> : null}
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
  const queueLineIds = order.lines.flatMap((line) =>
    line.sentToQueue || line.takenFromShelf || line.canceled ? [] : [line.id],
  )
  const returnTo = panelHref({ part: detail.part })
  const fileEntries = order.lines.flatMap((line) => {
    const productFiles = files.links[String(line.productId)] ?? []
    if (productFiles.length === 0) return []
    return [{ productName: line.productName, files: productFiles }]
  })

  return (
    <div className="flex flex-col gap-6">
      <OrderReadyDeliverFooter orderId={order.id} status={order.status} returnTo={returnTo} />
      <OrderDrawerMeta
        status={order.status}
        customerName={order.customerName}
        promisedOn={order.promisedOn}
      />
      {showReadyNotice ? (
        <p role="status" className="rounded-[6px] bg-[#E1F3FE] px-3 py-2 text-sm text-[#1F6C9F]">
          Todos os produtos do pedido estão prontos. Marque o pedido como pronto na produção.
        </p>
      ) : null}
      {unpaid ? (
        <p className="rounded-[6px] bg-attention-bg px-3 py-2 text-sm text-attention">{unpaid}</p>
      ) : null}

      {detail.part === "itens" ? (
        <OrderForm
          key={`${order.id}:${order.status}:${order.totalCents}:${order.promisedOn ?? ""}:${order.note}:${order.lines.map((line) => `${line.id}:${line.quantity}:${line.note}`).join("|")}`}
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
          embedded
          dockActions
          hideCustomerSummary
          returnTo={returnTo}
        />
      ) : null}

      {detail.part === "pagamento" ? (
        <PanelSection title="Pagamento" titleId="pagamento-titulo">
          <Link
            href={panelHref({ part: "pagamento", paying: true })}
            scroll={false}
            className="btn-primary inline-flex h-11 w-fit items-center px-4 text-sm"
          >
            Lançar pagamento
          </Link>
          <dl className="text-sm">
            <div className="flex items-baseline justify-between gap-4 border-b border-line py-4">
              <dt className="text-ink">Saldo</dt>
              <dd className="font-mono text-2xl tabular-nums text-ink">{formatCents(order.balanceCents)}</dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-line py-3">
              <dt className="text-[13px] text-muted">Recebido</dt>
              <dd className="font-mono tabular-nums text-ink">{formatCents(order.receivedCents)}</dd>
            </div>
            <div className="flex justify-between gap-4 py-3">
              <dt className="text-[13px] text-muted">Total do pedido</dt>
              <dd className="font-mono tabular-nums text-ink">{formatCents(order.totalCents)}</dd>
            </div>
          </dl>
          {order.payments.length === 0 ? (
            <p className="text-sm text-muted">
              Nenhum pagamento ainda. Lance a entrada ou o valor do pedido.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <caption className="sr-only">Pagamentos do pedido</caption>
                <thead>
                  <tr>
                    <th scope="col" className="border-b border-line py-2 pe-4 text-[13px] font-normal text-muted">
                      Meio
                    </th>
                    <th scope="col" className="border-b border-line py-2 text-right text-[13px] font-normal text-muted">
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
        </PanelSection>
      ) : null}

          {detail.part === "producao" ? (
        <div className="flex flex-col gap-8">
          {order.note ? (
            <p className="text-sm text-ink">{order.note}</p>
          ) : null}
          <PanelSection
            title="Linhas"
            titleId="producao-titulo"
            hint={
              order.status === "draft" && order.lines.some((line) => line.availability === "for_sale")
                ? "O rascunho não mexe na prateleira."
                : undefined
            }
          >
            <ul>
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
                    className="flex flex-wrap items-center justify-between gap-3 border-t border-line py-3 first:border-t-0 first:pt-0"
                  >
                    <div className="min-w-0 flex flex-col gap-1">
                      <p className="text-sm text-ink">{line.productName}</p>
                      {line.note ? <p className="text-[13px] text-ink">{line.note}</p> : null}
                      <p className="font-mono text-[13px] tabular-nums text-muted">
                        {line.quantity} un.
                        {line.availability === "for_sale" ? (
                          <>
                            {" · "}
                            Prateleira{" "}
                            <span className="text-ink">{line.shelfQuantity.toLocaleString("pt-BR")}</span>
                          </>
                        ) : null}
                      </p>
                    </div>
                    {canTake ? (
                      <ShelfTakeButton orderId={order.id} lineId={line.id} returnTo={returnTo} />
                    ) : line.canceled ? (
                      <span className="text-[13px] text-muted">Cancelado</span>
                    ) : line.productionStatus ? (
                      <span className="text-[13px] text-muted">{productionLabel[line.productionStatus]}</span>
                    ) : line.takenFromShelf ? (
                      <span className="text-[13px] text-[#346538]">Atendido pelo estoque</span>
                    ) : (
                      <span className="text-[13px] text-muted">Fora da fila</span>
                    )}
                  </li>
                )
              })}
            </ul>
          </PanelSection>
          {order.status === "confirmed" && queueLineIds.length > 0 ? (
            <PanelSection
              title="Fila"
              titleId="fila-titulo"
              hint="Os produtos fora da fila entram na impressão."
            >
              <SendOrderLines lineIds={queueLineIds} returnTo={returnTo} />
            </PanelSection>
          ) : null}
          {deliverable ? (
            <PanelSection
              title="Entrega"
              titleId="entrega-resumo-titulo"
              hint="Entregar não mexe na prateleira, no filamento nem na embalagem. Depois disso, o preço e o cancelamento ficam fechados."
            >
              {order.status === "ready" ? null : (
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
              )}
              {openLineActions.length > 0 ? (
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
            </PanelSection>
          ) : null}
        </div>
      ) : null}

      {detail.part === "arquivos" ? (
        <PanelSection title="Arquivos" titleId="arquivos-titulo">
          {fileEntries.length === 0 ? (
            <p className="text-sm text-muted">Nenhum arquivo nos produtos deste pedido.</p>
          ) : (
            <ul className="flex flex-col gap-6">
              {fileEntries.map((entry) => (
                <li key={entry.productName} className="flex flex-col gap-2 border-t border-line pt-4 first:border-t-0 first:pt-0">
                  <p className="text-sm font-medium text-ink">{entry.productName}</p>
                  <DownloadFiles files={entry.files} />
                </li>
              ))}
            </ul>
          )}
        </PanelSection>
      ) : null}
    </div>
  )
}
