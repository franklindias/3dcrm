import type { OrderDetailPart } from "@/app/(loja)/pedidos/detail-query"
import { parseOrderDetail, type OrderDetailParams } from "@/app/(loja)/pedidos/detail-query"

export type FlowParams = OrderDetailParams & {
  pedido?: string
  orcamento?: string
  ok?: string
  texto?: string
}

const okText: Record<string, string> = {
  pronto: "Pedido pronto",
  entregue: "Pedido entregue",
  impressao: "Impressão começada",
  manipulacao: "Pedido em manipulação",
}

export type FlowState = {
  orderId: string | null
  quoteId: string | null
  part: OrderDetailPart
  paying: boolean
  notice?: string
  readyNotice: boolean
  okNotice: string | null
  balanceNotice: string | null
}

function idFrom(raw: string | undefined): string | null {
  if (!raw || !/^[1-9]\d*$/.test(raw)) return null
  return raw
}

export function parseFlow(params: FlowParams): FlowState {
  const orderId = idFrom(params.pedido)
  const detail = parseOrderDetail(params, orderId ? Number(orderId) : 0)
  return {
    orderId,
    quoteId: orderId ? null : idFrom(params.orcamento),
    part: detail.part,
    paying: Boolean(orderId && detail.paying),
    notice: detail.notice,
    readyNotice: params.ok === "pronto",
    okNotice: params.ok ? okText[params.ok] ?? null : null,
    balanceNotice: typeof params.texto === "string" && params.texto.trim() ? params.texto.trim() : null,
  }
}

export function flowHref(patch: {
  orderId?: string | null
  quoteId?: string | null
  part?: OrderDetailPart
  paying?: boolean
  notice?: string
  readyNotice?: boolean
} = {}): string {
  const params = new URLSearchParams()
  if (patch.orderId) {
    params.set("pedido", patch.orderId)
    const part = patch.part ?? "itens"
    if (part !== "itens") params.set("parte", part)
    if (patch.paying) params.set("pagar", "1")
  } else if (patch.quoteId) {
    params.set("orcamento", patch.quoteId)
  }
  if (patch.notice) params.set("aviso", patch.notice)
  if (patch.readyNotice) params.set("ok", "pronto")
  const query = params.toString()
  return query ? `/fluxo?${query}` : "/fluxo"
}

export function flowOrderHref(
  orderId: string,
  patch?: Partial<{ part: OrderDetailPart; paying: boolean; notice?: string }>,
): string {
  return flowHref({
    orderId,
    part: patch?.part ?? "itens",
    paying: patch?.paying,
    notice: patch?.notice,
  })
}

export const flowDrawerSearch = ["pedido", "orcamento", "parte", "pagar", "aviso", "ok", "texto"] as const
