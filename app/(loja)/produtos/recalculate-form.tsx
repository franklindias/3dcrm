"use client"

import { useActionState, useEffect, useRef } from "react"
import { recalculateProduct, type ProductFormState } from "@/app/(loja)/produtos/actions"

export function RecalculateForm({ productId }: { productId: number }) {
  const [state, action, pending] = useActionState<ProductFormState, FormData>(recalculateProduct, null)
  const errorRef = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    if (state?.error) errorRef.current?.focus()
  }, [state])

  return (
    <form action={action} className="mt-4">
      <input type="hidden" name="produto" value={productId} />
      {state?.error ? (
        <p
          ref={errorRef}
          tabIndex={-1}
          role="alert"
          className="mb-3 max-w-xl rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure"
        >
          {state.error}
        </p>
      ) : null}
      <button
        type="submit"
        className="btn-primary inline-flex h-11 items-center px-4 text-sm disabled:opacity-60"
        disabled={pending}
        aria-busy={pending}
      >
        {pending ? "Recalculando…" : "Recalcular"}
      </button>
    </form>
  )
}
