import type { Metadata } from "next"
import Link from "next/link"
import { OrderForm } from "@/app/(loja)/pedidos/order-form"
import { readOrderProducts } from "@/app/(loja)/pedidos/read"
import { readProductFileLinks } from "@/app/(loja)/produtos/file-links"
import { readCustomers } from "@/app/(loja)/clientes/read"
import { customersForNewSale } from "@/supabase/functions/_shared/domain"

export const metadata: Metadata = {
  title: "Novo pedido",
}

export const dynamic = "force-dynamic"

export default async function Page() {
  const [customers, products] = await Promise.all([readCustomers(), readOrderProducts()])
  const files = await readProductFileLinks(products.products.map((item) => item.id))
  const offered = customersForNewSale(customers.customers)
  const error = customers.error ?? products.error ?? files.error

  return (
    <article className="enter">
      <Link href="/pedidos" className="text-sm text-ink underline decoration-line underline-offset-4">
        Voltar aos pedidos
      </Link>
      <h1 className="mt-4 font-serif text-[2rem] leading-[1.1] tracking-[-0.03em] text-balance text-ink">
        Novo pedido
      </h1>
      {error ? (
        <p role="alert" className="mt-4 max-w-xl rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure">
          {error}
        </p>
      ) : (
        <OrderForm
          orderId={null}
          customers={offered}
          products={products.products}
          customer={null}
          lines={[{
            key: "nova-1",
            id: null,
            productId: "",
            quantity: "1",
            price: "",
            locked: false,
            fromShelf: false,
            productName: "",
          }]}
          filesByProduct={files.links}
          discountKind="reais"
          discountValue=""
          confirmable
        />
      )}
    </article>
  )
}
