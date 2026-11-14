import type { Metadata } from "next"
import { LoginForm } from "@/app/entrar/login-form"

export const metadata: Metadata = {
  title: "Entrar",
}

export default function EntrarPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas px-4 py-16">
      <div className="w-full max-w-[400px]">
        <p translate="no" className="text-sm text-muted">
          3D CRM
        </p>
        <h1 className="mt-3 text-xl font-medium leading-snug text-balance text-ink">
          Entrar
        </h1>
        <p className="mt-3 text-base leading-relaxed text-muted">Use a conta da loja.</p>
        <LoginForm />
      </div>
    </main>
  )
}
