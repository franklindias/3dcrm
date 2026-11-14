import { assertEquals } from "jsr:@std/assert@1"

import {
  acceptPrinter,
  adjustSku,
  blockedConnections,
  listSkus,
  purchaseSku,
  setSkuMinimum,
} from "./domain.ts"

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

Deno.test("rede sem id de conta fica bloqueada e nomeia a conexão que falta", () => {
  assertEquals(
    blockedConnections({
      instagram: null,
      tiktok: "conta-tiktok",
      metaads: "  ",
      tiktokads: "conta-tiktok-ads",
    }),
    [
      { kind: "instagram", label: "Instagram" },
      { kind: "metaads", label: "Meta Ads" },
    ],
  )
})

Deno.test("a compra soma a quantidade, grava o custo unitário pago e cria o gasto", () => {
  const result = purchaseSku(
    {
      name: "Saco kraft",
      quantity: 4,
      unitCostCents: 180,
      minimum: null,
    },
    {
      name: "Saco kraft",
      quantity: 10,
      unitCostCents: 250,
      occurredOn: "2026-11-14",
    },
  )

  assertEquals(result.ok, true)
  if (!result.ok) return

  assertEquals(result.sku.name, "Saco kraft")
  assertEquals(result.sku.quantity, 14)
  assertEquals(result.sku.unitCostCents, 250)
  assertEquals(result.expense.amountCents, 2500)
  assertEquals(result.expense.occurredOn, "2026-11-14")
})

Deno.test("uma compra seguinte substitui o custo unitário pelo dela", () => {
  const result = purchaseSku(
    {
      name: "Saco kraft",
      quantity: 10,
      unitCostCents: 8000,
      minimum: null,
    },
    {
      name: "Saco kraft",
      quantity: 5,
      unitCostCents: 5000,
      occurredOn: "2026-11-15",
    },
  )

  assertEquals(result.ok, true)
  if (!result.ok) return

  assertEquals(result.sku.quantity, 15)
  assertEquals(result.sku.unitCostCents, 5000)
  assertEquals(result.expense.amountCents, 25000)
})

Deno.test("o ajuste com motivo muda a quantidade e não cria compra", () => {
  const result = adjustSku(
    {
      name: "Saco kraft",
      quantity: 15,
      unitCostCents: 5000,
      minimum: null,
    },
    {
      quantity: 12,
      reason: "Contagem da prateleira",
    },
  )

  assertEquals(result.ok, true)
  if (!result.ok) return

  assertEquals(result.sku.quantity, 12)
  assertEquals(result.sku.unitCostCents, 5000)
  assertEquals(result.expense, null)
})

Deno.test("o ajuste sem motivo não muda a quantidade", () => {
  const current = {
    name: "Saco kraft",
    quantity: 15,
    unitCostCents: 5000,
    minimum: null,
  }
  const result = adjustSku(current, { quantity: 12, reason: "   " })

  assertEquals(result.ok, false)
  if (result.ok) return
  assertEquals(result.error, "reason_required")
  assertEquals(current.quantity, 15)
})

Deno.test("insumo abaixo do mínimo fica marcado na lista", () => {
  const sku = setSkuMinimum(
    {
      name: "Saco kraft",
      quantity: 4,
      unitCostCents: 250,
      minimum: null,
    },
    10,
  )
  const listed = listSkus([sku])

  assertEquals(listed[0].name, "Saco kraft")
  assertEquals(listed[0].quantity, 4)
  assertEquals(listed[0].minimum, 10)
  assertEquals(listed[0].belowMinimum, true)
})

Deno.test("insumo na quantidade do mínimo não fica marcado", () => {
  const listed = listSkus([
    {
      name: "Saco kraft",
      quantity: 10,
      unitCostCents: 250,
      minimum: 10,
    },
  ])

  assertEquals(listed[0].belowMinimum, false)
})

Deno.test("a compra recusa quantidade que não é inteira", () => {
  const result = purchaseSku(
    {
      name: "Saco kraft",
      quantity: 4,
      unitCostCents: 180,
      minimum: null,
    },
    {
      name: "Saco kraft",
      quantity: 1.5,
      unitCostCents: 250,
      occurredOn: "2026-11-14",
    },
  )

  assertEquals(result.ok, false)
  if (result.ok) return
  assertEquals(result.error, "invalid_quantity")
})

Deno.test("o ajuste recusa quantidade que não é inteira", () => {
  const result = adjustSku(
    {
      name: "Saco kraft",
      quantity: 15,
      unitCostCents: 5000,
      minimum: null,
    },
    { quantity: 12.5, reason: "Contagem da prateleira" },
  )

  assertEquals(result.ok, false)
  if (result.ok) return
  assertEquals(result.error, "invalid_quantity")
})

Deno.test("a compra recusa custo unitário que não fecha em centavos", () => {
  const result = purchaseSku(
    {
      name: "Saco kraft",
      quantity: 4,
      unitCostCents: 180,
      minimum: null,
    },
    {
      name: "Saco kraft",
      quantity: 10,
      unitCostCents: 250.4,
      occurredOn: "2026-11-14",
    },
  )

  assertEquals(result.ok, false)
  if (result.ok) return
  assertEquals(result.error, "invalid_unit_cost")
})
