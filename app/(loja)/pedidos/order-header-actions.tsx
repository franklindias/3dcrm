"use client"

import { deliverOrder, cancelOrderLine } from "@/app/(loja)/pedidos/actions"

type OpenLine = {
  id: number
  productName: string
}

export function OrderHeaderActions({
  orderId,
  status,
  confirmable,
  deliverable,
  openLines,
  pending,
  showConfirm = true,
  showDeliver = true,
  showCancel = true,
  menuUp = false,
  returnTo,
}: {
  orderId: number
  status: "draft" | "confirmed" | "ready" | "canceled" | "delivered"
  confirmable: boolean
  deliverable: boolean
  openLines: OpenLine[]
  pending?: boolean
  showConfirm?: boolean
  showDeliver?: boolean
  showCancel?: boolean
  menuUp?: boolean
  returnTo?: string
}) {
  if (status === "canceled" || status === "delivered") return null
  const confirm = showConfirm && confirmable
  const deliver = showDeliver && deliverable
  const cancel = showCancel && openLines.length > 0 && (status === "confirmed" || status === "ready")
  if (!confirm && !deliver && !cancel) return null

  return (
    <>
      {confirm ? (
        <button
          type="submit"
          form="pedido-form"
          name="acao"
          value="confirmar"
          className="btn-primary inline-flex h-11 items-center justify-center px-4 text-sm disabled:opacity-60"
          disabled={pending}
          aria-busy={pending}
        >
          {pending ? "Confirmando…" : "Confirmar pedido"}
        </button>
      ) : null}
      {deliver ? (
        <form action={deliverOrder}>
          <input type="hidden" name="order_id" value={orderId} />
          {returnTo ? <input type="hidden" name="return_to" value={returnTo} /> : null}
          <button type="submit" className="btn-primary inline-flex h-11 items-center justify-center px-4 text-sm">
            Marcar entregue
          </button>
        </form>
      ) : null}
      {cancel ? (
        <details className="relative">
          <summary className="inline-flex h-11 cursor-pointer list-none items-center rounded-[6px] border border-line px-4 text-sm text-ink [&::-webkit-details-marker]:hidden">
            Cancelar linha
          </summary>
          <ul
            className={`absolute end-0 z-20 min-w-52 rounded-[6px] border border-line bg-surface py-1 shadow-sm ${menuUp ? "bottom-full mb-1" : "mt-1"}`}
          >
            {openLines.map((line) => (
              <li key={line.id}>
                <form
                  action={cancelOrderLine}
                  className="contents"
                  onSubmit={(event) => {
                    if (!window.confirm(`Cancelar a linha ${line.productName}?`)) {
                      event.preventDefault()
                    }
                  }}
                >
                  <input type="hidden" name="order_id" value={orderId} />
                  <input type="hidden" name="line_id" value={line.id} />
                  {returnTo ? <input type="hidden" name="return_to" value={returnTo} /> : null}
                  <button
                    type="submit"
                    className="flex h-11 w-full items-center px-3 text-left text-[13px] text-failure"
                  >
                    {line.productName}
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </>
  )
}