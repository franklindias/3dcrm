"use client"

import { MagnifyingGlass } from "@phosphor-icons/react"
import Link from "next/link"
import { useEffect, useId, useRef, useState } from "react"
import { createClient } from "@/lib/supabase/server"

type SearchHit = {
  key: string
  kind: "Produto" | "Cliente" | "Pedido" | "Orçamento"
  label: string
  href: string
}

function asInt(value: number | string | null | undefined): number | null {
  if (value == null || value === "") return null
  const parsed = typeof value === "number" ? value : Number(value)
  if (!Number.isSafeInteger(parsed)) return null
  return parsed
}

function ilikePattern(raw: string): string {
  const escaped = raw.trim().replace(/[%_\\,]/g, (ch) => `\\${ch}`)
  return `%${escaped}%`
}

function customerName(value: unknown): string {
  const row = Array.isArray(value) ? value[0] : value
  if (!row || typeof row !== "object" || !("name" in row)) return ""
  const name = (row as { name?: unknown }).name
  return typeof name === "string" ? name.trim() : ""
}

async function searchAll(query: string, generation: number, latest: () => number): Promise<SearchHit[] | "stale"> {
  const trimmed = query.trim()
  if (!trimmed) return []
  if (generation !== latest()) return "stale"

  const supabase = await createClient()
  const pattern = ilikePattern(trimmed)
  const idQuery = asInt(trimmed)

  const [products, customersByName, customersByPhone, ordersByNumber, quotesByNumber] = await Promise.all([
    supabase.from("products").select("id, name").is("archived_at", null).ilike("name", pattern).limit(8),
    supabase.from("customers").select("id, name, phone").is("archived_at", null).ilike("name", pattern).limit(8),
    supabase.from("customers").select("id, name, phone").is("archived_at", null).ilike("phone", pattern).limit(8),
    idQuery == null
      ? Promise.resolve({ data: [], error: null })
      : supabase.from("orders").select("id, customers(name)").eq("id", idQuery).limit(1),
    idQuery == null
      ? Promise.resolve({ data: [], error: null })
      : supabase.from("quotes").select("id, customers(name)").eq("id", idQuery).limit(1),
  ])

  if (generation !== latest()) return "stale"

  if (products.error || customersByName.error || customersByPhone.error || ordersByNumber.error || quotesByNumber.error) {
    throw new Error("search failed")
  }

  const customerRows = new Map<number, { name: string }>()
  for (const source of [customersByName.data, customersByPhone.data]) {
    for (const row of source ?? []) {
      const id = asInt((row as { id: number | string }).id)
      if (id == null) continue
      customerRows.set(id, { name: String((row as { name: string }).name) })
    }
  }

  const customerIds = [...customerRows.keys()]
  let ordersByCustomer: { data: unknown[] | null; error: unknown } = { data: [], error: null }
  let quotesByCustomer: { data: unknown[] | null; error: unknown } = { data: [], error: null }
  if (customerIds.length > 0) {
    ;[ordersByCustomer, quotesByCustomer] = await Promise.all([
      supabase.from("orders").select("id, customer_id, customers(name)").in("customer_id", customerIds).limit(8),
      supabase.from("quotes").select("id, customer_id, customers(name)").in("customer_id", customerIds).limit(8),
    ])
    if (generation !== latest()) return "stale"
    if (ordersByCustomer.error || quotesByCustomer.error) throw new Error("search failed")
  }

  const hits: SearchHit[] = []
  const seen = new Set<string>()

  function push(hit: SearchHit) {
    if (seen.has(hit.key)) return
    seen.add(hit.key)
    hits.push(hit)
  }

  for (const row of products.data ?? []) {
    const id = asInt((row as { id: number | string }).id)
    if (id == null) continue
    push({ key: `produto-${id}`, kind: "Produto", label: String((row as { name: string }).name), href: `/produtos/${id}` })
  }
  for (const [id, customer] of customerRows) {
    push({ key: `cliente-${id}`, kind: "Cliente", label: customer.name, href: `/clientes/${id}` })
  }
  for (const source of [ordersByNumber.data, ordersByCustomer.data]) {
    for (const row of source ?? []) {
      const id = asInt((row as { id: number | string }).id)
      if (id == null) continue
      const name = customerName((row as { customers: unknown }).customers) || "Cliente"
      push({ key: `pedido-${id}`, kind: "Pedido", label: `${id} · ${name}`, href: `/pedidos/${id}` })
    }
  }
  for (const source of [quotesByNumber.data, quotesByCustomer.data]) {
    for (const row of source ?? []) {
      const id = asInt((row as { id: number | string }).id)
      if (id == null) continue
      const name = customerName((row as { customers: unknown }).customers) || "Cliente"
      push({ key: `orcamento-${id}`, kind: "Orçamento", label: `${id} · ${name}`, href: `/orcamentos?orcamento=${id}` })
    }
  }

  return hits.slice(0, 12)
}

export function GlobalSearch() {
  const listId = useId()
  const [query, setQuery] = useState("")
  const [hits, setHits] = useState<SearchHit[]>([])
  const [status, setStatus] = useState<"idle" | "loading" | "empty" | "ready" | "error">("idle")
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)
  const generationRef = useRef(0)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!query.trim()) {
      setHits([])
      setStatus("idle")
      setOpen(false)
      return
    }
    const generation = ++generationRef.current
    setStatus("loading")
    setHits([])
    setOpen(true)

    const handle = window.setTimeout(() => {
      searchAll(query, generation, () => generationRef.current)
        .then((next) => {
          if (next === "stale") return
          setHits(next)
          setStatus(next.length === 0 ? "empty" : "ready")
          setOpen(true)
        })
        .catch(() => {
          if (generation !== generationRef.current) return
          setHits([])
          setStatus("error")
          setOpen(true)
        })
    }, 250)
    return () => window.clearTimeout(handle)
  }, [query])

  useEffect(() => {
    function onPointer(event: MouseEvent) {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false)
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false)
        inputRef.current?.blur()
      }
    }
    document.addEventListener("pointerdown", onPointer)
    window.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("pointerdown", onPointer)
      window.removeEventListener("keydown", onKey)
    }
  }, [])

  return (
    <div ref={wrapRef} className="relative min-w-0 flex-1 max-w-md">
      <label htmlFor="busca-global" className="sr-only">
        Buscar produto, cliente, pedido ou orçamento
      </label>
      <div className="relative">
        <MagnifyingGlass
          size={16}
          weight="bold"
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
        />
        <input
          ref={inputRef}
          id="busca-global"
          type="search"
          value={query}
          autoComplete="off"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          onChange={(event) => setQuery(event.target.value)}
          onFocus={() => {
            if (query.trim()) setOpen(true)
          }}
          className="field field--leading-icon h-10 w-full min-w-0 text-sm"
          placeholder="Buscar…"
        />
      </div>
      {open ? (
        <div
          id={listId}
          role="listbox"
          className="absolute z-40 mt-1 max-h-80 w-full overflow-y-auto rounded-[10px] border border-line bg-surface p-1 shadow-lg max-[719px]:fixed max-[719px]:inset-x-3 max-[719px]:top-[calc(52px+env(safe-area-inset-top,0px))] max-[719px]:mt-0 max-[719px]:w-auto"
        >
          {status === "loading" ? (
            <p role="status" className="px-3 py-2 text-sm text-muted">
              Buscando…
            </p>
          ) : null}
          {status === "error" ? (
            <p role="alert" className="px-3 py-2 text-sm text-failure">
              Não foi possível buscar agora. Tente de novo.
            </p>
          ) : null}
          {status === "empty" ? (
            <p role="status" className="px-3 py-2 text-sm text-muted">
              Nada encontrado com esse texto.
            </p>
          ) : null}
          {status === "ready"
            ? hits.map((hit) => (
                <Link
                  key={hit.key}
                  href={hit.href}
                  role="option"
                  className="flex min-h-10 items-center justify-between gap-2 rounded-[8px] px-3 py-2 text-sm hover:bg-canvas"
                  onClick={() => {
                    setOpen(false)
                    setQuery("")
                  }}
                >
                  <span className="min-w-0 truncate text-ink">{hit.label}</span>
                  <span className="shrink-0 text-xs text-muted">{hit.kind}</span>
                </Link>
              ))
            : null}
        </div>
      ) : null}
    </div>
  )
}