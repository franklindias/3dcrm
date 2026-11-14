import type { Metadata } from "next"
import { PrinterForm } from "@/app/(loja)/ajustes/printer-form"
import { SettingsForm } from "@/app/(loja)/ajustes/settings-form"
import { formatCentavos, formatInteger, formatRate } from "@/app/(loja)/ajustes/money"
import { sections } from "@/lib/sections"
import { createClient } from "@/lib/supabase/server"

const section = sections.find((item) => item.href === "/ajustes")

export const metadata: Metadata = {
  title: section?.label ?? "Ajustes",
}

export const dynamic = "force-dynamic"

type SettingsRow = {
  kwh_centavos: number | string
  failure_rate: number | string
  profit_rate: number | string
  tax_rate: number | string
  labor_centavos_per_hour: number | string
  filament_purchase_count: number | string
}

type PrinterRow = {
  id: number
  purchase_price_centavos: number | string
  useful_life_hours: number | string
  watts: number | string
}

const emptySettings = {
  kwh: "0,00",
  failureRate: "0",
  profitRate: "0",
  taxRate: "0",
  labor: "0,00",
  filamentPurchaseCount: "3",
}

export default async function Page() {
  const supabase = await createClient()
  const [{ data: settings, error: settingsError }, { data: printers, error: printersError }] =
    await Promise.all([
      supabase
        .from("shop_settings")
        .select(
          "kwh_centavos, failure_rate, profit_rate, tax_rate, labor_centavos_per_hour, filament_purchase_count",
        )
        .maybeSingle(),
      supabase
        .from("printers")
        .select("id, purchase_price_centavos, useful_life_hours, watts")
        .order("id", { ascending: true }),
    ])

  const readError = settingsError || printersError
  const saved = settings as SettingsRow | null
  const machines = (printers ?? []) as PrinterRow[]

  return (
    <article className="enter max-w-[720px]">
      <h1 className="font-serif text-[2rem] leading-[1.1] tracking-[-0.03em] text-balance text-ink">
        {section?.label ?? "Ajustes"}
      </h1>
      <p className="mt-4 max-w-xl text-base leading-relaxed text-muted">
        {section?.empty ?? "Defina a energia, as taxas e as impressoras da loja."}
      </p>
      {readError ? (
        <p role="alert" className="mt-6 rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure">
          Não foi possível ler os ajustes. Recarregue a página.
        </p>
      ) : (
        <>
          <h2 className="mt-10 font-serif text-[1.5rem] leading-[1.1] tracking-[-0.03em] text-ink">
            Parâmetros
          </h2>
          <SettingsForm
            defaults={
              saved
                ? {
                    kwh: formatCentavos(saved.kwh_centavos),
                    failureRate: formatRate(saved.failure_rate),
                    profitRate: formatRate(saved.profit_rate),
                    taxRate: formatRate(saved.tax_rate),
                    labor: formatCentavos(saved.labor_centavos_per_hour),
                    filamentPurchaseCount: formatInteger(saved.filament_purchase_count),
                  }
                : emptySettings
            }
          />
          <h2 className="mt-10 font-serif text-[1.5rem] leading-[1.1] tracking-[-0.03em] text-ink">
            Impressoras
          </h2>
          {machines.length === 0 ? (
            <p className="mt-4 max-w-xl text-base leading-relaxed text-muted">
              Nenhuma impressora ainda. Cadastre a máquina para calcular a depreciação.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <caption className="sr-only">Impressoras da loja</caption>
                <thead>
                  <tr className="text-muted">
                    <th scope="col" className="pb-2 text-right font-normal">
                      Preço de compra
                    </th>
                    <th scope="col" className="pb-2 text-right font-normal">
                      Vida útil
                    </th>
                    <th scope="col" className="pb-2 text-right font-normal">
                      Potência
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {machines.map((printer) => (
                    <tr key={printer.id} className="border-t border-line">
                      <td className="py-3 text-right font-mono">
                        {formatReais(printer.purchase_price_centavos)}
                      </td>
                      <td className="py-3 text-right font-mono">
                        {formatInteger(printer.useful_life_hours)} h
                      </td>
                      <td className="py-3 text-right font-mono">{formatInteger(printer.watts)} W</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <PrinterForm />
        </>
      )}
    </article>
  )
}

function formatReais(centavos: number | string): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
    Number(centavos) / 100,
  )
}
