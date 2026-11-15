export type AjustesTab = "loja" | "impressoras"

export type AjustesParams = {
  aba?: string
  novo?: string
}

export type AjustesState = {
  tab: AjustesTab
  creatingPrinter: boolean
}

export function parseAjustes(params: AjustesParams): AjustesState {
  const tab = params.aba === "impressoras" ? "impressoras" : "loja"
  return { tab, creatingPrinter: params.novo === "1" }
}

export function ajustesHref(
  state: AjustesState,
  patch: Partial<Pick<AjustesState, "tab" | "creatingPrinter">> = {},
): string {
  const tab = patch.tab ?? state.tab
  const creatingPrinter = patch.creatingPrinter ?? false
  const params = new URLSearchParams()
  if (tab !== "loja") params.set("aba", tab)
  if (creatingPrinter) params.set("novo", "1")
  const query = params.toString()
  return query ? `/ajustes?${query}` : "/ajustes"
}