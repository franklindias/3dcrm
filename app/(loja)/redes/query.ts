export type RedesTab = "publicar" | "contas" | "metricas"

export type RedesParams = {
  aba?: string
  aviso?: string
}

export type RedesState = {
  tab: RedesTab
  notice?: string
}

export function parseRedes(params: RedesParams): RedesState {
  const tab =
    params.aba === "contas" ? "contas" : params.aba === "metricas" ? "metricas" : "publicar"
  return { tab, notice: params.aviso }
}

export function redesHref(state: RedesState, patch: Partial<Pick<RedesState, "tab">> = {}): string {
  const tab = patch.tab ?? state.tab
  const params = new URLSearchParams()
  if (tab !== "publicar") params.set("aba", tab)
  if (state.notice) params.set("aviso", state.notice)
  const query = params.toString()
  return query ? `/redes?${query}` : "/redes"
}