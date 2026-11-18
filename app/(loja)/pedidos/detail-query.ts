export type OrderDetailPart = "itens" | "pagamento" | "producao" | "arquivos"

export type OrderDetailParams = {
  aviso?: string
  erro?: string
  parte?: string
  pagar?: string
}

export type OrderDetailState = {
  part: OrderDetailPart
  paying: boolean
  notice?: string
  error?: string
}

const parts: Record<string, OrderDetailPart> = {
  itens: "itens",
  pagamento: "pagamento",
  producao: "producao",
  arquivos: "arquivos",
}

export function parseOrderDetail(params: OrderDetailParams, orderId: number): OrderDetailState {
  return {
    part: parts[params.parte ?? ""] ?? "itens",
    paying: params.pagar === "1",
    notice: params.aviso,
    error: params.erro,
  }
}

export function orderDetailHref(
  orderId: number,
  patch?: Partial<{ part: OrderDetailPart; paying: boolean; notice?: string }>,
): string {
  const next = new URLSearchParams()
  const part = patch?.part ?? "itens"
  if (part !== "itens") next.set("parte", part)
  if (patch?.paying) next.set("pagar", "1")
  if (patch?.notice) next.set("aviso", patch.notice)
  const query = next.toString()
  return query ? `/pedidos/${orderId}?${query}` : `/pedidos/${orderId}`
}

export type OrderPanelHref = (
  patch?: Partial<{ part: OrderDetailPart; paying: boolean; notice?: string }>,
) => string

export function orderPanelSegments(href: OrderPanelHref) {
  return [
    { id: "itens", label: "Pedido", href: href({ part: "itens" }) },
    { id: "pagamento", label: "Pagamento", href: href({ part: "pagamento" }) },
    { id: "producao", label: "Produção", href: href({ part: "producao" }) },
    { id: "arquivos", label: "Arquivos", href: href({ part: "arquivos" }) },
  ] as const
}

export const orderDetailSegments = (orderId: number) =>
  orderPanelSegments((patch) => orderDetailHref(orderId, patch))