"use client"

import { useActionState, useEffect, useRef } from "react"
import {
  adjustShelfAction,
  archiveProductAction,
  setShelfMinimumAction,
  type ShelfFormState,
} from "@/app/(loja)/produtos/shelf-actions"
import type { Availability } from "@/app/(loja)/produtos/read"

function Feedback({ state }: { state: ShelfFormState }) {
  const ref = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    if (state?.error) ref.current?.focus()
  }, [state])

  if (!state?.error) return null

  return (
    <p ref={ref} tabIndex={-1} role="alert" className="rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure">
      {state.error}
    </p>
  )
}

export function ShelfPanel({
  productId,
  availability,
  quantity,
  minimum,
  archived,
}: {
  productId: number
  availability: Availability
  quantity: number
  minimum: number | null
  archived: boolean
}) {
  const [adjustState, adjustAction, adjustPending] = useActionState<ShelfFormState, FormData>(adjustShelfAction, null)
  const [minimumState, minimumAction, minimumPending] = useActionState<ShelfFormState, FormData>(
    setShelfMinimumAction,
    null,
  )
  const [archiveState, archiveAction, archivePending] = useActionState<ShelfFormState, FormData>(
    archiveProductAction,
    null,
  )
  const pieces = new Intl.NumberFormat("pt-BR").format(quantity)

  return (
    <section aria-labelledby="prateleira-titulo" className="mt-10 flex max-w-[720px] flex-col gap-6 border-t border-line pt-10">
      <h2 id="prateleira-titulo" className="text-base text-ink">
        Prateleira
      </h2>
      {availability === "made_to_order" ? (
        <p className="text-sm text-muted">Sob encomenda não tem prateleira.</p>
      ) : (
        <p className="text-sm text-ink">
          Na prateleira{" "}
          <span className="font-mono tabular-nums">{pieces}</span>
        </p>
      )}
      {archived ? (
        <p className="text-sm text-muted">Produto arquivado. Ele fica fora da venda nova.</p>
      ) : null}
      {availability === "for_sale" && !archived ? (
        <form action={adjustAction} className="flex flex-col gap-4">
          <input type="hidden" name="product_id" value={productId} />
          <div className="flex flex-col gap-2">
            <label htmlFor="prateleira-pecas" className="text-sm text-ink">
              Peças
            </label>
            <input
              id="prateleira-pecas"
              name="delta"
              required
              inputMode="numeric"
              placeholder="4"
              aria-describedby="prateleira-dica"
              className="field font-mono"
            />
            <p id="prateleira-dica" className="text-sm text-muted">
              Use um número negativo para saída. O ajuste pede motivo.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <label htmlFor="prateleira-motivo" className="text-sm text-ink">
              Motivo
            </label>
            <input id="prateleira-motivo" name="reason" required maxLength={280} className="field" />
          </div>
          <Feedback state={adjustState} />
          <button
            type="submit"
            className="btn-primary inline-flex h-11 items-center justify-center self-start px-4 text-sm disabled:opacity-60"
            disabled={adjustPending}
            aria-busy={adjustPending}
          >
            {adjustPending ? "Ajustando…" : "Ajustar prateleira"}
          </button>
        </form>
      ) : null}
      {availability === "for_sale" && !archived ? (
        <form action={minimumAction} className="flex max-w-[720px] flex-col gap-4 border-t border-line pt-6">
          <input type="hidden" name="product_id" value={productId} />
          <div className="flex flex-col gap-2">
            <label htmlFor="prateleira-minimo" className="text-sm text-ink">
              Mínimo
            </label>
            <input
              id="prateleira-minimo"
              name="minimum"
              required
              inputMode="numeric"
              defaultValue={minimum ?? ""}
              placeholder="4"
              aria-describedby="prateleira-minimo-dica"
              className="field font-mono"
            />
            <p id="prateleira-minimo-dica" className="text-sm text-muted">
              O painel avisa quando a quantidade fica abaixo. Ajuste a prateleira antes, se ela ainda não existir.
            </p>
          </div>
          <Feedback state={minimumState} />
          <button
            type="submit"
            className="btn-primary inline-flex h-11 items-center justify-center self-start px-4 text-sm disabled:opacity-60"
            disabled={minimumPending}
            aria-busy={minimumPending}
          >
            {minimumPending ? "Marcando…" : "Marcar mínimo"}
          </button>
        </form>
      ) : null}
      {archived ? null : (
        <form action={archiveAction} className="flex flex-col gap-4 border-t border-line pt-6">
          <input type="hidden" name="product_id" value={productId} />
          {availability === "for_sale" ? (
            <p className="text-sm text-muted">Arquivar só é possível com a prateleira em zero.</p>
          ) : null}
          <Feedback state={archiveState} />
          <button
            type="submit"
            className="inline-flex h-11 items-center justify-center self-start rounded-[6px] border border-line bg-surface px-4 text-sm text-ink disabled:opacity-60"
            disabled={archivePending}
            aria-busy={archivePending}
          >
            {archivePending ? "Arquivando…" : "Arquivar produto"}
          </button>
        </form>
      )}
    </section>
  )
}
