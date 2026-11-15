import { finishConnection } from "@/app/(loja)/redes/actions"
import { usePageBody, useRouteSearch, type RouteSearch } from "@/lib/page"
import { redirect } from "next/navigation"

export default function RetornoPage() {
  const searchParams = useRouteSearch()
  return usePageBody(() => renderPage(searchParams), [searchParams])
}

async function renderPage(params: RouteSearch) {
  const alvo = first(params.alvo)
  const accountId = first(params.accountId)
  const failure = first(params.error)

  if (failure || !alvo) redirect("/redes?aviso=conexao-falhou")

  const connected = await finishConnection(alvo, accountId)
  redirect(connected ? "/redes?aviso=conectado" : "/redes?aviso=conexao-falhou")
  return null
}

function first(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0]
  return value
}
