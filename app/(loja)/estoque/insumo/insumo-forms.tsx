"use client"

import { useActionState, useEffect, useRef } from "react"
import {
  adjustSkuAction,
  purchaseSkuAction,
  setSkuMinimumAction,
  type InsumoFormState,
} from "@/app/(loja)/estoque/insumo/actions"

type SkuOption = { id: number; name: string }

function Feedback({ state, id }: { state: InsumoFormState; id: string }) {
  const ref = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    if (state?.error || state?.notice) ref.current?.focus()
  }, [state])

  if (state?.error) {
    return (
      <p
        id={id}
        ref={ref}
        tabIndex={-1}
        role="alert"
        className="rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure"
      >
        {state.error}
      </p>
    )
  }

  if (state?.notice) {
    return (
      <p id={id} ref={ref} tabIndex={-1} role="status" className="text-sm text-ink">
        {state.notice}
      </p>
    )
  }

  return null
}

function Submit({ pending, label, pendingLabel }: { pending: boolean; label: string; pendingLabel: string }) {
  return (
    <button
      type="submit"
      className="btn-primary inline-flex h-11 items-center justify-center px-4 text-sm disabled:opacity-60"
      disabled={pending}
      aria-busy={pending}
    >
      {pending ? pendingLabel : label}
    </button>
  )
}

export function PurchaseForm({ today, returnTo }: { today: string; returnTo?: string }) {
  const [state, action, pending] = useActionState<InsumoFormState, FormData>(purchaseSkuAction, null)

  return (
    <form action={action} className="flex flex-col gap-4">
      {returnTo ? <input type="hidden" name="return_to" value={returnTo} /> : null}
      <div className="flex flex-col gap-2">
        <label htmlFor="compra-nome" className="text-sm text-ink">
          Insumo
        </label>
        <input
          id="compra-nome"
          name="name"
          required
          maxLength={120}
          autoComplete="off"
          aria-invalid={state?.error ? true : undefined}
          aria-describedby={state?.error ? "compra-feedback" : undefined}
          className="field"
        />
      </div>
      <div className="grid gap-4 min-[720px]:grid-cols-3">
        <div className="flex flex-col gap-2">
          <label htmlFor="compra-quantidade" className="text-sm text-ink">
            Quantidade
          </label>
          <input
            id="compra-quantidade"
            name="quantity"
            required
            inputMode="numeric"
            min={1}
            step={1}
            className="field font-mono"
          />
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="compra-custo" className="text-sm text-ink">
            Custo unitário
          </label>
          <input
            id="compra-custo"
            name="unitCost"
            required
            inputMode="decimal"
            autoComplete="off"
            placeholder="2,50"
            aria-describedby="compra-custo-dica"
            className="field font-mono"
          />
          <span id="compra-custo-dica" className="text-sm text-muted">
            Em reais. Exemplo: 2,50.
          </span>
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="compra-data" className="text-sm text-ink">
            Data
          </label>
          <input id="compra-data" name="occurredOn" type="date" required defaultValue={today} className="field" />
        </div>
      </div>
      <Feedback state={state} id="compra-feedback" />
      <Submit pending={pending} label="Lançar compra" pendingLabel="Lançando…" />
    </form>
  )
}

export function AdjustForm({ skus, returnTo }: { skus: SkuOption[]; returnTo?: string }) {
  const [state, action, pending] = useActionState<InsumoFormState, FormData>(adjustSkuAction, null)
  if (skus.length === 0) return null

  return (
    <form action={action} className="flex flex-col gap-4">
      {returnTo ? <input type="hidden" name="return_to" value={returnTo} /> : null}
      <div className="flex flex-col gap-2">
        <label htmlFor="ajuste-insumo" className="text-sm text-ink">
          Insumo
        </label>
        <select id="ajuste-insumo" name="skuId" required className="field">
          {skus.map((sku) => (
            <option key={sku.id} value={sku.id}>
              {sku.name}
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-4 min-[720px]:grid-cols-2">
        <div className="flex flex-col gap-2">
          <label htmlFor="ajuste-quantidade" className="text-sm text-ink">
            Nova quantidade
          </label>
          <input
            id="ajuste-quantidade"
            name="quantity"
            required
            inputMode="numeric"
            min={0}
            step={1}
            className="field font-mono"
          />
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="ajuste-motivo" className="text-sm text-ink">
            Motivo
          </label>
          <input
            id="ajuste-motivo"
            name="reason"
            required
            maxLength={280}
            autoComplete="off"
            aria-invalid={state?.error ? true : undefined}
            aria-describedby={state?.error ? "ajuste-feedback" : "ajuste-motivo-dica"}
            className="field"
          />
          <span id="ajuste-motivo-dica" className="text-sm text-muted">
            Perda ou contagem. O motivo fica registrado.
          </span>
        </div>
      </div>
      <Feedback state={state} id="ajuste-feedback" />
      <Submit pending={pending} label="Ajustar quantidade" pendingLabel="Ajustando…" />
    </form>
  )
}

export function MinimumForm({ skus, returnTo }: { skus: SkuOption[]; returnTo?: string }) {
  const [state, action, pending] = useActionState<InsumoFormState, FormData>(setSkuMinimumAction, null)
  if (skus.length === 0) return null

  return (
    <form action={action} className="flex flex-col gap-4">
      {returnTo ? <input type="hidden" name="return_to" value={returnTo} /> : null}
      <div className="grid gap-4 min-[720px]:grid-cols-2">
        <div className="flex flex-col gap-2">
          <label htmlFor="minimo-insumo" className="text-sm text-ink">
            Insumo
          </label>
          <select id="minimo-insumo" name="skuId" required className="field">
            {skus.map((sku) => (
              <option key={sku.id} value={sku.id}>
                {sku.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="minimo-valor" className="text-sm text-ink">
            Mínimo
          </label>
          <input
            id="minimo-valor"
            name="minimum"
            required
            inputMode="numeric"
            min={0}
            step={1}
            className="field font-mono"
          />
        </div>
      </div>
      <Feedback state={state} id="minimo-feedback" />
      <Submit pending={pending} label="Salvar mínimo" pendingLabel="Salvando…" />
    </form>
  )
}
