"use client"

import { useActionState, useEffect, useRef } from "react"
import { archiveCustomer, type CustomerFormState } from "@/app/(loja)/clientes/actions"

export function ArchiveForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState<CustomerFormState, FormData>(archiveCustomer, null)
  const alertRef = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    if (state?.error) alertRef.current?.focus()
  }, [state])

  return (
    <form action={action} className="mt-8">
      <input type="hidden" name="id" value={id} />
      {state?.error ? (
        <p
          ref={alertRef}
          tabIndex={-1}
          role="alert"
          className="mb-4 rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure"
        >
          {state.error}
        </p>
      ) : null}
      <button
        type="submit"
        className="inline-flex h-11 items-center justify-center rounded-[6px] border border-line bg-surface px-4 text-sm text-ink disabled:opacity-60"
        disabled={pending}
        aria-busy={pending}
      >
        {pending ? "Arquivando…" : "Arquivar cliente"}
      </button>
    </form>
  )
}
