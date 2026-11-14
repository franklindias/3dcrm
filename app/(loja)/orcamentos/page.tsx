import type { Metadata } from "next"
import Link from "next/link"
import { readQuotes } from "@/app/(loja)/orcamentos/read"
import { sections } from "@/lib/sections"
import { formatCents } from "@/lib/money"

const section = sections.find((item) => item.href === "/orcamentos") ?? sections[2]

export const metadata: Metadata = {
  title: section.label,
}

export const dynamic = "force-dynamic"

const statusLabel = {
  waiting: "Aguardando",
  accepted: "Aceito",
  rejected: "Recusado",
} as const

export default async function Page() {
  const read = await readQuotes()

  return (
    <article className="enter">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-serif text-[2rem] leading-[1.1] tracking-[-0.03em] text-balance text-ink">
          {section.label}
        </h1>
        <Link href="/orcamentos/novo" className="btn-primary inline-flex h-11 items-center px-4 text-sm">
          Novo orçamento
        </Link>
      </div>
      {read.error ? (
        <p role="alert" className="mt-6 max-w-xl rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure">
          {read.error}
        </p>
      ) : read.quotes.length === 0 ? (
        <p className="mt-6 max-w-xl text-base leading-relaxed text-muted">{section.empty}</p>
      ) : (
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[36rem] border-collapse text-left text-sm">
            <caption className="sr-only">Orçamentos da loja</caption>
            <thead className="text-muted">
              <tr>
                <th scope="col" className="border-b border-line py-2 pe-4 font-normal">
                  Cliente
                </th>
                <th scope="col" className="border-b border-line py-2 pe-4 font-normal">
                  Situação
                </th>
                <th scope="col" className="border-b border-line py-2 text-right font-normal">
                  Total
                </th>
              </tr>
            </thead>
            <tbody>
              {read.quotes.map((quote) => (
                <tr key={quote.id}>
                  <td className="border-b border-line py-3 pe-4">
                    <Link
                      href={`/orcamentos/${quote.id}`}
                      className="text-ink underline decoration-line underline-offset-4"
                    >
                      {quote.customerName}
                    </Link>
                  </td>
                  <td className="border-b border-line py-3 pe-4 text-ink">{statusLabel[quote.status]}</td>
                  <td className="border-b border-line py-3 text-right font-mono text-ink">
                    {formatCents(quote.totalCents)}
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
