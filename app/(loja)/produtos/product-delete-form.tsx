"use client"

import { useActionState, useEffect, useRef } from "react"
import { deleteProductAction, type ShelfFormState } from "@/app/(loja)/produtos/shelf-actions"

export function ProductDeleteForm({
  productId,
  availability,
}: {
  productId: number
  availability: "for_sale" | "made_to_order"
}) {
  const [state, action, pending] = useActionState<ShelfFormState, FormData>(deleteProductAction, null)
  const errorRef = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    if (state?.error) errorRef.current?.focus()
  }, [state])

  return (
    <form
      action={action}
      className="flex max-w-[720px] flex-col gap-4 border-t border-line pt-6"
      onSubmit={(event) => {
        if (!window.confirm("Apagar este produto? Isso não dá para desfazer.")) {
          event.preventDefault()
        }
      }}
    >
      <input type="hidden" name="product_id" value={productId} />
      <div className="flex flex-col gap-2">
        <h2 className="text-base text-ink">Apagar produto</h2>
        <p className="text-sm text-muted">
          Só dá para apagar sem pedido, orçamento ou reposição
          {availability === "for_sale" ? ", e com a prateleira em zero" : ""}. Com histórico, arquive.
        </p>
      </div>
      {state?.error ? (
        <p
          ref={errorRef}
          tabIndex={-1}
          role="alert"
          className="rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure"
        >
          {state.error}
        </p>
      ) : null}
      <button
        type="submit"
        className="inline-flex h-11 items-center justify-center self-start rounded-[6px] border border-line bg-surface px-4 text-sm text-failure disabled:opacity-60"
        disabled={pending}
        aria-busy={pending}
      >
        {pending ? "Apagando…" : "Apagar produto"}
      </button>
    </form>
  )
}
