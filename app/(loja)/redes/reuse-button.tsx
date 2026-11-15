"use client"

import { useActionState } from "react"
import { reuseAccounts, type ActionState } from "@/app/(loja)/redes/actions"

export function ReuseButton() {
  const [state, action, pending] = useActionState<ActionState, FormData>(reuseAccounts, null)

  return (
    <form action={action} className="mt-4 flex flex-col items-start gap-2">
      {state?.error ? (
        <p role="alert" className="max-w-md rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure">
          {state.error}
        </p>
      ) : null}
      <button
        type="submit"
        className="btn-primary inline-flex h-11 items-center justify-center px-4 text-sm disabled:opacity-60"
        disabled={pending}
        aria-busy={pending}
      >
        {pending ? "Buscando…" : "Usar contas já conectadas"}
      </button>
    </form>
  )
}
