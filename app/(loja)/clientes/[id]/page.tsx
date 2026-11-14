import type { Metadata } from "next"
import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import { archiveCustomer } from "@/app/(loja)/clientes/actions"
import { CustomerForm } from "@/app/(loja)/clientes/customer-form"
import { formatBirthday } from "@/app/(loja)/clientes/months"
import { readCustomer, readCustomerOrders, type CustomerOrder } from "@/app/(loja)/clientes/read"
import { Drawer } from "@/components/drawer"
import { InertWhenDrawer } from "@/components/drawer-lock"
import { RowMenu } from "@/components/row-menu"
import { Tabs } from "@/components/tabs"
import { formatConfirmedAt } from "@/app/(loja)/pedidos/read"

type PageProps = {
  params: Promise<{ id: string }>
  searchParams: Promise<{ aviso?: string; aba?: string; editar?: string }>
}

const statusLabel: Record<CustomerOrder["status"], string> = {
  draft: "Rascunho",
  confirmed: "Confirmado",
  ready: "Pronto",
  canceled: "Cancelado",
  delivered: "Entregue",
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params
  const read = await readCustomer(id)
  return { title: read.customer?.name ?? "Cliente" }
}

export const dynamic = "force-dynamic"

export default async function Page({ params, searchParams }: PageProps) {
  const { id } = await params
  const { aviso, aba, editar } = await searchParams
  const read = await readCustomer(id)
  if (read.error) {
    return (
      <article className="enter">
        <h1 className="text-xl font-medium leading-snug text-ink">Cliente</h1>
        <p role="alert" className="mt-4 rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure">
          {read.error}
        </p>
      </article>
    )
  }
  if (!read.customer) notFound()

  const customer = read.customer
  if (aba !== "dados" && aba !== "pedidos") {
    const next = new URLSearchParams()
    next.set("aba", "dados")
    if (aviso) next.set("aviso", aviso)
    if (editar === "1") next.set("editar", "1")
    redirect(`/clientes/${customer.id}?${next.toString()}`)
  }
  const tab = aba
  const orders = tab === "pedidos" ? await readCustomerOrders(customer.id) : null
  const recordHref = `/clientes/${customer.id}?aba=${tab}`
  const editing = editar === "1"

  return (
    <>
      <InertWhenDrawer>
        <article className="enter">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <Link
                href={customer.archived ? "/clientes?aba=arquivados" : "/clientes"}
                className="text-sm text-ink underline decoration-line underline-offset-4"
              >
                Voltar aos clientes
              </Link>
              <h1 className="mt-4 text-xl font-medium leading-snug text-balance text-ink">{customer.name}</h1>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href={`/clientes/${customer.id}?aba=${tab}&editar=1`}
                className="inline-flex h-11 items-center rounded-[6px] border border-line px-4 text-sm text-ink"
              >
                Editar cliente
              </Link>
              {customer.archived ? null : (
                <RowMenu
                  label={`Ações de ${customer.name}`}
                  items={[
                    {
                      label: "Arquivar cliente",
                      destructive: true,
                      confirm: {
                        title: "Arquivar cliente?",
                        description: "Ele sai da venda nova. A ficha e os pedidos permanecem.",
                        confirmLabel: "Arquivar cliente",
                        pendingLabel: "Arquivando…",
                        action: archiveCustomer,
                        fields: [{ name: "id", value: customer.id }],
                      },
                    },
                  ]}
                />
              )}
            </div>
          </div>
          {aviso === "arquivado" ? (
            <p role="status" className="mt-4 rounded-[6px] bg-[#EDF3EC] px-3 py-2 text-sm text-[#346538]">
              Cliente arquivado
            </p>
          ) : null}
          {customer.archived ? (
            <p className="mt-4 rounded-[6px] bg-attention-bg px-3 py-2 text-sm text-attention">
              Cliente arquivado. Ele fica fora da venda nova.
            </p>
          ) : null}
          <div className="mt-6">
            <Tabs
              label="Ficha do cliente"
              activeId={tab}
              tabs={[
                { id: "dados", label: "Dados", href: `/clientes/${customer.id}?aba=dados` },
                { id: "pedidos", label: "Pedidos", href: `/clientes/${customer.id}?aba=pedidos` },
              ]}
            />
          </div>
          {tab === "dados" ? (
            <dl className="mt-6 border-t border-line text-sm">
              <div className="grid grid-cols-[8rem_1fr] gap-4 border-b border-line py-3">
                <dt className="text-muted">Telefone</dt>
                <dd className="text-ink">{customer.phone}</dd>
              </div>
              <div className="grid grid-cols-[8rem_1fr] gap-4 border-b border-line py-3">
                <dt className="text-muted">Aniversário</dt>
                <dd className="text-ink">{formatBirthday(customer.birthday)}</dd>
              </div>
            </dl>
          ) : orders?.error ? (
            <p role="alert" className="mt-6 rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure">
              {orders.error}
            </p>
          ) : (
            <Orders orders={orders?.orders ?? []} sale={orders?.sale ?? null} />
          )}
        </article>
      </InertWhenDrawer>
      {editing ? (
        <Drawer title="Editar cliente" closeHref={recordHref}>
          <CustomerForm
            key={customer.id}
            customer={customer}
            returnTo={customer.archived ? "/clientes?aba=arquivados" : "/clientes"}
          />
        </Drawer>
      ) : null}
    </>
  )
}

function Orders({
  orders,
  sale,
}: {
  orders: CustomerOrder[]
  sale: { id: string; confirmedOn: string } | null
}) {
  return (
    <div className="mt-6">
      <h2 className="text-sm text-ink">Última venda</h2>
      <p className="mt-2 text-sm text-ink">
        {sale ? (
          <Link href={`/pedidos/${sale.id}`} className="underline decoration-line underline-offset-4">
            {formatConfirmedAt(sale.confirmedOn)}
          </Link>
        ) : (
          "Nenhuma venda confirmada."
        )}
      </p>
      <h2 className="mt-8 text-sm text-ink">Pedidos</h2>
      {orders.length === 0 ? (
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted">
          Nenhum pedido deste cliente. Registre a venda quando a peça for combinada.
        </p>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[24rem] border-separate border-spacing-0 text-left text-[13px]">
            <caption className="sr-only">Pedidos deste cliente</caption>
            <thead className="text-muted">
              <tr>
                <th scope="col" className="h-10 border-b border-line pe-4 text-start font-normal">
                  Situação
                </th>
                <th scope="col" className="h-10 border-b border-line text-start font-normal">
                  Confirmação
                </th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id}>
                  <td className="h-10 border-b border-line pe-4">
                    <Link
                      href={`/pedidos/${order.id}`}
                      className="text-ink underline decoration-line underline-offset-4"
                    >
                      {statusLabel[order.status]}
                    </Link>
                  </td>
                  <td className="h-10 border-b border-line text-ink">
                    {order.confirmedOn ? formatConfirmedAt(order.confirmedOn) : "Sem confirmação"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
