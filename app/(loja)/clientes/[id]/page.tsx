import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArchiveForm } from "@/app/(loja)/clientes/archive-form"
import { formatBirthday } from "@/app/(loja)/clientes/months"
import { readCustomer } from "@/app/(loja)/clientes/read"
import { formatConfirmedAt, readLastSale } from "@/app/(loja)/pedidos/read"

type PageProps = {
  params: Promise<{ id: string }>
  searchParams: Promise<{ aviso?: string }>
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params
  const read = await readCustomer(id)
  return { title: read.customer?.name ?? "Cliente" }
}

export default async function Page({ params, searchParams }: PageProps) {
  const { id } = await params
  const { aviso } = await searchParams
  const [read, last] = await Promise.all([readCustomer(id), readLastSale(id)])
  if (read.error) {
    return (
      <article className="enter max-w-[720px]">
        <h1 className="font-serif text-[2rem] leading-[1.1] tracking-[-0.03em] text-ink">Cliente</h1>
        <p role="alert" className="mt-4 rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure">
          {read.error}
        </p>
      </article>
    )
  }
  if (!read.customer) notFound()

  const customer = read.customer

  return (
    <article className="enter max-w-[720px]">
      <Link href="/clientes" className="text-sm text-ink underline decoration-line underline-offset-4">
        Voltar aos clientes
      </Link>
      <h1 className="mt-4 font-serif text-[2rem] leading-[1.1] tracking-[-0.03em] text-balance text-ink">
        {customer.name}
      </h1>
      {aviso === "arquivado" ? (
        <p role="status" className="mt-4 rounded-[6px] bg-[#EDF3EC] px-3 py-2 text-sm text-[#346538]">
          Cliente arquivado
        </p>
      ) : null}
      {customer.archived ? (
        <p className="mt-4 rounded-[6px] bg-[#FBF3DB] px-3 py-2 text-sm text-[#956400]">
          Cliente arquivado. Ele fica fora da venda nova.
        </p>
      ) : null}
      <dl className="mt-8 border-t border-line text-sm">
        <div className="grid grid-cols-[8rem_1fr] gap-4 border-b border-line py-3">
          <dt className="text-muted">Telefone</dt>
          <dd className="text-ink">{customer.phone}</dd>
        </div>
        <div className="grid grid-cols-[8rem_1fr] gap-4 border-b border-line py-3">
          <dt className="text-muted">Aniversário</dt>
          <dd className="text-ink">{formatBirthday(customer.birthday)}</dd>
        </div>
        <div className="grid grid-cols-[8rem_1fr] gap-4 border-b border-line py-3">
          <dt className="text-muted">Última venda</dt>
          <dd className="text-ink">
            {last.error ? (
              last.error
            ) : last.sale ? (
              <Link href={`/pedidos/${last.sale.id}`} className="underline decoration-line underline-offset-4">
                {formatConfirmedAt(last.sale.confirmedOn)}
              </Link>
            ) : (
              "Nenhuma venda confirmada."
            )}
          </dd>
        </div>
      </dl>
      {customer.archived ? null : <ArchiveForm id={customer.id} />}
    </article>
  )
}
