import { assertEquals, assertThrows } from "jsr:@std/assert@1"

import {
  acceptPrinter,
  adjustFilament,
  adjustShelf,
  adjustSku,
  blockedConnections,
  cancelOrderLine,
  deliverOrder,
  acceptQuote,
  archiveProduct,
  deleteProduct,
  confirmOrder,
  draftOrder,
  orderFlowColumn,
  promisedDeliveryDate,
  keptOrderLine,
  rejectQuote,
  reviseQuote,
  sendQuote,
  lastSale,
  noPaymentYet,
  orderBalanceCents,
  productsForNewSale,
  receivedCents,
  recordPayment,
  takeLineFromShelf,
  upcomingBirthdays,
  listSkus,
  metricView,
  panelCalendarMonth,
  panelCumulativeSeries,
  panelDailySeries,
  panelExpenseBreakdown,
  panelFigureChangePercent,
  panelFigures,
  panelGrossMarginPercent,
  panelComparisonWindow,
  panelPaymentMix,
  panelProductProfitability,
  panelQuoteSummary,
  panelVisibleEnd,
  panelPreviousCalendarMonth,
  panelSpanWindow,
  panelWeeklySeries,
  panelRecentOrderChip,
  panelWindow,
  periodExpenseBuckets,
  purchaseSku,
  recordLooseExpense,
  shelvesBelowMinimum,
  shopCalendarDate,
  suggestDeliveryDate,
  workloadPrintMinutes,
  recordFilamentPurchase,
  setSkuMinimum,
  reuseConnections,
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

Deno.test("impressora sem nome não é aceita", () => {
  const decision = acceptPrinter({
    name: "  ",
    purchasePriceCentavos: 300_000,
    usefulLifeHours: 5000,
    watts: 120,
  })

  if (decision.accepted !== false) {
    throw new Error("a impressora sem nome foi aceita")
  }

  if (decision.message !== "Informe o nome da impressora.") {
    throw new Error(`mensagem inesperada: ${decision.message}`)
  }
})

Deno.test("vida útil de zero horas não é aceita", () => {
  const decision = acceptPrinter({
    name: "Bambu",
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

const suporte = {
  id: null,
  productId: "suporte",
  quantity: 1,
  unitPriceCents: 333,
  staleCost: false,
}

const vaso = {
  id: null,
  productId: "vaso",
  quantity: 1,
  unitPriceCents: 333,
  staleCost: false,
}

Deno.test("a porcentagem incide sobre a soma das linhas já ajustadas e vira centavos uma vez", () => {
  const draft = draftOrder({
    customerId: "cliente-1",
    lines: [suporte, vaso],
    reaisCents: null,
    basisPoints: 1_000,
    existing: [],
  })

  if (!draft.ok) throw new Error(draft.message)
  // Duas linhas de 333. 10% da soma é 67 centavos, não 66 de arredondar cada linha.
  assertEquals(draft.order.linesCents, 666)
  assertEquals(draft.order.discountCents, 67)
  assertEquals(draft.order.totalCents, 599)
  assertEquals(draft.order.discount, { kind: "percent", basisPoints: 1_000 })
})

Deno.test("meio centavo de desconto sobe", () => {
  const draft = draftOrder({
    customerId: "cliente-1",
    lines: [{ ...suporte, unitPriceCents: 5 }],
    reaisCents: null,
    basisPoints: 1_000,
    existing: [],
  })

  if (!draft.ok) throw new Error(draft.message)
  // 10% de 5 centavos é 0,5. Meio para cima, uma vez: 1 centavo.
  assertEquals(draft.order.discountCents, 1)
  assertEquals(draft.order.totalCents, 4)
})

Deno.test("o desconto pode zerar o total e não pode ultrapassar a soma", () => {
  const zera = draftOrder({
    customerId: "cliente-1",
    lines: [{ ...suporte, unitPriceCents: 1_500 }],
    reaisCents: 1_500,
    basisPoints: null,
    existing: [],
  })
  const passa = draftOrder({
    customerId: "cliente-1",
    lines: [{ ...suporte, unitPriceCents: 1_500 }],
    reaisCents: 1_501,
    basisPoints: null,
    existing: [],
  })
  const cem = draftOrder({
    customerId: "cliente-1",
    lines: [{ ...suporte, unitPriceCents: 1_500 }],
    reaisCents: null,
    basisPoints: 10_000,
    existing: [],
  })

  if (!zera.ok) throw new Error(zera.message)
  assertEquals(zera.order.discountCents, 1_500)
  assertEquals(zera.order.totalCents, 0)
  assertEquals(passa, {
    ok: false,
    message: "O desconto não pode passar da soma das linhas.",
  })
  if (!cem.ok) throw new Error(cem.message)
  assertEquals(cem.order.discountCents, 1_500)
  assertEquals(cem.order.totalCents, 0)
})

Deno.test("há um desconto só, em reais ou em porcentagem", () => {
  const lines = [suporte]
  assertEquals(
    draftOrder({
      customerId: "cliente-1",
      lines,
      reaisCents: 100,
      basisPoints: 1_000,
      existing: [],
    }),
    {
      ok: false,
      message: "Use um desconto só, em reais ou em porcentagem.",
    },
  )
  assertEquals(
    draftOrder({
      customerId: "cliente-1",
      lines,
      reaisCents: null,
      basisPoints: null,
      existing: [],
    }),
    {
      ok: false,
      message: "Use um desconto só, em reais ou em porcentagem.",
    },
  )
})

Deno.test("o rascunho não grava sem cliente e começa sem pagamento, fila nem prateleira", () => {
  assertEquals(
    draftOrder({
      customerId: null,
      lines: [suporte],
      reaisCents: 0,
      basisPoints: null,
      existing: [],
    }),
    {
      ok: false,
      message: "Cadastre o cliente antes de gravar a venda.",
    },
  )

  const draft = draftOrder({
    customerId: "cliente-1",
    lines: [suporte, vaso],
    reaisCents: 0,
    basisPoints: null,
    existing: [],
  })
  if (!draft.ok) throw new Error(draft.message)
  assertEquals(draft.order.status, "draft")
  assertEquals(draft.order.confirmedOn, null)
  assertEquals(draft.order.payments, [])
  assertEquals(draft.order.queue, [])
  assertEquals(draft.order.shelfMovements, [])
  assertEquals(draft.order.discountCents, 0)
  assertEquals(draft.order.totalCents, 666)
})

Deno.test("confirmar conserva linhas, preços e desconto", () => {
  const draft = draftOrder({
    customerId: "cliente-1",
    lines: [suporte, vaso],
    reaisCents: null,
    basisPoints: 1_000,
    existing: [],
  })
  if (!draft.ok) throw new Error(draft.message)

  const confirmed = confirmOrder(draft.order, "2026-11-14T15:00:00.000Z")
  if (!confirmed.ok) throw new Error(confirmed.message)

  assertEquals(confirmed.order.status, "confirmed")
  assertEquals(confirmed.order.confirmedOn, "2026-11-14T15:00:00.000Z")
  assertEquals(
    confirmed.order.lines.map((line) => ({
      productId: line.productId,
      quantity: line.quantity,
      unitPriceCents: line.unitPriceCents,
    })),
    [
      { productId: "suporte", quantity: 1, unitPriceCents: 333 },
      { productId: "vaso", quantity: 1, unitPriceCents: 333 },
    ],
  )
  assertEquals(confirmed.order.discount, { kind: "percent", basisPoints: 1_000 })
  assertEquals(confirmed.order.discountCents, 67)
  assertEquals(confirmed.order.totalCents, 599)
  assertEquals(confirmed.order.payments, [])
  assertEquals(confirmed.order.queue, [])
  assertEquals(confirmed.order.shelfMovements, [])
})

Deno.test("linha ainda não enviada e não tirada da prateleira pode mudar ou sair", () => {
  const changed = draftOrder({
    customerId: "cliente-1",
    lines: [
      { id: "linha-1", productId: "vaso", quantity: 4, unitPriceCents: 500, staleCost: false },
    ],
    reaisCents: 0,
    basisPoints: null,
    existing: [
      {
        id: "linha-1",
        productId: "suporte",
        quantity: 1,
        unitPriceCents: 333,
        sentToQueue: false,
        takenFromShelf: false,
      },
      {
        id: "linha-2",
        productId: "vaso",
        quantity: 2,
        unitPriceCents: 800,
        sentToQueue: false,
        takenFromShelf: false,
      },
    ],
  })

  if (!changed.ok) throw new Error(changed.message)
  assertEquals(changed.order.lines, [
    {
      id: "linha-1",
      productId: "vaso",
      quantity: 4,
      unitPriceCents: 500,
      staleCost: false,
      sentToQueue: false,
      takenFromShelf: false,
      note: "",
    },
  ])
  assertEquals(changed.order.totalCents, 2_000)
})

Deno.test("linha enviada ou tirada da prateleira não muda produto, quantidade nem sai", () => {
  const existing = [
    {
      id: "linha-1",
      productId: "suporte",
      quantity: 2,
      unitPriceCents: 333,
      sentToQueue: true,
      takenFromShelf: false,
    },
  ]
  const base = {
    customerId: "cliente-1",
    reaisCents: 0,
    basisPoints: null,
    existing,
  }
  const recusa = {
    ok: false as const,
    message: "Essa linha já foi enviada ou saiu da prateleira.",
  }

  assertEquals(
    draftOrder({
      ...base,
      lines: [{ id: "linha-1", productId: "vaso", quantity: 2, unitPriceCents: 333, staleCost: false }],
    }),
    recusa,
  )
  assertEquals(
    draftOrder({
      ...base,
      lines: [{ id: "linha-1", productId: "suporte", quantity: 5, unitPriceCents: 333, staleCost: false }],
    }),
    recusa,
  )
  assertEquals(draftOrder({ ...base, lines: [] }), recusa)
  assertEquals(
    draftOrder({
      customerId: "cliente-1",
      lines: [],
      reaisCents: 0,
      basisPoints: null,
      existing: [],
    }),
    {
      ok: false,
      message: "Inclua ao menos uma linha.",
    },
  )

  const daPrateleira = draftOrder({
    customerId: "cliente-1",
    lines: [],
    reaisCents: 0,
    basisPoints: null,
    existing: [{ ...existing[0], sentToQueue: false, takenFromShelf: true }],
  })
  assertEquals(daPrateleira.ok, false)
})

Deno.test("a observação do pedido e da linha fica no pedido, e a linha travada ainda muda a observação", () => {
  const saved = draftOrder({
    customerId: "cliente-1",
    note: "  Entregar na portaria  ",
    lines: [{
      id: "linha-1",
      productId: "suporte",
      quantity: 2,
      unitPriceCents: 400,
      staleCost: false,
      note: "  Sem o suporte da câmera  ",
    }],
    reaisCents: 0,
    basisPoints: null,
    existing: [{
      id: "linha-1",
      productId: "suporte",
      quantity: 2,
      unitPriceCents: 333,
      sentToQueue: true,
      takenFromShelf: false,
    }],
  })
  if (!saved.ok) throw new Error(saved.message)
  assertEquals(saved.order.note, "Entregar na portaria")
  assertEquals(saved.order.lines[0].note, "Sem o suporte da câmera")
  assertEquals(saved.order.lines[0].quantity, 2)

  const long = "a".repeat(1001)
  assertEquals(
    draftOrder({
      customerId: "cliente-1",
      note: long,
      lines: [{ id: null, productId: "suporte", quantity: 1, unitPriceCents: 1, staleCost: false }],
      reaisCents: 0,
      basisPoints: null,
      existing: [],
    }),
    { ok: false, message: "A observação pode ter no máximo 1000 caracteres." },
  )
  assertEquals(
    draftOrder({
      customerId: "cliente-1",
      note: "",
      lines: [{ id: null, productId: "suporte", quantity: 1, unitPriceCents: 1, staleCost: false, note: long }],
      reaisCents: 0,
      basisPoints: null,
      existing: [],
    }),
    { ok: false, message: "A observação pode ter no máximo 1000 caracteres." },
  )
})

Deno.test("produto com custo desatualizado entra no pedido", () => {
  const draft = draftOrder({
    customerId: "cliente-1",
    lines: [{ ...suporte, staleCost: true }],
    reaisCents: 0,
    basisPoints: null,
    existing: [],
  })

  if (!draft.ok) throw new Error(draft.message)
  assertEquals(draft.order.lines[0].staleCost, true)
  assertEquals(draft.order.lines[0].productId, "suporte")
  assertEquals(draft.order.totalCents, 333)
})

Deno.test("dá para vender sem orçamento", () => {
  const draft = draftOrder({
    customerId: "cliente-1",
    lines: [suporte],
    reaisCents: 0,
    basisPoints: null,
    existing: [],
  })
  if (!draft.ok) throw new Error(draft.message)
  assertEquals(draft.order.quoteId, null)
  assertEquals(draft.order.totalCents, 333)

  const confirmed = confirmOrder(draft.order, "2026-11-14T15:00:00.000Z")
  if (!confirmed.ok) throw new Error(confirmed.message)
  assertEquals(confirmed.order.status, "confirmed")
  assertEquals(confirmed.order.quoteId, null)
  assertEquals(confirmed.order.payments, [])
  assertEquals(confirmed.order.queue, [])
  assertEquals(confirmed.order.shelfMovements, [])
})

Deno.test("enquanto aguarda, produtos, quantidades, preços e o desconto mudam", () => {
  const sent = sendQuote({
    customerId: "cliente-1",
    lines: [{ productId: "suporte", quantity: 1, unitPriceCents: 333 }],
    reaisCents: 0,
    basisPoints: null,
    sentOn: "2026-11-01T12:00:00.000Z",
  })
  if (!sent.ok) throw new Error(sent.message)
  assertEquals(sent.quote.status, "waiting")
  assertEquals(sent.quote.linesCents, 333)
  assertEquals(sent.quote.discountCents, 0)
  assertEquals(sent.quote.totalCents, 333)

  const revised = reviseQuote(sent.quote, {
    lines: [
      { productId: "vaso", quantity: 2, unitPriceCents: 500 },
      { productId: "suporte", quantity: 3, unitPriceCents: 400 },
    ],
    reaisCents: null,
    basisPoints: 1_000,
    asOf: "2026-11-10T12:00:00.000Z",
  })
  if (!revised.ok) throw new Error(revised.message)
  assertEquals(revised.quote.status, "waiting")
  assertEquals(revised.quote.customerId, "cliente-1")
  assertEquals(revised.quote.sentOn, "2026-11-01T12:00:00.000Z")
  assertEquals(revised.quote.lines, [
    { productId: "vaso", quantity: 2, unitPriceCents: 500 },
    { productId: "suporte", quantity: 3, unitPriceCents: 400 },
  ])
  // 2×500 + 3×400 = 2_200. 10% da soma, uma vez: 220.
  assertEquals(revised.quote.linesCents, 2_200)
  assertEquals(revised.quote.discountCents, 220)
  assertEquals(revised.quote.totalCents, 1_980)
  assertEquals(revised.quote.discount, { kind: "percent", basisPoints: 1_000 })
})

Deno.test("aceitar cria o pedido confirmado com esses preços e esse desconto, sem fila e sem prateleira", () => {
  const sent = sendQuote({
    customerId: "cliente-1",
    lines: [
      { productId: "suporte", quantity: 1, unitPriceCents: 333 },
      { productId: "vaso", quantity: 1, unitPriceCents: 333 },
    ],
    reaisCents: null,
    basisPoints: 1_000,
    sentOn: "2026-11-01T12:00:00.000Z",
  })
  if (!sent.ok) throw new Error(sent.message)
  assertEquals(sent.quote.linesCents, 666)
  assertEquals(sent.quote.discountCents, 67)
  assertEquals(sent.quote.totalCents, 599)

  const accepted = acceptQuote(sent.quote, {
    quoteId: "orcamento-1",
    acceptedOn: "2026-11-14T15:00:00.000Z",
  })
  if (!accepted.ok) throw new Error(accepted.message)

  assertEquals(accepted.quote.status, "accepted")
  assertEquals(accepted.quote.lines, [
    { productId: "suporte", quantity: 1, unitPriceCents: 333 },
    { productId: "vaso", quantity: 1, unitPriceCents: 333 },
  ])
  assertEquals(accepted.quote.discount, { kind: "percent", basisPoints: 1_000 })
  assertEquals(accepted.quote.discountCents, 67)
  assertEquals(accepted.quote.totalCents, 599)

  assertEquals(accepted.order.status, "confirmed")
  assertEquals(accepted.order.quoteId, "orcamento-1")
  assertEquals(accepted.order.customerId, "cliente-1")
  assertEquals(accepted.order.confirmedOn, "2026-11-14T15:00:00.000Z")
  assertEquals(
    accepted.order.lines.map((line) => ({
      productId: line.productId,
      quantity: line.quantity,
      unitPriceCents: line.unitPriceCents,
      sentToQueue: line.sentToQueue,
      takenFromShelf: line.takenFromShelf,
    })),
    [
      { productId: "suporte", quantity: 1, unitPriceCents: 333, sentToQueue: false, takenFromShelf: false },
      { productId: "vaso", quantity: 1, unitPriceCents: 333, sentToQueue: false, takenFromShelf: false },
    ],
  )
  assertEquals(accepted.order.discount, { kind: "percent", basisPoints: 1_000 })
  assertEquals(accepted.order.linesCents, 666)
  assertEquals(accepted.order.discountCents, 67)
  assertEquals(accepted.order.totalCents, 599)
  assertEquals(accepted.order.payments, [])
  assertEquals(accepted.order.queue, [])
  assertEquals(accepted.order.shelfMovements, [])
})

Deno.test("o orçamento não reserva peça", () => {
  const shelf = [
    { productId: "suporte", quantity: 0 },
    { productId: "vaso", quantity: 2 },
  ]
  const sent = sendQuote({
    customerId: "cliente-1",
    lines: [{ productId: "suporte", quantity: 4, unitPriceCents: 1_500 }],
    reaisCents: 100,
    basisPoints: null,
    sentOn: "2026-11-01T12:00:00.000Z",
    shelf,
  })
  if (!sent.ok) throw new Error(sent.message)
  assertEquals(sent.shelf, [
    { productId: "suporte", quantity: 0 },
    { productId: "vaso", quantity: 2 },
  ])

  const revised = reviseQuote(sent.quote, {
    lines: [{ productId: "suporte", quantity: 8, unitPriceCents: 1_500 }],
    reaisCents: 0,
    basisPoints: null,
    asOf: "2026-11-02T12:00:00.000Z",
    shelf: sent.shelf,
  })
  if (!revised.ok) throw new Error(revised.message)
  assertEquals(revised.shelf, [
    { productId: "suporte", quantity: 0 },
    { productId: "vaso", quantity: 2 },
  ])

  const accepted = acceptQuote(revised.quote, {
    quoteId: "orcamento-2",
    acceptedOn: "2026-11-14T15:00:00.000Z",
    shelf: revised.shelf,
  })
  if (!accepted.ok) throw new Error(accepted.message)
  assertEquals(accepted.shelf, [
    { productId: "suporte", quantity: 0 },
    { productId: "vaso", quantity: 2 },
  ])
  assertEquals(accepted.order.shelfMovements, [])
  assertEquals(accepted.order.lines[0]?.takenFromShelf, false)
  assertEquals(accepted.order.lines[0]?.sentToQueue, false)
  assertEquals(accepted.order.lines[0]?.quantity, 8)
  assertEquals(accepted.order.totalCents, 12_000)
})

Deno.test("aceito ou recusado fica como foi enviado e não volta a ser editado", () => {
  const sent = sendQuote({
    customerId: "cliente-1",
    lines: [{ productId: "suporte", quantity: 2, unitPriceCents: 333 }],
    reaisCents: 50,
    basisPoints: null,
    sentOn: "2026-11-01T12:00:00.000Z",
  })
  if (!sent.ok) throw new Error(sent.message)
  assertEquals(sent.quote.linesCents, 666)
  assertEquals(sent.quote.discountCents, 50)
  assertEquals(sent.quote.totalCents, 616)

  const accepted = acceptQuote(sent.quote, {
    quoteId: "orcamento-3",
    acceptedOn: "2026-11-14T15:00:00.000Z",
  })
  if (!accepted.ok) throw new Error(accepted.message)
  assertEquals(
    reviseQuote(accepted.quote, {
      lines: [{ productId: "vaso", quantity: 1, unitPriceCents: 100 }],
      reaisCents: 0,
      basisPoints: null,
      asOf: "2026-11-14T16:00:00.000Z",
    }),
    { ok: false, message: "Esse orçamento já foi aceito ou recusado." },
  )
  assertEquals(accepted.quote.status, "accepted")
  assertEquals(accepted.quote.lines, [{ productId: "suporte", quantity: 2, unitPriceCents: 333 }])
  assertEquals(accepted.quote.discountCents, 50)
  assertEquals(accepted.quote.totalCents, 616)

  const rejected = rejectQuote(sent.quote)
  if (!rejected.ok) throw new Error(rejected.message)
  assertEquals(rejected.quote.status, "rejected")
  assertEquals(rejected.quote.lines, [{ productId: "suporte", quantity: 2, unitPriceCents: 333 }])
  assertEquals(rejected.quote.discount, { kind: "reais", cents: 50 })
  assertEquals(rejected.quote.discountCents, 50)
  assertEquals(rejected.quote.totalCents, 616)
  assertEquals(
    reviseQuote(rejected.quote, {
      lines: [{ productId: "vaso", quantity: 9, unitPriceCents: 100 }],
      reaisCents: null,
      basisPoints: 1_000,
      asOf: "2026-11-20T12:00:00.000Z",
    }),
    { ok: false, message: "Esse orçamento já foi aceito ou recusado." },
  )
  assertEquals(
    acceptQuote(rejected.quote, { quoteId: "orcamento-4", acceptedOn: "2026-11-20T12:00:00.000Z" }),
    { ok: false, message: "Esse orçamento já foi aceito ou recusado." },
  )
  assertEquals(rejectQuote(accepted.quote), {
    ok: false,
    message: "Esse orçamento já foi aceito ou recusado.",
  })
})

Deno.test("o orçamento aguardando não vence sozinho", () => {
  const sent = sendQuote({
    customerId: "cliente-1",
    lines: [{ productId: "suporte", quantity: 1, unitPriceCents: 2_927 }],
    reaisCents: 0,
    basisPoints: null,
    sentOn: "2020-01-01T00:00:00.000Z",
  })
  if (!sent.ok) throw new Error(sent.message)

  const revised = reviseQuote(sent.quote, {
    lines: [{ productId: "suporte", quantity: 1, unitPriceCents: 3_100 }],
    reaisCents: 0,
    basisPoints: null,
    asOf: "2026-11-14T12:00:00.000Z",
  })
  if (!revised.ok) throw new Error(revised.message)
  assertEquals(revised.quote.status, "waiting")
  assertEquals(revised.quote.sentOn, "2020-01-01T00:00:00.000Z")
  assertEquals(revised.quote.lines, [{ productId: "suporte", quantity: 1, unitPriceCents: 3_100 }])
  assertEquals(revised.quote.totalCents, 3_100)
})

Deno.test("a última venda é o pedido confirmado mais recente que não foi cancelado", () => {
  assertEquals(
    lastSale([
      { id: "rascunho", status: "draft", confirmedOn: "2026-11-20T12:00:00.000Z" },
      { id: "cancelado", status: "canceled", confirmedOn: "2026-11-18T12:00:00.000Z" },
      { id: "antiga", status: "confirmed", confirmedOn: "2026-11-01T12:00:00.000Z" },
      { id: "recente", status: "confirmed", confirmedOn: "2026-11-10T09:00:00.000Z" },
      { id: "mesmo-dia", status: "confirmed", confirmedOn: "2026-11-10T15:00:00.000Z" },
    ]),
    { id: "mesmo-dia", confirmedOn: "2026-11-10T15:00:00.000Z" },
  )
  assertEquals(lastSale([{ id: "rascunho", status: "draft", confirmedOn: null }]), null)
})

Deno.test("qualquer status do pedido recebe pagamento", () => {
  const draft = draftOrder({
    customerId: "cliente-1",
    lines: [{ ...suporte, unitPriceCents: 2_000 }],
    reaisCents: 500,
    basisPoints: null,
    existing: [],
  })
  if (!draft.ok) throw new Error(draft.message)

  const paid = recordPayment(draft.order, { method: "pix", amountCents: 400 })
  if (!paid.ok) throw new Error(paid.message)
  assertEquals(paid.order.status, "draft")
  assertEquals(paid.order.payments, [{ method: "pix", amountCents: 400 }])
  assertEquals(draft.order.payments, [])

  const kept = draftOrder({
    customerId: "cliente-1",
    lines: [{ ...suporte, unitPriceCents: 2_000 }],
    reaisCents: 500,
    basisPoints: null,
    existing: [],
    status: "draft",
    payments: paid.order.payments,
  })
  if (!kept.ok) throw new Error(kept.message)
  assertEquals(kept.order.payments, paid.order.payments)

  const confirmed = confirmOrder(draft.order, "2026-11-14T15:00:00.000Z")
  if (!confirmed.ok) throw new Error(confirmed.message)
  const delivered = recordPayment(
    { ...confirmed.order, status: "delivered" },
    { method: "card", amountCents: -100 },
  )
  if (!delivered.ok) throw new Error(delivered.message)
  assertEquals(delivered.order.status, "delivered")
  assertEquals(delivered.order.payments, [{ method: "card", amountCents: -100 }])

  const canceled = recordPayment(
    { ...confirmed.order, status: "canceled" },
    { method: "cash", amountCents: 100 },
  )
  if (!canceled.ok) throw new Error(canceled.message)
  assertEquals(canceled.order.status, "canceled")
  assertEquals(canceled.order.payments, [{ method: "cash", amountCents: 100 }])
})

Deno.test("a entrada é um pagamento menor e o saldo desconta cada meio", () => {
  const draft = draftOrder({
    customerId: "cliente-1",
    lines: [{ ...suporte, unitPriceCents: 2_000 }],
    reaisCents: 500,
    basisPoints: null,
    existing: [],
  })
  if (!draft.ok) throw new Error(draft.message)
  const confirmed = confirmOrder(draft.order, "2026-11-14T15:00:00.000Z")
  if (!confirmed.ok) throw new Error(confirmed.message)
  // Total depois do desconto: 1.500. Entrada de 400 no pix e 100 em dinheiro.
  assertEquals(confirmed.order.totalCents, 1_500)

  const pix = recordPayment(confirmed.order, { method: "pix", amountCents: 400 })
  if (!pix.ok) throw new Error(pix.message)
  const cash = recordPayment(pix.order, { method: "cash", amountCents: 100 })
  if (!cash.ok) throw new Error(cash.message)

  assertEquals(cash.order.payments, [
    { method: "pix", amountCents: 400 },
    { method: "cash", amountCents: 100 },
  ])
  assertEquals(receivedCents(cash.order.payments), 500)
  assertEquals(orderBalanceCents(cash.order), 1_000)
})

Deno.test("preço ou desconto não deixam o total menor do que já foi pago", () => {
  const draft = draftOrder({
    customerId: "cliente-1",
    lines: [{ ...suporte, unitPriceCents: 2_000 }],
    reaisCents: 500,
    basisPoints: null,
    existing: [],
  })
  if (!draft.ok) throw new Error(draft.message)
  const confirmed = confirmOrder(draft.order, "2026-11-14T15:00:00.000Z")
  if (!confirmed.ok) throw new Error(confirmed.message)
  const pix = recordPayment(confirmed.order, { method: "pix", amountCents: 400 })
  if (!pix.ok) throw new Error(pix.message)
  const cash = recordPayment(pix.order, { method: "cash", amountCents: 100 })
  if (!cash.ok) throw new Error(cash.message)

  const recusa = {
    ok: false as const,
    message: "O total não pode ficar menor do que já foi pago.",
  }
  // Preço de 400, sem desconto: total 400, já pago 500.
  assertEquals(
    draftOrder({
      customerId: "cliente-1",
      lines: [{ ...suporte, unitPriceCents: 400 }],
      reaisCents: 0,
      basisPoints: null,
      existing: [],
      status: "confirmed",
      confirmedOn: cash.order.confirmedOn,
      payments: cash.order.payments,
    }),
    recusa,
  )
  // Desconto de 1.600 sobre 2.000: total 400, já pago 500.
  assertEquals(
    draftOrder({
      customerId: "cliente-1",
      lines: [{ ...suporte, unitPriceCents: 2_000 }],
      reaisCents: 1_600,
      basisPoints: null,
      existing: [],
      status: "confirmed",
      confirmedOn: cash.order.confirmedOn,
      payments: cash.order.payments,
    }),
    recusa,
  )

  const cobre = draftOrder({
    customerId: "cliente-1",
    lines: [{ ...suporte, unitPriceCents: 500 }],
    reaisCents: 0,
    basisPoints: null,
    existing: [],
    status: "confirmed",
    confirmedOn: cash.order.confirmedOn,
    payments: cash.order.payments,
  })
  if (!cobre.ok) throw new Error(cobre.message)
  assertEquals(cobre.order.totalCents, 500)
  assertEquals(orderBalanceCents(cobre.order), 0)
  assertEquals(cobre.order.payments, [
    { method: "pix", amountCents: 400 },
    { method: "cash", amountCents: 100 },
  ])
})

Deno.test("pagamento negativo reduz o recebido e aumenta o saldo", () => {
  const draft = draftOrder({
    customerId: "cliente-1",
    lines: [{ ...suporte, unitPriceCents: 2_000 }],
    reaisCents: 500,
    basisPoints: null,
    existing: [],
  })
  if (!draft.ok) throw new Error(draft.message)
  const confirmed = confirmOrder(draft.order, "2026-11-14T15:00:00.000Z")
  if (!confirmed.ok) throw new Error(confirmed.message)
  const pix = recordPayment(confirmed.order, { method: "pix", amountCents: 400 })
  if (!pix.ok) throw new Error(pix.message)
  const cash = recordPayment(pix.order, { method: "cash", amountCents: 100 })
  if (!cash.ok) throw new Error(cash.message)
  assertEquals(receivedCents(cash.order.payments), 500)
  assertEquals(orderBalanceCents(cash.order), 1_000)

  const refund = recordPayment(cash.order, { method: "card", amountCents: -150 })
  if (!refund.ok) throw new Error(refund.message)
  // 500 de recebido menos 150 de devolução no cartão.
  assertEquals(refund.order.payments, [
    { method: "pix", amountCents: 400 },
    { method: "cash", amountCents: 100 },
    { method: "card", amountCents: -150 },
  ])
  assertEquals(receivedCents(refund.order.payments), 350)
  assertEquals(orderBalanceCents(refund.order), 1_150)
})

Deno.test("pedido na fila sem pagamento alerta até o primeiro pagamento e o saldo continua", () => {
  const draft = draftOrder({
    customerId: "cliente-1",
    lines: [{ ...suporte, unitPriceCents: 2_000 }],
    reaisCents: 500,
    basisPoints: null,
    existing: [],
  })
  if (!draft.ok) throw new Error(draft.message)
  const confirmed = confirmOrder(draft.order, "2026-11-14T15:00:00.000Z")
  if (!confirmed.ok) throw new Error(confirmed.message)
  // Total depois do desconto: 1.500. Confirmado, ainda fora da fila.
  assertEquals(confirmed.order.totalCents, 1_500)
  assertEquals(orderBalanceCents(confirmed.order), 1_500)
  assertEquals(noPaymentYet(confirmed.order), null)

  const queued = {
    ...confirmed.order,
    lines: confirmed.order.lines.map((line) => ({ ...line, sentToQueue: true })),
  }
  assertEquals(noPaymentYet(queued), "Esse pedido está na fila sem pagamento.")
  assertEquals(orderBalanceCents(queued), 1_500)

  const deposit = recordPayment(queued, { method: "pix", amountCents: 400 })
  if (!deposit.ok) throw new Error(deposit.message)
  assertEquals(noPaymentYet(deposit.order), null)
  assertEquals(orderBalanceCents(deposit.order), 1_100)

  const paid = recordPayment(queued, { method: "cash", amountCents: 1_500 })
  if (!paid.ok) throw new Error(paid.message)
  assertEquals(noPaymentYet(paid.order), null)
  assertEquals(orderBalanceCents(paid.order), 0)
})

Deno.test("um ajuste com motivo soma peças na prateleira de um produto à venda", () => {
  const result = adjustShelf(
    { productId: "suporte", availability: "for_sale", quantity: 2 },
    { delta: 4, reason: "Contagem da oficina" },
  )

  assertEquals(result, { ok: true, quantity: 6 })
})

Deno.test("um ajuste com motivo tira peças da prateleira", () => {
  const result = adjustShelf(
    { productId: "suporte", availability: "for_sale", quantity: 6 },
    { delta: -4, reason: "Peça rachada" },
  )

  assertEquals(result, { ok: true, quantity: 2 })
})

Deno.test("ajuste sem motivo não muda a prateleira", () => {
  assertEquals(
    adjustShelf(
      { productId: "suporte", availability: "for_sale", quantity: 6 },
      { delta: -1, reason: "   " },
    ),
    { ok: false, message: "Informe o motivo do ajuste." },
  )
})

Deno.test("a saída não deixa a prateleira negativa", () => {
  assertEquals(
    adjustShelf(
      { productId: "suporte", availability: "for_sale", quantity: 2 },
      { delta: -3, reason: "Contagem da oficina" },
    ),
    { ok: false, message: "A prateleira não cobre essa saída." },
  )
})

Deno.test("produto sob encomenda não tem prateleira", () => {
  assertEquals(
    adjustShelf(
      { productId: "vaso", availability: "made_to_order", quantity: 0 },
      { delta: 3, reason: "Contagem da oficina" },
    ),
    { ok: false, message: "Produto sob encomenda não tem prateleira." },
  )
})

const suporteNaPrateleira = {
  id: "linha-1",
  productId: "suporte",
  productName: "Suporte de câmera",
  unitPriceCents: 4_500,
  quantity: 2,
  availability: "for_sale" as const,
  takenFromShelf: false,
  sentToQueue: false,
}

Deno.test("o rascunho não tira peça da prateleira", () => {
  const result = takeLineFromShelf({
    order: { status: "draft", lines: [suporteNaPrateleira] },
    lineId: "linha-1",
    shelves: [{ productId: "suporte", quantity: 5 }],
  })

  assertEquals(result.ok, false)
  if (result.ok) return
  assertEquals(result.message, "O rascunho não mexe na prateleira.")
  assertEquals(result.shelves, [{ productId: "suporte", quantity: 5 }])
  assertEquals(result.order.lines[0].takenFromShelf, false)
  assertEquals(result.order.lines[0].sentToQueue, false)
  assertEquals(result.order.status, "draft")
})

Deno.test("a linha sai da prateleira só quando o saldo cobre a quantidade inteira", () => {
  const short = takeLineFromShelf({
    order: { status: "confirmed", lines: [{ ...suporteNaPrateleira, quantity: 3 }] },
    lineId: "linha-1",
    shelves: [{ productId: "suporte", quantity: 2 }],
  })
  assertEquals(short.ok, false)
  if (short.ok) return
  assertEquals(short.message, "A prateleira não cobre a quantidade da linha.")
  assertEquals(short.shelves, [{ productId: "suporte", quantity: 2 }])
  assertEquals(short.order.lines[0].takenFromShelf, false)
  assertEquals(short.order.status, "confirmed")

  const covered = takeLineFromShelf({
    order: { status: "confirmed", lines: [suporteNaPrateleira] },
    lineId: "linha-1",
    shelves: [{ productId: "suporte", quantity: 5 }],
  })
  assertEquals(covered.ok, true)
  if (!covered.ok) return
  assertEquals(covered.shelves, [{ productId: "suporte", quantity: 3 }])
  assertEquals(covered.order.lines[0].takenFromShelf, true)
  assertEquals(covered.order.lines[0].sentToQueue, false)
  assertEquals(covered.order.lines[0].productName, "Suporte de câmera")
  assertEquals(covered.order.lines[0].unitPriceCents, 4_500)
  assertEquals(covered.order.status, "ready")
})

Deno.test("quando toda linha sai da prateleira o pedido fica pronto", () => {
  const vaso = {
    id: "linha-2",
    productId: "vaso",
    productName: "Vaso baixo",
    unitPriceCents: 3_200,
    quantity: 1,
    availability: "for_sale" as const,
    takenFromShelf: false,
    sentToQueue: false,
  }
  const first = takeLineFromShelf({
    order: { status: "confirmed", lines: [suporteNaPrateleira, vaso] },
    lineId: "linha-1",
    shelves: [
      { productId: "suporte", quantity: 4 },
      { productId: "vaso", quantity: 1 },
    ],
  })
  assertEquals(first.ok, true)
  if (!first.ok) return
  assertEquals(first.order.status, "confirmed")
  assertEquals(first.shelves, [
    { productId: "suporte", quantity: 2 },
    { productId: "vaso", quantity: 1 },
  ])
  assertEquals(first.order.lines[0].takenFromShelf, true)
  assertEquals(first.order.lines[1].takenFromShelf, false)

  const second = takeLineFromShelf({
    order: first.order,
    lineId: "linha-2",
    shelves: first.shelves,
  })
  assertEquals(second.ok, true)
  if (!second.ok) return
  assertEquals(second.order.status, "ready")
  assertEquals(second.shelves, [
    { productId: "suporte", quantity: 2 },
    { productId: "vaso", quantity: 0 },
  ])
  assertEquals(second.order.lines[1].takenFromShelf, true)
  assertEquals(second.order.lines[1].sentToQueue, false)
  assertEquals(second.order.lines[1].unitPriceCents, 3_200)
})

Deno.test("sob encomenda não sai de uma prateleira", () => {
  const result = takeLineFromShelf({
    order: {
      status: "confirmed",
      lines: [{ ...suporteNaPrateleira, productId: "vaso", availability: "made_to_order" }],
    },
    lineId: "linha-1",
    shelves: [],
  })
  assertEquals(result.ok, false)
  if (result.ok) return
  assertEquals(result.message, "Produto sob encomenda não tem prateleira.")
  assertEquals(result.shelves, [])
  assertEquals(result.order.lines[0].takenFromShelf, false)
})

Deno.test("arquivar só é possível com a prateleira em zero", () => {
  assertEquals(
    archiveProduct({ availability: "for_sale", quantity: 2 }),
    { ok: false, message: "A prateleira precisa estar em zero para arquivar." },
  )
  assertEquals(archiveProduct({ availability: "for_sale", quantity: 0 }), { ok: true })
  assertEquals(archiveProduct({ availability: "made_to_order", quantity: 0 }), { ok: true })
})

Deno.test("apagar exige prateleira em zero e sem histórico", () => {
  assertEquals(
    deleteProduct({ quantity: 2, hasHistory: false }),
    { ok: false, message: "A prateleira precisa estar em zero para apagar." },
  )
  assertEquals(
    deleteProduct({ quantity: 0, hasHistory: true }),
    {
      ok: false,
      message: "Esse produto já entrou em pedido, orçamento ou reposição. Arquive em vez de apagar.",
    },
  )
  assertEquals(deleteProduct({ quantity: 0, hasHistory: false }), { ok: true })
})

Deno.test("produto arquivado sai da venda nova e o pedido antigo conserva nome e preço", () => {
  assertEquals(
    productsForNewSale([
      { id: "suporte", name: "Suporte de câmera", unitPriceCents: 4_500, archived: true },
      { id: "vaso", name: "Vaso baixo", unitPriceCents: 3_200, archived: false },
    ]).map((product) => product.id),
    ["vaso"],
  )
  assertEquals(
    keptOrderLine(
      { productName: "Suporte de câmera", unitPriceCents: 4_500 },
      { name: "Suporte renomeado", unitPriceCents: 9_900, archived: true },
    ),
    { productName: "Suporte de câmera", unitPriceCents: 4_500 },
  )
})

Deno.test("o período soma vendido, recebido, a receber, gastos e lucro bruto em centavos", () => {
  // Novembro de 2026, do dia 1 ao dia 30.
  // Vendido fica em 23000: o confirmado de 15000 e o pronto de 8000.
  // O cancelado, o rascunho e o pedido de outubro ficam de fora.
  // Recebido fica em 4500: 6000 do dia 10 menos a devolução de 1500.
  // O pagamento de outubro fica de fora.
  // A receber fica em 17000: 9000 do confirmado e 8000 do pronto.
  // O saldo do pedido de outubro não entra.
  // Gastos ficam em 35500: filamento 12000, insumo 3500 e avulso 20000.
  // Custo dos vendidos fica em 9000; lucro bruto 14000; margem 60%.
  const figures = panelFigures({
    start: "2026-11-01",
    end: "2026-11-30",
    orders: [
      { status: "confirmed", confirmedOn: "2026-11-10", totalCents: 15000, paidCents: 6000, costCents: 6000 },
      { status: "ready", confirmedOn: "2026-11-14", totalCents: 8000, paidCents: 0, costCents: 3000 },
      { status: "canceled", confirmedOn: "2026-11-11", totalCents: 4000, paidCents: 0, costCents: 2000 },
      { status: "draft", confirmedOn: null, totalCents: 2000, paidCents: 0, costCents: 500 },
      { status: "confirmed", confirmedOn: "2026-10-20", totalCents: 9000, paidCents: 3000, costCents: 4000 },
    ],
    payments: [
      { on: "2026-11-10", amountCents: 6000 },
      { on: "2026-11-12", amountCents: -1500 },
      { on: "2026-10-20", amountCents: 4500 },
    ],
    filamentPurchases: [
      { on: "2026-11-01", amountCents: 12000 },
      { on: "2026-10-31", amountCents: 9999 },
    ],
    supplyPurchases: [
      { on: "2026-11-30", amountCents: 3500 },
      { on: "2026-12-01", amountCents: 1111 },
    ],
    looseExpenses: [
      { on: "2026-11-13", amountCents: 20000 },
    ],
  })

  assertEquals(figures.soldCents, 23000)
  assertEquals(figures.receivedCents, 4500)
  assertEquals(figures.receivableCents, 17000)
  assertEquals(figures.spentCents, 35500)
  assertEquals(figures.grossProfitCents, 14000)
  assertEquals(panelGrossMarginPercent(figures.soldCents, figures.grossProfitCents), 60)
})

Deno.test("trocar o dia troca vendido, recebido, a receber e gastos", () => {
  const books = {
    orders: [
      { status: "confirmed", confirmedOn: "2026-11-10", totalCents: 15000, paidCents: 6000, costCents: 5000 },
      { status: "ready", confirmedOn: "2026-11-14", totalCents: 8000, paidCents: 0, costCents: 2000 },
      { status: "delivered", confirmedOn: "2026-11-14", totalCents: 4200, paidCents: 1000, costCents: 1000 },
    ],
    payments: [
      { on: "2026-11-10", amountCents: 6000 },
      { on: "2026-11-14", amountCents: -1500 },
    ],
    filamentPurchases: [{ on: "2026-11-14", amountCents: 7000 }],
    supplyPurchases: [{ on: "2026-11-10", amountCents: 3500 }],
    looseExpenses: [{ on: "2026-11-14", amountCents: 900 }],
  }
  const month = panelFigures({ start: "2026-11-01", end: "2026-11-30", ...books })
  const day = panelFigures({ start: "2026-11-14", end: "2026-11-14", ...books })

  assertEquals(month.soldCents, 27200)
  assertEquals(month.receivedCents, 4500)
  assertEquals(month.receivableCents, 20200)
  assertEquals(month.spentCents, 11400)
  assertEquals(month.grossProfitCents, 19200)
  assertEquals(day.soldCents, 12200)
  assertEquals(day.receivedCents, -1500)
  assertEquals(day.receivableCents, 11200)
  assertEquals(day.spentCents, 7900)
  assertEquals(day.grossProfitCents, 9200)
})

Deno.test("a série diária cobre o mês e a soma dos dias iguala o cartão", () => {
  const books = {
    orders: [
      { status: "confirmed", confirmedOn: "2026-11-10", totalCents: 15000, paidCents: 6000, costCents: 6000 },
      { status: "ready", confirmedOn: "2026-11-14", totalCents: 8000, paidCents: 0, costCents: 3000 },
      { status: "canceled", confirmedOn: "2026-11-11", totalCents: 4000, paidCents: 0, costCents: 2000 },
      { status: "draft", confirmedOn: null, totalCents: 2000, paidCents: 0, costCents: 500 },
    ],
    payments: [
      { on: "2026-11-10", amountCents: 6000 },
      { on: "2026-11-12", amountCents: -1500 },
    ],
    filamentPurchases: [{ on: "2026-11-01", amountCents: 12000 }],
    supplyPurchases: [{ on: "2026-11-30", amountCents: 3500 }],
    looseExpenses: [{ on: "2026-11-13", amountCents: 20000 }],
  }
  const { start, end } = panelCalendarMonth("2026-11")
  const month = panelFigures({ start, end, ...books })
  const series = panelDailySeries(books, start, end)

  assertEquals(series.length, 30)
  assertEquals(series[0]?.on, "2026-11-01")
  assertEquals(series[29]?.on, "2026-11-30")
  assertEquals(series[8]?.soldCents, 0)
  assertEquals(series[9]?.soldCents, 15000)
  assertEquals(series[9]?.receivedCents, 6000)
  assertEquals(series[11]?.receivedCents, -1500)

  let sold = 0
  let received = 0
  let receivable = 0
  let spent = 0
  let grossProfit = 0
  for (const point of series) {
    sold += point.soldCents
    received += point.receivedCents
    receivable += point.receivableCents
    spent += point.spentCents
    grossProfit += point.grossProfitCents
  }
  assertEquals(sold, month.soldCents)
  assertEquals(received, month.receivedCents)
  assertEquals(receivable, month.receivableCents)
  assertEquals(spent, month.spentCents)
  assertEquals(grossProfit, month.grossProfitCents)
})

Deno.test("a margem bruta some sem venda e trunca a porcentagem", () => {
  assertEquals(panelGrossMarginPercent(0, 0), null)
  assertEquals(panelGrossMarginPercent(10000, 3333), 33)
  assertEquals(panelGrossMarginPercent(10000, -500), -5)
})

Deno.test("a variação some quando o mês anterior é zero", () => {
  assertEquals(panelFigureChangePercent(1000, 0), null)
  assertEquals(panelFigureChangePercent(0, 0), null)
  assertEquals(panelFigureChangePercent(15000, 10000), 50)
  assertEquals(panelFigureChangePercent(5000, 10000), -50)
})

Deno.test("o mês anterior do calendário volta um mês", () => {
  assertEquals(panelPreviousCalendarMonth("2026-11"), "2026-10")
  assertEquals(panelPreviousCalendarMonth("2026-01"), "2025-12")
})

Deno.test("1, 3 e 6 meses correm até o mês escolhido e a semana soma o cartão", () => {
  assertEquals(panelSpanWindow("2026-11", 1), {
    start: "2026-11-01",
    end: "2026-11-30",
    months: ["2026-11"],
  })
  assertEquals(panelSpanWindow("2026-11", 3), {
    start: "2026-09-01",
    end: "2026-11-30",
    months: ["2026-09", "2026-10", "2026-11"],
  })
  assertEquals(panelSpanWindow("2026-02", 6), {
    start: "2025-09-01",
    end: "2026-02-28",
    months: ["2025-09", "2025-10", "2025-11", "2025-12", "2026-01", "2026-02"],
  })
  assertEquals(panelSpanWindow("2028-02", 1).end, "2028-02-29")

  const books = {
    orders: [
      { status: "confirmed", confirmedOn: "2026-10-20", totalCents: 9000, paidCents: 3000, costCents: 4000 },
      { status: "confirmed", confirmedOn: "2026-11-10", totalCents: 15000, paidCents: 6000, costCents: 6000 },
      { status: "ready", confirmedOn: "2026-09-02", totalCents: 2000, paidCents: 2000, costCents: 500 },
    ],
    payments: [
      { on: "2026-10-20", amountCents: 4500 },
      { on: "2026-11-10", amountCents: 6000 },
    ],
    filamentPurchases: [{ on: "2026-10-31", amountCents: 9999 }],
    supplyPurchases: [{ on: "2026-11-30", amountCents: 3500 }],
    looseExpenses: [{ on: "2026-09-15", amountCents: 1000 }],
  }
  const window = panelSpanWindow("2026-11", 3)
  const span = panelFigures({ ...books, start: window.start, end: window.end })
  const series = panelWeeklySeries(books, window.start, window.end)
  const previous = panelSpanWindow(panelPreviousCalendarMonth(window.months[0] ?? "2026-11"), 3)
  const weekOfSale = series.find((point) => point.on === "2026-10-19")
  const opening = series[0]
  const closing = series[series.length - 1]

  assertEquals(series.length, 14)
  assertEquals(opening?.on, "2026-09-01")
  assertEquals(opening?.through, "2026-09-06")
  assertEquals(opening?.soldCents, 2000)
  assertEquals(weekOfSale?.on, "2026-10-19")
  assertEquals(weekOfSale?.through, "2026-10-25")
  assertEquals(weekOfSale?.soldCents, 9000)
  assertEquals(closing?.on, "2026-11-30")
  assertEquals(closing?.through, "2026-11-30")
  assertEquals(closing?.spentCents, 3500)
  assertEquals(
    series.reduce((sum, point) => sum + point.soldCents, 0),
    span.soldCents,
  )
  assertEquals(
    series.reduce((sum, point) => sum + point.spentCents, 0),
    span.spentCents,
  )
  assertEquals(previous, {
    start: "2026-06-01",
    end: "2026-08-31",
    months: ["2026-06", "2026-07", "2026-08"],
  })
})

Deno.test("a variação do mês corrente para no mesmo dia do mês anterior", () => {
  assertEquals(panelComparisonWindow("2026-12", 1, "2026-12-10"), {
    start: "2026-11-01",
    end: "2026-11-10",
  })
  assertEquals(panelComparisonWindow("2026-12", 3, "2026-12-04"), {
    start: "2026-07-01",
    end: "2026-09-04",
  })
  assertEquals(panelComparisonWindow("2026-11", 1, "2026-12-10"), {
    start: "2026-10-01",
    end: "2026-10-31",
  })
  assertEquals(panelComparisonWindow("2026-03", 1, "2026-03-31"), {
    start: "2026-02-01",
    end: "2026-02-28",
  })

  const books = {
    orders: [
      { status: "confirmed", confirmedOn: "2026-11-08", totalCents: 4000, paidCents: 4000, costCents: 1000 },
      { status: "confirmed", confirmedOn: "2026-11-15", totalCents: 9000, paidCents: 9000, costCents: 2000 },
      { status: "confirmed", confirmedOn: "2026-12-03", totalCents: 5000, paidCents: 1000, costCents: 1500 },
    ],
    payments: [] as { on: string; amountCents: number }[],
    filamentPurchases: [] as { on: string; amountCents: number }[],
    supplyPurchases: [] as { on: string; amountCents: number }[],
    looseExpenses: [] as { on: string; amountCents: number }[],
  }
  const compared = panelComparisonWindow("2026-12", 1, "2026-12-10")
  assertEquals(panelFigures({ ...books, start: compared.start, end: compared.end }).soldCents, 4000)
})

Deno.test("o gráfico do mês corrente termina hoje e o restante fica no passado", () => {
  assertEquals(panelVisibleEnd("2026-12-01", "2026-12-31", "2026-12-04"), "2026-12-04")
  assertEquals(panelVisibleEnd("2026-10-01", "2026-12-31", "2026-12-04"), "2026-12-04")
  assertEquals(panelVisibleEnd("2026-11-01", "2026-11-30", "2026-12-04"), "2026-11-30")

  const books = {
    orders: [
      { status: "confirmed", confirmedOn: "2026-12-02", totalCents: 3000, paidCents: 3000, costCents: 1000 },
      { status: "confirmed", confirmedOn: "2026-12-20", totalCents: 8000, paidCents: 8000, costCents: 2000 },
    ],
    payments: [] as { on: string; amountCents: number }[],
    filamentPurchases: [] as { on: string; amountCents: number }[],
    supplyPurchases: [] as { on: string; amountCents: number }[],
    looseExpenses: [] as { on: string; amountCents: number }[],
  }
  const end = panelVisibleEnd("2026-12-01", "2026-12-31", "2026-12-04")
  const series = panelDailySeries(books, "2026-12-01", end)
  assertEquals(series.length, 4)
  assertEquals(series[0]?.on, "2026-12-01")
  assertEquals(series[3]?.on, "2026-12-04")
  assertEquals(series[1]?.soldCents, 3000)
  assertEquals(panelFigures({ ...books, start: "2026-12-01", end }).soldCents, 3000)
})

Deno.test("o chip de pedido recente deriva pagamento e produção", () => {
  assertEquals(
    panelRecentOrderChip({
      status: "confirmed",
      totalCents: 10000,
      paidCents: 0,
      lines: [{ sentToQueue: true, canceled: false, productionStatus: "waiting", takenFromShelf: false }],
    }),
    { kind: "awaiting_payment", label: "Aguardando pagamento" },
  )
  assertEquals(
    panelRecentOrderChip({
      status: "confirmed",
      totalCents: 10000,
      paidCents: 4000,
      lines: [{ sentToQueue: true, canceled: false, productionStatus: "printing", takenFromShelf: false }],
    }),
    { kind: "awaiting_payment", label: "Aguardando pagamento" },
  )
  assertEquals(
    panelRecentOrderChip({
      status: "confirmed",
      totalCents: 10000,
      paidCents: 10000,
      lines: [{ sentToQueue: true, canceled: false, productionStatus: "printing", takenFromShelf: false }],
    }),
    { kind: "in_production", label: "Em produção" },
  )
  assertEquals(
    panelRecentOrderChip({
      status: "confirmed",
      totalCents: 5000,
      paidCents: 5000,
      lines: [{ sentToQueue: false, canceled: false, productionStatus: null, takenFromShelf: false }],
    }),
    { kind: "confirmed", label: "Confirmado" },
  )
})

Deno.test("hoje, 7 dias e o mês seguem o calendário de São Paulo", () => {
  const beforeMidnight = new Date("2026-11-01T02:30:00.000Z")
  assertEquals(shopCalendarDate(beforeMidnight), "2026-10-31")
  assertEquals(panelWindow("today", beforeMidnight), { start: "2026-10-31", end: "2026-10-31" })
  assertEquals(panelWindow("seven_days", beforeMidnight), { start: "2026-10-25", end: "2026-10-31" })
  assertEquals(panelWindow("month", beforeMidnight), { start: "2026-10-01", end: "2026-10-31" })

  const february = new Date("2026-03-01T02:30:00.000Z")
  assertEquals(shopCalendarDate(february), "2026-02-28")
  assertEquals(panelWindow("seven_days", february), { start: "2026-02-22", end: "2026-02-28" })
  assertEquals(panelWindow("month", february), { start: "2026-02-01", end: "2026-02-28" })

  const leapDay = new Date("2028-02-29T15:00:00.000Z")
  assertEquals(shopCalendarDate(leapDay), "2028-02-29")
  assertEquals(panelWindow("month", leapDay), { start: "2028-02-01", end: "2028-02-29" })
})

Deno.test("a entrega sugerida usa horas úteis, dias mínimos e pula o fim de semana", () => {
  const wednesday = "2026-12-02"
  assertEquals(
    suggestDeliveryDate({ today: wednesday, printMinutes: 0, minimumDays: 0, hoursPerDay: 8 }),
    { ok: true, date: "2026-12-02", printDays: 0 },
  )
  assertEquals(
    suggestDeliveryDate({ today: wednesday, printMinutes: 0, minimumDays: 1, hoursPerDay: 8 }),
    { ok: true, date: "2026-12-03", printDays: 0 },
  )
  assertEquals(
    suggestDeliveryDate({ today: wednesday, printMinutes: 240, minimumDays: 0, hoursPerDay: 8 }),
    { ok: true, date: "2026-12-02", printDays: 1 },
  )
  assertEquals(
    suggestDeliveryDate({ today: wednesday, printMinutes: 240, minimumDays: 1, hoursPerDay: 8 }),
    { ok: true, date: "2026-12-03", printDays: 1 },
  )
  assertEquals(
    suggestDeliveryDate({ today: wednesday, printMinutes: 600, minimumDays: 1, hoursPerDay: 8 }),
    { ok: true, date: "2026-12-04", printDays: 2 },
  )
  assertEquals(
    suggestDeliveryDate({ today: wednesday, printMinutes: 481, minimumDays: 0, hoursPerDay: 8 }),
    { ok: true, date: "2026-12-03", printDays: 2 },
  )
  assertEquals(
    suggestDeliveryDate({ today: "2026-12-05", printMinutes: 0, minimumDays: 1, hoursPerDay: 8 }),
    { ok: true, date: "2026-12-07", printDays: 0 },
  )
  assertEquals(
    suggestDeliveryDate({ today: "2026-12-05", printMinutes: 60, minimumDays: 0, hoursPerDay: 8 }),
    { ok: true, date: "2026-12-07", printDays: 1 },
  )
  assertEquals(
    suggestDeliveryDate({ today: "2026-12-04", printMinutes: 480, minimumDays: 1, hoursPerDay: 8 }),
    { ok: true, date: "2026-12-07", printDays: 1 },
  )
  assertEquals(
    suggestDeliveryDate({ today: wednesday, printMinutes: 10, minimumDays: 0, hoursPerDay: 0 }),
    { ok: false, message: "Informe as horas úteis por dia. De 1 a 24." },
  )
})

Deno.test("o prazo soma o que falta imprimir e o pedido atual, uma vez", () => {
  const lines = [
    { orderId: 1, canceled: false, takenFromShelf: false, productionStatus: "waiting" as const, printMinutes: 480 },
    { orderId: 1, canceled: false, takenFromShelf: false, productionStatus: "printing" as const, printMinutes: 60 },
    { orderId: 4, canceled: false, takenFromShelf: false, productionStatus: null, printMinutes: 15 },
    { orderId: 2, canceled: false, takenFromShelf: false, productionStatus: "handling" as const, printMinutes: 900 },
    { orderId: 2, canceled: false, takenFromShelf: true, productionStatus: null, printMinutes: 30 },
    { orderId: 3, canceled: true, takenFromShelf: false, productionStatus: "waiting" as const, printMinutes: 100 },
    { orderId: null, canceled: false, takenFromShelf: false, productionStatus: "waiting" as const, printMinutes: 120 },
    { orderId: null, canceled: false, takenFromShelf: false, productionStatus: "ready" as const, printMinutes: 50 },
  ]
  assertEquals(workloadPrintMinutes({ lines, exceptOrderId: null, orderMinutes: 240 }), 915)
  assertEquals(workloadPrintMinutes({ lines, exceptOrderId: 1, orderMinutes: 90 }), 225)
})

Deno.test("a entrega sugerida respeita os dias úteis configurados", () => {
  assertEquals(
    suggestDeliveryDate({
      today: "2026-12-05",
      printMinutes: 60,
      minimumDays: 0,
      hoursPerDay: 8,
      businessDays: [1, 2, 3, 4, 5, 6],
    }),
    { ok: true, date: "2026-12-05", printDays: 1 },
  )
  assertEquals(
    suggestDeliveryDate({
      today: "2026-12-02",
      printMinutes: 0,
      minimumDays: 1,
      hoursPerDay: 8,
      businessDays: [6, 7],
    }),
    { ok: true, date: "2026-12-05", printDays: 0 },
  )
  assertEquals(
    suggestDeliveryDate({
      today: "2026-12-04",
      printMinutes: 480,
      minimumDays: 1,
      hoursPerDay: 8,
      businessDays: [1],
    }),
    { ok: true, date: "2026-12-14", printDays: 1 },
  )
  assertEquals(
    suggestDeliveryDate({
      today: "2026-12-02",
      printMinutes: 0,
      minimumDays: 0,
      hoursPerDay: 8,
      businessDays: [],
    }),
    { ok: false, message: "Marque os dias úteis. Pelo menos um, de segunda a domingo." },
  )
})

Deno.test("aniversário entra nos próximos 7 dias, inclusive a virada do ano", () => {
  const people = [
    { name: "Cliente do suporte", day: 28, month: 12 },
    { name: "Cliente do gancho", day: 3, month: 1 },
    { name: "Cliente da base", day: 4, month: 1 },
    { name: "Cliente da mesa", day: 27, month: 12 },
  ]
  assertEquals(
    upcomingBirthdays(people, "2026-12-28").map((person) => person.name),
    ["Cliente do suporte", "Cliente do gancho"],
  )
})

Deno.test("prateleira abaixo do mínimo aparece e a no mínimo não", () => {
  assertEquals(
    shelvesBelowMinimum([
      { name: "Suporte de câmera", quantity: 1, minimum: 4 },
      { name: "Gancho", quantity: 4, minimum: 4 },
      { name: "Clip", quantity: 2, minimum: null },
    ]),
    [{ name: "Suporte de câmera", quantity: 1, minimum: 4 }],
  )
})

const estoqueParado = {
  shelves: [{ productId: "suporte", quantity: 3 }],
  filament: [{ type: "PLA", color: "branco", grams: 958 }],
  packaging: [{ id: "saco", quantity: 4 }],
}

const linhaDoPedido = {
  id: "linha-1",
  productId: "suporte",
  quantity: 2,
  unitPriceCents: 4_500,
  takenFromShelf: false,
  productionStatus: "ready" as const,
  canceled: false,
  availability: "for_sale" as const,
}

Deno.test("entregue não altera prateleira, filamento nem embalagem", () => {
  const result = deliverOrder({
    order: {
      status: "confirmed",
      totalCents: 9_000,
      lines: [linhaDoPedido],
      payments: [{ method: "pix", amountCents: 9_000 }],
    },
    stock: estoqueParado,
    deliveredOn: "2026-11-14T18:00:00.000Z",
  })

  assertEquals(result.ok, true)
  if (!result.ok) return
  assertEquals(result.order.status, "delivered")
  assertEquals(result.order.lines, [linhaDoPedido])
  assertEquals(result.order.totalCents, 9_000)
  assertEquals(result.order.payments, [{ method: "pix", amountCents: 9_000 }])
  assertEquals(result.stock.shelves, [{ productId: "suporte", quantity: 3 }])
  assertEquals(result.stock.filament, [{ type: "PLA", color: "branco", grams: 958 }])
  assertEquals(result.stock.packaging, [{ id: "saco", quantity: 4 }])
  assertEquals(estoqueParado.shelves[0].quantity, 3)
  assertEquals(estoqueParado.filament[0].grams, 958)
  assertEquals(estoqueParado.packaging[0].quantity, 4)
})

Deno.test("depois de entregue, preço, linhas e cancelamento não mudam", () => {
  const delivered = deliverOrder({
    order: {
      status: "ready",
      totalCents: 9_000,
      lines: [{ ...linhaDoPedido, takenFromShelf: true, productionStatus: null }],
      payments: [{ method: "pix", amountCents: 4_000 }],
    },
    stock: estoqueParado,
    deliveredOn: "2026-11-14T18:00:00.000Z",
  })
  if (!delivered.ok) throw new Error("entrega")
  assertEquals(delivered.order.status, "delivered")
  assertEquals(delivered.stock.shelves, [{ productId: "suporte", quantity: 3 }])
  assertEquals(delivered.stock.filament, [{ type: "PLA", color: "branco", grams: 958 }])
  assertEquals(delivered.stock.packaging, [{ id: "saco", quantity: 4 }])

  assertEquals(
    draftOrder({
      customerId: "cliente-1",
      lines: [{ ...suporte, unitPriceCents: 1_000 }],
      reaisCents: 0,
      basisPoints: null,
      existing: [],
      status: "delivered",
      payments: delivered.order.payments,
    }),
    { ok: false, message: "Esse pedido já foi entregue." },
  )

  const canceled = cancelOrderLine({
    order: delivered.order,
    lineId: "linha-1",
    stock: delivered.stock,
  })
  assertEquals(canceled.ok, false)
  if (canceled.ok) return
  assertEquals(canceled.message, "Esse pedido já foi entregue.")
  assertEquals(delivered.order.lines[0].unitPriceCents, 4_500)
  assertEquals(delivered.order.lines[0].quantity, 2)
  assertEquals(delivered.order.totalCents, 9_000)
  assertEquals(delivered.order.payments, [{ method: "pix", amountCents: 4_000 }])
})

Deno.test("cancelar uma linha atendida pelo estoque devolve a quantidade", () => {
  const result = cancelOrderLine({
    order: {
      status: "ready",
      totalCents: 9_000,
      lines: [{ ...linhaDoPedido, takenFromShelf: true, productionStatus: null }],
      payments: [{ method: "cash", amountCents: 1_000 }],
    },
    lineId: "linha-1",
    stock: {
      shelves: [{ productId: "suporte", quantity: 3 }],
      filament: [{ type: "PLA", color: "branco", grams: 958 }],
      packaging: [{ id: "saco", quantity: 4 }],
    },
  })

  assertEquals(result.ok, true)
  if (!result.ok) return
  assertEquals(result.stock.shelves, [{ productId: "suporte", quantity: 5 }])
  assertEquals(result.order.lines[0].canceled, true)
  assertEquals(result.order.lines[0].takenFromShelf, true)
  assertEquals(result.order.lines[0].quantity, 2)
  assertEquals(result.order.lines[0].unitPriceCents, 4_500)
  assertEquals(result.order.status, "canceled")
  assertEquals(result.order.payments, [{ method: "cash", amountCents: 1_000 }])
  assertEquals(result.stock.filament, [{ type: "PLA", color: "branco", grams: 958 }])
  assertEquals(result.stock.packaging, [{ id: "saco", quantity: 4 }])
})

Deno.test("cancelar uma linha pronta para o cliente manda a quantidade para a prateleira", () => {
  const result = cancelOrderLine({
    order: {
      status: "confirmed",
      totalCents: 9_000,
      lines: [linhaDoPedido],
      payments: [],
    },
    lineId: "linha-1",
    stock: {
      shelves: [{ productId: "suporte", quantity: 1 }],
      filament: [{ type: "PLA", color: "branco", grams: 958 }],
      packaging: [{ id: "saco", quantity: 4 }],
    },
  })

  assertEquals(result.ok, true)
  if (!result.ok) return
  assertEquals(result.stock.shelves, [{ productId: "suporte", quantity: 3 }])
  assertEquals(result.order.lines[0].canceled, true)
  assertEquals(result.order.lines[0].takenFromShelf, false)
  assertEquals(result.order.lines[0].productionStatus, "ready")
  assertEquals(result.order.lines[0].quantity, 2)
  assertEquals(result.stock.filament, [{ type: "PLA", color: "branco", grams: 958 }])
  assertEquals(result.stock.packaging, [{ id: "saco", quantity: 4 }])
})

Deno.test("cancelar linha pronta sob encomenda não devolve peça à prateleira", () => {
  const result = cancelOrderLine({
    order: {
      status: "confirmed",
      totalCents: 4_500,
      lines: [{
        ...linhaDoPedido,
        quantity: 1,
        unitPriceCents: 4_500,
        availability: "made_to_order",
        productionStatus: "ready",
        takenFromShelf: false,
      }],
      payments: [{ method: "pix", amountCents: 2_000 }],
    },
    lineId: "linha-1",
    stock: {
      shelves: [{ productId: "suporte", quantity: 3 }],
      filament: [{ type: "PLA", color: "branco", grams: 958 }],
      packaging: [{ id: "saco", quantity: 4 }],
    },
  })

  assertEquals(result.ok, true)
  if (!result.ok) return
  assertEquals(result.order.lines[0].canceled, true)
  assertEquals(result.order.lines[0].quantity, 1)
  assertEquals(result.order.lines[0].unitPriceCents, 4_500)
  assertEquals(result.order.status, "canceled")
  assertEquals(result.order.payments, [{ method: "pix", amountCents: 2_000 }])
  assertEquals(result.stock.shelves, [{ productId: "suporte", quantity: 3 }])
  assertEquals(result.stock.filament, [{ type: "PLA", color: "branco", grams: 958 }])
  assertEquals(result.stock.packaging, [{ id: "saco", quantity: 4 }])
})

Deno.test("aluguel, luz, internet, manutenção e marketing entram no gasto do período", () => {
  const rent = recordLooseExpense({ amountCents: 150_000, occurredOn: "2026-11-03", category: "rent" })
  const power = recordLooseExpense({ amountCents: 18_750, occurredOn: "2026-11-04", category: "electricity" })
  const net = recordLooseExpense({ amountCents: 9_990, occurredOn: "2026-11-05", category: "internet" })
  const upkeep = recordLooseExpense({ amountCents: 6_400, occurredOn: "2026-11-06", category: "maintenance" })
  const ads = recordLooseExpense({ amountCents: 2_500, occurredOn: "2026-11-07", category: "marketing" })
  assertEquals(rent.ok, true)
  assertEquals(power.ok, true)
  assertEquals(net.ok, true)
  assertEquals(upkeep.ok, true)
  assertEquals(ads.ok, true)
  if (!rent.ok || !power.ok || !net.ok || !upkeep.ok || !ads.ok) return
  assertEquals(rent.amountCents, 150_000)
  assertEquals(power.amountCents, 18_750)
  assertEquals(net.amountCents, 9_990)
  assertEquals(upkeep.amountCents, 6_400)
  assertEquals(ads.amountCents, 2_500)
  assertEquals(
    recordLooseExpense({ amountCents: 8_000, occurredOn: "2026-11-02", category: "filament" }).ok,
    false,
  )
  assertEquals(
    recordLooseExpense({ amountCents: 2_500, occurredOn: "2026-11-02", category: "supply" }).ok,
    false,
  )

  const buckets = periodExpenseBuckets([
    { category: "filament", on: "2026-11-02", amountCents: 8_000 },
    { category: "supply", on: "2026-11-02", amountCents: 2_500 },
    { category: "rent", on: "2026-11-03", amountCents: 150_000 },
    { category: "electricity", on: "2026-11-04", amountCents: 18_750 },
    { category: "internet", on: "2026-11-05", amountCents: 9_990 },
    { category: "maintenance", on: "2026-11-06", amountCents: 6_400 },
    { category: "marketing", on: "2026-11-07", amountCents: 2_500 },
    { category: "rent", on: "2026-10-01", amountCents: 99_999 },
  ])
  const figures = panelFigures({
    start: "2026-11-01",
    end: "2026-11-30",
    orders: [],
    payments: [],
    filamentPurchases: buckets.filamentPurchases,
    supplyPurchases: buckets.supplyPurchases,
    looseExpenses: buckets.looseExpenses,
  })

  assertEquals(buckets.looseExpenses.map((item) => item.amountCents), [150_000, 18_750, 9_990, 6_400, 2_500, 99_999])
  assertEquals(figures.soldCents, 0)
  assertEquals(figures.spentCents, 198_140)
  assertEquals(figures.grossProfitCents, 0)
})

Deno.test("filamento já consumido ou perdido no cancelamento continua baixado", () => {
  const result = cancelOrderLine({
    order: {
      status: "confirmed",
      totalCents: 4_500,
      lines: [{
        ...linhaDoPedido,
        quantity: 1,
        unitPriceCents: 4_500,
        productionStatus: "waiting",
        takenFromShelf: false,
      }],
      payments: [{ method: "pix", amountCents: 4_500 }],
    },
    lineId: "linha-1",
    stock: {
      shelves: [{ productId: "suporte", quantity: 3 }],
      filament: [{ type: "PLA", color: "branco", grams: 943 }],
      packaging: [{ id: "saco", quantity: 4 }],
    },
  })

  assertEquals(result.ok, true)
  if (!result.ok) return
  // 1.000 g, menos 42 g da peça e 15 g da tentativa perdida.
  assertEquals(result.stock.filament, [{ type: "PLA", color: "branco", grams: 943 }])
  assertEquals(result.stock.shelves, [{ productId: "suporte", quantity: 3 }])
  assertEquals(result.stock.packaging, [{ id: "saco", quantity: 4 }])
  assertEquals(result.order.payments, [{ method: "pix", amountCents: 4_500 }])
})

Deno.test("depois da entrega, pagamento negativo e ajuste com motivo registram a devolução", () => {
  const draft = draftOrder({
    customerId: "cliente-1",
    lines: [{ ...suporte, quantity: 2, unitPriceCents: 4_500 }],
    reaisCents: 0,
    basisPoints: null,
    existing: [],
  })
  if (!draft.ok) throw new Error(draft.message)
  const confirmed = confirmOrder(draft.order, "2026-11-14T15:00:00.000Z")
  if (!confirmed.ok) throw new Error(confirmed.message)
  const paid = recordPayment(confirmed.order, { method: "pix", amountCents: 9_000 })
  if (!paid.ok) throw new Error(paid.message)

  const delivered = deliverOrder({
    order: {
      status: "confirmed",
      totalCents: 9_000,
      lines: [linhaDoPedido],
      payments: paid.order.payments,
    },
    stock: {
      shelves: [{ productId: "suporte", quantity: 3 }],
      filament: [{ type: "PLA", color: "branco", grams: 958 }],
      packaging: [{ id: "saco", quantity: 4 }],
    },
    deliveredOn: "2026-11-14T18:00:00.000Z",
  })
  if (!delivered.ok) throw new Error("entrega")
  assertEquals(delivered.stock.shelves, [{ productId: "suporte", quantity: 3 }])
  assertEquals(delivered.stock.filament, [{ type: "PLA", color: "branco", grams: 958 }])
  assertEquals(delivered.stock.packaging, [{ id: "saco", quantity: 4 }])

  const refund = recordPayment(
    { ...paid.order, status: "delivered" },
    { method: "pix", amountCents: -2_500 },
  )
  assertEquals(refund.ok, true)
  if (!refund.ok) return
  assertEquals(refund.order.payments, [
    { method: "pix", amountCents: 9_000 },
    { method: "pix", amountCents: -2_500 },
  ])
  assertEquals(receivedCents(refund.order.payments), 6_500)
  assertEquals(orderBalanceCents(refund.order), 2_500)

  const shelf = adjustShelf(
    { productId: "suporte", availability: "for_sale", quantity: 3 },
    { delta: 2, reason: "Peça devolvida pelo cliente" },
  )
  assertEquals(shelf, { ok: true, quantity: 5 })
  assertEquals(
    lastSale([
      { id: "confirmado", status: "confirmed", confirmedOn: "2026-11-10T09:00:00.000Z" },
      { id: "entregue", status: "delivered", confirmedOn: "2026-11-14T18:00:00.000Z" },
      { id: "cancelado", status: "canceled", confirmedOn: "2026-11-15T09:00:00.000Z" },
    ]),
    { id: "entregue", confirmedOn: "2026-11-14T18:00:00.000Z" },
  )
})

Deno.test("contas já conectadas em outro profile da Zernio passam a valer na loja", () => {
  assertEquals(
    reuseConnections(
      [
        { id: "ig", profileId: "loja", platform: "instagram", username: "loja", displayName: "Loja" },
        { id: "tk", profileId: "loja", platform: "tiktok", username: "loja", displayName: "" },
        { id: "ads", profileId: "loja", platform: "metaads", username: "", displayName: "Meta" },
        { id: "wa", profileId: "loja", platform: "whatsapp", username: "loja", displayName: "Zap" },
      ],
      "vazio",
    ),
    {
      profileId: "loja",
      connections: [
        { kind: "instagram", accountId: "ig", displayName: "Loja" },
        { kind: "tiktok", accountId: "tk", displayName: "loja" },
        { kind: "metaads", accountId: "ads", displayName: "Meta" },
      ],
    },
  )

  assertEquals(
    reuseConnections(
      [
        { id: "ig-a", profileId: "a", platform: "instagram", username: "a", displayName: "A" },
        { id: "ig-b", profileId: "b", platform: "instagram", username: "b", displayName: "B" },
      ],
      null,
    ),
    null,
  )

  assertEquals(
    reuseConnections(
      [
        { id: "ig-1", profileId: "loja", platform: "instagram", username: "um", displayName: "Um" },
        { id: "ig-2", profileId: "loja", platform: "instagram", username: "dois", displayName: "Dois" },
        { id: "tk", profileId: "loja", platform: "tiktok", username: "loja", displayName: "Loja" },
      ],
      "loja",
    ),
    {
      profileId: "loja",
      connections: [{ kind: "tiktok", accountId: "tk", displayName: "Loja" }],
    },
  )
})

Deno.test("o pedido entra numa etapa do fluxo", () => {
  const line = {
    canceled: false,
    takenFromShelf: false,
    productionStatus: null as "waiting" | "printing" | "handling" | "ready" | null,
  }
  assertEquals(orderFlowColumn({ status: "draft", lines: [line] }), null)
  assertEquals(orderFlowColumn({ status: "canceled", lines: [line] }), null)
  assertEquals(orderFlowColumn({ status: "delivered", lines: [line] }), "delivered")
  assertEquals(orderFlowColumn({ status: "ready", lines: [line] }), "ready")
  assertEquals(orderFlowColumn({ status: "confirmed", lines: [] }), "waiting_print")
  assertEquals(orderFlowColumn({ status: "confirmed", lines: [line] }), "waiting_print")
  assertEquals(
    orderFlowColumn({ status: "confirmed", lines: [{ ...line, productionStatus: "waiting" }] }),
    "waiting_print",
  )
  assertEquals(
    orderFlowColumn({
      status: "confirmed",
      lines: [
        { ...line, productionStatus: "printing" },
        { ...line, productionStatus: "waiting" },
      ],
    }),
    "waiting_print",
  )
  assertEquals(
    orderFlowColumn({ status: "confirmed", lines: [{ ...line, productionStatus: "printing" }] }),
    "printing",
  )
  assertEquals(
    orderFlowColumn({ status: "confirmed", lines: [{ ...line, productionStatus: "handling" }] }),
    "handling",
  )
  assertEquals(
    orderFlowColumn({
      status: "confirmed",
      lines: [
        { ...line, productionStatus: "printing" },
        { ...line, productionStatus: "handling" },
      ],
    }),
    "printing",
  )
  assertEquals(
    orderFlowColumn({ status: "confirmed", lines: [{ ...line, productionStatus: "ready" }] }),
    "ready",
  )
  assertEquals(
    orderFlowColumn({ status: "confirmed", lines: [{ ...line, takenFromShelf: true }] }),
    "ready",
  )
})

Deno.test("a data prevista de entrega é um dia do calendário ou fica em branco", () => {
  assertEquals(promisedDeliveryDate(""), { ok: true, date: null })
  assertEquals(promisedDeliveryDate("  "), { ok: true, date: null })
  assertEquals(promisedDeliveryDate("2026-11-20"), { ok: true, date: "2026-11-20" })
  assertEquals(promisedDeliveryDate("2026-02-31"), { ok: false, message: "Informe a data prevista de entrega." })
  assertEquals(promisedDeliveryDate("20/11/2026"), { ok: false, message: "Informe a data prevista de entrega." })
})

Deno.test("o webhook de teste e o evento que não é métrica não sincronizam", () => {
  assertEquals(webhookSync("analytics.synced", true), null)
  assertEquals(webhookSync("analytics.synced", false), "posts")
  assertEquals(webhookSync("account.ads.sync_recovered", false), "ads")
  assertEquals(webhookSync("campaign.status_changed", false), null)
})

Deno.test("composição de gastos separa produção de estrutura e ordena por maior valor", () => {
  const breakdown = panelExpenseBreakdown(
    [
      { category: "filament", on: "2026-12-02", amountCents: 12000 },
      { category: "supply", on: "2026-12-03", amountCents: 3000 },
      { category: "rent", on: "2026-12-05", amountCents: 15000 },
      { category: "marketing", on: "2026-11-28", amountCents: 99999 },
    ],
    "2026-12-01",
    "2026-12-31",
  )

  assertEquals(breakdown.totalCents, 30000)
  assertEquals(breakdown.productionCents, 15000)
  assertEquals(breakdown.structureCents, 15000)
  assertEquals(breakdown.categories, [
    { category: "rent", group: "structure", amountCents: 15000, sharePercent: 50 },
    { category: "filament", group: "production", amountCents: 12000, sharePercent: 40 },
    { category: "supply", group: "production", amountCents: 3000, sharePercent: 10 },
  ])
})

Deno.test("mix de recebimentos soma entradas por meio e isola devoluções", () => {
  const mix = panelPaymentMix(
    [
      { on: "2026-12-01", method: "pix", amountCents: 15000 },
      { on: "2026-12-02", method: "card", amountCents: 5000 },
      { on: "2026-12-03", method: "pix", amountCents: -2000 },
      { on: "2026-11-30", method: "cash", amountCents: 8000 },
    ],
    "2026-12-01",
    "2026-12-31",
  )

  assertEquals(mix.grossInflowCents, 20000)
  assertEquals(mix.refundCents, 2000)
  assertEquals(mix.netReceivedCents, 18000)
  assertEquals(mix.byMethod, [
    { method: "pix", grossCents: 15000, netCents: 13000, sharePercent: 75 },
    { method: "card", grossCents: 5000, netCents: 5000, sharePercent: 25 },
    { method: "cash", grossCents: 0, netCents: 0, sharePercent: 0 },
  ])
})

Deno.test("rentabilidade por produto rateia desconto e calcula retorno por hora de máquina", () => {
  const summary = panelProductProfitability(
    [
      {
        status: "confirmed",
        confirmedOn: "2026-12-05",
        discountCents: 1000,
        lines: [
          {
            productId: 1,
            productName: "Suporte de câmera",
            quantity: 2,
            unitPriceCents: 3000,
            unitCostCents: 1000,
            unitPrintMinutes: 60,
            canceled: false,
          },
          {
            productId: 2,
            productName: "Vaso geométrico",
            quantity: 1,
            unitPriceCents: 4000,
            unitCostCents: 1500,
            unitPrintMinutes: 180,
            canceled: false,
          },
        ],
      },
      {
        status: "canceled",
        confirmedOn: "2026-12-06",
        discountCents: 0,
        lines: [
          {
            productId: 1,
            productName: "Suporte de câmera",
            quantity: 5,
            unitPriceCents: 3000,
            unitCostCents: 1000,
            unitPrintMinutes: 60,
            canceled: false,
          },
        ],
      },
    ],
    "2026-12-01",
    "2026-12-31",
  )

  assertEquals(summary.orderCount, 1)
  assertEquals(summary.averageTicketCents, 9000)
  assertEquals(summary.totalDiscountCents, 1000)
  assertEquals(summary.discountRatePercent, 10)
  assertEquals(summary.totalPrintMinutes, 300)
  // Suporte: 6000 bruto -> 5400 líquido, custo 2000 -> lucro 3400 em 120 min = 1700/h
  // Vaso: 4000 bruto -> 3600 líquido, custo 1500 -> lucro 2100 em 180 min = 700/h
  assertEquals(summary.products.length, 2)
  assertEquals(summary.products[0], {
    productId: 1,
    productName: "Suporte de câmera",
    units: 2,
    revenueCents: 5400,
    costCents: 2000,
    grossProfitCents: 3400,
    marginPercent: 62,
    printMinutes: 120,
    profitPerHourCents: 1700,
  })
  assertEquals(summary.products[1], {
    productId: 2,
    productName: "Vaso geométrico",
    units: 1,
    revenueCents: 3600,
    costCents: 1500,
    grossProfitCents: 2100,
    marginPercent: 58,
    printMinutes: 180,
    profitPerHourCents: 700,
  })
  assertEquals(summary.overallProfitPerHourCents, 1100)
})

Deno.test("resumo de orçamentos mede pipeline aguardando e conversão no período", () => {
  const quotes = panelQuoteSummary(
    [
      { status: "waiting", totalCents: 8500, decidedOn: null },
      { status: "waiting", totalCents: 4500, decidedOn: null },
      { status: "accepted", totalCents: 10000, decidedOn: "2026-12-10" },
      { status: "accepted", totalCents: 6000, decidedOn: "2026-12-12" },
      { status: "rejected", totalCents: 3000, decidedOn: "2026-12-14" },
      { status: "rejected", totalCents: 9000, decidedOn: "2026-11-05" },
    ],
    "2026-12-01",
    "2026-12-31",
  )

  assertEquals(quotes, {
    waitingCount: 2,
    waitingCents: 13000,
    acceptedInPeriodCount: 2,
    rejectedInPeriodCount: 1,
    conversionPercent: 67,
  })
})

Deno.test("série acumulada soma vendido, recebido, gastos, custo e saldo de caixa", () => {
  const cumulative = panelCumulativeSeries([
    { on: "2026-12-01", soldCents: 5000, receivedCents: 3000, receivableCents: 2000, spentCents: 1000, grossProfitCents: 3000 },
    { on: "2026-12-02", soldCents: 4000, receivedCents: 4000, receivableCents: 0, spentCents: 2500, grossProfitCents: 2200 },
  ])

  assertEquals(cumulative, [
    {
      on: "2026-12-01",
      through: undefined,
      soldCents: 5000,
      receivedCents: 3000,
      spentCents: 1000,
      costCents: 2000,
      grossProfitCents: 3000,
      netCashCents: 2000,
    },
    {
      on: "2026-12-02",
      through: undefined,
      soldCents: 9000,
      receivedCents: 7000,
      spentCents: 3500,
      costCents: 3800,
      grossProfitCents: 5200,
      netCashCents: 3500,
    },
  ])
})
