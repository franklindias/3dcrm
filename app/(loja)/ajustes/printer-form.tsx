"use client"

import { useActionState, useEffect, useRef } from "react"
import { savePrinter, type FieldState } from "./actions"

const fields = [
  {
    id: "purchase_price",
    label: "Preço de compra",
    hint: "Reais pagos na máquina. Exemplo: 3.000,00.",
    inputMode: "decimal" as const,
  },
  {
    id: "useful_life_hours",
    label: "Vida útil",
    hint: "Horas inteiras. Zero não grava.",
    inputMode: "numeric" as const,
  },
  {
    id: "watts",
    label: "Potência",
    hint: "Watts da máquina. Exemplo: 120.",
    inputMode: "numeric" as const,
  },
]

export function PrinterForm({ returnTo }: { returnTo?: string }) {
  const [state, action, pending] = useActionState<FieldState, FormData>(savePrinter, null)
  const formRef = useRef<HTMLFormElement>(null)
  const invalidField = state && "error" in state ? state.field : null
  const saved = Boolean(state && "saved" in state)

  useEffect(() => {
    if (saved) formRef.current?.reset()
  }, [saved, state])

  useEffect(() => {
    if (!invalidField) return
    document.getElementById(invalidField)?.focus()
  }, [invalidField, state])

  return (
    <form ref={formRef} action={action} className="flex flex-col gap-4">
      {returnTo ? <input type="hidden" name="retorno" value={returnTo} /> : null}
      <div className="flex flex-col gap-2">
        <label htmlFor="name" className="text-sm text-ink">
          Nome
        </label>
        <input
          id="name"
          name="name"
          type="text"
          autoComplete="off"
          required
          maxLength={80}
          aria-invalid={invalidField === "name" || undefined}
          aria-describedby={invalidField === "name" ? "name-dica impressora-erro" : "name-dica"}
          className="field"
        />
        <p id="name-dica" className="text-sm text-muted">
          Como a máquina aparece na escolha. Exemplo: Bambu.
        </p>
      </div>
      {fields.map((field) => {
        const invalid = invalidField === field.id
        const hintId = `${field.id}-dica`
        return (
          <div key={field.id} className="flex flex-col gap-2">
            <label htmlFor={field.id} className="text-sm text-ink">
              {field.label}
            </label>
            <input
              id={field.id}
              name={field.id}
              type="text"
              inputMode={field.inputMode}
              autoComplete="off"
              spellCheck={false}
              required
              aria-invalid={invalid || undefined}
              aria-describedby={invalid ? `${hintId} impressora-erro` : hintId}
              className="field font-mono"
            />
            <p id={hintId} className="text-sm text-muted">
              {field.hint}
            </p>
          </div>
        )
      })}
      {state && "error" in state ? (
        <p
          id="impressora-erro"
          tabIndex={-1}
          role="alert"
          className="rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure"
        >
          {state.error}
        </p>
      ) : null}
      {saved ? (
        <p role="status" className="rounded-[6px] bg-[#EDF3EC] px-3 py-2 text-sm text-[#346538]">
          Impressora salva
        </p>
      ) : null}
      <button
        type="submit"
        className="btn-primary inline-flex h-11 items-center justify-center self-start px-4 text-sm disabled:opacity-60"
        disabled={pending}
        aria-busy={pending}
      >
        {pending ? "Salvando…" : "Salvar impressora"}
      </button>
    </form>
  )
}
