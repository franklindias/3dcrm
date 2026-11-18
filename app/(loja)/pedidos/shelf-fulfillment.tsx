import { takeFromShelf } from "@/app/(loja)/pedidos/actions"

type ShelfLine = {
  id: number
  productName: string
  quantity: number
  availability: "for_sale" | "made_to_order"
  shelfQuantity: number
  takenFromShelf: boolean
  sentToQueue: boolean
  canceled: boolean
}

export function ShelfTakeButton({
  orderId,
  lineId,
  returnTo,
}: {
  orderId: number
  lineId: number
  returnTo?: string
}) {
  return (
    <form action={takeFromShelf}>
      <input type="hidden" name="order_id" value={orderId} />
      <input type="hidden" name="line_id" value={lineId} />
      {returnTo ? <input type="hidden" name="return_to" value={returnTo} /> : null}
      <button
        type="submit"
        className="inline-flex h-11 items-center justify-center rounded-[6px] border border-line bg-surface px-4 text-sm text-ink"
      >
        Atender pelo estoque
      </button>
    </form>
  )
}

export function ShelfFulfillment({
  orderId,
  status,
  lines,
  embedded = false,
}: {
  orderId: number
  status: "draft" | "confirmed" | "ready" | "canceled" | "delivered"
  lines: ShelfLine[]
  embedded?: boolean
}) {
  const stockLines = lines.filter((line) => line.availability === "for_sale")
  if (stockLines.length === 0 || status === "canceled") return null
  const pieces = new Intl.NumberFormat("pt-BR")

  return (
    <section
      aria-labelledby={embedded ? undefined : "atender-titulo"}
      className={embedded ? "mt-4 flex flex-col gap-4" : "mt-10 flex max-w-[720px] flex-col gap-4 border-t border-line pt-10"}
    >
      {embedded ? null : (
        <h2 id="atender-titulo" className="text-base text-ink">
          Prateleira
        </h2>
      )}
      {status === "draft" ? (
        <p className="text-sm text-muted">O rascunho não mexe na prateleira.</p>
      ) : null}
      <ul className="flex flex-col gap-4">
        {stockLines.map((line) => (
          <li key={line.id} className="flex flex-col gap-3 border-b border-line pb-4">
            <p className="text-sm text-ink">
              {line.productName} · <span className="font-mono tabular-nums">{pieces.format(line.quantity)}</span>
            </p>
            <p className="text-sm text-muted">
              Na prateleira <span className="font-mono tabular-nums text-ink">{pieces.format(line.shelfQuantity)}</span>
            </p>
            {line.takenFromShelf ? <p className="text-sm text-[#346538]">Atendida pelo estoque</p> : null}
            {line.canceled ? <p className="text-sm text-muted">Cancelada</p> : null}
            {status === "confirmed" && !line.takenFromShelf && !line.sentToQueue && !line.canceled ? (
              <form action={takeFromShelf}>
                <input type="hidden" name="order_id" value={orderId} />
                <input type="hidden" name="line_id" value={line.id} />
                <button
                  type="submit"
                  className="btn-primary inline-flex h-11 items-center justify-center px-4 text-sm"
                >
                  Atender pelo estoque
                </button>
              </form>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  )
}
