"use client"

import { useActionState } from "react"
import { connectAccount, type ActionState } from "@/app/(loja)/redes/actions"

export function ConnectButton({ kind, label }: { kind: string; label: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(connectAccount, null)

  return (
    <form action={action} className="flex flex-col items-start gap-2">
      <input type="hidden" name="kind" value={kind} />
      {state?.error ? (
        <p role="alert" className="max-w-xs rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure">
          {state.error}
        </p>
      ) : null}
      <button
        type="submit"
        className="btn-primary inline-flex h-11 items-center justify-center px-4 text-sm disabled:opacity-60"
        disabled={pending}
        aria-busy={pending}
      >
        {pending ? "Abrindo…" : label}
      </button>
    </form>
  )
}
