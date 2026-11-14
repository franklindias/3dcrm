import type { Metadata } from "next"
import { QueueTable, ReplenishForm, SendForm } from "@/app/(loja)/producao/queue"
import { readProduction } from "@/app/(loja)/producao/read"

export const metadata: Metadata = {
  title: "Produção",
}

const notices: Record<string, string> = {
  enviada: "Linhas enviadas",
  reposicao: "Reposição enviada",
  comecada: "Produção começada",
  concluida: "Linha concluída",
  falha: "Falha registrada",
}

export const dynamic = "force-dynamic"

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ aviso?: string; texto?: string }>
}) {
  const { aviso, texto } = await searchParams
  const production = await readProduction()
  const notice = aviso && aviso !== "saldo" ? notices[aviso] : undefined
  const shortBalance = aviso === "saldo" && texto ? texto.slice(0, 240) : null

  return (
    <article className="enter">
      <h1 className="font-serif text-[2rem] leading-[1.1] tracking-[-0.03em] text-balance text-ink">
        Produção
      </h1>
      {notice ? (
        <p role="status" className="mt-4 max-w-xl rounded-[6px] bg-[#EDF3EC] px-3 py-2 text-sm text-[#346538]">
          {notice}
        </p>
      ) : null}
      {shortBalance ? (
        <p role="status" className="mt-4 max-w-xl rounded-[6px] bg-attention-bg px-3 py-2 text-sm text-attention">
          {shortBalance}
        </p>
      ) : null}
      {production.error ? (
        <p role="alert" className="mt-4 max-w-xl rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure">
          {production.error}
        </p>
      ) : (
        <>
          {production.readyOrders.map((order) => (
            <p key={order.orderId} role="status" className="mt-4 text-sm text-ink">
              Pedido {order.orderId} de {order.customerName} está pronto.
            </p>
          ))}
          <SendForm lines={production.pending} />
          <ReplenishForm products={production.products} />
          <h2 className="mt-10 font-serif text-[1.5rem] leading-[1.1] tracking-[-0.03em] text-ink">Fila</h2>
          <QueueTable lines={production.queue} printers={production.printers} />
        </>
      )}
    </article>
  )
}
