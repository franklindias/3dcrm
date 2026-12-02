"use client"

import type { ReactNode } from "react"
import { useActionState, useEffect, useId, useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { useDrawerFooterElement } from "@/components/drawer"
import { DockItem } from "@/app/(loja)/pedidos/order-action-bar"
import { saveOrder, type OrderFormState } from "@/app/(loja)/pedidos/actions"
import { searchCustomers, searchProducts, type CustomerHit } from "@/app/(loja)/pedidos/lookup"
import { formatPromisedOn, readDeliveryLead, readOpenPrintMinutes } from "@/app/(loja)/pedidos/read"
import { formatPrintMinutes } from "@/app/(loja)/producao/priority"
import { MONTHS } from "@/app/(loja)/clientes/months"
import { DownloadFiles } from "@/app/(loja)/produtos/download-files"
import { readProductFileLinks } from "@/app/(loja)/produtos/file-links"
import type { OrderProduct } from "@/app/(loja)/pedidos/read"
import {
  centsToReaisInput,
  formatCents,
  parsePercentToBasisPoints,
  parseReaisToCents,
} from "@/lib/money"
import { DEFAULT_BUSINESS_DAYS, orderNote, priceOrder, shopCalendarDate, suggestDeliveryDate, totalCoversReceived } from "@/supabase/functions/_shared/domain"
import type { Customer } from "@/supabase/functions/_shared/domain"

export type OrderFormLine = {
  key: string
  id: number | null
  productId: string
  quantity: string
  price: string
  note: string
  locked: boolean
  fromShelf: boolean
  toPrint?: boolean
  productName: string
  statusLabel?: string
}

type OrderFormProps = {
  orderId: number | null
  customers: Customer[]
  products: OrderProduct[]
  customer: { id: string; name: string } | null
  lines: OrderFormLine[]
  filesByProduct: Record<string, { id: number; name: string }[]>
  discountKind: "reais" | "percent"
  discountValue: string
  note?: string
  promisedOn?: string
  confirmable: boolean
  receivedCents?: number
  sealed?: boolean
  cards?: boolean
  embedded?: boolean
  dockActions?: boolean
  showConfirmButton?: boolean
  pageBar?: boolean
  formId?: string
  returnTo?: string
  hideCustomerSummary?: boolean
}

function FormSection({
  title,
  titleId,
  hint,
  ruled = true,
  children,
}: {
  title: string
  titleId: string
  hint?: string
  ruled?: boolean
  children: ReactNode
}) {
  return (
    <fieldset className={ruled ? "flex flex-col gap-4 border-t border-line pt-6" : "flex flex-col gap-4"}>
      <legend id={titleId} className="float-none mb-1 w-full p-0 text-base font-medium text-ink">
        {title}
      </legend>
      {hint ? <p className="-mt-3 text-sm text-muted">{hint}</p> : null}
      {children}
    </fieldset>
  )
}

function FieldStack({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-1.5">{children}</div>
}

function FieldLabel({
  htmlFor,
  children,
}: {
  htmlFor?: string
  children: ReactNode
}) {
  const className = "text-[13px] text-muted"
  if (htmlFor) {
    return (
      <label htmlFor={htmlFor} className={className}>
        {children}
      </label>
    )
  }
  return <span className={className}>{children}</span>
}

function AsyncPicker({
  id,
  label,
  placeholder,
  empty,
  query,
  onPick,
  selected,
  onClear,
}: {
  id: string
  label: string
  placeholder: string
  empty: string
  query: (text: string) => Promise<{ id: string; label: string; hint: string }[]>
  onPick: (id: string, label: string) => void
  selected: string | null
  onClear: () => void
}) {
  const listId = useId()
  const [text, setText] = useState("")
  const [hits, setHits] = useState<{ id: string; label: string; hint: string }[]>([])
  const [status, setStatus] = useState<"idle" | "loading" | "empty" | "ready" | "error">("idle")
  const [open, setOpen] = useState(false)
  const generation = useRef(0)

  useEffect(() => {
    const trimmed = text.trim()
    if (trimmed.length < 2) {
      setHits([])
      setStatus("idle")
      setOpen(false)
      return
    }
    const ticket = ++generation.current
    setStatus("loading")
    setOpen(true)
    const handle = window.setTimeout(() => {
      query(trimmed)
        .then((next) => {
          if (ticket !== generation.current) return
          setHits(next)
          setStatus(next.length === 0 ? "empty" : "ready")
        })
        .catch(() => {
          if (ticket !== generation.current) return
          setHits([])
          setStatus("error")
        })
    }, 250)
    return () => window.clearTimeout(handle)
  }, [text, query])

  if (selected) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-[6px] border border-line px-3 py-2.5">
        <p className="min-w-0 truncate text-sm text-ink">{selected}</p>
        <button
          type="button"
          className="shrink-0 text-[13px] text-ink underline decoration-line underline-offset-4"
          onClick={() => {
            setText("")
            onClear()
          }}
        >
          Trocar
        </button>
      </div>
    )
  }

  return (
    <div className="relative flex flex-col gap-1.5">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <input
        id={id}
        type="search"
        value={text}
        autoComplete="off"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        placeholder={placeholder}
        onChange={(event) => setText(event.target.value)}
        className="field"
      />
      {open ? (
        <div id={listId} role="listbox" className="rounded-[6px] border border-line bg-surface">
          {status === "loading" ? (
            <p role="status" className="px-3 py-2 text-sm text-muted">
              Buscando…
            </p>
          ) : null}
          {status === "error" ? (
            <p role="alert" className="px-3 py-2 text-sm text-failure">
              Não foi possível buscar agora. Tente de novo.
            </p>
          ) : null}
          {status === "empty" ? (
            <p role="status" className="px-3 py-2 text-sm text-muted">
              {empty}
            </p>
          ) : null}
          {status === "ready"
            ? hits.map((hit) => (
                <button
                  key={hit.id}
                  type="button"
                  role="option"
                  className="flex min-h-10 w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-canvas"
                  onClick={() => {
                    onPick(hit.id, hit.label)
                    setOpen(false)
                    setText("")
                  }}
                >
                  <span className="min-w-0 truncate text-ink">{hit.label}</span>
                  <span className="shrink-0 text-xs text-muted">{hit.hint}</span>
                </button>
              ))
            : null}
        </div>
      ) : null}
    </div>
  )
}

function parseQuantity(raw: string): number | null {
  if (!/^[1-9]\d*$/.test(raw.trim())) return null
  const value = Number(raw.trim())
  if (!Number.isSafeInteger(value) || value < 1) return null
  return value
}

export function OrderForm({
  orderId,
  customers: _customers,
  products,
  customer,
  lines: initialLines,
  filesByProduct,
  discountKind,
  discountValue,
  note: initialNote = "",
  promisedOn: initialPromisedOn = "",
  confirmable,
  receivedCents = 0,
  sealed = false,
  embedded = false,
  dockActions = false,
  showConfirmButton = true,
  pageBar = false,
  formId = "pedido-form",
  returnTo,
  hideCustomerSummary = false,
}: OrderFormProps) {
  const [state, action, pending] = useActionState<OrderFormState, FormData>(saveOrder, null)
  const [mode, setMode] = useState<"existing" | "new">("existing")
  const [customerId, setCustomerId] = useState(customer?.id ?? "")
  const [customerLabel, setCustomerLabel] = useState<string | null>(null)
  const [catalog, setCatalog] = useState<OrderProduct[]>(products)
  const [files, setFiles] = useState(filesByProduct)
  const [lines, setLines] = useState<OrderFormLine[]>(initialLines)
  const [kind, setKind] = useState(discountKind)
  const [discount, setDiscount] = useState(discountValue)
  const [promisedOn, setPromisedOn] = useState(initialPromisedOn)
  const [note, setNote] = useState(initialNote)
  const [lead, setLead] = useState<{
    minimumDays: number
    hoursPerDay: number
    businessDays: number[]
  }>({
    minimumDays: 1,
    hoursPerDay: 8,
    businessDays: [...DEFAULT_BUSINESS_DAYS],
  })
  const [backlogMinutes, setBacklogMinutes] = useState(0)
  const autoDate = useRef<string | null>(initialPromisedOn === "" ? "" : null)
  const [name, setName] = useState("")
  const [phone, setPhone] = useState("")
  const [day, setDay] = useState("")
  const [month, setMonth] = useState("")
  const nextKey = useRef(initialLines.length + 1)
  const alertRef = useRef<HTMLParagraphElement>(null)
  const nameId = useId()
  const footerSlot = useDrawerFooterElement()

  useEffect(() => {
    if (state?.error) alertRef.current?.focus()
  }, [state])

  useEffect(() => {
    let live = true
    readDeliveryLead().then((next) => {
      if (live) setLead(next)
    })
    readOpenPrintMinutes(orderId).then((minutes) => {
      if (live) setBacklogMinutes(minutes)
    })
    return () => {
      live = false
    }
  }, [orderId])

  const orderMinutes = useMemo(() => {
    let total = 0
    for (const line of lines) {
      if (line.toPrint === false || line.fromShelf || !line.productId) continue
      const quantity = parseQuantity(line.quantity)
      if (quantity == null) continue
      const product = catalog.find((item) => String(item.id) === line.productId)
      total += (product?.printMinutes ?? 0) * quantity
    }
    return total
  }, [lines, catalog])

  const printMinutes = orderMinutes + backlogMinutes

  const suggestion = useMemo(() => {
    const suggested = suggestDeliveryDate({
      today: shopCalendarDate(new Date()),
      printMinutes,
      minimumDays: lead.minimumDays,
      hoursPerDay: lead.hoursPerDay,
      businessDays: lead.businessDays,
    })
    return suggested.ok ? suggested : null
  }, [printMinutes, lead])

  useEffect(() => {
    if (sealed || !suggestion) return
    setPromisedOn((current) => {
      if (autoDate.current !== null && (current === "" || current === autoDate.current)) {
        autoDate.current = suggestion.date
        return suggestion.date
      }
      return current
    })
  }, [suggestion, sealed])

  const priced = useMemo(() => {
    if (lines.length === 0) return { ok: false as const, message: "Inclua ao menos um produto do pedido." }
    const pricedLines = []
    for (const line of lines) {
      const quantity = parseQuantity(line.quantity)
      const unitPriceCents = parseReaisToCents(line.price)
      if (quantity == null) return { ok: false as const, message: "Informe a quantidade do produto." }
      if (unitPriceCents == null) return { ok: false as const, message: "Informe o preço do produto." }
      if (!orderNote(line.note).ok) return { ok: false as const, message: "A observação pode ter no máximo 1000 caracteres." }
      pricedLines.push({ quantity, unitPriceCents })
    }
    const reaisCents = kind === "reais" ? (discount.trim() ? parseReaisToCents(discount) : 0) : null
    const basisPoints = kind === "percent" ? (discount.trim() ? parsePercentToBasisPoints(discount) : 0) : null
    if (kind === "reais" && reaisCents == null) {
      return { ok: false as const, message: "Informe o desconto em reais. Exemplo: 10,00." }
    }
    if (kind === "percent" && basisPoints == null) {
      return { ok: false as const, message: "Informe a porcentagem. Exemplo: 10 ou 10,5." }
    }
    const priced = priceOrder({ lines: pricedLines, reaisCents, basisPoints })
    if (!priced.ok) return priced
    const covered = totalCoversReceived(priced.totalCents, receivedCents)
    if (!covered.ok) return covered
    if (!orderNote(note).ok) return { ok: false as const, message: "A observação pode ter no máximo 1000 caracteres." }
    return priced
  }, [lines, kind, discount, receivedCents, note])

  function updateLine(key: string, patch: Partial<OrderFormLine>) {
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)))
  }

  const searchCustomersQuery = useMemo(
    () => async (text: string) => {
      const hits = await searchCustomers(text)
      return hits.map((hit: CustomerHit) => ({ id: hit.id, label: hit.name, hint: hit.phone }))
    },
    [],
  )

  const searchProductsQuery = useMemo(
    () => async (text: string) => {
      const hits = await searchProducts(text)
      setCatalog((current) => {
        const known = new Map(current.map((item) => [item.id, item]))
        for (const hit of hits) known.set(hit.id, hit)
        return [...known.values()]
      })
      return hits.map((hit) => ({
        id: String(hit.id),
        label: hit.name,
        hint: hit.baseCents == null ? "" : formatCents(hit.baseCents),
      }))
    },
    [],
  )

  function chooseProduct(key: string, productId: string) {
    const product = catalog.find((item) => String(item.id) === productId)
    updateLine(key, {
      productId,
      productName: product?.name ?? "",
      price: product?.baseCents != null ? centsToReaisInput(product.baseCents) : "",
    })
    const numericId = Number(productId)
    if (!Number.isInteger(numericId) || numericId <= 0 || files[productId]) return
    void readProductFileLinks([numericId]).then((read) => {
      if (read.error || !read.links[productId]) return
      setFiles((current) => ({ ...current, ...read.links }))
    })
  }

  const outsideForm = Boolean(footerSlot) || pageBar
  const saveButton = sealed ? null : (
    <button
      type="submit"
      form={outsideForm ? formId : undefined}
      name="acao"
      value="salvar"
      className="inline-flex h-11 items-center justify-center rounded-[6px] border border-line bg-surface px-4 text-sm text-ink disabled:opacity-60"
      disabled={pending}
    >
      {pending ? "Salvando…" : orderId == null ? "Salvar rascunho" : "Salvar pedido"}
    </button>
  )
  const confirmButton = sealed || !(confirmable && showConfirmButton) ? null : (
    <button
      type="submit"
      form={outsideForm ? formId : undefined}
      name="acao"
      value="confirmar"
      className="btn-primary inline-flex h-11 items-center justify-center px-4 text-sm disabled:opacity-60"
      disabled={pending}
      aria-busy={pending}
    >
      {pending ? "Confirmando…" : "Confirmar pedido"}
    </button>
  )
  const formError = state?.error ? (
    <p
      ref={alertRef}
      tabIndex={-1}
      role="alert"
      className="rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure"
    >
      {state.error}
    </p>
  ) : null
  const actions = (
    <>
      {formError ? (footerSlot ? <div className="w-full">{formError}</div> : formError) : null}
      {saveButton || confirmButton ? (
        <div className={footerSlot ? "flex flex-wrap gap-3" : "flex flex-wrap gap-3 border-t border-line pt-6"}>
          {saveButton}
          {confirmButton}
        </div>
      ) : null}
    </>
  )

  return (
    <form
      id={formId}
      action={action}
      className={embedded ? "flex flex-col gap-6" : "flex max-w-[40rem] flex-col gap-6"}
    >
      {orderId != null ? <input type="hidden" name="order_id" value={orderId} /> : null}
      {returnTo ? <input type="hidden" name="return_to" value={returnTo} /> : null}
      {dockActions && !returnTo ? <input type="hidden" name="voltar" value="lista" /> : null}

      {customer ? (
        <>
          <input type="hidden" name="customer_mode" value="existing" />
          <input type="hidden" name="customer_id" value={customer.id} />
          {hideCustomerSummary ? null : (
            <FormSection title="Cliente" titleId={`${nameId}-cliente-titulo`} ruled={false}>
              <p className="text-sm text-ink">{customer.name}</p>
            </FormSection>
          )}
        </>
      ) : (
        <FormSection title="Cliente" titleId={`${nameId}-cliente-titulo`} ruled={false}>
          <div className="flex flex-col gap-2" role="radiogroup" aria-label="Tipo de cliente">
            <label className="flex items-center gap-2 text-sm text-ink">
              <input
                type="radio"
                name="customer_mode"
                value="existing"
                checked={mode === "existing"}
                onChange={() => setMode("existing")}
              />
              Cliente já cadastrado
            </label>
            <label className="flex items-center gap-2 text-sm text-ink">
              <input
                type="radio"
                name="customer_mode"
                value="new"
                checked={mode === "new"}
                onChange={() => setMode("new")}
              />
              Cadastrar agora
            </label>
          </div>
          {mode === "existing" ? (
            <>
              <input type="hidden" name="customer_id" value={customerId} />
              <AsyncPicker
                id={`${nameId}-cliente`}
                label="Buscar cliente"
                placeholder="Nome ou telefone"
                empty="Nenhum cliente com esse nome ou telefone."
                query={searchCustomersQuery}
                selected={customerLabel}
                onPick={(id, label) => {
                  setCustomerId(id)
                  setCustomerLabel(label)
                }}
                onClear={() => {
                  setCustomerId("")
                  setCustomerLabel(null)
                }}
              />
            </>
          ) : (
            <div className="flex flex-col gap-4">
              <FieldStack>
                <FieldLabel htmlFor={`${nameId}-nome`}>Nome</FieldLabel>
                <input
                  id={`${nameId}-nome`}
                  name="name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  autoComplete="name"
                  className="field"
                />
              </FieldStack>
              <FieldStack>
                <FieldLabel htmlFor={`${nameId}-telefone`}>Telefone</FieldLabel>
                <input
                  id={`${nameId}-telefone`}
                  name="phone"
                  type="tel"
                  inputMode="tel"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  autoComplete="tel"
                  spellCheck={false}
                  className="field"
                />
              </FieldStack>
              <fieldset className="flex flex-col gap-3">
                <legend className="float-none w-full p-0 text-[13px] text-muted">Aniversário</legend>
                <p id={`${nameId}-aniversario`} className="text-sm text-muted">
                  Opcional. Só o dia e o mês, sem o ano.
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <FieldStack>
                    <FieldLabel htmlFor={`${nameId}-dia`}>Dia</FieldLabel>
                    <input
                      id={`${nameId}-dia`}
                      name="birthday_day"
                      inputMode="numeric"
                      value={day}
                      onChange={(event) => setDay(event.target.value)}
                      aria-describedby={`${nameId}-aniversario`}
                      className="field"
                    />
                  </FieldStack>
                  <FieldStack>
                    <FieldLabel htmlFor={`${nameId}-mes`}>Mês</FieldLabel>
                    <select
                      id={`${nameId}-mes`}
                      name="birthday_month"
                      value={month}
                      onChange={(event) => setMonth(event.target.value)}
                      aria-describedby={`${nameId}-aniversario`}
                      className="field"
                    >
                      <option value="">Sem mês</option>
                      {MONTHS.map((monthLabel, index) => (
                        <option key={monthLabel} value={index + 1}>
                          {monthLabel}
                        </option>
                      ))}
                    </select>
                  </FieldStack>
                </div>
              </fieldset>
            </div>
          )}
        </FormSection>
      )}

      <FormSection
        title="Observação"
        titleId={`${nameId}-obs-titulo`}
        hint="Opcional. Vale para o pedido todo."
        ruled={!hideCustomerSummary || !customer}
      >
        <FieldStack>
          <FieldLabel htmlFor={`${nameId}-obs`}>Observação do pedido</FieldLabel>
          <textarea
            id={`${nameId}-obs`}
            name="note"
            rows={3}
            maxLength={1000}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            readOnly={sealed}
            className="field"
          />
        </FieldStack>
      </FormSection>

      <FormSection title="Produtos" titleId={`${nameId}-linhas-titulo`}>
        <ul className="flex flex-col">
          {lines.map((line, index) => {
            const product = catalog.find((item) => String(item.id) === line.productId)
            const lineFiles = files[line.productId] ?? []
            return (
              <li
                key={line.key}
                className="flex flex-col gap-3 border-t border-line py-4 first:border-t-0 first:pt-0"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex flex-col gap-1">
                    <p className="text-sm font-medium text-ink">
                      {line.productName || `Produto ${index + 1}`}
                    </p>
                    {line.statusLabel || line.fromShelf ? (
                      <p className="text-[13px] text-muted">
                        {line.fromShelf ? "Atendida pelo estoque" : null}
                        {line.fromShelf && line.statusLabel ? " · " : null}
                        {line.statusLabel}
                      </p>
                    ) : null}
                  </div>
                  {line.locked || sealed ? null : (
                    <button
                      type="button"
                      className="shrink-0 text-[13px] text-ink underline decoration-line underline-offset-4"
                      onClick={() => setLines((current) => current.filter((item) => item.key !== line.key))}
                    >
                      Remover
                    </button>
                  )}
                </div>
                <input type="hidden" name="line_id" value={line.id ?? ""} />
                <input type="hidden" name="line_product" value={line.productId} />
                <input type="hidden" name="line_stale" value={product?.staleCost ? "true" : "false"} />
                {line.locked || sealed ? null : (
                  <AsyncPicker
                    id={`${nameId}-produto-${line.key}`}
                    label="Produto"
                    placeholder="Nome do produto"
                    empty="Nenhum produto com esse nome."
                    query={searchProductsQuery}
                    selected={line.productName || null}
                    onPick={(id) => chooseProduct(line.key, id)}
                    onClear={() => updateLine(line.key, { productId: "", productName: "", price: "" })}
                  />
                )}
                {product?.staleCost ? (
                  <p className="text-sm text-attention">
                    <span className="rounded-[6px] bg-attention-bg px-2 py-1">{product.staleCost}</span>
                  </p>
                ) : null}
                <div className="grid grid-cols-2 gap-3">
                  <FieldStack>
                    <FieldLabel htmlFor={`${nameId}-quantidade-${line.key}`}>Quantidade</FieldLabel>
                    <input
                      id={`${nameId}-quantidade-${line.key}`}
                      name="line_quantity"
                      inputMode="numeric"
                      value={line.quantity}
                      onChange={(event) => updateLine(line.key, { quantity: event.target.value })}
                      readOnly={line.locked || sealed}
                      aria-describedby={line.locked ? `${nameId}-quantidade-trava-${line.key}` : undefined}
                      className="field font-mono"
                    />
                    {line.locked && !sealed ? (
                      <p id={`${nameId}-quantidade-trava-${line.key}`} className="text-[13px] text-muted">
                        A quantidade fica travada depois que a linha vai para a fila ou sai da prateleira.
                      </p>
                    ) : null}
                  </FieldStack>
                  <FieldStack>
                    <FieldLabel htmlFor={`${nameId}-preco-${line.key}`}>Preço da unidade</FieldLabel>
                    <input
                      id={`${nameId}-preco-${line.key}`}
                      name="line_price"
                      inputMode="decimal"
                      value={line.price}
                      onChange={(event) => updateLine(line.key, { price: event.target.value })}
                      readOnly={sealed}
                      className="field font-mono"
                    />
                  </FieldStack>
                </div>
                <FieldStack>
                  <FieldLabel htmlFor={`${nameId}-obs-linha-${line.key}`}>Observação do produto</FieldLabel>
                  <textarea
                    id={`${nameId}-obs-linha-${line.key}`}
                    name="line_note"
                    rows={2}
                    maxLength={1000}
                    value={line.note}
                    onChange={(event) => updateLine(line.key, { note: event.target.value })}
                    readOnly={sealed}
                    placeholder="Opcional. Só deste produto."
                    className="field"
                  />
                </FieldStack>
                {lineFiles.length > 0 ? <DownloadFiles files={lineFiles} /> : null}
              </li>
            )
          })}
        </ul>
        {sealed ? null : (
          <button
            type="button"
            className="self-start text-sm text-ink underline decoration-line underline-offset-4"
            onClick={() => {
              const key = `nova-${nextKey.current}`
              nextKey.current += 1
              setLines((current) => [
                ...current,
                {
                  key,
                  id: null,
                  productId: "",
                  quantity: "1",
                  price: "",
                  note: "",
                  locked: false,
                  fromShelf: false,
                  productName: "",
                },
              ])
            }}
          >
            Incluir produto
          </button>
        )}
      </FormSection>

      <FormSection
        title="Entrega"
        titleId={`${nameId}-entrega-titulo`}
        hint="Opcional. A sugestão soma o que falta imprimir na loja, os itens deste pedido, as horas úteis e os dias de margem."
      >
        <FieldStack>
          <FieldLabel htmlFor={`${nameId}-entrega`}>Data prevista</FieldLabel>
          <input
            id={`${nameId}-entrega`}
            name="promised_on"
            type="date"
            value={promisedOn}
            onChange={(event) => {
              autoDate.current = null
              setPromisedOn(event.target.value)
            }}
            readOnly={sealed}
            className="field max-w-[16rem]"
          />
        </FieldStack>
        {suggestion && !sealed ? (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-muted">
              Sugestão {formatPromisedOn(suggestion.date)}
              {" · "}
              {backlogMinutes === 0 ? "nada em aberto" : `${formatPrintMinutes(backlogMinutes)} em aberto`}
              {" · "}
              {formatPrintMinutes(orderMinutes)} neste pedido
              {suggestion.printDays === 1 ? " · 1 dia de impressão" : ` · ${suggestion.printDays} dias de impressão`}
              {lead.minimumDays === 1 ? " · 1 dia de margem" : ` · ${lead.minimumDays} dias de margem`}
            </p>
            {promisedOn === suggestion.date ? null : (
              <button
                type="button"
                className="self-start text-sm text-ink underline decoration-line underline-offset-4"
                onClick={() => {
                  autoDate.current = suggestion.date
                  setPromisedOn(suggestion.date)
                }}
              >
                Usar sugestão
              </button>
            )}
          </div>
        ) : null}
      </FormSection>

      <FormSection
        title="Desconto"
        titleId={`${nameId}-desconto-titulo`}
        hint="Um só, em reais ou em porcentagem. A porcentagem incide sobre a soma dos produtos."
      >
        <p id={`${nameId}-desconto`} className="sr-only">
          Desconto do pedido em reais ou porcentagem.
        </p>
        <div className="flex flex-wrap gap-4" role="radiogroup" aria-label="Tipo de desconto">
          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="radio"
              name="discount_kind"
              value="reais"
              checked={kind === "reais"}
              disabled={sealed}
              onChange={() => {
                setKind("reais")
                setDiscount("")
              }}
            />
            Em reais
          </label>
          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="radio"
              name="discount_kind"
              value="percent"
              checked={kind === "percent"}
              disabled={sealed}
              onChange={() => {
                setKind("percent")
                setDiscount("")
              }}
            />
            Em porcentagem
          </label>
        </div>
        <FieldStack>
          <FieldLabel htmlFor={`${nameId}-valor`}>
            {kind === "reais" ? "Valor" : "Porcentagem"}
          </FieldLabel>
          <input
            id={`${nameId}-valor`}
            name="discount_value"
            inputMode="decimal"
            value={discount}
            onChange={(event) => setDiscount(event.target.value)}
            readOnly={sealed}
            aria-describedby={`${nameId}-desconto`}
            placeholder={kind === "reais" ? "0,00" : "10"}
            className="field max-w-[12rem] font-mono"
          />
        </FieldStack>
      </FormSection>

      <dl className="border-t border-line text-sm" aria-live="polite">
        <div className="flex justify-between gap-4 border-b border-line py-3">
          <dt className="text-[13px] text-muted">Soma</dt>
          <dd className="font-mono tabular-nums text-ink">
            {priced.ok ? formatCents(priced.linesCents) : "—"}
          </dd>
        </div>
        <div className="flex justify-between gap-4 border-b border-line py-3">
          <dt className="text-[13px] text-muted">Desconto</dt>
          <dd className="font-mono tabular-nums text-ink">
            {priced.ok ? formatCents(priced.discountCents) : "—"}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-4 py-4">
          <dt className="font-medium text-ink">Total</dt>
          <dd className="font-mono text-2xl tabular-nums text-ink">
            {priced.ok ? formatCents(priced.totalCents) : "—"}
          </dd>
        </div>
      </dl>

      {priced.ok ? null : <p className="text-sm text-muted">{priced.message}</p>}

      {pageBar ? (
        <>
          {formError ? (
            <DockItem order={0} align="start">
              {formError}
            </DockItem>
          ) : null}
          {saveButton ? <DockItem order={20}>{saveButton}</DockItem> : null}
          {confirmButton ? <DockItem order={30}>{confirmButton}</DockItem> : null}
        </>
      ) : dockActions && footerSlot ? (
        createPortal(actions, footerSlot)
      ) : dockActions ? null : (
        actions
      )}
    </form>
  )
}
