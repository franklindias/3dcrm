export type ProductionAction = "comecar" | "concluir" | "falha"

export type ProductionTab = "fila" | "reposicao"
export type ProductionFocus = "todos" | "atrasado" | "risco" | "aguardando"

export type ProductionRouteParams = {
  aviso?: string
  texto?: string
  fila?: string
  linha?: string
  tipo?: string
  aba?: string
  recorte?: string
}

export type ProductionDrawerState = {
  action: ProductionAction | null
  lineId: number | null
  kind: "order" | "replenishment"
  notice?: string
  balanceNotice?: string
}

export function parseProductionRoute(params: ProductionRouteParams): ProductionDrawerState {
  const action: ProductionAction | null =
    params.fila === "comecar" || params.fila === "concluir" || params.fila === "falha" ? params.fila : null
  const lineId = params.linha && /^[1-9]\d*$/.test(params.linha) ? Number(params.linha) : null
  return {
    action,
    lineId,
    kind: params.tipo === "reposicao" ? "replenishment" : "order",
    notice: params.aviso,
    balanceNotice: params.texto,
  }
}

export function productionHref(
  params: ProductionRouteParams,
  patch: Partial<ProductionRouteParams> & { clearDrawer?: boolean } = {},
): string {
  const { clearDrawer, ...rest } = patch
  const next: ProductionRouteParams = { ...params, ...rest }
  if (clearDrawer) {
    next.fila = undefined
    next.linha = undefined
    next.tipo = undefined
  }
  const search = new URLSearchParams()
  if (next.aviso) search.set("aviso", next.aviso)
  if (next.texto) search.set("texto", next.texto)
  if (next.fila) search.set("fila", next.fila)
  if (next.linha) search.set("linha", next.linha)
  if (next.tipo) search.set("tipo", next.tipo)
  if (next.aba === "reposicao") search.set("aba", "reposicao")
  if (next.recorte && next.recorte !== "todos") search.set("recorte", next.recorte)
  const query = search.toString()
  return query ? `/producao?${query}` : "/producao"
}

export function lineActionHref(
  params: ProductionRouteParams,
  action: ProductionAction,
  lineId: number,
  kind: "order" | "replenishment",
): string {
  return productionHref(params, {
    fila: action,
    linha: String(lineId),
    tipo: kind === "replenishment" ? "reposicao" : "pedido",
  })
}

export function productionTab(params: ProductionRouteParams): ProductionTab {
  return params.aba === "reposicao" ? "reposicao" : "fila"
}

export function productionFocus(params: ProductionRouteParams): ProductionFocus {
  if (params.recorte === "atrasado" || params.recorte === "risco" || params.recorte === "aguardando") {
    return params.recorte
  }
  return "todos"
}