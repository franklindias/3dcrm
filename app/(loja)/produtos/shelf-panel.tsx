"use client"

import Link from "next/link"
import { useActionState, useEffect, useRef } from "react"
import {
  adjustShelfAction,
  archiveProductAction,
  setShelfMinimumAction,
  type ShelfFormState,
} from "@/app/(loja)/produtos/shelf-actions"
import type { ProductDetailParams } from "@/app/(loja)/produtos/query"
import { productShelfDrawerHref } from "@/app/(loja)/produtos/query"
import type { Availability } from "@/app/(loja)/produtos/read"
import { StatusChip } from "@/components/status-chip"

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
  detailParams,
}: {
  productId: number
  availability: Availability
  quantity: number
  minimum: number | null
  archived: boolean
  detailParams: ProductDetailParams
}) {
  const pieces = new Intl.NumberFormat("pt-BR").format(quantity)
  const belowMinimum = minimum != null && quantity < minimum

  if (availability === "made_to_order") {
    return <p className="text-sm text-muted">Sob encomenda não tem prateleira.</p>
  }

  return (
    <div className="flex max-w-[720px] flex-col gap-6">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm text-ink">
          Na prateleira <span className="font-mono tabular-nums">{pieces}</span>
        </p>
        {belowMinimum ? <StatusChip tone="attention">Abaixo do mínimo</StatusChip> : null}
      </div>
      {minimum != null ? (
        <p className="text-sm text-muted">
          Mínimo <span className="font-mono tabular-nums text-ink">{minimum}</span>
        </p>
      ) : null}
      {archived ? (
        <p className="text-sm text-muted">Produto arquivado. Ele fica fora da venda nova.</p>
      ) : null}
      {!archived ? (
        <div className="flex flex-wrap gap-2">
          <Link
            href={productShelfDrawerHref(productId, detailParams, "ajuste")}
            className="btn-primary inline-flex h-11 items-center px-4 text-sm"
          >
            Ajustar prateleira
          </Link>
          <Link
            href={productShelfDrawerHref(productId, detailParams, "minimo")}
            className="inline-flex h-11 items-center rounded-[8px] border border-line px-4 text-sm text-ink"
          >
            Marcar mínimo
          </Link>
        </div>
      ) : null}
      <ShelfArchiveForm productId={productId} availability={availability} archived={archived} />
    </div>
  )
}

export function ShelfAdjustForm({ productId }: { productId: number }) {
  const [adjustState, adjustAction, adjustPending] = useActionState<ShelfFormState, FormData>(adjustShelfAction, null)

  return (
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
  )
}

export function ShelfMinimumForm({ productId, minimum }: { productId: number; minimum: number | null }) {
  const [minimumState, minimumAction, minimumPending] = useActionState<ShelfFormState, FormData>(
    setShelfMinimumAction,
    null,
  )

  return (
    <form action={minimumAction} className="flex flex-col gap-4">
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
  )
}

function ShelfArchiveForm({
  productId,
  availability,
  archived,
}: {
  productId: number
  availability: Availability
  archived: boolean
}) {
  const [archiveState, archiveAction, archivePending] = useActionState<ShelfFormState, FormData>(
    archiveProductAction,
    null,
  )

  if (archived) return null

  return (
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
  )
}