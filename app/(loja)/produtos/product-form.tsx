"use client"

import { RedirectSignal } from "@/lib/nav"
import { useActionState, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { previewProductPrice, saveProduct, type ProductFormState } from "@/app/(loja)/produtos/actions"
import { ProductDeleteButton } from "@/app/(loja)/produtos/product-delete-form"
import { ProductFiles } from "@/app/(loja)/produtos/product-files"
import type { Choice, FilamentDraft, FilamentOption, MemoryLine, PackagingDraft, ProductFileItem } from "@/app/(loja)/produtos/read"

type FormDefaults = {
  productId: number | null
  name: string
  availability: "for_sale" | "made_to_order"
  filaments: FilamentDraft[]
  filamentOptions: FilamentOption[]
  minutes: string
  printerId: string
  packaging: PackagingDraft[]
  handlingMinutes: string
  base: string
  ratesLabel: string
  suggested: string | null
  memory: MemoryLine[] | null
  printers: Choice[]
  skus: Choice[]
  files: ProductFileItem[]
}

function Field({
  id,
  label,
  children,
}: {
  id: string
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <label htmlFor={id} className="text-[13px] text-ink">
        {label}
      </label>
      {children}
    </div>
  )
}

function LineButton({ children, onClick }: { children: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-11 items-center justify-center self-start rounded-[6px] border border-line px-3 text-sm text-ink"
    >
      {children}
    </button>
  )
}

function wholeNumber(raw: string): number | null {
  const text = raw.trim()
  if (!/^\d+$/.test(text)) return null
  const value = Number(text)
  return Number.isSafeInteger(value) ? value : null
}

function previewPayload(input: {
  productId: number | null
  name: string
  availability: FormDefaults["availability"]
  filaments: FilamentDraft[]
  minutes: string
  printerId: string
  packaging: PackagingDraft[]
  handlingMinutes: string
}) {
  // Linhas incompletas ficam de fora da simulação; o cálculo não para por causa delas.
  const filaments = []
  for (const line of input.filaments) {
    const type = line.type.trim()
    const color = line.color.trim()
    const grams = wholeNumber(line.grams)
    if (!type && !color && !line.grams.trim()) continue
    if (!type || !color || grams == null || grams <= 0) continue
    filaments.push({ type, color, grams })
  }
  if (filaments.length === 0) return null

  const minutes = wholeNumber(input.minutes)
  const handlingMinutes = wholeNumber(input.handlingMinutes)
  const printerId = Number(input.printerId)
  if (minutes == null || handlingMinutes == null || !Number.isInteger(printerId) || printerId <= 0) return null

  const packaging = []
  for (const line of input.packaging) {
    if (!line.skuId.trim() && !line.quantity.trim()) continue
    const quantity = wholeNumber(line.quantity)
    const skuId = Number(line.skuId)
    if (!Number.isInteger(skuId) || skuId <= 0 || quantity == null || quantity <= 0) continue
    packaging.push({ skuId, quantity })
  }

  return {
    productId: input.productId,
    name: input.name.trim() || "Produto",
    availability: input.availability,
    filaments,
    minutes,
    printerId,
    packaging,
    handlingMinutes,
  }
}

export type ProductFormSection = "composicao" | "preco" | "arquivos" | "all"

export function ProductForm({
  defaults,
  section = "all",
}: {
  defaults: FormDefaults
  section?: ProductFormSection
}) {
  const showComposition = section === "composicao" || section === "all"
  const showPrice = section === "preco" || section === "all"
  const [state, action, pending] = useActionState<ProductFormState, FormData>(saveProduct, null)
  const [availability, setAvailability] = useState(defaults.availability)
  const [filaments, setFilaments] = useState(defaults.filaments)
  const [packaging, setPackaging] = useState(defaults.packaging)
  const [minutes, setMinutes] = useState(defaults.minutes)
  const [printerId, setPrinterId] = useState(defaults.printerId)
  const [handlingMinutes, setHandlingMinutes] = useState(defaults.handlingMinutes)
  const [suggested, setSuggested] = useState(defaults.suggested)
  const [base, setBase] = useState(defaults.base)
  const [memory, setMemory] = useState(defaults.memory)
  const [previewNote, setPreviewNote] = useState<string | null>(null)
  const [previewing, setPreviewing] = useState(false)
  const errorRef = useRef<HTMLParagraphElement>(null)
  const nameRef = useRef(defaults.name)
  const baseTouched = useRef(Boolean(defaults.base.trim()))
  const previewTicket = useRef(0)

  useEffect(() => {
    if (state?.error) errorRef.current?.focus()
  }, [state])

  useEffect(() => {
    const payload = previewPayload({
      productId: defaults.productId,
      name: nameRef.current,
      availability,
      filaments,
      minutes,
      printerId,
      packaging,
      handlingMinutes,
    })
    if (!payload) {
      setPreviewNote(null)
      setPreviewing(false)
      return
    }
    const timer = window.setTimeout(() => {
      const ticket = ++previewTicket.current
      setPreviewing(true)
      void previewProductPrice(payload)
        .then((result) => {
          if (ticket !== previewTicket.current) return
          if ("error" in result) {
            setPreviewNote(result.error)
            return
          }
          setPreviewNote(null)
          setSuggested(result.suggested)
          setMemory(result.memory)
          if (!baseTouched.current) setBase(result.baseInput)
        })
        .catch((error: unknown) => {
          if (error instanceof RedirectSignal || ticket !== previewTicket.current) return
          setPreviewNote("Não foi possível calcular o preço.")
        })
        .finally(() => {
          if (ticket === previewTicket.current) setPreviewing(false)
        })
    }, 400)
    return () => window.clearTimeout(timer)
  }, [availability, defaults.productId, filaments, handlingMinutes, minutes, packaging, printerId])

  function updateFilament(index: number, patch: Partial<FilamentDraft>) {
    setFilaments((current) => current.map((line, lineIndex) => (lineIndex === index ? { ...line, ...patch } : line)))
  }

  function updatePackaging(index: number, patch: Partial<PackagingDraft>) {
    setPackaging((current) => current.map((line, lineIndex) => (lineIndex === index ? { ...line, ...patch } : line)))
  }

  const formProps = {
    id: "produto",
    action,
    autoComplete: "off" as const,
  }

  return (
    <>
    <div
      className={
        showComposition && showPrice
          ? "grid items-start gap-8 min-[1280px]:grid-cols-[minmax(0,720px)_minmax(18rem,1fr)]"
          : "flex flex-col gap-8"
      }
    >
      <div className={showComposition || state?.error ? "flex max-w-[720px] flex-col gap-8" : "hidden"}>
        <form {...formProps} className="flex flex-col gap-8">
          {defaults.productId != null ? <input type="hidden" name="produto" value={defaults.productId} /> : null}
          {state?.error ? (
            <p
              ref={errorRef}
              tabIndex={-1}
              role="alert"
              className="max-w-[720px] rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure"
            >
              {state.error}
            </p>
          ) : null}
          {showComposition ? (
            <>
              <Field id="nome" label="Nome">
                <input
                  id="nome"
                  name="nome"
                  required
                  maxLength={120}
                  defaultValue={defaults.name}
                  spellCheck={false}
                  onChange={(event) => {
                    nameRef.current = event.target.value
                  }}
                  aria-invalid={state?.error ? true : undefined}
                  className="field"
                />
              </Field>

              <fieldset>
                <legend id="disponibilidade-legenda" className="text-[13px] text-ink">
                  Disponibilidade
                </legend>
                <div
                  role="radiogroup"
                  aria-labelledby="disponibilidade-legenda"
                  className="mt-2 inline-flex max-w-full flex-wrap gap-1 rounded-[10px] bg-canvas p-1"
                >
                  {(
                    [
                      ["for_sale", "À venda"],
                      ["made_to_order", "Sob encomenda"],
                    ] as const
                  ).map(([value, label]) => {
                    const selected = availability === value
                    return (
                      <label
                        key={value}
                        className={[
                          "relative inline-flex min-h-9 cursor-pointer items-center rounded-[8px] px-3 text-sm",
                          selected ? "bg-surface font-medium text-ink shadow-sm" : "text-muted",
                        ].join(" ")}
                      >
                        <input
                          type="radio"
                          name="disponibilidade"
                          value={value}
                          checked={selected}
                          onChange={() => setAvailability(value)}
                          className="absolute inset-0 cursor-pointer opacity-0"
                        />
                        {label}
                      </label>
                    )
                  })}
                </div>
              </fieldset>

              <div className="flex flex-col gap-4 border-t border-line pt-6">
                <h2 className="text-base text-ink">Filamento</h2>
                {defaults.filamentOptions.length === 0 ? (
                  <p className="text-sm text-muted">
                    Nenhum filamento cadastrado.{" "}
                    <Link href="/estoque" className="text-ink underline decoration-line underline-offset-4">
                      Registre a compra em Estoque
                    </Link>
                    .
                  </p>
                ) : (
                  filaments.map((line, index) => (
                    <div
                      key={index}
                      className="grid grid-cols-1 gap-3 border-t border-line pt-4 min-[720px]:grid-cols-[minmax(0,1fr)_8rem_auto] min-[720px]:items-end"
                    >
                      <Field id={`filamento-${index}`} label="Filamento">
                        <select
                          id={`filamento-${index}`}
                          value={line.filamentId}
                          required
                          onChange={(event) => {
                            const option = defaults.filamentOptions.find((item) => item.id === event.target.value)
                            updateFilament(index, option
                              ? { filamentId: option.id, type: option.type, color: option.color }
                              : { filamentId: "", type: "", color: "" })
                          }}
                          className="field"
                        >
                          <option value="">Escolha</option>
                          {defaults.filamentOptions.map((option) => (
                            <option key={option.id} value={option.id}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <input type="hidden" name="filamento_tipo" value={line.type} />
                      <input type="hidden" name="filamento_cor" value={line.color} />
                      <Field id={`filamento-gramas-${index}`} label="Gramas">
                        <input
                          id={`filamento-gramas-${index}`}
                          name="filamento_gramas"
                          required
                          inputMode="numeric"
                          value={line.grams}
                          onChange={(event) => updateFilament(index, { grams: event.target.value })}
                          className="field font-mono tabular-nums"
                        />
                      </Field>
                      {filaments.length > 1 ? (
                        <LineButton onClick={() => setFilaments((current) => current.filter((_, lineIndex) => lineIndex !== index))}>
                          Remover
                        </LineButton>
                      ) : (
                        <span className="hidden min-[720px]:block" />
                      )}
                    </div>
                  ))
                )}
                {defaults.filamentOptions.length > 0 ? (
                  <LineButton onClick={() => setFilaments((current) => [...current, { filamentId: "", type: "", color: "", grams: "" }])}>
                    Adicionar filamento
                  </LineButton>
                ) : null}
              </div>

              <div className="grid gap-4 border-t border-line pt-6 min-[720px]:grid-cols-2">
                <Field id="minutos" label="Minutos de impressão">
                  <input
                    id="minutos"
                    name="minutos"
                    required
                    inputMode="numeric"
                    value={minutes}
                    onChange={(event) => setMinutes(event.target.value)}
                    className="field font-mono tabular-nums"
                  />
                </Field>
                <Field id="manipulacao" label="Minutos de manipulação">
                  <input
                    id="manipulacao"
                    name="manipulacao"
                    required
                    inputMode="numeric"
                    value={handlingMinutes}
                    onChange={(event) => setHandlingMinutes(event.target.value)}
                    className="field font-mono tabular-nums"
                  />
                </Field>
              </div>
              {!showPrice ? (
                <>
                  <input type="hidden" name="impressora" value={printerId} />
                  <input type="hidden" name="preco_base" value={base} />
                </>
              ) : null}

              <div className="flex flex-col gap-4 border-t border-line pt-6">
                <h2 className="text-base text-ink">Embalagem</h2>
                {defaults.skus.length === 0 ? (
                  <p className="text-sm text-muted">
                    Nenhuma embalagem ainda.{" "}
                    <Link href="/estoque/insumo" className="text-ink underline decoration-line underline-offset-4">
                      Lance a compra do insumo
                    </Link>{" "}
                    para incluir no preço.
                  </p>
                ) : (
                  packaging.map((line, index) => (
                    <div
                      key={index}
                      className="grid grid-cols-1 gap-3 border-t border-line pt-4 min-[720px]:grid-cols-[minmax(0,1fr)_8rem_auto] min-[720px]:items-end"
                    >
                      <Field id={`embalagem-sku-${index}`} label="Insumo">
                        <select
                          id={`embalagem-sku-${index}`}
                          name="embalagem_sku"
                          value={line.skuId}
                          onChange={(event) => updatePackaging(index, { skuId: event.target.value })}
                          className="field"
                        >
                          <option value="">Sem embalagem</option>
                          {defaults.skus.map((sku) => (
                            <option key={sku.id} value={sku.id}>
                              {sku.label}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field id={`embalagem-quantidade-${index}`} label="Quantidade">
                        <input
                          id={`embalagem-quantidade-${index}`}
                          name="embalagem_quantidade"
                          inputMode="numeric"
                          value={line.quantity}
                          onChange={(event) => updatePackaging(index, { quantity: event.target.value })}
                          className="field font-mono tabular-nums"
                        />
                      </Field>
                      {packaging.length > 1 ? (
                        <LineButton onClick={() => setPackaging((current) => current.filter((_, lineIndex) => lineIndex !== index))}>
                          Remover
                        </LineButton>
                      ) : (
                        <span className="hidden min-[720px]:block" />
                      )}
                    </div>
                  ))
                )}
                {defaults.skus.length > 0 ? (
                  <LineButton onClick={() => setPackaging((current) => [...current, { skuId: "", quantity: "" }])}>
                    Adicionar embalagem
                  </LineButton>
                ) : null}
              </div>

              <p className="text-sm leading-relaxed text-muted">{defaults.ratesLabel}</p>
            </>
          ) : (
            <div hidden>
              <input name="nome" defaultValue={defaults.name} />
              <input type="hidden" name="disponibilidade" value={availability} />
              {filaments.map((line, index) => (
                <div key={index}>
                  <input name="filamento_tipo" value={line.type} readOnly />
                  <input name="filamento_cor" value={line.color} readOnly />
                  <input name="filamento_gramas" value={line.grams} readOnly />
                </div>
              ))}
              <input name="minutos" value={minutes} readOnly />
              <input name="manipulacao" value={handlingMinutes} readOnly />
              {packaging.map((line, index) => (
                <div key={index}>
                  <input name="embalagem_sku" value={line.skuId} readOnly />
                  <input name="embalagem_quantidade" value={line.quantity} readOnly />
                </div>
              ))}
            </div>
          )}
        </form>
        {section === "all" ? (
          <ProductFiles productId={defaults.productId} files={defaults.files} />
        ) : null}
      </div>

      {showPrice ? (
      <aside
        aria-label="Memória de cálculo"
        aria-live="polite"
        className={
          showComposition
            ? "max-w-[720px] border border-line bg-surface p-6 min-[1280px]:sticky min-[1280px]:top-8 min-[1280px]:max-h-[calc(100dvh-11rem)] min-[1280px]:max-w-none min-[1280px]:overflow-y-auto"
            : "max-w-[720px] border border-line bg-surface p-6"
        }
      >
          <h2 className="text-[13px] text-muted">Simulação de preço</h2>
          <div className="mt-4">
            <Field id="impressora" label="Impressora">
              <select
                id="impressora"
                name="impressora"
                form="produto"
                required
                value={printerId}
                onChange={(event) => setPrinterId(event.target.value)}
                className="field"
              >
                <option value="">Escolha a impressora</option>
                {defaults.printers.map((printer) => (
                  <option key={printer.id} value={printer.id}>
                    {printer.label}
                  </option>
                ))}
              </select>
            </Field>
            {defaults.printers.length === 0 ? (
              <p className="mt-2 text-sm text-muted">
                Nenhuma impressora ainda.{" "}
                <Link href="/ajustes?aba=impressoras" className="text-ink underline decoration-line underline-offset-4">
                  Cadastre a máquina
                </Link>{" "}
                para simular a depreciação.
              </p>
            ) : (
              <p className="mt-2 text-sm text-muted">
                Só para a simulação. A máquina da impressão é escolhida na fila.
              </p>
            )}
          </div>
          <h3 className="mt-6 text-[13px] text-muted">Preço sugerido</h3>
          {previewing ? (
            <div className="mt-3" aria-busy="true" aria-live="polite">
              <p className="sr-only">Calculando o preço sugerido…</p>
              <div className="skeleton h-9 w-40" />
              <div className="mt-6 flex flex-col gap-2">
                {Array.from({ length: 8 }, (_, index) => (
                  <div key={index} className="flex items-center justify-between gap-4 border-t border-line py-2">
                    <div className="skeleton h-4 w-24" />
                    <div className="skeleton h-4 w-16" />
                  </div>
                ))}
              </div>
            </div>
          ) : suggested ? (
            <>
              <p className="mt-2 font-mono text-3xl tabular-nums leading-none text-ink">
                {suggested}
              </p>
              {previewNote ? (
                <p role="status" className="mt-3 text-sm text-muted">
                  {previewNote}
                </p>
              ) : null}
              {memory ? (
                <dl className="mt-6">
                  {memory.map((line) => (
                    <div key={line.label} className="flex items-baseline justify-between gap-4 border-t border-line py-2 text-sm">
                      <dt className="text-muted">{line.label}</dt>
                      <dd className="font-mono tabular-nums text-ink">{line.amount}</dd>
                    </div>
                  ))}
                </dl>
              ) : null}
            </>
          ) : (
            <>
              <p className="mt-3 text-base leading-relaxed text-muted">
                Preencha a composição e a impressora para ver o preço.
              </p>
              {previewNote ? (
                <p role="status" className="mt-3 text-sm text-muted">
                  {previewNote}
                </p>
              ) : null}
            </>
          )}
          <div className="mt-6 flex flex-col gap-2 border-t border-line pt-6">
            <label htmlFor="preco_base" className="text-[13px] text-ink">
              Preço base
            </label>
            <input
              id="preco_base"
              name="preco_base"
              form="produto"
              inputMode="decimal"
              required
              value={base}
              onChange={(event) => {
                baseTouched.current = true
                setBase(event.target.value)
              }}
              aria-describedby="preco-base-dica"
              className="field font-mono tabular-nums"
            />
            <p id="preco-base-dica" className="text-sm text-muted">
              Obrigatório para salvar. Começa no sugerido e você pode ajustar.
            </p>
          </div>
      </aside>
      ) : null}
    </div>
    <div
      role="region"
      aria-label="Ações do produto"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface min-[720px]:left-[232px]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 min-[720px]:px-8">
        <div>
          {defaults.productId != null ? (
            <ProductDeleteButton productId={defaults.productId} availability={defaults.availability} />
          ) : null}
        </div>
        <button
          type="submit"
          form="produto"
          className="btn-primary inline-flex h-11 items-center justify-center px-4 text-sm disabled:opacity-60"
          disabled={pending}
          aria-busy={pending}
        >
          {pending ? "Salvando…" : "Salvar produto"}
        </button>
      </div>
    </div>
    </>
  )
}
