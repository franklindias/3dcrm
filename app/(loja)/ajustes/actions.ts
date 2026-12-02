import { clientAction } from "@/lib/nav"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { acceptPrinter, businessDays } from "@/supabase/functions/_shared/domain"
import { createClient } from "@/lib/supabase/server"
import { parseRate, parseReaisToCentavos, parseWholeNumber } from "./money"

export type FieldState = { error: string; field: string } | { saved: true } | null

export const saveShopSettings = clientAction(async function saveShopSettings(_state: FieldState, formData: FormData): Promise<FieldState> {
  const shop = await requireShop()

  const kwh = parseReaisToCentavos(readField(formData, "kwh"))
  if (kwh === null) {
    return { error: "Informe o valor do kWh em reais. Exemplo: 0,90.", field: "kwh" }
  }

  const failureRate = parseRate(readField(formData, "failure_rate"))
  if (failureRate === null) {
    return { error: "Informe a taxa de falha como fração. Exemplo: 0,10.", field: "failure_rate" }
  }

  const profitRate = parseRate(readField(formData, "profit_rate"))
  if (profitRate === null) {
    return { error: "Informe a taxa de lucro como fração. Exemplo: 0,50.", field: "profit_rate" }
  }

  const taxRate = parseRate(readField(formData, "tax_rate"))
  if (taxRate === null) {
    return { error: "Informe a carga tributária como fração. Exemplo: 0.", field: "tax_rate" }
  }

  const labor = parseReaisToCentavos(readField(formData, "labor"))
  if (labor === null) {
    return { error: "Informe o custo-hora em reais. Exemplo: 30,00.", field: "labor" }
  }

  const filamentPurchaseCount = parseWholeNumber(readField(formData, "filament_purchase_count"))
  if (filamentPurchaseCount === null || filamentPurchaseCount < 1) {
    return {
      error: "Informe quantas compras entram na média. Pelo menos 1. O padrão é 3.",
      field: "filament_purchase_count",
    }
  }

  const chosenDays = readBusinessDays(formData)
  if (!chosenDays.ok) {
    return { error: chosenDays.message, field: "business_days" }
  }

  const printHoursPerDay = parseWholeNumber(readField(formData, "print_hours_per_day"))
  if (printHoursPerDay === null || printHoursPerDay < 1 || printHoursPerDay > 24) {
    return {
      error: "Informe as horas úteis por dia. De 1 a 24.",
      field: "print_hours_per_day",
    }
  }

  const deliveryMinimumDays = parseWholeNumber(readField(formData, "delivery_minimum_days"))
  if (deliveryMinimumDays === null || deliveryMinimumDays > 60) {
    return {
      error: "Informe os dias de margem. De 0 a 60.",
      field: "delivery_minimum_days",
    }
  }

  const { error } = await shop.supabase.from("shop_settings").upsert(
    {
      owner_id: shop.ownerId,
      kwh_centavos: kwh,
      failure_rate: failureRate,
      profit_rate: profitRate,
      tax_rate: taxRate,
      labor_centavos_per_hour: labor,
      filament_purchase_count: filamentPurchaseCount,
      business_days: chosenDays.days,
      print_hours_per_day: printHoursPerDay,
      delivery_minimum_days: deliveryMinimumDays,
    },
    { onConflict: "owner_id" },
  )

  if (error) {
    return { error: "Não foi possível gravar os parâmetros. Tente de novo.", field: "kwh" }
  }

  revalidatePath("/ajustes")
  return { saved: true }
})

export const savePrinter = clientAction(async function savePrinter(_state: FieldState, formData: FormData): Promise<FieldState> {
  const shop = await requireShop()

  const name = readField(formData, "name").trim()
  if (!name || name.length > 80) {
    return { error: "Informe o nome da impressora.", field: "name" }
  }

  const purchasePriceCentavos = parseReaisToCentavos(readField(formData, "purchase_price"))
  if (purchasePriceCentavos === null) {
    return { error: "Informe o preço de compra em reais. Exemplo: 3.000,00.", field: "purchase_price" }
  }

  const usefulLifeHours = parseWholeNumber(readField(formData, "useful_life_hours"))
  if (usefulLifeHours === null) {
    return { error: "Informe a vida útil em horas inteiras. Exemplo: 5.000.", field: "useful_life_hours" }
  }

  const watts = parseWholeNumber(readField(formData, "watts"))
  if (watts === null) {
    return { error: "Informe a potência em watts. Exemplo: 120.", field: "watts" }
  }

  const decision = acceptPrinter({ name, purchasePriceCentavos, usefulLifeHours, watts })
  if (!decision.accepted) {
    return {
      error: decision.message,
      field: decision.message.includes("nome") ? "name" : "useful_life_hours",
    }
  }

  const { error } = await shop.supabase.from("printers").insert({
    owner_id: shop.ownerId,
    name,
    purchase_price_centavos: purchasePriceCentavos,
    useful_life_hours: usefulLifeHours,
    watts,
  })

  if (error) {
    return { error: "Não foi possível gravar a impressora. Tente de novo.", field: "purchase_price" }
  }

  revalidatePath("/ajustes")
  const raw = String(formData.get("retorno") ?? "")
  if (
    raw.startsWith("/ajustes")
    && !raw.startsWith("//")
    && !raw.includes("\\")
    && !raw.includes("://")
    && !raw.includes("\n")
  ) {
    try {
      const url = new URL(raw, "http://127.0.0.1")
      if (url.pathname === "/ajustes") {
        url.searchParams.set("aviso", "impressora")
        redirect(`${url.pathname}?${url.searchParams.toString()}`)
      }
    } catch {
      // segue com o estado salvo na própria página
    }
  }
  return { saved: true }
})

async function requireShop() {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  const ownerId = data?.claims.sub
  if (typeof ownerId !== "string" || ownerId.length === 0) redirect("/entrar")
  return { supabase, ownerId }
}

function readField(formData: FormData, name: string): string {
  const value = formData.get(name)
  return typeof value === "string" ? value : ""
}

function readBusinessDays(formData: FormData) {
  const raw = formData.getAll("business_days")
  const values: number[] = []
  for (const item of raw) {
    if (typeof item !== "string" || !/^[1-7]$/.test(item)) {
      return businessDays([])
    }
    values.push(Number(item))
  }
  return businessDays(values)
}
