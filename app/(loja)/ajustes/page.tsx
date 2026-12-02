import Link from "next/link"
import { Navigate } from "react-router"
import { PrinterForm } from "@/app/(loja)/ajustes/printer-form"
import { SettingsForm } from "@/app/(loja)/ajustes/settings-form"
import { formatCentavos, formatInteger, formatRate } from "@/app/(loja)/ajustes/money"
import { businessDays, DEFAULT_BUSINESS_DAYS } from "@/supabase/functions/_shared/domain"
import { ajustesHref, parseAjustes, type AjustesParams } from "@/app/(loja)/ajustes/query"
import { Card } from "@/components/card"
import { Drawer } from "@/components/drawer"
import { InertWhenDrawer } from "@/components/drawer-lock"
import { PageHeader } from "@/components/page-header"
import { SegmentedControl } from "@/components/segmented-control"
import { onlyStrings, usePageBody, useRouteSearch } from "@/lib/page"
import { sections } from "@/lib/sections"
import { createClient } from "@/lib/supabase/server"

const section = sections.find((item) => item.href === "/ajustes") ?? sections[9]

type SettingsRow = {
  kwh_centavos: number | string
  failure_rate: number | string
  profit_rate: number | string
  tax_rate: number | string
  labor_centavos_per_hour: number | string
  filament_purchase_count: number | string
  business_days: number[] | null
  delivery_minimum_days: number | string | null
  print_hours_per_day: number | string | null
}

type PrinterRow = {
  id: number
  name: string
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
  businessDays: [...DEFAULT_BUSINESS_DAYS],
  deliveryMinimumDays: "1",
  printHoursPerDay: "8",
}

function savedBusinessDays(value: number[] | null | undefined): number[] {
  const numbers = Array.isArray(value) ? value.map((day) => Number(day)) : []
  const parsed = businessDays(numbers)
  return parsed.ok ? parsed.days : [...DEFAULT_BUSINESS_DAYS]
}

export default function Page() {
  const searchParams = useRouteSearch()
  const params = onlyStrings(searchParams) as AjustesParams & { aviso?: string }
  const body = usePageBody(() => renderPage(searchParams), [searchParams])
  if (params.aba && params.aba !== "loja" && params.aba !== "impressoras") {
    return <Navigate replace to={ajustesHref(parseAjustes({}))} />
  }
  return body
}

async function renderPage(raw: ReturnType<typeof useRouteSearch>) {
  const params = onlyStrings(raw) as AjustesParams & { aviso?: string }
  const state = parseAjustes(params)
  const closeHref = ajustesHref(state)
  const supabase = await createClient()
  const [{ data: settings, error: settingsError }, { data: printers, error: printersError }] =
    await Promise.all([
      supabase
        .from("shop_settings")
        .select(
          "kwh_centavos, failure_rate, profit_rate, tax_rate, labor_centavos_per_hour, filament_purchase_count, business_days, delivery_minimum_days, print_hours_per_day",
        )
        .maybeSingle(),
      supabase
        .from("printers")
        .select("id, name, purchase_price_centavos, useful_life_hours, watts")
        .order("name", { ascending: true }),
    ])

  const readError = settingsError || printersError
  const saved = settings as SettingsRow | null
  const machines = (printers ?? []) as PrinterRow[]

  return (
    <article className="enter">
      <InertWhenDrawer>
        <PageHeader
          title={section.label}
          actions={
            state.tab === "impressoras" ? (
              <Link
                href={ajustesHref(state, { creatingPrinter: true })}
                className="btn-primary inline-flex h-11 items-center px-4 text-sm"
              >
                Nova impressora
              </Link>
            ) : null
          }
          filters={
            <SegmentedControl
              ariaLabel="Configurações"
              activeId={state.tab}
              options={[
                { id: "loja", label: "Loja", href: ajustesHref(state, { tab: "loja" }) },
                { id: "impressoras", label: "Impressoras", href: ajustesHref(state, { tab: "impressoras" }) },
              ]}
            />
          }
        />
        {params.aviso === "impressora" ? (
          <p role="status" className="mb-4 rounded-[6px] bg-[#EDF3EC] px-3 py-2 text-sm text-[#346538]">
            Impressora salva
          </p>
        ) : null}
        {readError ? (
          <Card>
            <p role="alert" className="text-sm text-failure">
              Não foi possível ler os ajustes. Recarregue a página.
            </p>
          </Card>
        ) : state.tab === "loja" ? (
          <Card>
            <h2 className="text-base font-medium text-ink">Parâmetros</h2>
            <p className="mt-1 text-sm text-muted">{section.empty}</p>
            <div className="mt-6">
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
                        businessDays: savedBusinessDays(saved.business_days),
                        deliveryMinimumDays: formatInteger(saved.delivery_minimum_days ?? 1),
                        printHoursPerDay: formatInteger(saved.print_hours_per_day ?? 8),
                      }
                    : emptySettings
                }
              />
            </div>
          </Card>
        ) : (
          <Card>
            <h2 className="text-base font-medium text-ink">Impressoras</h2>
            {machines.length === 0 ? (
              <p className="mt-4 text-sm leading-relaxed text-muted">
                Nenhuma impressora ainda. Cadastre a máquina para calcular a depreciação.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full border-separate border-spacing-0 text-sm">
                  <caption className="sr-only">Impressoras da loja</caption>
                  <thead>
                    <tr className="text-muted">
                      <th scope="col" className="h-10 border-b border-line text-start font-normal">
                        Nome
                      </th>
                      <th scope="col" className="h-10 border-b border-line text-end font-normal">
                        Preço de compra
                      </th>
                      <th scope="col" className="h-10 border-b border-line text-end font-normal">
                        Vida útil
                      </th>
                      <th scope="col" className="h-10 border-b border-line text-end font-normal">
                        Potência
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {machines.map((printer) => (
                      <tr key={printer.id}>
                        <td className="h-11 border-b border-line text-start text-ink">{printer.name}</td>
                        <td className="h-11 border-b border-line text-end font-mono tabular-nums text-ink">
                          {formatReais(printer.purchase_price_centavos)}
                        </td>
                        <td className="h-11 border-b border-line text-end font-mono tabular-nums text-ink">
                          {formatInteger(printer.useful_life_hours)} h
                        </td>
                        <td className="h-11 border-b border-line text-end font-mono tabular-nums text-ink">
                          {formatInteger(printer.watts)} W
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        )}
      </InertWhenDrawer>
      {state.creatingPrinter ? (
        <Drawer title="Nova impressora" closeHref={closeHref}>
          <PrinterForm returnTo={closeHref} />
        </Drawer>
      ) : null}
    </article>
  )
}

function formatReais(centavos: number | string): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
    Number(centavos) / 100,
  )
}