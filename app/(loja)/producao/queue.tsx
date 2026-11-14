"use client"

import { Fragment, useActionState } from "react"
import { DownloadFiles } from "@/app/(loja)/produtos/download-files"
import { formatCents } from "@/lib/money"
import {
  completeLine,
  failLine,
  sendLinesToQueue,
  sendReplenishment,
  startLine,
  type ProductionFormState,
} from "@/app/(loja)/producao/actions"
import type { PendingLine, PrinterOption, QueueLine, ShelfProduct } from "@/app/(loja)/producao/read"

const statusLabel = {
  waiting: "Aguardando",
  printing: "Produzindo",
  ready: "Pronto",
} as const

const statusClass = {
  waiting: "bg-attention-bg text-attention",
  printing: "bg-[#E1F3FE] text-[#1F6C9F]",
  ready: "bg-[#EDF3EC] text-[#346538]",
} as const

function FormError({ error }: { error: string | null | undefined }) {
  if (!error) return null
  return (
    <p role="alert" className="rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure">
      {error}
    </p>
  )
}

export function SendForm({ lines }: { lines: PendingLine[] }) {
  const [state, action, pending] = useActionState<ProductionFormState, FormData>(sendLinesToQueue, null)
  if (lines.length === 0) return null

  return (
    <form action={action} className="mt-8">
      <input type="hidden" name="return_to" value="/producao" />
      <fieldset className="flex flex-col gap-3">
        <legend className="text-base text-ink">Fora da fila</legend>
        <p className="text-sm text-muted">Linhas de pedidos diferentes podem ir juntas.</p>
        {lines.map((line) => (
          <label key={line.id} className="flex items-start gap-3 border-b border-line py-3 text-sm text-ink">
            <input type="checkbox" name="line_id" value={line.id} className="mt-1" />
            <span>
              Pedido {line.orderId} · {line.customerName} · {line.productName}
              <span className="mt-1 block font-mono text-muted">
                Quantidade {line.quantity} · {formatCents(line.unitPriceCents)}
              </span>
            </span>
          </label>
        ))}
      </fieldset>
      <div className="mt-4 flex flex-col gap-3">
        <FormError error={state?.error} />
        <button
          type="submit"
          className="btn-primary inline-flex h-11 items-center justify-center self-start px-4 text-sm disabled:opacity-60"
          disabled={pending}
        >
          {pending ? "Enviando…" : "Enviar para a fila"}
        </button>
      </div>
    </form>
  )
}

export function ReplenishForm({ products }: { products: ShelfProduct[] }) {
  const [state, action, pending] = useActionState<ProductionFormState, FormData>(sendReplenishment, null)

  return (
    <form action={action} className="mt-10 max-w-[720px]">
      <fieldset className="flex flex-col gap-3" disabled={products.length === 0}>
        <legend className="text-base text-ink">Reposição</legend>
        <p className="text-sm text-muted">Manda produzir para a prateleira, sem cliente e sem pedido.</p>
        {products.length === 0 ? (
          <p className="text-sm text-muted">Nenhum produto à venda. Cadastre a peça para repor a prateleira.</p>
        ) : (
          <>
            <div className="flex flex-col gap-2">
              <label htmlFor="reposicao-produto" className="text-sm text-ink">
                Produto
              </label>
              <select id="reposicao-produto" name="product_id" className="field" defaultValue="" required>
                <option value="">Escolha</option>
                {products.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="reposicao-quantidade" className="text-sm text-ink">
                Quantidade
              </label>
              <input
                id="reposicao-quantidade"
                name="quantity"
                inputMode="numeric"
                required
                defaultValue="1"
                className="field font-mono"
              />
            </div>
          </>
        )}
      </fieldset>
      <div className="mt-4 flex flex-col gap-3">
        <FormError error={state?.error} />
        <button
          type="submit"
          className="btn-primary inline-flex h-11 items-center justify-center self-start px-4 text-sm disabled:opacity-60"
          disabled={pending || products.length === 0}
        >
          {pending ? "Enviando…" : "Enviar reposição"}
        </button>
      </div>
    </form>
  )
}

function StartForm({ line, printers }: { line: QueueLine; printers: PrinterOption[] }) {
  const [state, action, pending] = useActionState<ProductionFormState, FormData>(startLine, null)
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="kind" value={line.kind} />
      <input type="hidden" name="line_id" value={line.id} />
      <div className="flex flex-col gap-2">
        <label htmlFor={`impressora-${line.kind}-${line.id}`} className="text-sm text-ink">
          Impressora
        </label>
        <select id={`impressora-${line.kind}-${line.id}`} name="printer_id" className="field" defaultValue="">
          <option value="">Escolha</option>
          {printers.map((printer) => (
            <option key={printer.id} value={printer.id}>
              {printer.label}
            </option>
          ))}
        </select>
      </div>
      {printers.length === 0 ? (
        <p className="text-sm text-muted">Nenhuma impressora ainda. Cadastre a máquina em Ajustes.</p>
      ) : null}
      <FormError error={state?.error} />
      <button
        type="submit"
        className="btn-primary inline-flex h-11 items-center justify-center self-start px-4 text-sm disabled:opacity-60"
        disabled={pending || printers.length === 0}
      >
        {pending ? "Começando…" : "Começar"}
      </button>
    </form>
  )
}

function GramFields({ line, prefix, showPackaging }: { line: QueueLine; prefix: string; showPackaging: boolean }) {
  return (
    <div className="flex flex-col gap-3">
      {line.grams.map((item, index) => (
        <div key={`${item.type}-${item.color}-${index}`} className="flex flex-col gap-2">
          <label htmlFor={`${prefix}-${line.kind}-${line.id}-${index}`} className="text-sm text-ink">
            Gramas de {item.type} {item.color}
          </label>
          <input type="hidden" name="filament_type" value={item.type} />
          <input type="hidden" name="filament_color" value={item.color} />
          <input
            id={`${prefix}-${line.kind}-${line.id}-${index}`}
            name="filament_grams"
            inputMode="numeric"
            defaultValue={String(item.grams)}
            className="field font-mono"
          />
          <p className="text-sm text-muted">Sugestão da composição: {item.grams} g. Dá para ajustar antes da baixa.</p>
        </div>
      ))}
      {showPackaging && line.packagingLabel ? (
        <p className="text-sm text-muted">Embalagem: {line.packagingLabel}</p>
      ) : null}
    </div>
  )
}

function CloseForms({ line }: { line: QueueLine }) {
  const [completeState, completeAction, completePending] = useActionState<ProductionFormState, FormData>(completeLine, null)
  const [failState, failAction, failPending] = useActionState<ProductionFormState, FormData>(failLine, null)
  const pending = completePending || failPending

  return (
    <div className="grid gap-6 min-[720px]:grid-cols-2">
      <form action={completeAction} className="flex flex-col gap-3">
        <input type="hidden" name="kind" value={line.kind} />
        <input type="hidden" name="line_id" value={line.id} />
        <p className="text-sm text-ink">Concluir</p>
        <GramFields line={line} prefix="concluir" showPackaging />
        <FormError error={completeState?.error} />
        <button
          type="submit"
          className="btn-primary inline-flex h-11 items-center justify-center self-start px-4 text-sm disabled:opacity-60"
          disabled={pending}
        >
          {completePending ? "Concluindo…" : "Concluir"}
        </button>
      </form>
      <form action={failAction} className="flex flex-col gap-3">
        <input type="hidden" name="kind" value={line.kind} />
        <input type="hidden" name="line_id" value={line.id} />
        <p className="text-sm text-ink">Falha</p>
        <GramFields line={line} prefix="falha" showPackaging={false} />
        <p className="text-sm text-muted">A falha baixa só o filamento e devolve a linha para aguardando.</p>
        <FormError error={failState?.error} />
        <button
          type="submit"
          className="inline-flex h-11 items-center justify-center self-start rounded-[6px] border border-line bg-surface px-4 text-sm text-ink disabled:opacity-60"
          disabled={pending}
        >
          {failPending ? "Registrando…" : "Registrar falha"}
        </button>
      </form>
    </div>
  )
}

export function SendOrderLines({ lineIds, returnTo }: { lineIds: number[]; returnTo: string }) {
  const [state, action, pending] = useActionState<ProductionFormState, FormData>(sendLinesToQueue, null)
  if (lineIds.length === 0) return null

  return (
    <form action={action} className="mt-8 max-w-[720px]">
      <input type="hidden" name="return_to" value={returnTo} />
      {lineIds.map((id) => (
        <input key={id} type="hidden" name="line_id" value={id} />
      ))}
      <div className="flex flex-col gap-3">
        <FormError error={state?.error} />
        <button
          type="submit"
          className="btn-primary inline-flex h-11 items-center justify-center self-start px-4 text-sm disabled:opacity-60"
          disabled={pending}
        >
          {pending ? "Enviando…" : "Enviar para a fila"}
        </button>
      </div>
    </form>
  )
}

export function QueueTable({ lines, printers }: { lines: QueueLine[]; printers: PrinterOption[] }) {
  if (lines.length === 0) {
    return (
      <p className="mt-8 max-w-xl text-base leading-relaxed text-muted">
        A fila está vazia. Envie uma linha para imprimir ou uma reposição para a prateleira.
      </p>
    )
  }

  return (
    <div className="mt-8 overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">Fila de produção</caption>
        <thead>
          <tr className="text-muted">
            <th scope="col" className="border-b border-line py-2 text-left font-normal">Pedido</th>
            <th scope="col" className="border-b border-line py-2 text-left font-normal">Peça</th>
            <th scope="col" className="border-b border-line py-2 text-right font-normal">Quantidade</th>
            <th scope="col" className="border-b border-line py-2 text-right font-normal">Preço</th>
            <th scope="col" className="border-b border-line py-2 text-left font-normal">Estado</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((line) => (
            <Fragment key={`${line.kind}-${line.id}`}>
              <tr data-kind={line.kind}>
                <td className="border-b border-line py-3 text-ink">
                  {line.kind === "replenishment" ? "Reposição" : line.orderId}
                  {line.customerName ? (
                    <span className="mt-1 block text-muted">{line.customerName}</span>
                  ) : null}
                  {line.unpaidAlert ? (
                    <span className="mt-1 block text-ink">{line.unpaidAlert}</span>
                  ) : null}
                </td>
                <td className="border-b border-line py-3 text-ink">
                  {line.productName}
                  {line.files.length > 0 ? (
                    <div className="mt-2">
                      <DownloadFiles files={line.files} />
                    </div>
                  ) : null}
                </td>
                <td className="border-b border-line py-3 text-right font-mono text-ink">{line.quantity}</td>
                <td className="border-b border-line py-3 text-right font-mono text-ink">
                  {line.unitPriceCents == null ? "—" : formatCents(line.unitPriceCents)}
                </td>
                <td className="border-b border-line py-3">
                  <span className={`inline-flex rounded-[6px] px-2 py-1 ${statusClass[line.status]}`}>
                    {statusLabel[line.status]}
                  </span>
                  {line.printerLabel ? (
                    <span className="mt-1 block text-muted">{line.printerLabel}</span>
                  ) : null}
                </td>
              </tr>
              {line.status !== "ready" || line.attempts.length > 0 ? (
              <tr>
                <td colSpan={5} className="border-b border-line py-4">
                  {line.attempts.length > 0 ? (
                    <ul className="mb-4 flex flex-col gap-1 text-sm text-muted">
                      {line.attempts.map((attempt, index) => (
                        <li key={`${line.id}-tentativa-${index}`}>
                          Tentativa {index + 1} · {attempt.printerLabel} · {attempt.gramsLabel}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {line.status === "waiting" ? <StartForm line={line} printers={printers} /> : null}
                  {line.status === "printing" ? <CloseForms line={line} /> : null}
                </td>
              </tr>
              ) : null}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  )
}
