import type { Metadata } from "next"
import Link from "next/link"
import { readCustomers } from "@/app/(loja)/clientes/read"
import { QuoteForm } from "@/app/(loja)/orcamentos/quote-form"
import { readOrderProducts } from "@/app/(loja)/pedidos/read"
import { customersForNewSale } from "@/supabase/functions/_shared/domain"

export const metadata: Metadata = {
  title: "Novo orçamento",
}

export const dynamic = "force-dynamic"

export default async function Page() {
  const [customers, products] = await Promise.all([readCustomers(), readOrderProducts()])
  const offered = customersForNewSale(customers.customers)
  const error = customers.error ?? products.error

  return (
    <article className="enter">
      <Link href="/orcamentos" className="text-sm text-ink underline decoration-line underline-offset-4">
        Voltar aos orçamentos
      </Link>
      <h1 className="mt-4 font-serif text-[2rem] leading-[1.1] tracking-[-0.03em] text-balance text-ink">
        Novo orçamento
      </h1>
      {error ? (
        <p role="alert" className="mt-4 max-w-xl rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure">
          {error}
        </p>
      ) : (
        <QuoteForm
          quoteId={null}
          customers={offered}
          products={products.products}
          customer={null}
          lines={[{ key: "nova-1", productId: "", quantity: "1", price: "" }]}
          discountKind="reais"
          discountValue=""
        />
      )}
    </article>
  )
}
