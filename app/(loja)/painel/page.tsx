import type { Metadata } from "next"
import Link from "next/link"
import { readUnpaidProduction } from "@/app/(loja)/painel/read"
import { sections } from "@/lib/sections"

const section = sections[0]

export const metadata: Metadata = {
  title: section.label,
}

export const dynamic = "force-dynamic"

export default async function Page() {
  const unpaid = await readUnpaidProduction()

  return (
    <article className="enter">
      <h1 className="font-serif text-[2rem] leading-[1.1] tracking-[-0.03em] text-balance text-ink">
        {section.label}
      </h1>
      {unpaid.error ? (
        <p role="alert" className="mt-4 max-w-xl rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure">
          {unpaid.error}
        </p>
      ) : unpaid.orders.length > 0 ? (
        <ul className="mt-6 flex max-w-xl flex-col gap-4">
          {unpaid.orders.map((order) => (
            <li key={order.orderId} className="text-sm text-ink">
              <Link
                href={`/pedidos/${order.orderId}`}
                className="underline decoration-line underline-offset-4"
              >
                Pedido de {order.customerName}
              </Link>
              <span className="mt-1 block">{order.sentence}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <p className="mt-4 max-w-xl text-base leading-relaxed text-muted">{section.empty}</p>
    </article>
  )
}
