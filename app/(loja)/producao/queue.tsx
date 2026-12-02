"use client"

import Link from "next/link"
import { useActionState, useMemo, useState, type ReactNode } from "react"
import { DockItem } from "@/app/(loja)/pedidos/order-action-bar"
import { formatPrintMinutes, printUrgency, urgencyRankOf, type PrintUrgency } from "@/app/(loja)/producao/priority"
import { lineActionHref, productionHref, type ProductionFocus, type ProductionRouteParams, type ProductionTab } from "@/app/(loja)/producao/query"
import type { PendingLine, PrinterOption, QueueLine } from "@/app/(loja)/producao/read"
import { DownloadFiles } from "@/app/(loja)/produtos/download-files"
import { StatusChip } from "@/components/status-chip"
import { formatPromisedOn } from "@/app/(loja)/pedidos/read"
import {
  completeLine,
  failLine,
  dispatchLines,
  sendLinesToQueue,
  sendReplenishment,
  startLine,
  type ProductionFormState,
} from "@/app/(loja)/producao/actions"
import type { ShelfProduct } from "@/app/(loja)/producao/read"

const statusLabel = {
  waiting: "Aguardando",
  printing: "Produzindo",
  handling: "Manipulação",
  ready: "Pronto",
} as const

const statusTone = {
  waiting: "waiting",
  printing: "printing",
  handling: "waiting",
  ready: "ready",
} as const

function FormError({ error }: { error: string | null | undefined }) {
  if (!error) return null
  return (
    <p role="alert" className="rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure">
      {error}
    </p>
  )
}

export function ReplenishForm({ products, printers }: { products: ShelfProduct[]; printers: PrinterOption[] }) {
  const [state, action, pending] = useActionState<ProductionFormState, FormData>(sendReplenishment, null)

  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      <fieldset className="flex min-w-0 flex-1 flex-wrap items-end gap-2" disabled={products.length === 0 || printers.length === 0}>
        <legend className="sr-only">Reposição da prateleira, sem cliente e sem pedido</legend>
        {printers.length === 0 ? (
          <p className="text-sm text-muted">Nenhuma impressora ainda. Cadastre a máquina em Ajustes.</p>
        ) : null}
        {products.length === 0 ? (
          <p className="text-sm text-muted">Nenhum produto à venda. Cadastre a peça para repor a prateleira.</p>
        ) : (
          <>
            <div className="flex min-w-[12rem] flex-1 flex-col gap-1">
              <label htmlFor="reposicao-produto" className="text-[13px] text-ink">
                Produto
              </label>
              <select id="reposicao-produto" name="product_id" className="field" defaultValue="" required>
                <option value="">Escolha</option>
                {products.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.name} · {formatPrintMinutes(product.printMinutes)} por unidade
                  </option>
                ))}
              </select>
            </div>
            <div className="flex min-w-[12rem] flex-1 flex-col gap-1">
              <label htmlFor="reposicao-impressora" className="text-[13px] text-ink">
                Impressora
              </label>
              <select id="reposicao-impressora" name="printer_id" className="field" defaultValue="" required>
                <option value="">Escolha</option>
                {printers.map((printer) => (
                  <option key={printer.id} value={printer.id}>
                    {printer.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex w-24 flex-col gap-1">
              <label htmlFor="reposicao-quantidade" className="text-[13px] text-ink">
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
      <button
        type="submit"
        className="btn-primary inline-flex h-11 items-center justify-center px-4 text-sm disabled:opacity-60"
        disabled={pending || products.length === 0 || printers.length === 0}
      >
        {pending ? "Enviando…" : "Enviar para a impressora"}
      </button>
      <FormError error={state?.error} />
    </form>
  )
}

export function LineStartForm({
  line,
  printers,
  tab = "fila",
}: {
  line: QueueLine
  printers: PrinterOption[]
  tab?: ProductionTab
}) {
  const [state, action, pending] = useActionState<ProductionFormState, FormData>(startLine, null)
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="kind" value={line.kind} />
      <input type="hidden" name="line_id" value={line.id} />
      {tab === "reposicao" ? <input type="hidden" name="aba" value="reposicao" /> : null}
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

export function LineCloseForms({
  line,
  mode,
  tab = "fila",
}: {
  line: QueueLine
  mode: "concluir" | "falha"
  tab?: ProductionTab
}) {
  const [completeState, completeAction, completePending] = useActionState<ProductionFormState, FormData>(completeLine, null)
  const [failState, failAction, failPending] = useActionState<ProductionFormState, FormData>(failLine, null)

  if (mode === "concluir") {
    return (
      <form action={completeAction} className="flex flex-col gap-3">
        <input type="hidden" name="kind" value={line.kind} />
        <input type="hidden" name="line_id" value={line.id} />
        {tab === "reposicao" ? <input type="hidden" name="aba" value="reposicao" /> : null}
        <GramFields line={line} prefix="concluir" showPackaging />
        <FormError error={completeState?.error} />
        <button
          type="submit"
          className="btn-primary inline-flex h-11 items-center justify-center self-start px-4 text-sm disabled:opacity-60"
          disabled={completePending}
        >
          {completePending ? "Concluindo…" : "Concluir"}
        </button>
      </form>
    )
  }

  return (
    <form action={failAction} className="flex flex-col gap-3">
      <input type="hidden" name="kind" value={line.kind} />
      <input type="hidden" name="line_id" value={line.id} />
      {tab === "reposicao" ? <input type="hidden" name="aba" value="reposicao" /> : null}
      <GramFields line={line} prefix="falha" showPackaging={false} />
      <p className="text-sm text-muted">A falha baixa só o filamento e devolve a linha para aguardando.</p>
      <FormError error={failState?.error} />
      <button
        type="submit"
        className="inline-flex h-11 items-center justify-center self-start rounded-[8px] border border-line bg-surface px-4 text-sm text-ink disabled:opacity-60"
        disabled={failPending}
      >
        {failPending ? "Registrando…" : "Registrar falha"}
      </button>
    </form>
  )
}

export function SendOrderLines({
  lineIds,
  returnTo,
  dock = false,
}: {
  lineIds: number[]
  returnTo: string
  dock?: boolean
}) {
  const [state, action, pending] = useActionState<ProductionFormState, FormData>(sendLinesToQueue, null)
  if (lineIds.length === 0) return null

  return (
    <form id={dock ? "enviar-fila" : undefined} action={action} className={dock ? "" : "mt-8 max-w-[720px]"}>
      <input type="hidden" name="return_to" value={returnTo} />
      {lineIds.map((id) => (
        <input key={id} type="hidden" name="line_id" value={id} />
      ))}
      <FormError error={state?.error} />
      <SendLinesButton dock={dock} pending={pending} />
    </form>
  )
}

function SendLinesButton({ dock, pending }: { dock: boolean; pending: boolean }) {
  const button = (
    <button
      type="submit"
      form={dock ? "enviar-fila" : undefined}
      className="btn-primary inline-flex h-11 items-center justify-center px-4 text-sm disabled:opacity-60"
      disabled={pending}
      aria-busy={pending}
    >
      {pending ? "Enviando…" : "Enviar para a fila"}
    </button>
  )
  if (dock) return <DockItem order={40}>{button}</DockItem>
  return <div className="mt-3">{button}</div>
}

type WorkLine = {
  key: string
  field: "pending_id" | "waiting_id"
  id: number
  orderId: number | null
  customerName: string | null
  productName: string
  quantity: number
  note: string
  orderNote: string
  printMinutes: number
  promisedOn: string | null
  urgency: PrintUrgency
  unpaidAlert: string | null
  files: { id: number; name: string }[]
  queueLine: QueueLine | null
}

function QueueLineActions({
  line,
  route,
  offerStart,
}: {
  line: QueueLine
  route: ProductionRouteParams
  offerStart: boolean
}) {
  if (line.status === "waiting" && offerStart) {
    return (
      <Link
        href={lineActionHref(route, "comecar", line.id, line.kind)}
        className="btn-primary inline-flex h-9 items-center px-3 text-sm"
      >
        Começar
      </Link>
    )
  }
  if (line.status === "printing") {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <Link
          href={lineActionHref(route, "concluir", line.id, line.kind)}
          className="btn-primary inline-flex h-9 items-center px-3 text-sm"
        >
          Concluir
        </Link>
        <Link
          href={lineActionHref(route, "falha", line.id, line.kind)}
          className="inline-flex h-9 items-center rounded-[8px] px-3 text-sm text-muted hover:text-ink"
        >
          Falha
        </Link>
      </div>
    )
  }
  return null
}

function UrgencyMark({ urgency, promisedOn }: { urgency: PrintUrgency; promisedOn: string | null }) {
  const date = formatPromisedOn(promisedOn)
  if (urgency === "late") {
    return (
      <span className="inline-flex rounded-[6px] bg-failure-bg px-1.5 py-0.5 text-[12px] font-medium text-failure">
        Atrasado{date ? ` ${date}` : ""}
      </span>
    )
  }
  if (urgency === "risk") {
    return (
      <span className="inline-flex rounded-[6px] bg-attention-bg px-1.5 py-0.5 text-[12px] font-medium text-attention">
        Em risco{date ? ` ${date}` : ""}
      </span>
    )
  }
  if (urgency === "open") return <span className="text-[12px] text-muted">Sem prazo</span>
  return <span className="text-[12px] text-muted">{date}</span>
}

function matchesFocus(focus: ProductionFocus, urgency: PrintUrgency, started: boolean): boolean {
  if (focus === "atrasado") return urgency === "late"
  if (focus === "risco") return urgency === "risk"
  if (focus === "aguardando") return !started
  return true
}

export function ProductionBoard({
  lines,
  pending,
  printers,
  route,
  tab,
  focus,
}: {
  lines: QueueLine[]
  pending: PendingLine[]
  printers: PrinterOption[]
  route: ProductionRouteParams
  tab: ProductionTab
  focus: ProductionFocus
}) {
  const selectable = tab === "fila"
  const toPrint = useMemo(() => workToPrint(pending, lines, selectable), [pending, lines, selectable])
  const printing = lines.filter((line) => line.status === "printing")
  const ready = lines.filter((line) => line.status === "ready" || line.status === "handling")
  const [selected, setSelected] = useState<Record<string, boolean>>({})
  const [state, action, pendingSubmit] = useActionState<ProductionFormState, FormData>(dispatchLines, null)

  const lateCount = countUrgency(toPrint, printing, "late")
  const riskCount = countUrgency(toPrint, printing, "risk")
  const openMinutes = toPrint.reduce((sum, line) => sum + line.printMinutes, 0)
  const visiblePrint = toPrint.filter((line) => matchesFocus(focus, line.urgency, false))
  const visiblePrinting = printing.filter((line) => matchesFocus(focus, printUrgency(line.promisedOn), true))
  const visibleReady = focus === "todos" ? ready : []
  const groups = groupWork(visiblePrint)
  const selectedLines = visiblePrint.filter((line) => selected[line.key])
  const selectedMinutes = selectedLines.reduce((sum, line) => sum + line.printMinutes, 0)

  function toggle(key: string) {
    setSelected((current) => ({ ...current, [key]: !current[key] }))
  }

  function toggleGroup(keys: string[], on: boolean) {
    setSelected((current) => {
      const next = { ...current }
      for (const key of keys) next[key] = on
      return next
    })
  }

  const focusLinks = [
    { id: "todos" as const, label: "Tudo" },
    { id: "atrasado" as const, label: `Atrasado ${lateCount}` },
    { id: "risco" as const, label: `Em risco ${riskCount}` },
    { id: "aguardando" as const, label: `Aguardando ${toPrint.length}` },
  ]

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <p className="sr-only">
        {selectable
          ? "Atrasado é entrega antes de hoje. Em risco é hoje ou amanhã. O tempo é a estimativa do produto vezes a quantidade."
          : "O tempo é a estimativa do que ainda não começou na prateleira."}
      </p>
      <div className="flex shrink-0 flex-wrap items-center gap-2" role="group" aria-label="Recorte da fila">
        <p className="me-1 font-mono text-sm tabular-nums text-ink">{formatPrintMinutes(openMinutes)}</p>
        {focusLinks.map((item) => {
          const active = focus === item.id
          return (
            <Link
              key={item.id}
              href={productionHref(route, { recorte: item.id, aba: tab === "reposicao" ? "reposicao" : undefined })}
              aria-current={active ? "true" : undefined}
              className={
                active
                  ? "inline-flex h-8 items-center rounded-[6px] border border-ink px-2 text-[13px] text-ink"
                  : "inline-flex h-8 items-center rounded-[6px] border border-line px-2 text-[13px] text-muted"
              }
            >
              {item.label}
            </Link>
          )
        })}
      </div>
      <div className="grid min-h-0 flex-1 grid-rows-3 gap-3 min-[1100px]:grid-cols-3 min-[1100px]:grid-rows-1">
        <section className="flex min-h-0 flex-col overflow-hidden rounded-[16px] border border-line bg-canvas" aria-labelledby="coluna-imprimir">
          <header className="flex shrink-0 items-baseline justify-between gap-3 border-b border-line px-4 py-2">
            <h2 id="coluna-imprimir" className="text-sm text-ink">Para imprimir</h2>
            <span className="font-mono text-sm tabular-nums text-muted">{visiblePrint.length}</span>
          </header>
          {visiblePrint.length === 0 ? (
            <p className="px-4 py-4 text-sm text-muted">
              {selectable
                ? "Nada esperando impressão nesse recorte."
                : "Nenhuma reposição aguardando. Envie uma peça para a prateleira."}
            </p>
          ) : selectable ? (
            <form action={action} className="flex min-h-0 flex-1 flex-col">
              <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 [&>*]:shrink-0">
              {groups.map((group) => {
                const keys = group.lines.map((line) => line.key)
                const allOn = keys.every((key) => selected[key])
                const unpaid = group.lines.some((line) => line.unpaidAlert)
                return (
                  <div key={group.key} className="job-ticket" data-urgency={group.urgency} role="group" aria-label={group.heading}>
                    <div className="flex items-start gap-3 border-b border-line px-4 py-3.5">
                      <input
                        type="checkbox"
                        checked={allOn}
                        onChange={() => toggleGroup(keys, !allOn)}
                        aria-label={`Marcar ${group.heading}`}
                        className="mt-0.5 size-4 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium leading-5">{group.heading}</p>
                        {group.lines[0]?.orderNote ? (
                          <p className="mt-1 text-[12px] leading-4 text-ink">{group.lines[0].orderNote}</p>
                        ) : null}
                        {group.customerName || unpaid ? (
                          <p className="truncate text-[12px] leading-4">
                            {group.customerName ? <span className="text-muted">{group.customerName}</span> : null}
                            {unpaid ? <span className="text-attention">{group.customerName ? " · Sem pagamento" : "Sem pagamento"}</span> : null}
                          </p>
                        ) : null}
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1 pt-px">
                        <UrgencyMark urgency={group.urgency} promisedOn={group.promisedOn} />
                        <span className="font-mono text-[13px] tabular-nums text-muted">{formatPrintMinutes(group.minutes)}</span>
                      </div>
                    </div>
                    <ul>
                      {group.lines.map((line) => (
                        <li key={line.key} className={`border-t border-line first:border-t-0 ${selected[line.key] ? "bg-canvas" : ""}`}>
                          <label className={`flex cursor-pointer items-start gap-3 px-4 ${line.files.length > 0 ? "pt-2 pb-0.5" : "py-2.5"}`}>
                            <input
                              type="checkbox"
                              name={line.field}
                              value={line.id}
                              checked={Boolean(selected[line.key])}
                              onChange={() => toggle(line.key)}
                              className="mt-0.5 size-4 shrink-0"
                            />
                            <span className="min-w-0 flex-1">
                              <span className="block text-sm leading-5">{line.productName}</span>
                              {line.note ? <span className="mt-0.5 block text-[12px] leading-4 text-muted">{line.note}</span> : null}
                            </span>
                            <span className="shrink-0 text-end font-mono text-[13px] tabular-nums leading-5">
                              <span className="block">{line.quantity} un</span>
                              <span className="block text-muted">{formatPrintMinutes(line.printMinutes)}</span>
                            </span>
                          </label>
                          {line.files.length > 0 ? (
                            <div className="px-4 pb-1.5 ps-11">
                              <DownloadFiles files={line.files} compact />
                            </div>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  </div>
                )
              })}
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-line bg-surface px-3 py-2">
                <p className="font-mono text-[13px] tabular-nums text-ink">
                  {selectedLines.length === 0
                    ? "Nenhuma peça"
                    : `${selectedLines.length} · ${formatPrintMinutes(selectedMinutes)}`}
                </p>
                <label htmlFor="fila-impressora" className="sr-only">Impressora</label>
                <select id="fila-impressora" name="printer_id" className="field min-w-0 flex-1" defaultValue="" required>
                  <option value="">Impressora</option>
                  {printers.map((printer) => (
                    <option key={printer.id} value={printer.id}>{printer.label}</option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="btn-primary inline-flex h-11 items-center justify-center px-4 text-sm disabled:opacity-60"
                  disabled={pendingSubmit || selectedLines.length === 0 || printers.length === 0}
                >
                  {pendingSubmit ? "Enviando…" : "Enviar"}
                </button>
                {printers.length === 0 ? (
                  <p className="basis-full text-sm text-muted">Nenhuma impressora ainda. Cadastre a máquina em Ajustes.</p>
                ) : null}
                {state?.error ? <div className="basis-full"><FormError error={state.error} /></div> : null}
              </div>
            </form>
          ) : (
            <ul className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 [&>li]:shrink-0">
              {visiblePrint.map((line) => (
                <li key={line.key}>
                  <article className="job-ticket" data-urgency={line.urgency}>
                    <div className="px-3 py-3">
                      <p className="text-sm font-medium leading-snug">{line.productName}</p>
                      {line.queueLine?.note ? <p className="mt-1 text-[12px] leading-4 text-muted">{line.queueLine.note}</p> : null}
                      <dl className="mt-3 grid grid-cols-2 gap-3">
                        <Spec label="Quantidade" value={`${line.quantity} un`} />
                        <Spec label="Tempo" value={formatPrintMinutes(line.printMinutes)} />
                      </dl>
                    </div>
                    {line.queueLine ? (
                      <footer className="border-t border-line bg-canvas px-3 py-2">
                        <QueueLineActions line={line.queueLine} route={route} offerStart />
                      </footer>
                    ) : null}
                  </article>
                </li>
              ))}
            </ul>
          )}
        </section>
        <MachineColumn title="Produzindo" count={visiblePrinting.length} empty="Nada em impressão agora.">
          {visiblePrinting.map((line) => (
            <MachineCard key={`${line.kind}-${line.id}`} line={line} route={route} />
          ))}
        </MachineColumn>
        <MachineColumn title="Pronto" count={visibleReady.length} empty="Nenhuma peça pronta nesse recorte.">
          {visibleReady.map((line) => (
            <MachineCard key={`${line.kind}-${line.id}`} line={line} route={route} />
          ))}
        </MachineColumn>
      </div>
    </div>
  )
}

function countUrgency(toPrint: WorkLine[], printing: QueueLine[], urgency: PrintUrgency): number {
  return toPrint.filter((line) => line.urgency === urgency).length
    + printing.filter((line) => printUrgency(line.promisedOn) === urgency).length
}

function workToPrint(pending: PendingLine[], lines: QueueLine[], ordersOnly: boolean): WorkLine[] {
  const waiting = lines.filter((line) => line.status === "waiting" && (!ordersOnly || line.kind === "order"))
  const fromPending: WorkLine[] = ordersOnly
    ? pending.map((line) => ({
      key: `pending-${line.id}`,
      field: "pending_id",
      id: line.id,
      orderId: line.orderId,
      customerName: line.customerName,
      productName: line.productName,
      quantity: line.quantity,
      note: line.note,
      orderNote: line.orderNote,
      printMinutes: line.printMinutes,
      promisedOn: line.promisedOn,
      urgency: printUrgency(line.promisedOn),
      unpaidAlert: line.unpaidAlert,
      files: line.files,
      queueLine: null,
    }))
    : []
  const fromWaiting: WorkLine[] = waiting.map((line) => ({
    key: `waiting-${line.kind}-${line.id}`,
    field: "waiting_id",
    id: line.id,
    orderId: line.orderId,
    customerName: line.customerName,
    productName: line.productName,
    quantity: line.quantity,
    note: line.note,
    orderNote: line.orderNote,
    printMinutes: line.printMinutes,
    promisedOn: line.promisedOn,
    urgency: printUrgency(line.promisedOn),
    unpaidAlert: line.unpaidAlert,
    files: line.files,
    queueLine: line,
  }))
  return [...fromPending, ...fromWaiting].sort((left, right) =>
    urgencyRankOf(left.urgency) - urgencyRankOf(right.urgency)
    || (left.promisedOn ?? "9999").localeCompare(right.promisedOn ?? "9999")
    || right.printMinutes - left.printMinutes
    || left.id - right.id
  )
}

function groupWork(lines: WorkLine[]): {
  key: string
  heading: string
  customerName: string | null
  promisedOn: string | null
  urgency: PrintUrgency
  minutes: number
  lines: WorkLine[]
}[] {
  const groups = new Map<string, WorkLine[]>()
  for (const line of lines) {
    const key = line.orderId == null ? "reposicao" : `pedido-${line.orderId}`
    const list = groups.get(key) ?? []
    list.push(line)
    groups.set(key, list)
  }
  return [...groups.entries()].map(([key, groupLines]) => {
    const first = groupLines[0]
    const minutes = groupLines.reduce((sum, line) => sum + line.printMinutes, 0)
    const urgency = groupLines.reduce<PrintUrgency>(
      (worst, line) => urgencyRankOf(line.urgency) < urgencyRankOf(worst) ? line.urgency : worst,
      "open",
    )
    const heading = first.orderId == null ? "Reposição" : `Pedido ${first.orderId}`
    return {
      key,
      heading,
      customerName: first.customerName,
      promisedOn: first.promisedOn,
      urgency,
      minutes,
      lines: groupLines,
    }
  }).sort((left, right) =>
    urgencyRankOf(left.urgency) - urgencyRankOf(right.urgency)
    || (left.promisedOn ?? "9999").localeCompare(right.promisedOn ?? "9999")
    || right.minutes - left.minutes
  )
}

function MachineColumn({
  title,
  count,
  empty,
  children,
}: {
  title: string
  count: number
  empty: string
  children: ReactNode
}) {
  return (
    <section className="flex min-h-0 flex-col overflow-hidden rounded-[16px] border border-line bg-canvas">
      <header className="flex shrink-0 items-baseline justify-between gap-3 border-b border-line px-4 py-2">
        <h2 className="text-sm text-ink">{title}</h2>
        <span className="font-mono text-sm tabular-nums text-muted">{count}</span>
      </header>
      {count === 0 ? (
        <p className="px-4 py-4 text-sm text-muted">{empty}</p>
      ) : (
        <ul className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 [&>li]:shrink-0">{children}</ul>
      )}
    </section>
  )
}

function Spec({ label, value, mono = true }: { label: string; value: ReactNode; mono?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-[12px] text-muted">{label}</dt>
      <dd className={mono ? "mt-0.5 font-mono text-[13px] tabular-nums text-ink" : "mt-0.5 text-[13px] text-ink"}>{value}</dd>
    </div>
  )
}

function MachineCard({ line, route }: { line: QueueLine; route: ProductionRouteParams }) {
  const origin = line.kind === "replenishment"
    ? "Reposição"
    : line.orderId == null
      ? "Pedido"
      : `Pedido ${line.orderId}`
  const urgency = printUrgency(line.promisedOn)
  const printing = line.status === "printing"
  return (
    <li>
      <article className="job-ticket" data-urgency={urgency}>
        <div className="px-4 py-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[15px] font-medium leading-snug tracking-tight">{line.productName}</p>
              {line.note ? <p className="mt-1 text-[13px] leading-5 text-ink">{line.note}</p> : null}
              {line.orderNote ? <p className="mt-1 text-[12px] leading-4 text-muted">{line.orderNote}</p> : null}
              <p className="mt-0.5 truncate text-[13px] text-muted">
                {origin}
                {line.customerName ? ` · ${line.customerName}` : ""}
              </p>
            </div>
            <StatusChip tone={statusTone[line.status]}>{statusLabel[line.status]}</StatusChip>
          </div>
          <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2.5">
            <Spec label="Quantidade" value={`${line.quantity} un`} />
            <Spec label="Tempo" value={formatPrintMinutes(line.printMinutes)} />
            <Spec label="Entrega" mono={false} value={<UrgencyMark urgency={urgency} promisedOn={line.promisedOn} />} />
            {line.printerLabel ? <Spec label="Impressora" value={line.printerLabel} /> : null}
          </dl>
          {line.unpaidAlert || line.files.length > 0 ? (
            <div className="mt-2">
              {line.unpaidAlert ? <p className="text-[12px] leading-4 text-attention">Sem pagamento</p> : null}
              {line.files.length > 0 ? <DownloadFiles files={line.files} compact /> : null}
            </div>
          ) : null}
          {line.attempts.length > 0 ? (
            <ul className="mt-2 text-[13px] text-muted">
              {line.attempts.map((attempt, index) => (
                <li key={`${line.kind}-${line.id}-tentativa-${index}`}>
                  Tentativa {index + 1} · {attempt.printerLabel} · {attempt.gramsLabel}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        {printing ? (
          <footer className="border-t border-line bg-canvas px-3 py-2">
            <QueueLineActions line={line} route={route} offerStart={false} />
          </footer>
        ) : null}
      </article>
    </li>
  )
}
