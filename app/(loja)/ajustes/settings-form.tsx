"use client"

import { useActionState, useEffect } from "react"
import { DEFAULT_BUSINESS_DAYS } from "@/supabase/functions/_shared/domain"
import { saveShopSettings, type FieldState } from "./actions"

type Defaults = {
  kwh: string
  failureRate: string
  profitRate: string
  taxRate: string
  labor: string
  filamentPurchaseCount: string
  businessDays: number[]
  deliveryMinimumDays: string
  printHoursPerDay: string
}

const weekdays = [
  { value: 1, label: "Segunda" },
  { value: 2, label: "Terça" },
  { value: 3, label: "Quarta" },
  { value: 4, label: "Quinta" },
  { value: 5, label: "Sexta" },
  { value: 6, label: "Sábado" },
  { value: 7, label: "Domingo" },
]

const fields = [
  {
    id: "kwh",
    label: "Valor do kWh",
    hint: "Reais por kWh. Exemplo: 0,90.",
    inputMode: "decimal" as const,
    key: "kwh" as const,
  },
  {
    id: "failure_rate",
    label: "Taxa de falha",
    hint: "Fração. 0,10 é 10%.",
    inputMode: "decimal" as const,
    key: "failureRate" as const,
  },
  {
    id: "profit_rate",
    label: "Taxa de lucro",
    hint: "Fração. 0,50 é 50%.",
    inputMode: "decimal" as const,
    key: "profitRate" as const,
  },
  {
    id: "tax_rate",
    label: "Carga tributária",
    hint: "Fração. Começa em zero.",
    inputMode: "decimal" as const,
    key: "taxRate" as const,
  },
  {
    id: "labor",
    label: "Custo-hora",
    hint: "Reais por hora de manipulação. Exemplo: 30,00.",
    inputMode: "decimal" as const,
    key: "labor" as const,
  },
  {
    id: "filament_purchase_count",
    label: "Compras na média",
    hint: "Quantas compras de filamento entram na média. Começa em 3.",
    inputMode: "numeric" as const,
    key: "filamentPurchaseCount" as const,
  },
  {
    id: "print_hours_per_day",
    label: "Horas úteis por dia",
    hint: "Horas de impressão em cada dia útil. Começa em 8.",
    inputMode: "numeric" as const,
    key: "printHoursPerDay" as const,
  },
  {
    id: "delivery_minimum_days",
    label: "Dias de margem",
    hint: "Dias úteis depois da impressão, no mínimo para entregar. Começa em 1. Zero entrega no fim da impressão.",
    inputMode: "numeric" as const,
    key: "deliveryMinimumDays" as const,
  },
]

export function SettingsForm({ defaults }: { defaults: Defaults }) {
  const [state, action, pending] = useActionState<FieldState, FormData>(saveShopSettings, null)
  const invalidField = state && "error" in state ? state.field : null

  useEffect(() => {
    if (!invalidField) return
    document.getElementById(invalidField)?.focus()
  }, [invalidField, state])

  const daysInvalid = invalidField === "business_days"
  const selectedDays = defaults.businessDays.length > 0 ? defaults.businessDays : [...DEFAULT_BUSINESS_DAYS]
  const shopFields = fields.filter((field) => field.id !== "print_hours_per_day" && field.id !== "delivery_minimum_days")
  const deliveryFields = fields.filter((field) => field.id === "print_hours_per_day" || field.id === "delivery_minimum_days")

  function renderField(field: (typeof fields)[number]) {
    const invalid = invalidField === field.id
    const hintId = `${field.id}-dica`
    return (
      <div key={field.id} className="flex flex-col gap-2">
        <label htmlFor={field.id} className="text-sm text-ink">
          {field.label}
        </label>
        <input
          id={field.id}
          name={field.id}
          type="text"
          inputMode={field.inputMode}
          autoComplete="off"
          spellCheck={false}
          required
          defaultValue={defaults[field.key]}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? `${hintId} parametros-erro` : hintId}
          className="field font-mono"
        />
        <p id={hintId} className="text-sm text-muted">
          {field.hint}
        </p>
      </div>
    )
  }

  return (
    <form action={action} className="mt-4 flex flex-col gap-4">
      {shopFields.map(renderField)}
      <fieldset
        id="business_days"
        tabIndex={-1}
        aria-invalid={daysInvalid || undefined}
        aria-describedby={daysInvalid ? "business_days-dica parametros-erro" : "business_days-dica"}
        className="flex flex-col gap-2"
      >
        <legend className="text-sm text-ink">Dias úteis</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {weekdays.map((day) => (
            <label key={day.value} className="flex items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                name="business_days"
                value={day.value}
                defaultChecked={selectedDays.includes(day.value)}
              />
              {day.label}
            </label>
          ))}
        </div>
        <p id="business_days-dica" className="text-sm text-muted">
          A impressão e a margem só contam nestes dias. Começa de segunda a sexta.
        </p>
      </fieldset>
      {deliveryFields.map(renderField)}
      {state && "error" in state ? (
        <p
          id="parametros-erro"
          tabIndex={-1}
          role="alert"
          className="rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure"
        >
          {state.error}
        </p>
      ) : null}
      {state && "saved" in state ? (
        <p role="status" className="rounded-[6px] bg-[#EDF3EC] px-3 py-2 text-sm text-[#346538]">
          Parâmetros salvos
        </p>
      ) : null}
      <button
        type="submit"
        className="btn-primary inline-flex h-11 items-center justify-center self-start px-4 text-sm disabled:opacity-60"
        disabled={pending}
        aria-busy={pending}
      >
        {pending ? "Salvando…" : "Salvar parâmetros"}
      </button>
    </form>
  )
}
