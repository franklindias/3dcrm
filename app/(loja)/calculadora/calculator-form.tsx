"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { productCreateHref, type CalculatorSeed } from "@/app/(loja)/calculadora/query"
import { previewProductPrice } from "@/app/(loja)/produtos/actions"
import type {
  Availability,
  Choice,
  FilamentDraft,
  FilamentOption,
  MemoryLine,
  PackagingDraft,
} from "@/app/(loja)/produtos/read"
import { RedirectSignal } from "@/lib/nav"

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
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] text-muted">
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
  filaments: FilamentDraft[]
  minutes: string
  printerId: string
  packaging: PackagingDraft[]
  handlingMinutes: string
  availability: Availability
}) {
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
  if (minutes == null || handlingMinutes == null || !Number.isInteger(printerId) || printerId <= 0) {
    return null
  }

  const packaging = []
  for (const line of input.packaging) {
    if (!line.skuId.trim() && !line.quantity.trim()) continue
    const quantity = wholeNumber(line.quantity)
    const skuId = Number(line.skuId)
    if (!Number.isInteger(skuId) || skuId <= 0 || quantity == null || quantity <= 0) continue
    packaging.push({ skuId, quantity })
  }

  return {
    productId: null,
    name: "Simulação",
    availability: input.availability,
    filaments,
    minutes,
    printerId,
    packaging,
    handlingMinutes,
  }
}

export function CalculatorForm({
  filamentOptions,
  printers,
  skus,
  ratesLabel,
}: {
  filamentOptions: FilamentOption[]
  printers: Choice[]
  skus: Choice[]
  ratesLabel: string
}) {
  const [availability, setAvailability] = useState<Availability>("for_sale")
  const [filaments, setFilaments] = useState<FilamentDraft[]>([
    { filamentId: "", type: "", color: "", grams: "" },
  ])
  const [packaging, setPackaging] = useState<PackagingDraft[]>([{ skuId: "", quantity: "" }])
  const [minutes, setMinutes] = useState("")
  const [printerId, setPrinterId] = useState(printers[0]?.id ?? "")
  const [handlingMinutes, setHandlingMinutes] = useState("")
  const [suggested, setSuggested] = useState<string | null>(null)
  const [memory, setMemory] = useState<MemoryLine[] | null>(null)
  const [previewNote, setPreviewNote] = useState<string | null>(null)
  const [previewing, setPreviewing] = useState(false)
  const previewTicket = useRef(0)

  useEffect(() => {
    const payload = previewPayload({
      filaments,
      minutes,
      printerId,
      packaging,
      handlingMinutes,
      availability,
    })
    if (!payload) {
      setSuggested(null)
      setMemory(null)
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
            setSuggested(null)
            setMemory(null)
            setPreviewNote(result.error)
            return
          }
          setPreviewNote(null)
          setSuggested(result.suggested)
          setMemory(result.memory)
        })
        .catch((error: unknown) => {
          if (error instanceof RedirectSignal || ticket !== previewTicket.current) return
          setSuggested(null)
          setMemory(null)
          setPreviewNote("Não foi possível calcular o preço.")
        })
        .finally(() => {
          if (ticket === previewTicket.current) setPreviewing(false)
        })
    }, 250)
    return () => window.clearTimeout(timer)
  }, [availability, filaments, handlingMinutes, minutes, packaging, printerId])

  function updateFilament(index: number, patch: Partial<FilamentDraft>) {
    setFilaments((current) => current.map((line, lineIndex) => (lineIndex === index ? { ...line, ...patch } : line)))
  }

  function updatePackaging(index: number, patch: Partial<PackagingDraft>) {
    setPackaging((current) => current.map((line, lineIndex) => (lineIndex === index ? { ...line, ...patch } : line)))
  }

  const seed = useMemo<CalculatorSeed>(
    () => ({
      printerId,
      minutes,
      handlingMinutes,
      availability,
      filaments: filaments.map((line) => ({ filamentId: line.filamentId, grams: line.grams })),
      packaging: packaging.map((line) => ({ skuId: line.skuId, quantity: line.quantity })),
    }),
    [availability, filaments, handlingMinutes, minutes, packaging, printerId],
  )

  const createHref = productCreateHref(seed)
  const canCreate = previewPayload({
    filaments,
    minutes,
    printerId,
    packaging,
    handlingMinutes,
    availability,
  }) != null

  return (
    <>
      <div className="grid items-start gap-8 pb-24 min-[1280px]:grid-cols-[minmax(0,720px)_minmax(18rem,1fr)]">
        <div className="flex max-w-[720px] flex-col gap-8">
          <fieldset>
            <legend className="text-[13px] text-muted">Disponibilidade</legend>
            <div
              role="radiogroup"
              aria-label="Disponibilidade"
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

          <section className="flex flex-col gap-4 border-t border-line pt-6">
            <h2 className="text-base font-medium text-ink">Filamento</h2>
            {filamentOptions.length === 0 ? (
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
                      onChange={(event) => {
                        const option = filamentOptions.find((item) => item.id === event.target.value)
                        updateFilament(
                          index,
                          option
                            ? { filamentId: option.id, type: option.type, color: option.color }
                            : { filamentId: "", type: "", color: "" },
                        )
                      }}
                      className="field"
                    >
                      <option value="">Escolha</option>
                      {filamentOptions.map((option) => (
                        <option key={option.id} value={option.id}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field id={`filamento-gramas-${index}`} label="Gramas">
                    <input
                      id={`filamento-gramas-${index}`}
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
            {filamentOptions.length > 0 ? (
              <LineButton
                onClick={() =>
                  setFilaments((current) => [...current, { filamentId: "", type: "", color: "", grams: "" }])
                }
              >
                Adicionar filamento
              </LineButton>
            ) : null}
          </section>

          <section className="grid gap-4 border-t border-line pt-6 min-[720px]:grid-cols-2">
            <Field id="minutos" label="Minutos de impressão">
              <input
                id="minutos"
                inputMode="numeric"
                value={minutes}
                onChange={(event) => setMinutes(event.target.value)}
                className="field font-mono tabular-nums"
              />
            </Field>
            <Field id="manipulacao" label="Minutos de manipulação">
              <input
                id="manipulacao"
                inputMode="numeric"
                value={handlingMinutes}
                onChange={(event) => setHandlingMinutes(event.target.value)}
                className="field font-mono tabular-nums"
              />
            </Field>
          </section>

          <section className="flex flex-col gap-4 border-t border-line pt-6">
            <h2 className="text-base font-medium text-ink">Embalagem</h2>
            {skus.length === 0 ? (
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
                      value={line.skuId}
                      onChange={(event) => updatePackaging(index, { skuId: event.target.value })}
                      className="field"
                    >
                      <option value="">Sem embalagem</option>
                      {skus.map((sku) => (
                        <option key={sku.id} value={sku.id}>
                          {sku.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field id={`embalagem-quantidade-${index}`} label="Quantidade">
                    <input
                      id={`embalagem-quantidade-${index}`}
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
            {skus.length > 0 ? (
              <LineButton onClick={() => setPackaging((current) => [...current, { skuId: "", quantity: "" }])}>
                Adicionar embalagem
              </LineButton>
            ) : null}
          </section>

          <p className="text-sm leading-relaxed text-muted">{ratesLabel}</p>
        </div>

        <aside
          aria-label="Memória de cálculo"
          aria-live="polite"
          className="max-w-[720px] border border-line bg-surface p-6 min-[1280px]:sticky min-[1280px]:top-8 min-[1280px]:max-h-[calc(100dvh-11rem)] min-[1280px]:max-w-none min-[1280px]:overflow-y-auto"
        >
          <h2 className="text-[13px] text-muted">Simulação de preço</h2>
          <div className="mt-4">
            <Field id="impressora" label="Impressora">
              <select
                id="impressora"
                value={printerId}
                onChange={(event) => setPrinterId(event.target.value)}
                className="field"
              >
                <option value="">Escolha a impressora</option>
                {printers.map((printer) => (
                  <option key={printer.id} value={printer.id}>
                    {printer.label}
                  </option>
                ))}
              </select>
            </Field>
            {printers.length === 0 ? (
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
            <div className="mt-3" aria-busy="true">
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
              <p className="mt-2 font-mono text-3xl tabular-nums leading-none text-ink">{suggested}</p>
              {previewNote ? (
                <p role="status" className="mt-3 text-sm text-muted">
                  {previewNote}
                </p>
              ) : null}
              {memory ? (
                <dl className="mt-6">
                  {memory.map((line) => (
                    <div
                      key={line.label}
                      className="flex items-baseline justify-between gap-4 border-t border-line py-2 text-sm"
                    >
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
        </aside>
      </div>

      <div
        role="region"
        aria-label="Ações da calculadora"
        className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface min-[720px]:left-[232px]"
      >
        <div className="flex flex-wrap items-center justify-end gap-3 px-4 py-3 min-[720px]:px-8">
          <Link
            href={createHref}
            aria-disabled={!canCreate}
            tabIndex={canCreate ? undefined : -1}
            className={[
              "btn-primary inline-flex h-11 items-center justify-center px-4 text-sm",
              canCreate ? "" : "pointer-events-none opacity-60",
            ].join(" ")}
          >
            Criar produto
          </Link>
        </div>
      </div>
    </>
  )
}
