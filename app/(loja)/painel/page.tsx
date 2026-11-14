import type { Metadata } from "next"
import Link from "next/link"
import { periodFromQuery, readPanel, readUnpaidProduction, type PanelPeriod } from "@/app/(loja)/painel/read"
import { formatCents } from "@/lib/money"
import { sections } from "@/lib/sections"
import type { PanelFigures } from "@/supabase/functions/_shared/domain"

const section = sections[0]

export const metadata: Metadata = {
  title: section.label,
}

export const dynamic = "force-dynamic"

const periods: { kind: PanelPeriod; query: string; label: string }[] = [
  { kind: "today", query: "hoje", label: "Hoje" },
  { kind: "seven_days", query: "7-dias", label: "7 dias" },
  { kind: "month", query: "mes", label: "Mês" },
]

const queueStatus = {
  waiting: "Aguardando",
  printing: "Produzindo",
  ready: "Pronto",
} as const

const figures: {
  key: keyof PanelFigures
  label: string
  span: string
  size: string
}[] = [
  { key: "soldCents", label: "Vendido", span: "min-[960px]:col-span-7", size: "text-[3rem]" },
  { key: "receivedCents", label: "Recebido", span: "min-[960px]:col-span-5", size: "text-[2rem]" },
  { key: "receivableCents", label: "A receber", span: "min-[960px]:col-span-5", size: "text-[2rem]" },
  { key: "spentCents", label: "Gastos", span: "min-[960px]:col-span-7", size: "text-[2rem]" },
]

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ periodo?: string | string[] }>
}) {
  const { periodo } = await searchParams
  const period = periodFromQuery(periodo)
  const [unpaid, panel] = await Promise.all([readUnpaidProduction(), readPanel(period)])
  const count = new Intl.NumberFormat("pt-BR")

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
      <nav aria-label="Período" className="mt-8 flex gap-6 text-sm">
        {periods.map((item) => {
          const current = item.kind === period
          return (
            <Link
              key={item.kind}
              href={`/painel?periodo=${item.query}`}
              aria-current={current ? "page" : undefined}
              className={
                current
                  ? "border-b-2 border-ink pb-1 text-ink"
                  : "border-b-2 border-transparent pb-1 text-muted"
              }
            >
              {item.label}
            </Link>
          )
        })}
      </nav>
      {panel.error ? (
        <p role="alert" className="mt-4 max-w-xl rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure">
          {panel.error}
        </p>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-4 min-[960px]:grid-cols-12">
          {figures.map((figure) => (
            <section
              key={figure.key}
              aria-labelledby={`painel-${figure.key}`}
              className={`rounded-[8px] border border-line bg-surface p-6 ${figure.span}`}
            >
              <h2 id={`painel-${figure.key}`} className="text-sm text-muted">
                {figure.label}
              </h2>
              <p
                data-figure={figure.key}
                className={`mt-3 font-mono tabular-nums leading-none text-ink ${figure.size}`}
              >
                {formatCents(panel.figures[figure.key])}
              </p>
            </section>
          ))}
          <section aria-labelledby="painel-fila" className="rounded-[8px] border border-line bg-surface p-6 min-[960px]:col-span-7">
            <h2 id="painel-fila" className="font-serif text-[1.5rem] leading-[1.1] tracking-[-0.03em] text-ink">
              Fila de hoje
            </h2>
            {panel.queueError ? (
              <p role="alert" className="mt-4 text-sm text-failure">{panel.queueError}</p>
            ) : panel.queue.length === 0 ? (
              <p className="mt-4 text-sm leading-relaxed text-muted">
                Nenhuma linha na fila hoje. Envie uma linha para imprimir.
              </p>
            ) : (
              <ul className="mt-4">
                {panel.queue.map((line) => (
                  <li key={line.key} className="border-t border-line py-3 text-sm first:border-t-0">
                    <Link href={line.href} className="text-ink underline decoration-line underline-offset-4">
                      {line.title}
                    </Link>
                    <span className="mt-1 block text-muted">
                      {line.detail} · {queueStatus[line.status]}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section aria-labelledby="painel-aniversarios" className="rounded-[8px] border border-line bg-surface p-6 min-[960px]:col-span-5">
            <h2 id="painel-aniversarios" className="font-serif text-[1.5rem] leading-[1.1] tracking-[-0.03em] text-ink">
              Aniversariantes
            </h2>
            {panel.birthdays.length === 0 ? (
              <p className="mt-4 text-sm leading-relaxed text-muted">Nenhum aniversário nos próximos 7 dias.</p>
            ) : (
              <ul className="mt-4">
                {panel.birthdays.map((person) => (
                  <li key={person.id} className="border-t border-line py-3 text-sm text-ink first:border-t-0">
                    <span className="font-mono tabular-nums">
                      {String(person.day).padStart(2, "0")}/{String(person.month).padStart(2, "0")}
                    </span>
                    <span className="mt-1 block">{person.name}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section aria-labelledby="painel-minimos" className="rounded-[8px] border border-line bg-surface p-6 min-[960px]:col-span-12">
            <h2 id="painel-minimos" className="font-serif text-[1.5rem] leading-[1.1] tracking-[-0.03em] text-ink">
              Abaixo do mínimo
            </h2>
            {panel.shortages.length === 0 ? (
              <p className="mt-4 text-sm leading-relaxed text-muted">
                Nenhum insumo ou prateleira abaixo do mínimo.
              </p>
            ) : (
              <ul className="mt-4">
                {panel.shortages.map((item) => (
                  <li key={item.key} className="flex items-baseline justify-between gap-4 border-t border-line py-3 text-sm first:border-t-0">
                    <span className="text-ink">
                      {item.kind} {item.name}
                    </span>
                    <span className="font-mono tabular-nums text-ink">
                      {count.format(item.quantity)} / {count.format(item.minimum)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </article>
  )
}
