import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { CustomerForm } from "@/app/(loja)/clientes/customer-form"
import { formatBirthday } from "@/app/(loja)/clientes/months"
import { customerHref, customerListQuery, parseCustomerList } from "@/app/(loja)/clientes/query"
import { readCustomers } from "@/app/(loja)/clientes/read"
import { Drawer } from "@/components/drawer"
import { InertWhenDrawer } from "@/components/drawer-lock"
import { Tabs } from "@/components/tabs"
import { LIST_PAGE_SIZE, listPage, listRangeLabel, SEARCH_FILTER_ID } from "@/lib/list"
import { sections } from "@/lib/sections"
import {
  customersForNewSale,
  shopCalendarDate,
  upcomingBirthdays,
  type Customer,
} from "@/supabase/functions/_shared/domain"

const section = sections.find((item) => item.href === "/clientes") ?? sections[6]

export const metadata: Metadata = {
  title: section.label,
}

export const dynamic = "force-dynamic"

const notices: Record<string, string> = {
  salvo: "Cliente salvo",
}

const columns = [
  { id: "nome", label: "Nome" },
  { id: "telefone", label: "Telefone" },
  { id: "aniversario", label: "Aniversário" },
] as const

type CustomerColumn = (typeof columns)[number]["id"]

function birthdayKey(customer: Customer): string {
  if (!customer.birthday) return "99-99"
  const month = String(customer.birthday.month).padStart(2, "0")
  const day = String(customer.birthday.day).padStart(2, "0")
  return `${month}-${day}`
}

function SortMark({ direction }: { direction: "asc" | "desc" }) {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 12 12"
      aria-hidden="true"
      className={direction === "desc" ? "rotate-180" : undefined}
    >
      <path d="M2 8 L6 3 L10 8" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  )
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{
    aviso?: string
    q?: string
    aba?: string
    aniversario?: string
    ordem?: string
    direcao?: string
    pagina?: string
    novo?: string
    editar?: string
  }>
}) {
  const params = await searchParams
  const state = parseCustomerList(params)
  const tabInUrl = params.aba === "ativos" || params.aba === "arquivados"
  const pageInUrl = /^[1-9]\d*$/.test(params.pagina ?? "")
  if (!tabInUrl || !pageInUrl) {
    const href = customerHref(state, { creating: state.creating, editing: state.editing })
    if (!state.notice) redirect(href)
    const url = new URL(href, "http://127.0.0.1")
    url.searchParams.set("aviso", state.notice)
    redirect(`${url.pathname}?${url.searchParams.toString()}`)
  }
  const notice = state.notice ? notices[state.notice] : undefined
  const read = await readCustomers()
  const today = shopCalendarDate(new Date())
  const soon = new Set(
    upcomingBirthdays(
      read.customers.flatMap((customer) =>
        customer.birthday
          ? [{
              id: customer.id,
              name: customer.name,
              day: customer.birthday.day,
              month: customer.birthday.month,
            }]
          : [],
      ),
      today,
    ).map((person) => person.id),
  )
  const offered = new Set(customersForNewSale(read.customers).map((customer) => customer.id))
  const pool = read.customers.filter((customer) =>
    state.tab === "arquivados" ? !offered.has(customer.id) : offered.has(customer.id),
  )
  const listed = listPage(pool, customerListQuery(state), {
    search: (customer) => [customer.name, customer.phone],
    filters: [
      {
        id: "aniversario",
        label: "Aniversário nos próximos 7 dias",
        match: (customer) => soon.has(customer.id),
      },
    ],
    columns: [
      { id: "nome", text: (customer) => customer.name },
      { id: "telefone", text: (customer) => customer.phone },
      { id: "aniversario", text: birthdayKey },
    ],
  })
  const editing = state.editing
    ? read.customers.find((customer) => customer.id === state.editing) ?? null
    : null
  const creating = state.creating
  const closeHref = customerHref(state)
  const hasPrev = !read.error && state.page > 1 && listed.total > 0
  const hasNext = !read.error && state.page * LIST_PAGE_SIZE < listed.total
  const empty = listed.activeFilters.length > 0
    ? "Nenhum cliente com esses filtros. Limpe a busca ou o filtro para ver a lista."
    : state.tab === "arquivados"
      ? "Nenhum cliente arquivado. Arquive na ficha de quem sai da venda nova."
      : read.customers.some((customer) => customer.archived)
        ? "Nenhum cliente na venda nova. A ficha de quem foi arquivado continua aberta."
        : section.empty

  function clearFilter(id: string): string {
    if (id === SEARCH_FILTER_ID) return customerHref(state, { search: "", page: 1 })
    if (id === "aniversario") return customerHref(state, { birthday: false, page: 1 })
    return customerHref(state, { page: 1 })
  }

  function sortHref(column: CustomerColumn): string {
    const direction = state.sort.column === column && state.sort.direction === "asc" ? "desc" : "asc"
    return customerHref(state, { sort: { column, direction }, page: 1 })
  }

  return (
    <article className="enter">
      <InertWhenDrawer>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-medium leading-snug text-balance text-ink">{section.label}</h1>
            <p className="mt-1 text-sm text-muted">
              {state.tab === "arquivados" ? "Fora da venda nova." : "Na venda nova."}{" "}
              <span className="font-mono text-ink">{read.error ? 0 : listed.total}</span>
              {(read.error ? 0 : listed.total) === 1 ? " cliente" : " clientes"}
            </p>
          </div>
          <Link
            href={customerHref(state, { creating: true })}
            className="btn-primary inline-flex h-11 items-center px-4 text-sm"
          >
            Novo cliente
          </Link>
        </div>
        {notice ? (
          <p role="status" className="mt-4 rounded-[6px] bg-[#EDF3EC] px-3 py-2 text-sm text-[#346538]">
            {notice}
          </p>
        ) : null}
        <div className="mt-6">
          <Tabs
            label="Clientes"
            activeId={state.tab}
            tabs={[
              { id: "ativos", label: "Ativos", href: customerHref(state, { tab: "ativos", page: 1 }) },
              {
                id: "arquivados",
                label: "Arquivados",
                href: customerHref(state, { tab: "arquivados", page: 1 }),
              },
            ]}
          />
        </div>
        <div className="mt-4 flex flex-col gap-3 min-[720px]:flex-row min-[720px]:items-end">
          <form action="/clientes" className="flex min-w-0 flex-1 flex-col gap-2 min-[720px]:max-w-md min-[720px]:flex-row min-[720px]:items-end">
            <input type="hidden" name="aba" value={state.tab} />
            <input type="hidden" name="pagina" value="1" />
            {state.birthday ? <input type="hidden" name="aniversario" value="1" /> : null}
            {state.sort.column !== "nome" ? <input type="hidden" name="ordem" value={state.sort.column} /> : null}
            {state.sort.direction === "desc" ? <input type="hidden" name="direcao" value="desc" /> : null}
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <label htmlFor="clientes-busca" className="text-[13px] text-ink">
                Buscar
              </label>
              <input
                id="clientes-busca"
                key={state.search}
                name="q"
                type="search"
                defaultValue={state.search}
                placeholder="Nome ou telefone"
                autoComplete="off"
                spellCheck={false}
                className="field"
              />
            </div>
            <button
              type="submit"
              className="inline-flex h-11 items-center justify-center rounded-[6px] border border-line px-4 text-sm text-ink"
            >
              Buscar
            </button>
          </form>
          <Link
            href={customerHref(state, { birthday: !state.birthday, page: 1 })}
            aria-pressed={state.birthday}
            scroll={false}
            className={[
              "inline-flex h-11 items-center rounded-[6px] border px-3 text-[13px] text-ink",
              state.birthday ? "border-ink bg-canvas" : "border-line",
            ].join(" ")}
          >
            Aniversário nos próximos 7 dias
          </Link>
        </div>
        {listed.activeFilters.length > 0 ? (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <ul aria-label="Filtros ativos" className="flex flex-wrap gap-2">
              {listed.activeFilters.map((filter) => (
                <li key={filter.id}>
                  <Link
                    href={clearFilter(filter.id)}
                    scroll={false}
                    className="inline-flex h-8 items-center gap-2 rounded-[6px] border border-line px-2 text-[13px] text-ink"
                  >
                    {filter.label}
                    <span className="sr-only">, remover</span>
                    <span aria-hidden="true">×</span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link
              href={customerHref(state, { search: "", birthday: false, page: 1 })}
              scroll={false}
              className="inline-flex h-8 items-center text-[13px] text-ink underline decoration-line underline-offset-4"
            >
              Limpar todos
            </Link>
          </div>
        ) : null}
        <div className="mt-4 max-h-[min(40rem,calc(100dvh-16rem))] overflow-auto rounded-[8px] border border-line">
          <table className="w-full min-w-[40rem] border-separate border-spacing-0 text-left text-[13px]">
            <caption className="sr-only">
              {state.tab === "arquivados" ? "Clientes arquivados" : "Clientes ativos"}
            </caption>
            <thead>
              <tr>
                {columns.map((column) => {
                  const active = state.sort.column === column.id
                  return (
                    <th
                      key={column.id}
                      scope="col"
                      aria-sort={active ? (state.sort.direction === "asc" ? "ascending" : "descending") : "none"}
                      className="sticky top-0 z-20 h-10 border-b border-line bg-surface px-3 text-start font-normal text-muted"
                    >
                      <Link href={sortHref(column.id)} scroll={false} className="inline-flex h-10 items-center gap-1">
                        {column.label}
                        {active ? <SortMark direction={state.sort.direction} /> : null}
                        <span className="sr-only">
                          {active
                            ? state.sort.direction === "asc"
                              ? ", crescente. Ativar para decrescente."
                              : ", decrescente. Ativar para crescente."
                            : ", ativar ordem crescente."}
                        </span>
                      </Link>
                    </th>
                  )
                })}
                <th scope="col" className="sticky top-0 z-20 h-10 border-b border-line bg-surface px-3 text-end font-normal text-muted">
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {read.error ? (
                <tr>
                  <td colSpan={4} className="px-3 py-8">
                    <p role="alert" className="rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure">
                      {read.error}
                    </p>
                  </td>
                </tr>
              ) : listed.rows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-3 py-8 text-sm leading-relaxed text-muted">
                    {empty}
                  </td>
                </tr>
              ) : (
                listed.rows.map((customer) => (
                  <tr key={customer.id} className="cursor-pointer hover:bg-canvas">
                    <td className="relative h-10 border-b border-line px-3 text-ink">
                      <span>{customer.name}</span>
                      <Link
                        href={`/clientes/${customer.id}`}
                        aria-label={`Abrir ${customer.name}`}
                        className="absolute inset-0"
                      />
                    </td>
                    <td className="relative h-10 border-b border-line px-3 text-ink">
                      <span>{customer.phone}</span>
                      <Link href={`/clientes/${customer.id}`} tabIndex={-1} aria-hidden="true" className="absolute inset-0" />
                    </td>
                    <td className="relative h-10 border-b border-line px-3 text-ink">
                      <span>{formatBirthday(customer.birthday)}</span>
                      <Link href={`/clientes/${customer.id}`} tabIndex={-1} aria-hidden="true" className="absolute inset-0" />
                    </td>
                    <td className="relative h-10 border-b border-line px-3 text-end">
                      <Link
                        href={customerHref(state, { editing: customer.id })}
                        aria-label={`Editar ${customer.name}`}
                        className="relative z-10 inline-flex h-10 items-center text-ink underline decoration-line underline-offset-4"
                      >
                        Editar
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {read.error ? null : (
          <nav aria-label="Paginação" className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <p className="font-mono text-[13px] text-ink">{listRangeLabel(state.page, listed.total)}</p>
            <div className="flex items-center gap-2 text-[13px]">
              {hasPrev ? (
                <Link
                  href={customerHref(state, { page: state.page - 1 })}
                  scroll={false}
                  className="inline-flex h-11 items-center px-2 text-ink underline decoration-line underline-offset-4"
                >
                  Anterior
                </Link>
              ) : (
                <span aria-disabled="true" className="inline-flex h-11 items-center px-2 text-muted">
                  Anterior
                </span>
              )}
              {hasNext ? (
                <Link
                  href={customerHref(state, { page: state.page + 1 })}
                  scroll={false}
                  className="inline-flex h-11 items-center px-2 text-ink underline decoration-line underline-offset-4"
                >
                  Seguinte
                </Link>
              ) : (
                <span aria-disabled="true" className="inline-flex h-11 items-center px-2 text-muted">
                  Seguinte
                </span>
              )}
            </div>
          </nav>
        )}
      </InertWhenDrawer>
      {creating || editing ? (
        <Drawer title={creating ? "Novo cliente" : "Editar cliente"} closeHref={closeHref}>
          <CustomerForm
            key={creating || !editing ? "novo" : editing.id}
            customer={creating || !editing ? undefined : editing}
            returnTo={closeHref}
          />
        </Drawer>
      ) : null}
    </article>
  )
}
