"use client"

import { useActionState, useEffect, useRef } from "react"
import { adjustFilamentBalance, buyFilament, type FilamentFormState } from "@/app/(loja)/estoque/filamento/actions"

function Field({
  id,
  label,
  children,
}: {
  id: string
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm text-ink">
        {label}
      </label>
      {children}
    </div>
  )
}

function FormError({ id, message }: { id: string; message: string | undefined }) {
  const ref = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    if (message) ref.current?.focus()
  }, [message])

  if (!message) return null

  return (
    <p
      id={id}
      ref={ref}
      tabIndex={-1}
      role="alert"
      className="rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure"
    >
      {message}
    </p>
  )
}

export function FilamentPurchaseForm({ today, returnTo }: { today: string; returnTo?: string }) {
  const [purchaseState, purchaseAction, purchasePending] = useActionState<FilamentFormState, FormData>(
    buyFilament,
    null,
  )

  return (
    <form action={purchaseAction} className="flex flex-col gap-4" autoComplete="off">
      {returnTo ? <input type="hidden" name="return_to" value={returnTo} /> : null}
      <Field id="compra-tipo" label="Tipo">
        <input
          id="compra-tipo"
          name="tipo"
          required
          className="field"
          aria-invalid={purchaseState?.error ? true : undefined}
          aria-describedby={purchaseState?.error ? "compra-erro" : undefined}
        />
      </Field>
      <Field id="compra-cor" label="Cor">
        <input id="compra-cor" name="cor" required className="field" />
      </Field>
      <Field id="compra-data" label="Data">
        <input id="compra-data" name="data" type="date" required defaultValue={today} className="field" />
      </Field>
      <Field id="compra-gramas" label="Gramas">
        <input id="compra-gramas" name="gramas" inputMode="numeric" required className="field font-mono" />
      </Field>
      <Field id="compra-valor" label="Valor">
        <input
          id="compra-valor"
          name="valor"
          inputMode="decimal"
          required
          placeholder="80,00"
          className="field font-mono"
        />
      </Field>
      <FormError id="compra-erro" message={purchaseState?.error} />
      <button
        type="submit"
        className="btn-primary inline-flex h-11 items-center justify-center text-sm disabled:opacity-60"
        disabled={purchasePending}
        aria-busy={purchasePending}
      >
        {purchasePending ? "Lançando…" : "Lançar compra"}
      </button>
    </form>
  )
}

export function FilamentAdjustForm({ returnTo }: { returnTo?: string }) {
  const [adjustmentState, adjustmentAction, adjustmentPending] = useActionState<FilamentFormState, FormData>(
    adjustFilamentBalance,
    null,
  )

  return (
    <form action={adjustmentAction} className="flex flex-col gap-4" autoComplete="off">
      {returnTo ? <input type="hidden" name="return_to" value={returnTo} /> : null}
      <Field id="ajuste-tipo" label="Tipo">
        <input
          id="ajuste-tipo"
          name="tipo"
          required
          className="field"
          aria-invalid={adjustmentState?.error ? true : undefined}
          aria-describedby={adjustmentState?.error ? "ajuste-erro ajuste-dica" : "ajuste-dica"}
        />
      </Field>
      <Field id="ajuste-cor" label="Cor">
        <input id="ajuste-cor" name="cor" required className="field" />
      </Field>
      <Field id="ajuste-gramas" label="Gramas">
        <input
          id="ajuste-gramas"
          name="gramas"
          inputMode="numeric"
          required
          placeholder="-200"
          className="field font-mono"
        />
      </Field>
      <p id="ajuste-dica" className="text-sm text-muted">
        Use um número negativo para saída. O ajuste pede motivo e fica fora da média.
      </p>
      <Field id="ajuste-motivo" label="Motivo">
        <input id="ajuste-motivo" name="motivo" required className="field" />
      </Field>
      <FormError id="ajuste-erro" message={adjustmentState?.error} />
      <button
        type="submit"
        className="btn-primary inline-flex h-11 items-center justify-center text-sm disabled:opacity-60"
        disabled={adjustmentPending}
        aria-busy={adjustmentPending}
      >
        {adjustmentPending ? "Ajustando…" : "Ajustar saldo"}
      </button>
    </form>
  )
}

export function FilamentForms({ today }: { today: string }) {
  return (
    <div className="mt-10 flex max-w-[720px] flex-col gap-10">
      <div>
        <h2 className="mb-4 text-base text-ink">Lançar compra</h2>
        <FilamentPurchaseForm today={today} />
      </div>
      <div className="border-t border-line pt-10">
        <h2 className="mb-4 text-base text-ink">Ajustar saldo</h2>
        <FilamentAdjustForm />
      </div>
    </div>
  )
}
