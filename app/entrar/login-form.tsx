"use client"

import { useActionState, useEffect, useRef } from "react"
import { signIn, type SignInState } from "@/app/entrar/actions"

export function LoginForm() {
  const [state, action, pending] = useActionState<SignInState, FormData>(signIn, null)
  const alertRef = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    if (state?.error) alertRef.current?.focus()
  }, [state])

  return (
    <form action={action} className="mt-8 flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <label htmlFor="email" className="text-sm text-ink">
          E-mail
        </label>
        <input
          id="email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          spellCheck={false}
          required
          aria-invalid={state?.error ? true : undefined}
          aria-describedby={state?.error ? "entrar-erro" : undefined}
          className="field"
        />
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="password" className="text-sm text-ink">
          Senha
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          aria-invalid={state?.error ? true : undefined}
          aria-describedby={state?.error ? "entrar-erro" : undefined}
          className="field"
        />
      </div>
      {state?.error ? (
        <p
          id="entrar-erro"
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
        className="btn-primary mt-2 inline-flex h-11 items-center justify-center text-sm disabled:opacity-60"
        disabled={pending}
        aria-busy={pending}
      >
        {pending ? "Entrando…" : "Entrar"}
      </button>
    </form>
  )
}
