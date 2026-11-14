import { assertEquals, assertThrows } from "jsr:@std/assert@1"

import { acceptPrinter, adjustFilament, recordFilamentPurchase } from "./domain.ts"

Deno.test("1 kg a R$ 80 e 0,5 kg a R$ 50 dão R$ 86,67 por quilo", () => {
  const primeira = recordFilamentPurchase(
    [],
    {
      type: "PLA",
      color: "branco",
      purchasedOn: "2026-11-01",
      grams: 1000,
      amountCents: 8000,
    },
    3,
  )
  const saldo = recordFilamentPurchase(
    primeira.stock,
    {
      type: "PLA",
      color: "branco",
      purchasedOn: "2026-11-14",
      grams: 500,
      amountCents: 5000,
    },
    3,
  )

  assertEquals(saldo.stock.length, 1)
  assertEquals(saldo.stock[0].grams, 1500)
  assertEquals(saldo.stock[0].averageCentsPerKg, 8667)
})

Deno.test("um ajuste com motivo altera os gramas e não entra na média", () => {
  const comprado = recordFilamentPurchase(
    [],
    {
      type: "PLA",
      color: "branco",
      purchasedOn: "2026-11-01",
      grams: 1000,
      amountCents: 8000,
    },
    3,
  )
  const segunda = recordFilamentPurchase(
    comprado.stock,
    {
      type: "PLA",
      color: "branco",
      purchasedOn: "2026-11-14",
      grams: 500,
      amountCents: 5000,
    },
    3,
  )
  const ajustado = adjustFilament(segunda.stock, {
    type: "PLA",
    color: "branco",
    gramsDelta: -200,
    reason: "Contagem da gaveta",
  })
  const depois = recordFilamentPurchase(
    ajustado.stock,
    {
      type: "PLA",
      color: "branco",
      purchasedOn: "2026-11-20",
      grams: 1000,
      amountCents: 10000,
    },
    3,
  )

  assertEquals(ajustado.stock[0].grams, 1300)
  assertEquals(ajustado.stock[0].averageCentsPerKg, 8667)
  assertEquals(depois.stock[0].grams, 2300)
  assertEquals(depois.stock[0].averageCentsPerKg, 9200)
})

Deno.test("ajuste sem motivo não altera os gramas", () => {
  const comprado = recordFilamentPurchase(
    [],
    {
      type: "PLA",
      color: "branco",
      purchasedOn: "2026-11-01",
      grams: 1000,
      amountCents: 8000,
    },
    3,
  )

  assertThrows(
    () =>
      adjustFilament(comprado.stock, {
        type: "PLA",
        color: "branco",
        gramsDelta: -200,
        reason: "   ",
      }),
    Error,
    "Informe o motivo do ajuste.",
  )
  assertEquals(comprado.stock[0].grams, 1000)
  assertEquals(comprado.stock[0].averageCentsPerKg, 8000)
})

Deno.test("duas compras de PLA branco, de marcas diferentes, somam no mesmo saldo", () => {
  const marcaA = recordFilamentPurchase(
    [],
    {
      type: "PLA",
      color: "branco",
      purchasedOn: "2026-11-01",
      grams: 1000,
      amountCents: 8000,
    },
    3,
  )
  const marcaB = recordFilamentPurchase(
    marcaA.stock,
    {
      type: "PLA",
      color: "branco",
      purchasedOn: "2026-11-14",
      grams: 500,
      amountCents: 5000,
    },
    3,
  )

  assertEquals(marcaB.stock.length, 1)
  assertEquals(marcaB.stock[0].grams, 1500)
})

Deno.test("com menos compras do que X, a média usa as que existem", () => {
  const saldo = recordFilamentPurchase(
    [],
    {
      type: "PLA",
      color: "branco",
      purchasedOn: "2026-11-01",
      grams: 1000,
      amountCents: 8000,
    },
    3,
  )

  assertEquals(saldo.stock[0].grams, 1000)
  assertEquals(saldo.stock[0].averageCentsPerKg, 8000)
})

Deno.test("a média usa só as últimas X compras", () => {
  const primeira = recordFilamentPurchase(
    [],
    {
      type: "PLA",
      color: "branco",
      purchasedOn: "2026-11-01",
      grams: 1000,
      amountCents: 8000,
    },
    1,
  )
  const saldo = recordFilamentPurchase(
    primeira.stock,
    {
      type: "PLA",
      color: "branco",
      purchasedOn: "2026-11-14",
      grams: 500,
      amountCents: 5000,
    },
    1,
  )

  assertEquals(saldo.stock[0].grams, 1500)
  assertEquals(saldo.stock[0].averageCentsPerKg, 10000)
})

Deno.test("a compra aparece em gastos pelo valor pago", () => {
  const primeira = recordFilamentPurchase(
    [],
    {
      type: "PLA",
      color: "branco",
      purchasedOn: "2026-11-01",
      grams: 1000,
      amountCents: 8000,
    },
    3,
  )
  const segunda = recordFilamentPurchase(
    primeira.stock,
    {
      type: "PLA",
      color: "branco",
      purchasedOn: "2026-11-14",
      grams: 500,
      amountCents: 5000,
    },
    3,
  )

  assertEquals(primeira.expense, { occurredOn: "2026-11-01", amountCents: 8000 })
  assertEquals(segunda.expense, { occurredOn: "2026-11-14", amountCents: 5000 })
})

Deno.test("vida útil de zero horas não é aceita", () => {
  const decision = acceptPrinter({
    purchasePriceCentavos: 300_000,
    usefulLifeHours: 0,
    watts: 120,
  })

  if (decision.accepted !== false) {
    throw new Error("a vida útil zero foi aceita")
  }

  if (decision.message !== "A vida útil precisa ser maior que zero. Informe as horas da máquina.") {
    throw new Error(`mensagem inesperada: ${decision.message}`)
  }
})
