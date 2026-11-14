import { redirect } from "next/navigation"
import { finishConnection } from "@/app/(loja)/redes/actions"

export const dynamic = "force-dynamic"

export default async function RetornoPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const alvo = first(params.alvo)
  const accountId = first(params.accountId)
  const failure = first(params.error)

  if (failure || !alvo) redirect("/redes?aviso=conexao-falhou")

  const connected = await finishConnection(alvo, accountId)
  redirect(connected ? "/redes?aviso=conectado" : "/redes?aviso=conexao-falhou")
}

function first(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0]
  return value
}
