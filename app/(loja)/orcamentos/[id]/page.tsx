import { Navigate } from "react-router"
import { onlyStrings, useRouteParam, useRouteSearch } from "@/lib/page"

export default function Page() {
  const id = useRouteParam("id")
  const { aviso } = onlyStrings(useRouteSearch())
  const params = new URLSearchParams()
  if (/^[1-9]\d*$/.test(id)) params.set("orcamento", id)
  if (aviso) params.set("aviso", aviso)
  const query = params.toString()
  return <Navigate replace to={query ? `/orcamentos?${query}` : "/orcamentos"} />
}
