import type { Metadata } from "next"
import Link from "next/link"
import { CustomerForm } from "@/app/(loja)/clientes/customer-form"
import { formatBirthday } from "@/app/(loja)/clientes/months"
import { readCustomers } from "@/app/(loja)/clientes/read"
import { sections } from "@/lib/sections"
import { customersForNewSale } from "@/supabase/functions/_shared/domain"

const section = sections.find((item) => item.href === "/clientes") ?? sections[6]

export const metadata: Metadata = {
  title: section.label,
}

const notices: Record<string, string> = {
  salvo: "Cliente salvo",
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ aviso?: string }>
}) {
  const { aviso } = await searchParams
  const notice = aviso ? notices[aviso] : undefined
  const read = await readCustomers()
  const offered = customersForNewSale(read.customers)
  const empty =
    read.customers.length === 0
      ? section.empty
      : "Nenhum cliente na venda nova. A ficha de quem foi arquivado continua aberta."

  return (
    <article className="enter">
      <h1 className="font-serif text-[2rem] leading-[1.1] tracking-[-0.03em] text-balance text-ink">
        {section.label}
      </h1>
      {notice ? (
        <p
          role="status"
          className="mt-4 max-w-xl rounded-[6px] bg-[#EDF3EC] px-3 py-2 text-sm text-[#346538]"
        >
          {notice}
        </p>
      ) : null}
      {read.error ? (
        <p role="alert" className="mt-4 max-w-xl rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure">
          {read.error}
        </p>
      ) : null}
      <section className="mt-8">
        <h2 className="text-base text-ink">Novo cliente</h2>
        <CustomerForm />
      </section>
      <section className="mt-10">
        <h2 id="venda-nova" className="text-base text-ink">
          Para a venda nova
        </h2>
        <p className="mt-1 max-w-xl text-sm text-muted">Quem está arquivado não entra aqui.</p>
        {read.error ? null : offered.length === 0 ? (
          <p className="mt-4 max-w-xl text-base leading-relaxed text-muted">{empty}</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table aria-labelledby="venda-nova" className="w-full min-w-[32rem] text-left text-sm">
              <thead className="text-muted">
                <tr>
                  <th scope="col" className="py-2 pe-4 font-normal">
                    Nome
                  </th>
                  <th scope="col" className="py-2 pe-4 font-normal">
                    Telefone
                  </th>
                  <th scope="col" className="py-2 font-normal">
                    Aniversário
                  </th>
                </tr>
              </thead>
              <tbody>
                {offered.map((customer) => (
                  <tr key={customer.id} className="border-t border-line">
                    <td className="py-3 pe-4">
                      <Link
                        href={`/clientes/${customer.id}`}
                        className="text-ink underline decoration-line underline-offset-4"
                      >
                        {customer.name}
                      </Link>
                    </td>
                    <td className="py-3 pe-4 text-ink">{customer.phone}</td>
                    <td className="py-3 text-ink">{formatBirthday(customer.birthday)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </article>
  )
}
