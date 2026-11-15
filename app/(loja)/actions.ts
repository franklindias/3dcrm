import { clientAction } from "@/lib/nav"
import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"

export const signOut = clientAction(async function signOut() {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  if (!data?.claims) redirect("/entrar")
  await supabase.auth.signOut()
  redirect("/entrar")
})
