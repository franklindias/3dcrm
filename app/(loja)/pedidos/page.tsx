import type { Metadata } from "next"
import Link from "next/link"
import { formatConfirmedAt, readOrders } from "@/app/(loja)/pedidos/read"
import { sections } from "@/lib/sections"
import { formatCents } from "@/lib/money"

const section = sections.find((item) => item.href === "/pedidos") ?? sections[3]

export const metadata: Metadata = {
  title: section.label,
}

export const dynamic = "force-dynamic"

const statusLabel = {
  draft: "Rascunho",
  confirmed: "Confirmado",
  canceled: "Cancelado",
  ready: "Pronto",
  delivered: "Entregue",
} as const

export default async function Page() {
  const read = await readOrders()

  return (
    <article className="enter">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-serif text-[2rem] leading-[1.1] tracking-[-0.03em] text-balance text-ink">
          {section.label}
        </h1>
        <Link href="/pedidos/novo" className="btn-primary inline-flex h-11 items-center px-4 text-sm">
          Novo pedido
        </Link>
      </div>
      {read.error ? (
        <p role="alert" className="mt-6 max-w-xl rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure">
          {read.error}
        </p>
      ) : read.orders.length === 0 ? (
        <p className="mt-6 max-w-xl text-base leading-relaxed text-muted">{section.empty}</p>
      ) : (
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[36rem] border-collapse text-left text-sm">
            <caption className="sr-only">Pedidos da loja</caption>
            <thead className="text-muted">
              <tr>
                <th scope="col" className="border-b border-line py-2 pe-4 font-normal">
                  Cliente
                </th>
                <th scope="col" className="border-b border-line py-2 pe-4 font-normal">
                  Situação
                </th>
                <th scope="col" className="border-b border-line py-2 pe-4 text-right font-normal">
                  Total
                </th>
                <th scope="col" className="border-b border-line py-2 font-normal">
                  Confirmação
                </th>
              </tr>
            </thead>
            <tbody>
              {read.orders.map((order) => (
                <tr key={order.id}>
                  <td className="border-b border-line py-3 pe-4">
                    <Link
                      href={`/pedidos/${order.id}`}
                      className="text-ink underline decoration-line underline-offset-4"
                    >
                      {order.customerName}
                    </Link>
                  </td>
                  <td className="border-b border-line py-3 pe-4 text-ink">{statusLabel[order.status]}</td>
                  <td className="border-b border-line py-3 pe-4 text-right font-mono text-ink">
                    {formatCents(order.totalCents)}
                  </td>
                  <td className="border-b border-line py-3 text-ink">
                    {order.confirmedAt ? formatConfirmedAt(order.confirmedAt) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </article>
  )
}
