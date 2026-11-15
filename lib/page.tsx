import { useEffect, useMemo, useState, type ReactNode } from "react"
import { useParams, useSearchParams, useLocation } from "react-router"
import NotFound from "@/app/not-found"
import { currentRevision, NotFoundSignal, RedirectSignal, subscribeRevision } from "@/lib/nav"

export type RouteSearch = Record<string, string | string[] | undefined>

export function useRouteSearch(): RouteSearch {
  const [params] = useSearchParams()
  const query = params.toString()
  return useMemo(() => {
    const search: RouteSearch = {}
    for (const key of new Set(params.keys())) {
      const values = params.getAll(key)
      search[key] = values.length > 1 ? values : values[0]
    }
    return search
  }, [params, query])
}

export function onlyStrings(search: RouteSearch): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {}
  for (const [key, value] of Object.entries(search)) {
    if (typeof value === "string") out[key] = value
  }
  return out
}

export function useRouteParam(name: string): string {
  const params = useParams()
  return params[name] ?? ""
}

export function pageTitle(title: string) {
  document.title = `${title} · 3D CRM`
}

export function usePageBody(
  load: () => Promise<ReactNode>,
  deps: readonly unknown[],
  pendingNode?: ReactNode,
  omitSearch: readonly string[] = [],
): ReactNode {
  const location = useLocation()
  const [params] = useSearchParams()
  const omitKey = omitSearch.join(",")
  const routeKey = useMemo(() => {
    const next = new URLSearchParams(params)
    for (const name of omitKey.split(",")) {
      if (name) next.delete(name)
    }
    const entries = [...next.entries()].sort(([left], [right]) => left.localeCompare(right))
    return `${location.pathname}?${new URLSearchParams(entries).toString()}`
  }, [location.pathname, params, omitKey])
  const key = `${routeKey}:${JSON.stringify(deps)}`

  const [revision, setRevision] = useState(currentRevision)
  useEffect(() => subscribeRevision(() => setRevision(currentRevision())), [])

  const [slot, setSlot] = useState<{ key: string; status: "loading" | "ready" | "missing" | "error"; node: ReactNode }>(
    { key, status: "loading", node: null },
  )

  useEffect(() => {
    let live = true
    const activeKey = key
    setSlot((current) => (current.key === activeKey ? current : { key: activeKey, status: "loading", node: null }))

    load()
      .then((node) => {
        if (live) setSlot({ key: activeKey, status: "ready", node })
      })
      .catch((error: unknown) => {
        if (!live) return
        if (error instanceof RedirectSignal) return
        if (error instanceof NotFoundSignal) {
          setSlot({ key: activeKey, status: "missing", node: null })
          return
        }
        setSlot({
          key: activeKey,
          status: "error",
          node: (
            <p role="alert" className="text-sm text-failure">
              Não foi possível carregar esta tela.
            </p>
          ),
        })
      })
    return () => {
      live = false
    }
  }, [revision, key])

  const current = slot.key === key ? slot : null
  const pending = slot.key !== key

  if (current?.status === "missing") return <NotFound />
  if (current?.status === "error") return current.node
  if (current?.status === "ready") return current.node

  if (pendingNode) return pendingNode

  if (pending && slot.status === "ready" && slot.node) {
    return (
      <>
        <p className="sr-only" role="status" aria-live="polite">
          Carregando…
        </p>
        {slot.node}
      </>
    )
  }

  return (
    <p role="status" className="text-sm text-muted">
      Carregando…
    </p>
  )
}