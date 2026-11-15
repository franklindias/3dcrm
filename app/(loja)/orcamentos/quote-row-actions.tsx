"use client"

import { useActionState, useState } from "react"
import Link from "next/link"
import { decideStoredQuote, type QuoteFormState } from "@/app/(loja)/orcamentos/actions"
import type { QuoteListItem } from "@/app/(loja)/orcamentos/read"

export function QuoteRowActions({
  quote,
  returnTo,
}: {
  quote: Pick<QuoteListItem, "id" | "customerName" | "status" | "orderId">
  returnTo: string
}) {
  const [state, action, pending] = useActionState<QuoteFormState, FormData>(decideStoredQuote, null)
  const [intent, setIntent] = useState<"aceitar" | "recusar" | null>(null)

  if (quote.status === "accepted" && quote.orderId) {
    return (
      <Link
        href={`/pedidos/${quote.orderId}`}
        className="relative z-10 inline-flex h-8 items-center text-[13px] text-ink underline decoration-line underline-offset-4"
      >
        Abrir pedido
      </Link>
    )
  }

  if (quote.status !== "waiting") {
    return <span className="text-[13px] text-muted">—</span>
  }

  return (
    <form
      action={action}
      className="relative z-10 flex flex-col items-start gap-1"
      onSubmit={(event) => {
        const submitter = (event.nativeEvent as SubmitEvent).submitter
        if (!(submitter instanceof HTMLButtonElement)) return
        if (
          submitter.value === "recusar"
          && !window.confirm(`Recusar o orçamento de ${quote.customerName}? Ele fica como foi enviado.`)
        ) {
          event.preventDefault()
          return
        }
        if (submitter.value === "aceitar" || submitter.value === "recusar") {
          setIntent(submitter.value)
        }
      }}
    >
      <input type="hidden" name="quote_id" value={quote.id} />
      <input type="hidden" name="retorno" value={returnTo} />
      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          name="acao"
          value="aceitar"
          className="btn-primary inline-flex h-8 items-center px-2.5 text-[13px] disabled:opacity-60"
          disabled={pending}
          aria-busy={pending && intent === "aceitar"}
        >
          {pending && intent === "aceitar" ? "Aceitando…" : "Aceitar"}
        </button>
        <button
          type="submit"
          name="acao"
          value="recusar"
          className="inline-flex h-8 items-center rounded-[6px] border border-line px-2.5 text-[13px] text-ink disabled:opacity-60"
          disabled={pending}
          aria-busy={pending && intent === "recusar"}
        >
          {pending && intent === "recusar" ? "Recusando…" : "Recusar"}
        </button>
      </div>
      {state?.error ? (
        <p role="alert" className="max-w-56 text-[13px] text-failure">
          {state.error}
        </p>
      ) : null}
    </form>
  )
}
