import { cancelOrderLine, deliverOrder } from "@/app/(loja)/pedidos/actions"

type CloseLine = {
  id: number
  productName: string
  canceled: boolean
}

export function OrderClose({
  orderId,
  status,
  lines,
  embedded = false,
}: {
  orderId: number
  status: "draft" | "confirmed" | "ready" | "canceled" | "delivered"
  lines: CloseLine[]
  embedded?: boolean
}) {
  if (status !== "confirmed" && status !== "ready") return null
  const open = lines.filter((line) => !line.canceled)

  return (
    <section
      aria-labelledby={embedded ? undefined : "entrega-titulo"}
      className={embedded ? "mt-4 flex flex-col gap-4" : "mt-10 flex max-w-[720px] flex-col gap-4 border-t border-line pt-10"}
    >
      {embedded ? null : (
        <>
          <h2 id="entrega-titulo" className="text-base text-ink">
            Entrega
          </h2>
          <p className="text-sm text-muted">
            Entregar não mexe na prateleira, no filamento nem na embalagem. Depois disso, o preço e o cancelamento ficam fechados.
          </p>
          <form action={deliverOrder}>
            <input type="hidden" name="order_id" value={orderId} />
            <button type="submit" className="btn-primary inline-flex h-11 items-center justify-center px-4 text-sm">
              Marcar entregue
            </button>
          </form>
        </>
      )}
      {open.length > 0 ? (
        <ul className="flex flex-col gap-4">
          {open.map((line) => (
            embedded ? (
              <li key={line.id} className="text-sm text-ink">
                {line.productName}
              </li>
            ) : (
            <li key={line.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
              <p className="text-sm text-ink">{line.productName}</p>
              <form action={cancelOrderLine}>
                <input type="hidden" name="order_id" value={orderId} />
                <input type="hidden" name="line_id" value={line.id} />
                <button
                  type="submit"
                  className="inline-flex h-11 items-center justify-center rounded-[6px] border border-line bg-surface px-4 text-sm text-ink"
                >
                  Cancelar linha
                </button>
              </form>
            </li>
            )
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">Nenhuma linha em aberto para cancelar.</p>
      )}
    </section>
  )
}
