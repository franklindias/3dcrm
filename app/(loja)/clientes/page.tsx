import { useMemo, useRef, useState } from "react"
import Link from "next/link"
import { Navigate } from "react-router"
import { CustomerForm } from "@/app/(loja)/clientes/customer-form"
import { formatBirthday } from "@/app/(loja)/clientes/months"
import { customerHref, customerListQuery, parseCustomerList, type CustomerListParams, type CustomerListState } from "@/app/(loja)/clientes/query"
import { readCustomer, readCustomers } from "@/app/(loja)/clientes/read"
import { Drawer } from "@/components/drawer"
import { InertWhenDrawer } from "@/components/drawer-lock"
import { Card } from "@/components/card"
import { PageHeader } from "@/components/page-header"
import { SegmentedControl } from "@/components/segmented-control"
import { ListPagination } from "@/components/list-pagination"
import { LIST_PAGE_SIZE, listPage, SEARCH_FILTER_ID } from "@/lib/list"
import { onlyStrings, usePageBody, useRouteSearch, type RouteSearch } from "@/lib/page"
import { sections } from "@/lib/sections"
import {
  customersForNewSale,
  shopCalendarDate,
  upcomingBirthdays,
  type Customer,
} from "@/supabase/functions/_shared/domain"

const section = sections.find((item) => item.href === "/clientes") ?? sections[6]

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

function customerCanonicalPath(params: CustomerListParams): string | null {
  const tabInUrl =
    params.aba === "ativos" || params.aba === "arquivados" || params.aba === "aniversariantes"
  const pageInUrl = /^[1-9]\d*$/.test(params.pagina ?? "")
  if (tabInUrl && pageInUrl) return null
  const state = parseCustomerList(params)
  const href = customerHref(state, { creating: state.creating, editing: state.editing })
  if (!state.notice) return href
  const url = new URL(href, "http://127.0.0.1")
  url.searchParams.set("aviso", state.notice)
  return `${url.pathname}?${url.searchParams.toString()}`
}

const listIgnoredSearch = ["novo", "editar", "aviso"]

function withoutDrawer(search: RouteSearch): RouteSearch {
  const next = { ...search }
  delete next.novo
  delete next.editar
  delete next.aviso
  return next
}

function CustomerListSkeleton() {
  return (
    <div aria-busy="true">
      <p className="sr-only" role="status">
        Carregando…
      </p>
      <Card className="mt-4 !p-0">
        <div className="flex h-10 items-center gap-6 border-b border-line px-6 text-[13px] text-muted">
          {columns.map((column) => (
            <span key={column.id}>{column.label}</span>
          ))}
        </div>
        {Array.from({ length: 8 }, (_, index) => (
          <div key={index} className="border-b border-line px-6 py-3 last:border-b-0">
            <div className="skeleton h-4 w-full" />
          </div>
        ))}
      </Card>
    </div>
  )
}

export default function Page() {
  const searchParams = useRouteSearch()
  const listSearch = useMemo(() => withoutDrawer(searchParams), [searchParams])
  const params = onlyStrings(searchParams) as CustomerListParams
  const state = parseCustomerList(params)
  const canonical = customerCanonicalPath(params)
  const notice = state.notice ? notices[state.notice] : undefined
  const closeHref = customerHref(state)
  const [customers, setCustomers] = useState<Customer[] | null>(null)
  const listRequest = useRef(0)
  const editing = state.editing ? customers?.find((customer) => customer.id === state.editing) ?? null : null
  const results = usePageBody(
    () => {
      const token = ++listRequest.current
      return renderResults(listSearch, (rows) => {
        if (token === listRequest.current) setCustomers(rows)
      })
    },
    [listSearch],
    <CustomerListSkeleton />,
    listIgnoredSearch,
  )
  if (canonical) return <Navigate replace to={canonical} />
  return (
    <article className="enter">
      <InertWhenDrawer>
        <PageHeader
          title={section.label}
          actions={
            <Link
              href={customerHref(state, { creating: true })}
              className="btn-primary inline-flex h-11 items-center px-4 text-sm"
            >
              Novo cliente
            </Link>
          }
          filters={
            <SegmentedControl
              ariaLabel="Clientes"
              activeId={state.tab}
              options={[
                { id: "ativos", label: "Ativos", href: customerHref(state, { tab: "ativos", page: 1, birthday: false }) },
                {
                  id: "arquivados",
                  label: "Arquivados",
                  href: customerHref(state, { tab: "arquivados", page: 1, birthday: false }),
                },
                {
                  id: "aniversariantes",
                  label: "Aniversários",
                  href: customerHref(state, { tab: "aniversariantes", page: 1 }),
                },
              ]}
            />
          }
        />
        {notice ? (
          <p role="status" className="mt-4 rounded-[6px] bg-[#EDF3EC] px-3 py-2 text-sm text-[#346538]">
            {notice}
          </p>
        ) : null}
        <CustomerSearch state={state} />
        <CustomerFilterChips state={state} />
        {results}
      </InertWhenDrawer>
      {state.creating ? (
        <Drawer title="Novo cliente" closeHref={closeHref}>
          <CustomerForm key="novo" returnTo={closeHref} />
        </Drawer>
      ) : editing ? (
        <Drawer title="Editar cliente" closeHref={closeHref}>
          <CustomerForm key={editing.id} customer={editing} returnTo={closeHref} />
        </Drawer>
      ) : state.editing ? (
        <CustomerEditDrawer id={state.editing} closeHref={closeHref} />
      ) : null}
    </article>
  )
}

function CustomerSearch({ state }: { state: CustomerListState }) {
  return (
    <div className="mt-2 flex flex-col gap-3 min-[720px]:flex-row min-[720px]:items-end">
      <form action="/clientes" className="flex min-w-0 flex-1 flex-col gap-2 min-[720px]:max-w-md min-[720px]:flex-row min-[720px]:items-end">
        <input type="hidden" name="aba" value={state.tab} />
        <input type="hidden" name="pagina" value="1" />
        {state.birthday && state.tab !== "aniversariantes" ? <input type="hidden" name="aniversario" value="1" /> : null}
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
    </div>
  )
}

function CustomerFilterChips({ state }: { state: CustomerListState }) {
  const chips = [
    state.search ? { id: SEARCH_FILTER_ID, label: state.search, href: customerHref(state, { search: "", page: 1 }) } : null,
    state.birthday && state.tab !== "aniversariantes"
      ? { id: "aniversario", label: "Aniversário nos próximos 7 dias", href: customerHref(state, { birthday: false, page: 1 }) }
      : null,
  ].flatMap((chip) => (chip ? [chip] : []))
  if (chips.length === 0) return null
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <ul aria-label="Filtros ativos" className="flex flex-wrap gap-2">
        {chips.map((filter) => (
          <li key={filter.id}>
            <Link
              href={filter.href}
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
  )
}

function CustomerEditDrawer({ id, closeHref }: { id: string; closeHref: string }) {
  const body = usePageBody(() => renderCustomerForm(id, closeHref), [id, closeHref])
  return (
    <Drawer title="Editar cliente" closeHref={closeHref}>
      {body}
    </Drawer>
  )
}

async function renderCustomerForm(id: string, closeHref: string) {
  const read = await readCustomer(id)
  if (read.error || !read.customer) {
    return (
      <p role="alert" className="text-sm text-failure">
        {read.error ?? "Não foi possível abrir o cliente. Atualize a página."}
      </p>
    )
  }
  return <CustomerForm key={read.customer.id} customer={read.customer} returnTo={closeHref} />
}

async function renderResults(raw: RouteSearch, onCustomers: (customers: Customer[]) => void) {
  const params = onlyStrings(raw) as CustomerListParams
  const state = parseCustomerList(params)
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
  if (!read.error) onCustomers(read.customers)
  const hasPrev = !read.error && state.page > 1 && listed.total > 0
  const hasNext = !read.error && state.page * LIST_PAGE_SIZE < listed.total
  const empty = listed.activeFilters.length > 0
    ? "Nenhum cliente com esses filtros. Limpe a busca ou o filtro para ver a lista."
    : state.tab === "arquivados"
      ? "Nenhum cliente arquivado. Arquive na ficha de quem sai da venda nova."
      : state.tab === "aniversariantes"
        ? "Nenhum aniversário nos próximos 7 dias."
        : read.customers.some((customer) => customer.archived)
          ? "Nenhum cliente na venda nova. A ficha de quem foi arquivado continua aberta."
          : section.empty

  function sortHref(column: CustomerColumn): string {
    const direction = state.sort.column === column && state.sort.direction === "asc" ? "desc" : "asc"
    return customerHref(state, { sort: { column, direction }, page: 1 })
  }

  return (
    <>
        <Card className="mt-4 max-h-[min(40rem,calc(100dvh-16rem))] overflow-auto !p-0">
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
                      className="sticky top-0 z-20 h-10 border-b border-line bg-surface px-6 text-start font-normal text-muted"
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
                <th scope="col" className="sticky top-0 z-20 h-10 border-b border-line bg-surface px-6 text-end font-normal text-muted">
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {read.error ? (
                <tr>
                  <td colSpan={4} className="px-6 py-8">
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
                    <td className="relative h-10 border-b border-line px-6 text-ink">
                      <span>{customer.name}</span>
                      <Link
                        href={`/clientes/${customer.id}`}
                        aria-label={`Abrir ${customer.name}`}
                        className="absolute inset-0"
                      />
                    </td>
                    <td className="relative h-10 border-b border-line px-6 text-ink">
                      <span>{customer.phone}</span>
                      <Link href={`/clientes/${customer.id}`} tabIndex={-1} aria-hidden="true" className="absolute inset-0" />
                    </td>
                    <td className="relative h-10 border-b border-line px-6 text-ink">
                      <span>{formatBirthday(customer.birthday)}</span>
                      <Link href={`/clientes/${customer.id}`} tabIndex={-1} aria-hidden="true" className="absolute inset-0" />
                    </td>
                    <td className="relative h-10 border-b border-line px-6 text-end">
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
        </Card>
        {read.error ? null : (
          <ListPagination
            page={state.page}
            total={listed.total}
            previousHref={hasPrev ? customerHref(state, { page: state.page - 1 }) : null}
            nextHref={hasNext ? customerHref(state, { page: state.page + 1 }) : null}
          />
        )}
    </>
  )
}
