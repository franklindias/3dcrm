import { StatusChip, type StatusChipTone } from "@/components/status-chip"
import type { OrderListItem, OrderView } from "@/app/(loja)/pedidos/read"

export const orderStatusLabel: Record<OrderView["status"], string> = {
  draft: "Rascunho",
  confirmed: "Confirmado",
  canceled: "Cancelado",
  ready: "Pronto",
  delivered: "Entregue",
}

export function orderStatusTone(status: OrderView["status"]): StatusChipTone {
  if (status === "draft") return "draft"
  if (status === "canceled") return "canceled"
  if (status === "ready" || status === "delivered") return "ready"
  if (status === "confirmed") return "printing"
  return "neutral"
}

export function OrderStatusChip({ status }: { status: OrderListItem["status"] }) {
  return <StatusChip tone={orderStatusTone(status)}>{orderStatusLabel[status]}</StatusChip>
}