"use client"

import { useActionState, useEffect, useRef, useState } from "react"
import { saveCustomer, type CustomerFormState } from "@/app/(loja)/clientes/actions"
import { MONTHS } from "@/app/(loja)/clientes/months"
import type { Customer } from "@/supabase/functions/_shared/domain"

export function CustomerForm({
  customer,
  returnTo,
}: {
  customer?: Pick<Customer, "id" | "name" | "phone" | "birthday">
  returnTo: string
}) {
  const [state, action, pending] = useActionState<CustomerFormState, FormData>(saveCustomer, null)
  const [name, setName] = useState(customer?.name ?? "")
  const [phone, setPhone] = useState(customer?.phone ?? "")
  const [day, setDay] = useState(customer?.birthday ? String(customer.birthday.day) : "")
  const [month, setMonth] = useState(customer?.birthday ? String(customer.birthday.month) : "")
  const alertRef = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    if (state?.error) alertRef.current?.focus()
  }, [state])

  return (
    <form action={action} className="flex flex-col gap-4">
      {customer ? <input type="hidden" name="id" value={customer.id} /> : null}
      <input type="hidden" name="retorno" value={returnTo} />
      <div className="flex flex-col gap-2">
        <label htmlFor="cliente-nome" className="text-sm text-ink">
          Nome
        </label>
        <input
          id="cliente-nome"
          name="name"
          type="text"
          autoComplete="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
          aria-invalid={state?.error ? true : undefined}
          aria-describedby={state?.error ? "cliente-erro" : undefined}
          className="field"
        />
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="cliente-telefone" className="text-sm text-ink">
          Telefone
        </label>
        <input
          id="cliente-telefone"
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          required
          spellCheck={false}
          aria-invalid={state?.error ? true : undefined}
          aria-describedby={state?.error ? "cliente-erro" : undefined}
          className="field"
        />
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm text-ink">Aniversário</legend>
        <p id="aniversario-ajuda" className="text-sm text-muted">
          Opcional. Só o dia e o mês, sem o ano.
        </p>
        <div className="grid gap-4 min-[720px]:grid-cols-2">
          <div className="flex flex-col gap-2">
            <label htmlFor="cliente-dia" className="text-sm text-ink">
              Dia
            </label>
            <input
              id="cliente-dia"
              name="birthday_day"
              type="text"
              inputMode="numeric"
              value={day}
              onChange={(event) => setDay(event.target.value)}
              autoComplete="bday-day"
              aria-invalid={state?.error ? true : undefined}
              aria-describedby={state?.error ? "cliente-erro aniversario-ajuda" : "aniversario-ajuda"}
              className="field"
            />
          </div>
          <div className="flex flex-col gap-2">
            <label htmlFor="cliente-mes" className="text-sm text-ink">
              Mês
            </label>
            <select
              id="cliente-mes"
              name="birthday_month"
              value={month}
              onChange={(event) => setMonth(event.target.value)}
              autoComplete="bday-month"
              aria-invalid={state?.error ? true : undefined}
              aria-describedby={state?.error ? "cliente-erro aniversario-ajuda" : "aniversario-ajuda"}
              className="field"
            >
              <option value="">Sem mês</option>
              {MONTHS.map((label, index) => (
                <option key={label} value={index + 1}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </fieldset>
      {state?.error ? (
        <p
          id="cliente-erro"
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
        className="btn-primary inline-flex h-11 items-center justify-center px-4 text-sm disabled:opacity-60"
        disabled={pending}
        aria-busy={pending}
      >
        {pending ? "Salvando…" : "Salvar cliente"}
      </button>
    </form>
  )
}
