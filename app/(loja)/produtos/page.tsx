import type { Metadata } from "next"
import Link from "next/link"
import { readCatalog, type Availability } from "@/app/(loja)/produtos/read"
import { sections } from "@/lib/sections"

const section = sections.find((item) => item.href === "/produtos") ?? sections[1]

export const metadata: Metadata = {
  title: section.label,
}

export const dynamic = "force-dynamic"

const filters: { href: string; label: string; availability: Availability }[] = [
  { href: "/produtos", label: "À venda", availability: "for_sale" },
  { href: "/produtos?filtro=encomenda", label: "Sob encomenda", availability: "made_to_order" },
]

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ filtro?: string }>
}) {
  const { filtro } = await searchParams
  const availability: Availability = filtro === "encomenda" ? "made_to_order" : "for_sale"
  const catalog = await readCatalog(availability)
  const empty =
    availability === "made_to_order"
      ? "Nenhum produto sob encomenda. Cadastre a peça que só entra quando o cliente pede."
      : "Nenhum produto à venda. Cadastre a primeira peça para calcular o preço."

  return (
    <article className="enter">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-serif text-[2rem] leading-[1.1] tracking-[-0.03em] text-balance text-ink">
          {section.label}
        </h1>
        <Link href="/produtos/novo" className="btn-primary inline-flex h-11 items-center px-4 text-sm">
          Novo produto
        </Link>
      </div>
      <nav aria-label="Filtro do catálogo" className="mt-6 flex gap-6 text-sm">
        {filters.map((filter) => {
          const active = filter.availability === availability
          return (
            <Link
              key={filter.href}
              href={filter.href}
              aria-current={active ? "page" : undefined}
              className={
                active
                  ? "border-s-2 border-ink ps-2 text-ink"
                  : "border-s-2 border-transparent ps-2 text-muted"
              }
            >
              {filter.label}
            </Link>
          )
        })}
      </nav>
      {catalog.error ? (
        <p role="alert" className="mt-6 max-w-xl rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure">
          {catalog.error}
        </p>
      ) : catalog.items.length === 0 ? (
        <p className="mt-6 max-w-xl text-base leading-relaxed text-muted">{empty}</p>
      ) : (
        <div className="mt-6 overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <caption className="sr-only">
              {availability === "made_to_order" ? "Produtos sob encomenda" : "Produtos à venda"}
            </caption>
            <thead>
              <tr className="text-muted">
                <th scope="col" className="border-b border-line py-2 text-left font-normal">
                  Nome
                </th>
                <th scope="col" className="border-b border-line py-2 text-right font-normal">
                  Preço sugerido
                </th>
                <th scope="col" className="border-b border-line py-2 text-right font-normal">
                  Preço base
                </th>
              </tr>
            </thead>
            <tbody>
              {catalog.items.map((item) => (
                <tr key={item.id}>
                  <td className="border-b border-line py-3 text-ink">
                    <Link href={`/produtos/${item.id}`} className="underline decoration-line underline-offset-4">
                      {item.name}
                    </Link>
                  </td>
                  <td className="border-b border-line py-3 text-right font-mono text-ink">
                    {item.suggested ?? "Sem cálculo"}
                  </td>
                  <td className="border-b border-line py-3 text-right font-mono text-ink">
                    {item.base ?? "Sem cálculo"}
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
