import { assertEquals } from "jsr:@std/assert@1"

import { productionCostCents, quoteUnit, ratesForNewProduct, staleCost } from "./pricing.ts"

const vector = {
  filaments: [{ grams: 50, centsPerKg: 8000 }],
  minutes: 90,
  watts: 120,
  machineCents: 300000,
  usefulLifeHours: 5000,
  kwhCents: 90,
  handlingMinutes: 20,
  laborCentsPerHour: 3000,
  packaging: [{ quantity: 1, unitCostCents: 250 }],
  failureRate: "0.10",
  profitRate: "0.50",
  taxRate: "0",
}

Deno.test("o vetor do ADR devolve o preço sugerido de 2927 centavos", () => {
  const quote = quoteUnit(vector)
  assertEquals(quote.ok, true)
  if (!quote.ok) return
  assertEquals(quote.suggestedCents, 2927)
})

Deno.test("a memória separa as parcelas já arredondadas e o sugerido sai do total exato", () => {
  const quote = quoteUnit(vector)
  assertEquals(quote.ok, true)
  if (!quote.ok) return
  assertEquals(quote.memory.materialCents, 400)
  assertEquals(quote.memory.energyCents, 16)
  assertEquals(quote.memory.depreciationCents, 90)
  assertEquals(quote.memory.packagingCents, 250)
  assertEquals(quote.memory.handlingCents, 1000)
  assertEquals(quote.memory.failureCents, 195)
  assertEquals(quote.memory.profitCents, 976)
  assertEquals(quote.memory.taxCents, 0)
  assertEquals(quote.suggestedCents, 2927)
  assertEquals(productionCostCents(quote.memory), 1951)
})

Deno.test("duas linhas de filamento somam no material", () => {
  const quote = quoteUnit({
    ...vector,
    filaments: [
      { grams: 30, centsPerKg: 8000 },
      { grams: 20, centsPerKg: 10000 },
    ],
  })
  assertEquals(quote.ok, true)
  if (!quote.ok) return
  assertEquals(quote.memory.materialCents, 440)
  assertEquals(quote.suggestedCents, 2994)
})

Deno.test("o sugerido não é a soma das parcelas arredondadas", () => {
  const quote = quoteUnit({
    filaments: [{ grams: 1, centsPerKg: 500 }],
    minutes: 30,
    watts: 100,
    machineCents: 100,
    usefulLifeHours: 100,
    kwhCents: 10,
    handlingMinutes: 0,
    laborCentsPerHour: 0,
    packaging: [],
    failureRate: "0",
    profitRate: "0",
    taxRate: "0",
  })
  assertEquals(quote.ok, true)
  if (!quote.ok) return
  assertEquals(quote.memory.materialCents, 1)
  assertEquals(quote.memory.energyCents, 1)
  assertEquals(quote.memory.depreciationCents, 1)
  assertEquals(quote.suggestedCents, 2)
})

Deno.test("produto novo copia falha, lucro e tributo da loja", () => {
  const copied = ratesForNewProduct({
    failureRate: " 0.10 ",
    profitRate: " 0.50 ",
    taxRate: " 0 ",
  })
  const priced = quoteUnit({ ...vector, ...copied })
  assertEquals(priced.ok, true)
  if (priced.ok) assertEquals(priced.suggestedCents, 2927)

  const zeros = ratesForNewProduct({
    failureRate: "0",
    profitRate: "0",
    taxRate: "0",
  })
  const plain = quoteUnit({ ...vector, ...zeros })
  assertEquals(plain.ok, true)
  if (plain.ok) assertEquals(plain.suggestedCents, 1756)
})

Deno.test("filamento sem compra não calcula", () => {
  const quote = quoteUnit({
    ...vector,
    filaments: [
      { grams: 30, centsPerKg: 8000 },
      { grams: 20, centsPerKg: null },
    ],
  })
  assertEquals(quote, { ok: false, reason: "filament_without_purchase" })
})

Deno.test("taxa de falha maior ou igual a 1 não calcula", () => {
  assertEquals(quoteUnit({ ...vector, failureRate: "1" }), { ok: false, reason: "failure_rate" })
  assertEquals(quoteUnit({ ...vector, failureRate: "1.5" }), { ok: false, reason: "failure_rate" })
})

Deno.test("carga tributária maior ou igual a 1 não calcula", () => {
  assertEquals(quoteUnit({ ...vector, taxRate: "1" }), { ok: false, reason: "tax_rate" })
  assertEquals(quoteUnit({ ...vector, taxRate: "2" }), { ok: false, reason: "tax_rate" })
})

Deno.test("vida útil zero não calcula", () => {
  assertEquals(quoteUnit({ ...vector, usefulLifeHours: 0 }), { ok: false, reason: "printer_life" })
})

Deno.test("kWh que leva o sugerido de 2927 para 2954 centavos marca o kWh", () => {
  const today = { ...vector, kwhCents: 180 }
  const quote = quoteUnit(today)
  assertEquals(quote.ok, true)
  if (!quote.ok) return
  assertEquals(quote.suggestedCents, 2954)
  assertEquals(staleCost(vector, today, 2927), "kWh mudou")
})

Deno.test("os mesmos custos não marcam o sugerido de 2927 centavos", () => {
  assertEquals(staleCost(vector, { ...vector }, 2927), null)
})

Deno.test("kWh de 91 centavos mantém 2927 e não marca", () => {
  const today = { ...vector, kwhCents: 91 }
  const quote = quoteUnit(today)
  assertEquals(quote.ok, true)
  if (!quote.ok) return
  assertEquals(quote.suggestedCents, 2927)
  assertEquals(staleCost(vector, today, 2927), null)
})

Deno.test("máquina que leva o sugerido para 3077 centavos marca a máquina", () => {
  const today = { ...vector, machineCents: 600000 }
  const quote = quoteUnit(today)
  assertEquals(quote.ok, true)
  if (!quote.ok) return
  assertEquals(quote.suggestedCents, 3077)
  assertEquals(staleCost(vector, today, 2927), "máquina mudou")
})

Deno.test("filamento que leva o sugerido para 3094 centavos marca o filamento", () => {
  const today = { ...vector, filaments: [{ grams: 50, centsPerKg: 10000 }] }
  const quote = quoteUnit(today)
  assertEquals(quote.ok, true)
  if (!quote.ok) return
  assertEquals(quote.suggestedCents, 3094)
  assertEquals(staleCost(vector, today, 2927), "filamento mudou")
})

Deno.test("insumo que leva o sugerido para 3344 centavos marca o insumo", () => {
  const today = { ...vector, packaging: [{ quantity: 1, unitCostCents: 500 }] }
  const quote = quoteUnit(today)
  assertEquals(quote.ok, true)
  if (!quote.ok) return
  assertEquals(quote.suggestedCents, 3344)
  assertEquals(staleCost(vector, today, 2927), "insumo mudou")
})

Deno.test("mão de obra que leva o sugerido para 4594 centavos marca a mão de obra", () => {
  const today = { ...vector, laborCentsPerHour: 6000 }
  const quote = quoteUnit(today)
  assertEquals(quote.ok, true)
  if (!quote.ok) return
  assertEquals(quote.suggestedCents, 4594)
  assertEquals(staleCost(vector, today, 2927), "mão de obra mudou")
})

Deno.test("taxa de falha que leva o sugerido para 3293 centavos marca a taxa de falha", () => {
  const today = { ...vector, failureRate: "0.20" }
  const quote = quoteUnit(today)
  assertEquals(quote.ok, true)
  if (!quote.ok) return
  assertEquals(quote.suggestedCents, 3293)
  assertEquals(staleCost(vector, today, 2927), "taxa de falha mudou")
})

Deno.test("lucro muda o sugerido para 3122 centavos e não marca custo", () => {
  const today = { ...vector, profitRate: "0.60" }
  const quote = quoteUnit(today)
  assertEquals(quote.ok, true)
  if (!quote.ok) return
  assertEquals(quote.suggestedCents, 3122)
  assertEquals(staleCost(vector, today, 2927), null)
})

Deno.test("kWh que não muda o centavo fica de fora quando a mão de obra muda", () => {
  const today = { ...vector, kwhCents: 91, laborCentsPerHour: 6000 }
  assertEquals(staleCost(vector, today, 2927), "mão de obra mudou")
})

Deno.test("kWh e máquina que mudam o sugerido entram os dois na marca", () => {
  const today = { ...vector, kwhCents: 180, machineCents: 600000 }
  assertEquals(staleCost(vector, today, 2927), "kWh e máquina mudaram")
})

Deno.test("taxa de falha escrita com vírgula igual não marca", () => {
  const today = { ...vector, failureRate: "0,10" }
  assertEquals(staleCost(vector, today, 2927), null)
})
