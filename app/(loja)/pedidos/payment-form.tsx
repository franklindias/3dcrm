"use client"

import { useActionState, useEffect, useId, useRef } from "react"
import { launchPayment, type OrderFormState } from "@/app/(loja)/pedidos/actions"

const methods = [
  { value: "pix", label: "Pix" },
  { value: "cash", label: "Dinheiro" },
  { value: "card", label: "Cartão" },
] as const

export function PaymentForm({ orderId, returnTo }: { orderId: number; returnTo?: string }) {
  const [state, action, pending] = useActionState<OrderFormState, FormData>(launchPayment, null)
  const alertRef = useRef<HTMLParagraphElement>(null)
  const nameId = useId()

  useEffect(() => {
    if (state?.error) alertRef.current?.focus()
  }, [state])

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="order_id" value={orderId} />
      {returnTo ? <input type="hidden" name="return_to" value={returnTo} /> : null}
      <p id={`${nameId}-ajuda`} className="text-sm text-muted">
        A entrada é um pagamento menor que o total. Valor negativo é devolução.
      </p>
      <div className="flex flex-col gap-2">
        <label htmlFor={`${nameId}-valor`} className="text-sm text-ink">
          Valor
        </label>
        <input
          id={`${nameId}-valor`}
          name="amount"
          inputMode="decimal"
          placeholder="0,00"
          aria-describedby={`${nameId}-ajuda`}
          className="field font-mono"
        />
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm text-ink">Meio</legend>
        {methods.map((method) => (
          <label key={method.value} className="flex items-center gap-2 text-sm text-ink">
            <input type="radio" name="method" value={method.value} required />
            {method.label}
          </label>
        ))}
      </fieldset>
      {state?.error ? (
        <p
          ref={alertRef}
          tabIndex={-1}
          role="alert"
          className="rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure"
        >
          {state.error}
        </p>
      ) : null}
      <button
        type="submit"
        className="btn-primary inline-flex h-11 items-center justify-center self-start px-4 text-sm disabled:opacity-60"
        disabled={pending}
        aria-busy={pending}
      >
        {pending ? "Lançando…" : "Lançar pagamento"}
      </button>
    </form>
  )
}
