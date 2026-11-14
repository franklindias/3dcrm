import type { Metadata } from "next"
import Link from "next/link"
import { ProductChoice } from "@/app/(loja)/produtos/product-choice"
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
        <ProductChoice
          items={catalog.items}
          caption={availability === "made_to_order" ? "Produtos sob encomenda" : "Produtos à venda"}
        />
      )}
    </article>
  )
}
