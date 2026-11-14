import { redirect } from "next/navigation"
import { Shell } from "@/components/shell"
import { createClient } from "@/lib/supabase/server"

export const dynamic = "force-dynamic"

export default async function LojaLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  if (!data?.claims) redirect("/entrar")

  const email = typeof data.claims.email === "string" ? data.claims.email : "Conta da loja"

  return <Shell email={email}>{children}</Shell>
}
