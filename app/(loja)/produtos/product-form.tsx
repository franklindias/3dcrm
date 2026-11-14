"use client"

import { useActionState, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { saveProduct, type ProductFormState } from "@/app/(loja)/produtos/actions"
import { ProductFiles } from "@/app/(loja)/produtos/product-files"
import type { Choice, FilamentDraft, MemoryLine, PackagingDraft, ProductFileItem } from "@/app/(loja)/produtos/read"

type FormDefaults = {
  productId: number | null
  name: string
  availability: "for_sale" | "made_to_order"
  filaments: FilamentDraft[]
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
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm text-ink">
        {label}
      </label>
      {children}
    </div>
  )
}

export function ProductForm({ defaults }: { defaults: FormDefaults }) {
  const [state, action, pending] = useActionState<ProductFormState, FormData>(saveProduct, null)
  const [pendingAction, setPendingAction] = useState<"calcular" | "salvar" | null>(null)
  const [filaments, setFilaments] = useState(defaults.filaments)
  const [packaging, setPackaging] = useState(defaults.packaging)
  const errorRef = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    if (state?.error) errorRef.current?.focus()
  }, [state])

  useEffect(() => {
    if (!pending) setPendingAction(null)
  }, [pending])

  function updateFilament(index: number, patch: Partial<FilamentDraft>) {
    setFilaments((current) => current.map((line, lineIndex) => (lineIndex === index ? { ...line, ...patch } : line)))
  }

  function updatePackaging(index: number, patch: Partial<PackagingDraft>) {
    setPackaging((current) => current.map((line, lineIndex) => (lineIndex === index ? { ...line, ...patch } : line)))
  }

  return (
    <div className="mt-8 grid items-start gap-8 min-[1280px]:grid-cols-[minmax(0,720px)_minmax(18rem,1fr)]">
      <div className="flex max-w-[720px] flex-col gap-8">
        <form
          id="produto"
          action={action}
          className="flex flex-col gap-8"
          autoComplete="off"
          onSubmit={(event) => {
            const submitter = event.nativeEvent.submitter
            if (submitter instanceof HTMLButtonElement && (submitter.value === "calcular" || submitter.value === "salvar")) {
              setPendingAction(submitter.value)
            }
          }}
        >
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
          <Field id="nome" label="Nome">
            <input
              id="nome"
              name="nome"
              required
              maxLength={120}
              defaultValue={defaults.name}
              spellCheck={false}
              aria-invalid={state?.error ? true : undefined}
              className="field"
            />
          </Field>

          <fieldset className="flex flex-col gap-3">
            <legend className="text-sm text-ink">Disponibilidade</legend>
            <label className="flex items-center gap-3 text-sm text-ink">
              <input
                type="radio"
                name="disponibilidade"
                value="for_sale"
                defaultChecked={defaults.availability === "for_sale"}
                className="size-4 accent-ink"
              />
              À venda
            </label>
            <label className="flex items-center gap-3 text-sm text-ink">
              <input
                type="radio"
                name="disponibilidade"
                value="made_to_order"
                defaultChecked={defaults.availability === "made_to_order"}
                className="size-4 accent-ink"
              />
              Sob encomenda
            </label>
          </fieldset>

          <div className="flex flex-col gap-4">
            <h2 className="text-base text-ink">Filamento</h2>
            {filaments.map((line, index) => (
              <div key={index} className="flex flex-col gap-3 border-t border-line pt-4">
                <Field id={`filamento-tipo-${index}`} label="Tipo">
                  <input
                    id={`filamento-tipo-${index}`}
                    name="filamento_tipo"
                    required
                    value={line.type}
                    spellCheck={false}
                    onChange={(event) => updateFilament(index, { type: event.target.value })}
                    className="field"
                  />
                </Field>
                <Field id={`filamento-cor-${index}`} label="Cor">
                  <input
                    id={`filamento-cor-${index}`}
                    name="filamento_cor"
                    required
                    value={line.color}
                    spellCheck={false}
                    onChange={(event) => updateFilament(index, { color: event.target.value })}
                    className="field"
                  />
                </Field>
                <Field id={`filamento-gramas-${index}`} label="Gramas">
                  <input
                    id={`filamento-gramas-${index}`}
                    name="filamento_gramas"
                    required
                    inputMode="numeric"
                    value={line.grams}
                    onChange={(event) => updateFilament(index, { grams: event.target.value })}
                    className="field font-mono"
                  />
                </Field>
                {filaments.length > 1 ? (
                  <button
                    type="button"
                    className="inline-flex min-h-11 items-center self-start text-sm text-ink underline decoration-line underline-offset-4"
                    onClick={() => setFilaments((current) => current.filter((_, lineIndex) => lineIndex !== index))}
                  >
                    Remover filamento
                  </button>
                ) : null}
              </div>
            ))}
            <button
              type="button"
              className="inline-flex min-h-11 items-center self-start text-sm text-ink underline decoration-line underline-offset-4"
              onClick={() => setFilaments((current) => [...current, { type: "", color: "", grams: "" }])}
            >
              Adicionar filamento
            </button>
          </div>

          <Field id="minutos" label="Minutos de impressão">
            <input
              id="minutos"
              name="minutos"
              required
              inputMode="numeric"
              defaultValue={defaults.minutes}
              className="field font-mono"
            />
          </Field>

          <Field id="impressora" label="Impressora">
            <select id="impressora" name="impressora" required defaultValue={defaults.printerId} className="field">
              <option value="">Escolha a impressora</option>
              {defaults.printers.map((printer) => (
                <option key={printer.id} value={printer.id}>
                  {printer.label}
                </option>
              ))}
            </select>
          </Field>
          {defaults.printers.length === 0 ? (
            <p className="text-sm text-muted">
              Nenhuma impressora ainda.{" "}
              <Link href="/ajustes" className="text-ink underline decoration-line underline-offset-4">
                Cadastre a máquina
              </Link>{" "}
              para calcular a depreciação.
            </p>
          ) : null}

          <div className="flex flex-col gap-4">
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
                <div key={index} className="flex flex-col gap-3 border-t border-line pt-4">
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
                      className="field font-mono"
                    />
                  </Field>
                  {packaging.length > 1 ? (
                    <button
                      type="button"
                      className="inline-flex min-h-11 items-center self-start text-sm text-ink underline decoration-line underline-offset-4"
                      onClick={() => setPackaging((current) => current.filter((_, lineIndex) => lineIndex !== index))}
                    >
                      Remover embalagem
                    </button>
                  ) : null}
                </div>
              ))
            )}
            {defaults.skus.length > 0 ? (
              <button
                type="button"
                className="inline-flex min-h-11 items-center self-start text-sm text-ink underline decoration-line underline-offset-4"
                onClick={() => setPackaging((current) => [...current, { skuId: "", quantity: "" }])}
              >
                Adicionar embalagem
              </button>
            ) : null}
          </div>

          <Field id="manipulacao" label="Minutos de manipulação">
            <input
              id="manipulacao"
              name="manipulacao"
              required
              inputMode="numeric"
              defaultValue={defaults.handlingMinutes}
              className="field font-mono"
            />
          </Field>

          <p className="text-sm leading-relaxed text-muted">{defaults.ratesLabel}</p>

          <div className="flex flex-col gap-3 min-[720px]:flex-row">
            <button
              type="submit"
              name="acao"
              value="calcular"
              className="btn-primary inline-flex h-11 items-center justify-center px-4 text-sm disabled:opacity-60"
              disabled={pending}
              aria-busy={pending && pendingAction === "calcular"}
              onClick={() => setPendingAction("calcular")}
            >
              {pending && pendingAction === "calcular" ? "Calculando…" : "Calcular"}
            </button>
            <button
              type="submit"
              name="acao"
              value="salvar"
              className="btn-primary inline-flex h-11 items-center justify-center px-4 text-sm disabled:opacity-60"
              disabled={pending}
              aria-busy={pending && pendingAction === "salvar"}
              onClick={() => setPendingAction("salvar")}
            >
              {pending && pendingAction === "salvar" ? "Salvando…" : "Salvar produto"}
            </button>
          </div>
        </form>
        <ProductFiles productId={defaults.productId} files={defaults.files} />
      </div>

      <aside aria-label="Memória de cálculo" className="max-w-[720px] border border-line bg-surface p-6 min-[1280px]:max-w-none">
          <h2 className="text-sm text-muted">Preço sugerido</h2>
          {defaults.suggested ? (
            <p className="mt-2 font-serif text-[3rem] leading-[1.1] tracking-[-0.03em] text-ink min-[1280px]:text-[4.5rem]">
              {defaults.suggested}
            </p>
          ) : (
            <p className="mt-3 text-base leading-relaxed text-muted">Calcule para ver o preço sugerido.</p>
          )}
          {defaults.memory ? (
            <dl className="mt-6">
              {defaults.memory.map((line) => (
                <div key={line.label} className="flex items-baseline justify-between gap-4 border-t border-line py-2 text-sm">
                  <dt className="text-muted">{line.label}</dt>
                  <dd className="font-mono text-ink">{line.amount}</dd>
                </div>
              ))}
            </dl>
          ) : null}
          <div className="mt-6 flex flex-col gap-2 border-t border-line pt-6">
            <label htmlFor="preco_base" className="text-sm text-ink">
              Preço base
            </label>
            <input
              id="preco_base"
              name="preco_base"
              form="produto"
              inputMode="decimal"
              defaultValue={defaults.base}
              disabled={defaults.suggested == null}
              required={defaults.suggested != null}
              aria-describedby="preco-base-dica"
              className="field font-mono"
            />
            <p id="preco-base-dica" className="text-sm text-muted">
              Nasce do preço sugerido. Você pode ajustar.
            </p>
          </div>
      </aside>
    </div>
  )
}
