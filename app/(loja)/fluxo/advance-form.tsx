"use client"

import { Check } from "@phosphor-icons/react"
import { useActionState, useEffect, useId, useRef } from "react"
import {
  deliverFromFlow,
  finishHandlingAction,
  finishPrintingAction,
  printOrderAction,
  type FlowFormState,
} from "@/app/(loja)/fluxo/actions"
import { decideStoredQuote, type QuoteFormState } from "@/app/(loja)/orcamentos/actions"
import type { FlowColumn } from "@/supabase/functions/_shared/domain"

const buttonClass =
  "inline-flex h-9 w-full items-center justify-center gap-2 rounded-[6px] border border-line bg-surface px-3 text-[13px] text-ink disabled:opacity-60"

function FormAlert({ error }: { error: string | undefined }) {
  const errorRef = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    if (error) errorRef.current?.focus()
  }, [error])

  if (!error) return null
  return (
    <p
      ref={errorRef}
      tabIndex={-1}
      role="alert"
      className="mt-2 rounded-[6px] bg-failure-bg px-2 py-1.5 text-[12px] text-failure"
    >
      {error}
    </p>
  )
}

function StepButton({ pending, label, pendingLabel }: { pending: boolean; label: string; pendingLabel: string }) {
  return (
    <button type="submit" className={buttonClass} disabled={pending} aria-busy={pending}>
      <Check size={16} weight="bold" aria-hidden="true" />
      {pending ? pendingLabel : label}
    </button>
  )
}

function AcceptQuoteForm({ quoteId }: { quoteId: number }) {
  const [state, action, pending] = useActionState<QuoteFormState, FormData>(decideStoredQuote, null)
  return (
    <form action={action} className="mt-3 border-t border-line pt-3">
      <input type="hidden" name="quote_id" value={quoteId} />
      <input type="hidden" name="retorno" value="/fluxo" />
      <button
        type="submit"
        name="acao"
        value="aceitar"
        className={buttonClass}
        disabled={pending}
        aria-busy={pending}
      >
        <Check size={16} weight="bold" aria-hidden="true" />
        {pending ? "Aceitando…" : "Aceitar"}
      </button>
      <FormAlert error={state?.error} />
    </form>
  )
}

function PrintForm({
  orderId,
  printers,
}: {
  orderId: number
  printers: { id: number; name: string }[]
}) {
  const [state, action, pending] = useActionState<FlowFormState, FormData>(printOrderAction, null)
  const printerField = useId()
  const ready = printers.length > 0
  return (
    <form action={action} className="mt-3 flex flex-col gap-2 border-t border-line pt-3">
      <input type="hidden" name="order_id" value={orderId} />
      {ready ? (
        <div className="flex flex-col gap-1">
          <label htmlFor={printerField} className="text-[13px] text-ink">
            Impressora
          </label>
          <select
            id={printerField}
            name="printer_id"
            className="field"
            required
            defaultValue={printers.length === 1 ? String(printers[0].id) : ""}
          >
            {printers.length === 1 ? null : <option value="">Escolha</option>}
            {printers.map((printer) => (
              <option key={printer.id} value={printer.id}>
                {printer.name}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <p className="text-[13px] leading-5 text-muted">Cadastre uma impressora em Ajustes para imprimir.</p>
      )}
      <button type="submit" className={buttonClass} disabled={pending || !ready} aria-busy={pending}>
        <Check size={16} weight="bold" aria-hidden="true" />
        {pending ? "Imprimindo…" : "Imprimir"}
      </button>
      <FormAlert error={state?.error} />
    </form>
  )
}

function OrderStepForm({
  action,
  orderId,
  label,
  pendingLabel,
}: {
  action: (state: FlowFormState, formData: FormData) => Promise<FlowFormState>
  orderId: number
  label: string
  pendingLabel: string
}) {
  const [state, formAction, pending] = useActionState<FlowFormState, FormData>(action, null)
  return (
    <form action={formAction} className="mt-3 border-t border-line pt-3">
      <input type="hidden" name="order_id" value={orderId} />
      <StepButton pending={pending} label={label} pendingLabel={pendingLabel} />
      <FormAlert error={state?.error} />
    </form>
  )
}

export function FlowAdvance({
  column,
  kind,
  id,
  printers,
}: {
  column: FlowColumn
  kind: "quote" | "order"
  id: number
  printers: { id: number; name: string }[]
}) {
  if (column === "delivered") return null
  if (kind === "quote") return <AcceptQuoteForm quoteId={id} />
  if (column === "waiting_print") return <PrintForm orderId={id} printers={printers} />
  if (column === "printing") {
    return (
      <OrderStepForm
        action={finishPrintingAction}
        orderId={id}
        label="Para manipulação"
        pendingLabel="Concluindo…"
      />
    )
  }
  if (column === "handling") {
    return (
      <OrderStepForm
        action={finishHandlingAction}
        orderId={id}
        label="Marcar pronto"
        pendingLabel="Marcando…"
      />
    )
  }
  if (column === "ready") {
    return (
      <OrderStepForm
        action={deliverFromFlow}
        orderId={id}
        label="Marcar entrega"
        pendingLabel="Entregando…"
      />
    )
  }
  return null
}
