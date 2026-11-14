"use client"

import { useActionState, useEffect, useId, useMemo, useRef, useState } from "react"
import { saveOrder, type OrderFormState } from "@/app/(loja)/pedidos/actions"
import { MONTHS } from "@/app/(loja)/clientes/months"
import { DownloadFiles } from "@/app/(loja)/produtos/download-files"
import type { OrderProduct } from "@/app/(loja)/pedidos/read"
import {
  centsToReaisInput,
  formatCents,
  parsePercentToBasisPoints,
  parseReaisToCents,
} from "@/lib/money"
import { priceOrder, totalCoversReceived } from "@/supabase/functions/_shared/domain"
import type { Customer } from "@/supabase/functions/_shared/domain"

export type OrderFormLine = {
  key: string
  id: number | null
  productId: string
  quantity: string
  price: string
  locked: boolean
  fromShelf: boolean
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
  confirmable: boolean
  receivedCents?: number
  sealed?: boolean
}

function parseQuantity(raw: string): number | null {
  if (!/^[1-9]\d*$/.test(raw.trim())) return null
  const value = Number(raw.trim())
  if (!Number.isSafeInteger(value) || value < 1) return null
  return value
}

export function OrderForm({
  orderId,
  customers,
  products,
  customer,
  lines: initialLines,
  filesByProduct,
  discountKind,
  discountValue,
  confirmable,
  receivedCents = 0,
  sealed = false,
}: OrderFormProps) {
  const [state, action, pending] = useActionState<OrderFormState, FormData>(saveOrder, null)
  const [mode, setMode] = useState<"existing" | "new">(customers.length === 0 ? "new" : "existing")
  const [customerId, setCustomerId] = useState(customer?.id ?? "")
  const [lines, setLines] = useState<OrderFormLine[]>(initialLines)
  const [kind, setKind] = useState(discountKind)
  const [discount, setDiscount] = useState(discountValue)
  const [name, setName] = useState("")
  const [phone, setPhone] = useState("")
  const [day, setDay] = useState("")
  const [month, setMonth] = useState("")
  const nextKey = useRef(initialLines.length + 1)
  const alertRef = useRef<HTMLParagraphElement>(null)
  const nameId = useId()

  useEffect(() => {
    if (state?.error) alertRef.current?.focus()
  }, [state])

  const priced = useMemo(() => {
    if (lines.length === 0) return { ok: false as const, message: "Inclua ao menos uma linha." }
    const pricedLines = []
    for (const line of lines) {
      const quantity = parseQuantity(line.quantity)
      const unitPriceCents = parseReaisToCents(line.price)
      if (quantity == null) return { ok: false as const, message: "Informe a quantidade da linha." }
      if (unitPriceCents == null) return { ok: false as const, message: "Informe o preço da linha." }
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
    return priced
  }, [lines, kind, discount, receivedCents])

  function updateLine(key: string, patch: Partial<OrderFormLine>) {
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)))
  }

  function chooseProduct(key: string, productId: string) {
    const product = products.find((item) => String(item.id) === productId)
    updateLine(key, {
      productId,
      productName: product?.name ?? "",
      price: product?.baseCents != null ? centsToReaisInput(product.baseCents) : "",
    })
  }

  return (
    <form action={action} className="mt-8 flex max-w-[720px] flex-col gap-8">
      {orderId != null ? <input type="hidden" name="order_id" value={orderId} /> : null}
      <fieldset className="flex flex-col gap-4">
        <legend className="text-base text-ink">Cliente</legend>
        {customer ? (
          <>
            <input type="hidden" name="customer_mode" value="existing" />
            <input type="hidden" name="customer_id" value={customer.id} />
            <p className="text-sm text-ink">{customer.name}</p>
          </>
        ) : (
          <>
            <div className="flex flex-col gap-2">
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
              <div className="flex flex-col gap-2">
                <label htmlFor={`${nameId}-cliente`} className="text-sm text-ink">
                  Nome
                </label>
                <select
                  id={`${nameId}-cliente`}
                  name="customer_id"
                  value={customerId}
                  onChange={(event) => setCustomerId(event.target.value)}
                  className="field"
                >
                  <option value="">Escolha</option>
                  {customers.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} · {item.phone}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                  <label htmlFor={`${nameId}-nome`} className="text-sm text-ink">
                    Nome
                  </label>
                  <input
                    id={`${nameId}-nome`}
                    name="name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    autoComplete="name"
                    className="field"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <label htmlFor={`${nameId}-telefone`} className="text-sm text-ink">
                    Telefone
                  </label>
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
                </div>
                <fieldset className="flex flex-col gap-2">
                  <legend className="text-sm text-ink">Aniversário</legend>
                  <p id={`${nameId}-aniversario`} className="text-sm text-muted">
                    Opcional. Só o dia e o mês, sem o ano.
                  </p>
                  <div className="grid gap-4 min-[720px]:grid-cols-2">
                    <div className="flex flex-col gap-2">
                      <label htmlFor={`${nameId}-dia`} className="text-sm text-ink">
                        Dia
                      </label>
                      <input
                        id={`${nameId}-dia`}
                        name="birthday_day"
                        inputMode="numeric"
                        value={day}
                        onChange={(event) => setDay(event.target.value)}
                        aria-describedby={`${nameId}-aniversario`}
                        className="field"
                      />
                    </div>
                    <div className="flex flex-col gap-2">
                      <label htmlFor={`${nameId}-mes`} className="text-sm text-ink">
                        Mês
                      </label>
                      <select
                        id={`${nameId}-mes`}
                        name="birthday_month"
                        value={month}
                        onChange={(event) => setMonth(event.target.value)}
                        aria-describedby={`${nameId}-aniversario`}
                        className="field"
                      >
                        <option value="">Sem mês</option>
                        {MONTHS.map((label, index) => (
                          <option key={label} value={index + 1}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </fieldset>
              </div>
            )}
          </>
        )}
      </fieldset>

      <fieldset className="flex flex-col gap-4">
        <legend className="text-base text-ink">Linhas</legend>
        {products.length === 0 ? (
          <p className="text-sm text-muted">Nenhum produto ainda. Cadastre a primeira peça para calcular o preço.</p>
        ) : null}
        {lines.map((line, index) => {
          const product = products.find((item) => String(item.id) === line.productId)
          const files = filesByProduct[line.productId] ?? []
          return (
            <div key={line.key} className="flex flex-col gap-3 border-t border-line pt-4">
              <div className="flex items-center justify-between gap-4">
                <p className="text-sm text-ink">Linha {index + 1}</p>
                {line.locked || sealed ? null : (
                  <button
                    type="button"
                    className="text-sm text-ink underline decoration-line underline-offset-4"
                    onClick={() => setLines((current) => current.filter((item) => item.key !== line.key))}
                  >
                    Remover linha
                  </button>
                )}
              </div>
              {line.locked ? (
                <>
                  <input type="hidden" name="line_id" value={line.id ?? ""} />
                  <input type="hidden" name="line_product" value={line.productId} />
                  <input type="hidden" name="line_quantity" value={line.quantity} />
                  <input type="hidden" name="line_stale" value={product?.staleCost ? "true" : "false"} />
                  <p className="text-sm text-ink">{line.productName}</p>
                  <p className="font-mono text-sm text-ink">Quantidade {line.quantity}</p>
                  {line.fromShelf ? (
                    <p className="text-sm text-[#346538]">Atendida pelo estoque</p>
                  ) : null}
                  {line.statusLabel ? <p className="text-sm text-ink">{line.statusLabel}</p> : null}
                </>
              ) : (
                <>
                  <input type="hidden" name="line_id" value={line.id ?? ""} />
                  <input type="hidden" name="line_stale" value={product?.staleCost ? "true" : "false"} />
                  <div className="flex flex-col gap-2">
                    <label htmlFor={`${nameId}-produto-${line.key}`} className="text-sm text-ink">
                      Produto
                    </label>
                    <select
                      id={`${nameId}-produto-${line.key}`}
                      name="line_product"
                      value={line.productId}
                      onChange={(event) => chooseProduct(line.key, event.target.value)}
                      disabled={sealed}
                      className="field"
                    >
                      <option value="">Escolha</option>
                      {products.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                          {item.baseCents == null ? "" : ` — ${formatCents(item.baseCents)}`}
                          {item.staleCost ? ` — ${item.staleCost}` : ""}
                        </option>
                      ))}
                    </select>
                    {product?.staleCost ? (
                      <p className="text-sm text-attention">
                        <span className="rounded-[6px] bg-attention-bg px-2 py-1">{product.staleCost}</span>
                      </p>
                    ) : null}
                  </div>
                  <div className="grid gap-4 min-[720px]:grid-cols-2">
                    <div className="flex flex-col gap-2">
                      <label htmlFor={`${nameId}-quantidade-${line.key}`} className="text-sm text-ink">
                        Quantidade
                      </label>
                      <input
                        id={`${nameId}-quantidade-${line.key}`}
                        name="line_quantity"
                        inputMode="numeric"
                        value={line.quantity}
                        onChange={(event) => updateLine(line.key, { quantity: event.target.value })}
                        readOnly={sealed}
                        className="field"
                      />
                    </div>
                    <div className="flex flex-col gap-2">
                      <label htmlFor={`${nameId}-preco-${line.key}`} className="text-sm text-ink">
                        Preço da unidade
                      </label>
                      <input
                        id={`${nameId}-preco-${line.key}`}
                        name="line_price"
                        inputMode="decimal"
                        value={line.price}
                        onChange={(event) => updateLine(line.key, { price: event.target.value })}
                        readOnly={sealed}
                        className="field font-mono"
                      />
                    </div>
                  </div>
                </>
              )}
              {line.locked ? (
                <div className="flex flex-col gap-2">
                  <label htmlFor={`${nameId}-preco-${line.key}`} className="text-sm text-ink">
                    Preço da unidade
                  </label>
                  <input
                    id={`${nameId}-preco-${line.key}`}
                    name="line_price"
                    inputMode="decimal"
                    value={line.price}
                    onChange={(event) => updateLine(line.key, { price: event.target.value })}
                    readOnly={sealed}
                    className="field font-mono"
                  />
                </div>
              ) : null}
              {files.length > 0 ? <DownloadFiles files={files} /> : null}
            </div>
          )
        })}
        {sealed ? null : (
        <button
          type="button"
          className="self-start text-sm text-ink underline decoration-line underline-offset-4"
          onClick={() => {
            const key = `nova-${nextKey.current}`
            nextKey.current += 1
            setLines((current) => [
              ...current,
              { key, id: null, productId: "", quantity: "1", price: "", locked: false, fromShelf: false, productName: "" },
            ])
          }}
        >
          Incluir linha
        </button>
        )}
      </fieldset>

      <fieldset className="flex flex-col gap-4">
        <legend className="text-base text-ink">Desconto</legend>
        <p id={`${nameId}-desconto`} className="text-sm text-muted">
          Um só, em reais ou em porcentagem. A porcentagem incide sobre a soma das linhas.
        </p>
        <div className="flex flex-col gap-2">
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
        <div className="flex flex-col gap-2">
          <label htmlFor={`${nameId}-valor`} className="text-sm text-ink">
            {kind === "reais" ? "Valor" : "Porcentagem"}
          </label>
          <input
            id={`${nameId}-valor`}
            name="discount_value"
            inputMode="decimal"
            value={discount}
            onChange={(event) => setDiscount(event.target.value)}
            readOnly={sealed}
            aria-describedby={`${nameId}-desconto`}
            placeholder={kind === "reais" ? "0,00" : "10"}
            className="field font-mono"
          />
        </div>
      </fieldset>

      <dl className="border-t border-line text-sm" aria-live="polite">
        <div className="flex justify-between gap-4 border-b border-line py-3">
          <dt className="text-muted">Soma</dt>
          <dd className="font-mono text-ink">{priced.ok ? formatCents(priced.linesCents) : "—"}</dd>
        </div>
        <div className="flex justify-between gap-4 border-b border-line py-3">
          <dt className="text-muted">Desconto</dt>
          <dd className="font-mono text-ink">{priced.ok ? formatCents(priced.discountCents) : "—"}</dd>
        </div>
        <div className="flex justify-between gap-4 border-b border-line py-3">
          <dt className="text-ink">Total</dt>
          <dd className="font-mono text-ink">{priced.ok ? formatCents(priced.totalCents) : "—"}</dd>
        </div>
      </dl>

      {priced.ok ? null : (
        <p className="text-sm text-muted">{priced.message}</p>
      )}
      {state?.error ? (
        <p
          ref={alertRef}
          tabIndex={-1}
          role="alert"
          className="rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure"
        >
          {state.error}
        </p>
      ) : null}

      {sealed ? null : (
      <div className="flex flex-wrap gap-3">
        <button
          type="submit"
          name="acao"
          value="salvar"
          className="inline-flex h-11 items-center justify-center rounded-[6px] border border-line bg-surface px-4 text-sm text-ink disabled:opacity-60"
          disabled={pending}
        >
          {pending ? "Salvando…" : orderId == null ? "Salvar rascunho" : "Salvar pedido"}
        </button>
        {confirmable ? (
          <button
            type="submit"
            name="acao"
            value="confirmar"
            className="btn-primary inline-flex h-11 items-center justify-center px-4 text-sm disabled:opacity-60"
            disabled={pending}
            aria-busy={pending}
          >
            {pending ? "Confirmando…" : "Confirmar pedido"}
          </button>
        ) : null}
      </div>
      )}
    </form>
  )
}
