export type EstoqueTab = "filamento" | "insumo"

export type EstoqueDrawer = "compra" | "ajuste" | "minimo"

export type EstoqueParams = {
  aba?: string
  ok?: string
  gaveta?: string
}

export type EstoqueState = {
  tab: EstoqueTab
  drawer: EstoqueDrawer | null
  notice?: string
}

const notices: Record<string, string> = {
  compra: "Compra lançada",
  ajuste: "Saldo ajustado",
  minimo: "Mínimo salvo",
}

export function parseEstoque(params: EstoqueParams): EstoqueState {
  const tab: EstoqueTab = params.aba === "insumo" ? "insumo" : "filamento"
  const drawer: EstoqueDrawer | null =
    params.gaveta === "compra" || params.gaveta === "ajuste" || params.gaveta === "minimo" ? params.gaveta : null
  const notice = params.ok ? notices[params.ok] ?? params.ok : undefined
  return { tab, drawer, notice }
}

export function estoqueHref(
  state: EstoqueState,
  patch: Partial<EstoqueState> & { drawer?: EstoqueDrawer | null } = {},
): string {
  const next: EstoqueState = {
    tab: patch.tab ?? state.tab,
    drawer: patch.drawer === null ? null : patch.drawer ?? state.drawer,
    notice: patch.notice ?? state.notice,
  }
  const search = new URLSearchParams()
  if (next.tab !== "filamento") search.set("aba", next.tab)
  if (next.drawer) search.set("gaveta", next.drawer)
  if (next.notice) search.set("ok", next.notice)
  const query = search.toString()
  return query ? `/estoque?${query}` : "/estoque"
}