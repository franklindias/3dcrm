"use client"

import { useActionState, useEffect, useRef } from "react"
import { recordExpense, type ExpenseFormState } from "@/app/(loja)/gastos/actions"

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

export function ExpenseForm({ today, returnTo }: { today: string; returnTo: string }) {
  const [state, action, pending] = useActionState<ExpenseFormState, FormData>(recordExpense, null)
  const errorRef = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    if (state?.error) errorRef.current?.focus()
  }, [state])

  return (
    <form action={action} className="flex flex-col gap-4" autoComplete="off">
      <input type="hidden" name="retorno" value={returnTo} />
      <Field id="gasto-valor" label="Valor">
        <input
          id="gasto-valor"
          name="valor"
          required
          inputMode="decimal"
          placeholder="1500,00"
          aria-invalid={state?.error ? true : undefined}
          aria-describedby={state?.error ? "gasto-erro" : undefined}
          className="field font-mono"
        />
      </Field>
      <Field id="gasto-data" label="Data">
        <input id="gasto-data" name="data" type="date" required defaultValue={today} className="field" />
      </Field>
      <Field id="gasto-categoria" label="Categoria">
        <select id="gasto-categoria" name="categoria" required defaultValue="rent" className="field">
          <option value="rent">Aluguel</option>
          <option value="electricity">Luz da loja</option>
          <option value="internet">Internet</option>
          <option value="maintenance">Manutenção</option>
          <option value="marketing">Marketing</option>
        </select>
      </Field>
      {state?.error ? (
        <p
          id="gasto-erro"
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
        className="btn-primary inline-flex h-11 items-center justify-center self-start px-4 text-sm disabled:opacity-60"
        disabled={pending}
        aria-busy={pending}
      >
        {pending ? "Lançando…" : "Lançar gasto"}
      </button>
    </form>
  )
}