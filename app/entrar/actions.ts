import { clientAction } from "@/lib/nav"
import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"

export type SignInState = { error: string } | null

export const signIn = clientAction(async function signIn(_state: SignInState, formData: FormData): Promise<SignInState> {
  const email = String(formData.get("email") ?? "").trim()
  const password = String(formData.get("password") ?? "")

  if (!email || !password) {
    return { error: "Informe o e-mail e a senha." }
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({ email, password })

  if (error) {
    return { error: "E-mail ou senha não conferem. Tente de novo." }
  }

  redirect("/painel")
})
