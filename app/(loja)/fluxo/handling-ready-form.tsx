"use client"

import { Check } from "@phosphor-icons/react"
import { useActionState, useEffect, useRef } from "react"
import { finishHandlingAction, type FlowFormState } from "@/app/(loja)/fluxo/actions"

export function HandlingReadyForm({ orderId }: { orderId: number }) {
  const [state, action, pending] = useActionState<FlowFormState, FormData>(finishHandlingAction, null)
  const errorRef = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    if (state?.error) errorRef.current?.focus()
  }, [state])

  return (
    <form action={action} className="mt-3 border-t border-line pt-3">
      <input type="hidden" name="order_id" value={orderId} />
      <button
        type="submit"
        className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-[6px] border border-line bg-surface px-3 text-[13px] text-ink disabled:opacity-60"
        disabled={pending}
        aria-busy={pending}
      >
        <Check size={16} weight="bold" aria-hidden="true" />
        {pending ? "Marcando…" : "Marcar pronto"}
      </button>
      {state?.error ? (
        <p
          ref={errorRef}
          tabIndex={-1}
          role="alert"
          className="mt-2 rounded-[6px] bg-failure-bg px-2 py-1.5 text-[12px] text-failure"
        >
          {state.error}
        </p>
      ) : null}
    </form>
  )
}
