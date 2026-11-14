import { assertEquals, assertThrows } from "jsr:@std/assert@1"

import {
  acceptPrinter,
  adjustFilament,
  adjustSku,
  blockedConnections,
  listSkus,
  metricView,
  purchaseSku,
  recordFilamentPurchase,
  setSkuMinimum,
  snapshotsFromZernio,
  webhookSync,
} from "./domain.ts"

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

Deno.test("conta ausente não vira medição zero", () => {
  assertEquals(
    metricView("instagram", false, [
      {
        id: "ig-1",
        kind: "followers",
        label: "loja",
        reach: 0,
        engagement: 0,
        followers: 0,
        spendCents: 0,
        results: 0,
      },
    ]),
    {
      state: "missing",
      text: "Sem medição. Falta conectar o Instagram.",
    },
  )
})

Deno.test("conta conectada mostra alcance, seguidores, gasto e resultado já guardados", () => {
  assertEquals(
    metricView("metaads", true, [
      {
        id: "ad-1",
        kind: "ads",
        label: "Suporte de câmera",
        reach: null,
        engagement: null,
        followers: null,
        spendCents: 3550,
        results: 7,
      },
    ]),
    {
      state: "measured",
      facts: [
        {
          id: "ad-1",
          kind: "ads",
          label: "Suporte de câmera",
          reach: null,
          engagement: null,
          followers: null,
          spendCents: 3550,
          results: 7,
        },
      ],
    },
  )
})

Deno.test("conta conectada sem leitura guardada não mostra zero", () => {
  assertEquals(metricView("tiktok", true, []), {
    state: "unmeasured",
    text: "Ainda sem medição.",
  })
})

const noAccounts = {
  instagram: null,
  tiktok: null,
  metaads: null,
  tiktokads: null,
}

Deno.test("sincronizar sem a conta não grava zero", () => {
  assertEquals(
    snapshotsFromZernio({
      accounts: noAccounts,
      dashboard: {
        followers: {
          byAccount: [{ accountId: "ig-1", platform: "instagram", current: 0 }],
        },
        topPosts: [{
          postId: "post-1",
          platform: "instagram",
          metrics: { reach: 0, likes: 0, comments: 0, shares: 0, saves: 0 },
        }],
        recentPosts: [],
      },
      ads: {
        ads: [{
          _id: "ad-1",
          name: "Suporte de câmera",
          platform: "instagram",
          accountId: "meta-1",
          metrics: { spend: 0, conversions: 0 },
        }],
      },
    }),
    [],
  )
})

Deno.test("a sincronização guarda alcance, seguidores, gasto e resultado da conta conectada", () => {
  assertEquals(
    snapshotsFromZernio({
      accounts: {
        instagram: "ig-1",
        tiktok: null,
        metaads: "meta-1",
        tiktokads: null,
      },
      dashboard: {
        followers: {
          byAccount: [{
            accountId: "ig-1",
            platform: "instagram",
            username: "loja",
            current: 1250,
          }],
        },
        topPosts: [{
          postId: "post-1",
          platform: "instagram",
          content: "Suporte de câmera, PLA branco, 42 g",
          metrics: { reach: 2600, likes: 210, comments: 22, shares: 9, saves: 14 },
        }],
        recentPosts: [],
      },
      ads: {
        ads: [{
          _id: "ad-1",
          name: "Suporte de câmera",
          platform: "instagram",
          accountId: "meta-1",
          metrics: { spend: 35.5, conversions: 7 },
        }],
      },
    }),
    [
      {
        kind: "followers",
        accountKind: "instagram",
        externalId: "ig-1",
        label: "loja",
        reach: null,
        engagement: null,
        followers: 1250,
        spendCents: null,
        results: null,
      },
      {
        kind: "post",
        accountKind: "instagram",
        externalId: "post-1:instagram",
        label: "Suporte de câmera, PLA branco, 42 g",
        reach: 2600,
        engagement: 255,
        followers: null,
        spendCents: null,
        results: null,
      },
      {
        kind: "ads",
        accountKind: "metaads",
        externalId: "ad-1",
        label: "Suporte de câmera",
        reach: null,
        engagement: null,
        followers: null,
        spendCents: 3550,
        results: 7,
      },
    ],
  )
})

Deno.test("o webhook de teste e o evento que não é métrica não sincronizam", () => {
  assertEquals(webhookSync("analytics.synced", true), null)
  assertEquals(webhookSync("analytics.synced", false), "posts")
  assertEquals(webhookSync("account.ads.sync_recovered", false), "ads")
  assertEquals(webhookSync("campaign.status_changed", false), null)
})
