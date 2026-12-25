import { assertEquals } from "jsr:@std/assert@1"

import {
  completeProduction,
  finishHandling,
  completeReplenishment,
  confirmOrder,
  draftOrder,
  enqueueProduction,
  enqueueReplenishment,
  failProduction,
  failReplenishment,
  startReplenishment,
  orderReady,
  startProduction,
  suggestFilamentGrams,
  suggestPackaging,
  type ProductionLine,
} from "./domain.ts"

function linha(patch: Partial<ProductionLine> & Pick<ProductionLine, "id" | "orderId">): ProductionLine {
  return {
    quantity: 1,
    unitPriceCents: 4200,
    status: null,
    takenFromShelf: false,
    printerId: null,
    attempts: [],
    stockPosted: false,
    orderConfirmed: true,
    ...patch,
  }
}

Deno.test("confirmar o pedido não coloca a linha na fila", () => {
  const draft = draftOrder({
    customerId: "cliente-1",
    lines: [
      { id: null, productId: "suporte", quantity: 2, unitPriceCents: 4200, staleCost: false },
    ],
    reaisCents: 0,
    basisPoints: null,
    existing: [],
  })
  if (!draft.ok) throw new Error(draft.message)

  const confirmed = confirmOrder(draft.order, "2026-11-14T15:00:00.000Z")
  if (!confirmed.ok) throw new Error(confirmed.message)

  assertEquals(confirmed.order.status, "confirmed")
  assertEquals(confirmed.order.queue, [])
  assertEquals(confirmed.order.lines.map((line) => line.sentToQueue), [false])
  assertEquals(confirmed.order.lines[0].quantity, 2)
})

Deno.test("linhas de pedidos diferentes entram juntas, cada uma com um estado só", () => {
  const sent = enqueueProduction([
    linha({ id: "linha-1", orderId: "pedido-8", quantity: 3, unitPriceCents: 4200 }),
    linha({ id: "linha-9", orderId: "pedido-12", quantity: 1, unitPriceCents: 1800 }),
  ])
  if (!sent.ok) throw new Error(sent.message)

  assertEquals(sent.lines.map((line) => ({
    id: line.id,
    orderId: line.orderId,
    quantity: line.quantity,
    unitPriceCents: line.unitPriceCents,
    status: line.status,
  })), [
    { id: "linha-1", orderId: "pedido-8", quantity: 3, unitPriceCents: 4200, status: "waiting" },
    { id: "linha-9", orderId: "pedido-12", quantity: 1, unitPriceCents: 1800, status: "waiting" },
  ])
  assertEquals(sent.lines[0].attempts, [])
})

Deno.test("começar registra a impressora e não muda o preço cobrado", () => {
  const sent = enqueueProduction([
    linha({ id: "linha-1", orderId: "pedido-8", quantity: 3, unitPriceCents: 4200 }),
  ])
  if (!sent.ok) throw new Error(sent.message)

  const started = startProduction(sent.lines[0], "impressora-4")
  if (!started.ok) throw new Error(started.message)

  assertEquals(started.line.status, "printing")
  assertEquals(started.line.printerId, "impressora-4")
  assertEquals(started.line.unitPriceCents, 4200)
  assertEquals(started.line.quantity, 3)
  assertEquals("printMinutes" in started.line, false)
})

Deno.test("concluir baixa os gramas ajustados e a embalagem uma vez só", () => {
  assertEquals(
    suggestFilamentGrams([{ type: "PLA", color: "branco", grams: 42 }], 2),
    [{ type: "PLA", color: "branco", grams: 84 }],
  )
  assertEquals(suggestPackaging([{ skuId: "saco", quantity: 1 }], 2), [{ skuId: "saco", quantity: 2 }])

  const sent = enqueueProduction([
    linha({ id: "linha-1", orderId: "pedido-8", quantity: 2, unitPriceCents: 4200 }),
  ])
  if (!sent.ok) throw new Error(sent.message)
  const started = startProduction(sent.lines[0], "impressora-4")
  if (!started.ok) throw new Error(started.message)

  const stock = [{ type: "PLA", color: "branco", grams: 200 }]
  const skus = [{ id: "saco", quantity: 10 }]
  const done = completeProduction({
    line: started.line,
    grams: [{ type: "PLA", color: "branco", grams: 80 }],
    packaging: [{ skuId: "saco", quantity: 2 }],
    stock,
    skus,
  })
  if (!done.ok) throw new Error(done.message)

  assertEquals(done.deducted, true)
  assertEquals(done.line.status, "handling")
  assertEquals(done.line.unitPriceCents, 4200)
  assertEquals(done.line.quantity, 2)
  assertEquals(done.stock, [{ type: "PLA", color: "branco", grams: 120 }])
  assertEquals(done.skus, [{ id: "saco", quantity: 8 }])
  assertEquals(done.warnings, [])

  const again = completeProduction({
    line: done.line,
    grams: [{ type: "PLA", color: "branco", grams: 80 }],
    packaging: [{ skuId: "saco", quantity: 2 }],
    stock: done.stock,
    skus: done.skus,
  })
  if (!again.ok) throw new Error(again.message)
  assertEquals(again.deducted, false)
  assertEquals(again.stock, [{ type: "PLA", color: "branco", grams: 120 }])
  assertEquals(again.skus, [{ id: "saco", quantity: 8 }])
  assertEquals(again.line.status, "handling")

  const finished = finishHandling(done.line)
  if (!finished.ok) throw new Error(finished.message)
  assertEquals(finished.line.status, "ready")
  assertEquals(finishHandling(finished.line).ok, true)
})

Deno.test("falhar baixa só o filamento, guarda a tentativa e volta para aguardando", () => {
  const sent = enqueueProduction([
    linha({ id: "linha-1", orderId: "pedido-8", quantity: 2, unitPriceCents: 4200 }),
  ])
  if (!sent.ok) throw new Error(sent.message)
  const started = startProduction(sent.lines[0], "impressora-4")
  if (!started.ok) throw new Error(started.message)

  const failed = failProduction({
    line: started.line,
    grams: [{ type: "PLA", color: "branco", grams: 84 }],
    stock: [{ type: "PLA", color: "branco", grams: 200 }],
    skus: [{ id: "saco", quantity: 10 }],
  })
  if (!failed.ok) throw new Error(failed.message)

  assertEquals(failed.deducted, true)
  assertEquals(failed.line.status, "waiting")
  assertEquals(failed.line.printerId, null)
  assertEquals(failed.line.unitPriceCents, 4200)
  assertEquals(failed.line.stockPosted, false)
  assertEquals(failed.stock, [{ type: "PLA", color: "branco", grams: 116 }])
  assertEquals(failed.skus, [{ id: "saco", quantity: 10 }])
  assertEquals(failed.line.attempts, [
    { printerId: "impressora-4", grams: [{ type: "PLA", color: "branco", grams: 84 }] },
  ])

  const again = failProduction({
    line: failed.line,
    grams: [{ type: "PLA", color: "branco", grams: 84 }],
    stock: failed.stock,
    skus: failed.skus,
  })
  if (!again.ok) throw new Error(again.message)
  assertEquals(again.deducted, false)
  assertEquals(again.stock, [{ type: "PLA", color: "branco", grams: 116 }])
  assertEquals(again.skus, [{ id: "saco", quantity: 10 }])
  assertEquals(again.line.attempts.length, 1)
  assertEquals(again.line.status, "waiting")
})

Deno.test("uma nova tentativa depois da falha baixa o filamento de novo", () => {
  const sent = enqueueProduction([
    linha({ id: "linha-1", orderId: "pedido-8", quantity: 2, unitPriceCents: 4200 }),
  ])
  if (!sent.ok) throw new Error(sent.message)
  const started = startProduction(sent.lines[0], "impressora-4")
  if (!started.ok) throw new Error(started.message)
  const failed = failProduction({
    line: started.line,
    grams: [{ type: "PLA", color: "branco", grams: 84 }],
    stock: [{ type: "PLA", color: "branco", grams: 200 }],
    skus: [{ id: "saco", quantity: 10 }],
  })
  if (!failed.ok) throw new Error(failed.message)
  const restarted = startProduction(failed.line, "impressora-4")
  if (!restarted.ok) throw new Error(restarted.message)
  const failedAgain = failProduction({
    line: restarted.line,
    grams: [{ type: "PLA", color: "branco", grams: 80 }],
    stock: failed.stock,
    skus: failed.skus,
  })
  if (!failedAgain.ok) throw new Error(failedAgain.message)

  assertEquals(failedAgain.deducted, true)
  assertEquals(failedAgain.stock, [{ type: "PLA", color: "branco", grams: 36 }])
  assertEquals(failedAgain.skus, [{ id: "saco", quantity: 10 }])
  assertEquals(failedAgain.line.attempts.map((attempt) => attempt.grams[0].grams), [84, 80])
  assertEquals(failedAgain.line.status, "waiting")
  assertEquals(failedAgain.line.unitPriceCents, 4200)
})

Deno.test("saldo curto avisa e a baixa de filamento acontece mesmo assim", () => {
  const sent = enqueueProduction([
    linha({ id: "linha-1", orderId: "pedido-8", quantity: 2, unitPriceCents: 4200 }),
  ])
  if (!sent.ok) throw new Error(sent.message)
  const started = startProduction(sent.lines[0], "impressora-4")
  if (!started.ok) throw new Error(started.message)

  const done = completeProduction({
    line: started.line,
    grams: [{ type: "PLA", color: "branco", grams: 84 }],
    packaging: [{ skuId: "saco", quantity: 2 }],
    stock: [{ type: "PLA", color: "branco", grams: 30 }],
    skus: [{ id: "saco", quantity: 5 }],
  })
  if (!done.ok) throw new Error(done.message)

  assertEquals(done.deducted, true)
  assertEquals(done.stock, [{ type: "PLA", color: "branco", grams: -54 }])
  assertEquals(done.skus, [{ id: "saco", quantity: 3 }])
  assertEquals(done.warnings, [
    "O saldo de PLA branco não cobre 84 g. A baixa acontece mesmo assim.",
  ])

  const failed = failProduction({
    line: started.line,
    grams: [{ type: "PLA", color: "branco", grams: 84 }],
    stock: [{ type: "PLA", color: "branco", grams: 30 }],
    skus: [{ id: "saco", quantity: 5 }],
  })
  if (!failed.ok) throw new Error(failed.message)
  assertEquals(failed.stock, [{ type: "PLA", color: "branco", grams: -54 }])
  assertEquals(failed.skus, [{ id: "saco", quantity: 5 }])
  assertEquals(failed.warnings, [
    "O saldo de PLA branco não cobre 84 g. A baixa acontece mesmo assim.",
  ])
})

Deno.test("reposição entra na fila sem cliente, sem pedido e sem alerta de pagamento", () => {
  const sent = enqueueReplenishment({
    id: "reposicao-1",
    productId: "suporte",
    availability: "for_sale",
    quantity: 3,
  })
  if (!sent.ok) throw new Error(sent.message)

  assertEquals(sent.replenishment.status, "waiting")
  assertEquals(sent.replenishment.quantity, 3)
  assertEquals(sent.replenishment.productId, "suporte")
  assertEquals(sent.replenishment.customerId, null)
  assertEquals(sent.replenishment.orderId, null)
  assertEquals(sent.replenishment.unpaidAlert, false)
  assertEquals(sent.replenishment.printerId, null)
  assertEquals(sent.replenishment.attempts, [])
  assertEquals(sent.replenishment.stockPosted, false)
  assertEquals(sent.replenishment.shelfPosted, false)
})

Deno.test("produto sob encomenda não entra na reposição", () => {
  const sent = enqueueReplenishment({
    id: "reposicao-2",
    productId: "busto",
    availability: "made_to_order",
    quantity: 1,
  })
  if (sent.ok) throw new Error("sob encomenda entrou na fila")
  assertEquals(sent.message, "Produto sob encomenda não tem prateleira.")
})

Deno.test("começar a reposição registra a impressora e mantém a quantidade", () => {
  const sent = enqueueReplenishment({
    id: "reposicao-1",
    productId: "suporte",
    availability: "for_sale",
    quantity: 3,
  })
  if (!sent.ok) throw new Error(sent.message)

  const started = startReplenishment(sent.replenishment, "impressora-4")
  if (!started.ok) throw new Error(started.message)

  assertEquals(started.replenishment.status, "printing")
  assertEquals(started.replenishment.printerId, "impressora-4")
  assertEquals(started.replenishment.quantity, 3)
  assertEquals(started.replenishment.customerId, null)
  assertEquals(started.replenishment.orderId, null)
  assertEquals(started.replenishment.unpaidAlert, false)
})

Deno.test("reposição pronta baixa filamento e embalagem uma vez e soma a prateleira", () => {
  const sent = enqueueReplenishment({
    id: "reposicao-1",
    productId: "suporte",
    availability: "for_sale",
    quantity: 2,
  })
  if (!sent.ok) throw new Error(sent.message)
  const started = startReplenishment(sent.replenishment, "impressora-4")
  if (!started.ok) throw new Error(started.message)

  const done = completeReplenishment({
    replenishment: started.replenishment,
    grams: [{ type: "PLA", color: "branco", grams: 80 }],
    packaging: [{ skuId: "saco", quantity: 2 }],
    stock: [{ type: "PLA", color: "branco", grams: 200 }],
    skus: [{ id: "saco", quantity: 10 }],
    shelfQuantity: 4,
  })
  if (!done.ok) throw new Error(done.message)

  assertEquals(done.deducted, true)
  assertEquals(done.replenishment.status, "ready")
  assertEquals(done.replenishment.quantity, 2)
  assertEquals(done.replenishment.customerId, null)
  assertEquals(done.replenishment.unpaidAlert, false)
  assertEquals(done.stock, [{ type: "PLA", color: "branco", grams: 120 }])
  assertEquals(done.skus, [{ id: "saco", quantity: 8 }])
  assertEquals(done.shelfQuantity, 6)
  assertEquals(done.warnings, [])

  const again = completeReplenishment({
    replenishment: done.replenishment,
    grams: [{ type: "PLA", color: "branco", grams: 80 }],
    packaging: [{ skuId: "saco", quantity: 2 }],
    stock: done.stock,
    skus: done.skus,
    shelfQuantity: done.shelfQuantity,
  })
  if (!again.ok) throw new Error(again.message)
  assertEquals(again.deducted, false)
  assertEquals(again.stock, [{ type: "PLA", color: "branco", grams: 120 }])
  assertEquals(again.skus, [{ id: "saco", quantity: 8 }])
  assertEquals(again.shelfQuantity, 6)
  assertEquals(again.replenishment.status, "ready")
})

Deno.test("falha da reposição baixa só o filamento, guarda a tentativa e não soma a prateleira", () => {
  const sent = enqueueReplenishment({
    id: "reposicao-1",
    productId: "suporte",
    availability: "for_sale",
    quantity: 2,
  })
  if (!sent.ok) throw new Error(sent.message)
  const started = startReplenishment(sent.replenishment, "impressora-4")
  if (!started.ok) throw new Error(started.message)

  const failed = failReplenishment({
    replenishment: started.replenishment,
    grams: [{ type: "PLA", color: "branco", grams: 84 }],
    stock: [{ type: "PLA", color: "branco", grams: 200 }],
    skus: [{ id: "saco", quantity: 10 }],
    shelfQuantity: 4,
  })
  if (!failed.ok) throw new Error(failed.message)

  assertEquals(failed.deducted, true)
  assertEquals(failed.replenishment.status, "waiting")
  assertEquals(failed.replenishment.printerId, null)
  assertEquals(failed.replenishment.stockPosted, false)
  assertEquals(failed.replenishment.shelfPosted, false)
  assertEquals(failed.replenishment.quantity, 2)
  assertEquals(failed.stock, [{ type: "PLA", color: "branco", grams: 116 }])
  assertEquals(failed.skus, [{ id: "saco", quantity: 10 }])
  assertEquals(failed.shelfQuantity, 4)
  assertEquals(failed.replenishment.attempts, [
    { printerId: "impressora-4", grams: [{ type: "PLA", color: "branco", grams: 84 }] },
  ])

  const again = failReplenishment({
    replenishment: failed.replenishment,
    grams: [{ type: "PLA", color: "branco", grams: 84 }],
    stock: failed.stock,
    skus: failed.skus,
    shelfQuantity: failed.shelfQuantity,
  })
  if (!again.ok) throw new Error(again.message)
  assertEquals(again.deducted, false)
  assertEquals(again.stock, [{ type: "PLA", color: "branco", grams: 116 }])
  assertEquals(again.skus, [{ id: "saco", quantity: 10 }])
  assertEquals(again.shelfQuantity, 4)
  assertEquals(again.replenishment.attempts.length, 1)
  assertEquals(again.replenishment.status, "waiting")

  const restarted = startReplenishment(failed.replenishment, "impressora-4")
  if (!restarted.ok) throw new Error(restarted.message)
  const done = completeReplenishment({
    replenishment: restarted.replenishment,
    grams: [{ type: "PLA", color: "branco", grams: 80 }],
    packaging: [{ skuId: "saco", quantity: 2 }],
    stock: failed.stock,
    skus: failed.skus,
    shelfQuantity: failed.shelfQuantity,
  })
  if (!done.ok) throw new Error(done.message)
  assertEquals(done.deducted, true)
  assertEquals(done.stock, [{ type: "PLA", color: "branco", grams: 36 }])
  assertEquals(done.skus, [{ id: "saco", quantity: 8 }])
  assertEquals(done.shelfQuantity, 6)
  assertEquals(done.replenishment.status, "ready")
  assertEquals(done.replenishment.attempts.length, 1)
})

Deno.test("reposição com saldo curto avisa, baixa o filamento e soma a prateleira", () => {
  const sent = enqueueReplenishment({
    id: "reposicao-1",
    productId: "suporte",
    availability: "for_sale",
    quantity: 2,
  })
  if (!sent.ok) throw new Error(sent.message)
  const started = startReplenishment(sent.replenishment, "impressora-4")
  if (!started.ok) throw new Error(started.message)

  const done = completeReplenishment({
    replenishment: started.replenishment,
    grams: [{ type: "PLA", color: "branco", grams: 84 }],
    packaging: [{ skuId: "saco", quantity: 2 }],
    stock: [{ type: "PLA", color: "branco", grams: 30 }],
    skus: [{ id: "saco", quantity: 5 }],
    shelfQuantity: 4,
  })
  if (!done.ok) throw new Error(done.message)

  assertEquals(done.deducted, true)
  assertEquals(done.stock, [{ type: "PLA", color: "branco", grams: -54 }])
  assertEquals(done.skus, [{ id: "saco", quantity: 3 }])
  assertEquals(done.shelfQuantity, 6)
  assertEquals(done.warnings, [
    "O saldo de PLA branco não cobre 84 g. A baixa acontece mesmo assim.",
  ])
})

Deno.test("o pedido fica pronto quando cada linha está pronta ou saiu da prateleira", () => {
  assertEquals(orderReady([
    { status: "ready", takenFromShelf: false },
    { status: null, takenFromShelf: true },
  ]), true)
  assertEquals(orderReady([
    { status: "ready", takenFromShelf: false },
    { status: "waiting", takenFromShelf: false },
  ]), false)
  assertEquals(orderReady([
    { status: null, takenFromShelf: false },
  ]), false)
  assertEquals(orderReady([
    { status: "printing", takenFromShelf: false },
  ]), false)
  assertEquals(orderReady([
    { status: "handling", takenFromShelf: false },
  ]), false)
})

Deno.test("embalagem com saldo curto avisa e a baixa acontece mesmo assim", () => {
  const sent = enqueueProduction([
    linha({ id: "linha-1", orderId: "pedido-8", quantity: 3, unitPriceCents: 4200 }),
  ])
  if (!sent.ok) throw new Error(sent.message)
  const started = startProduction(sent.lines[0], "impressora-4")
  if (!started.ok) throw new Error(started.message)

  const done = completeProduction({
    line: started.line,
    grams: [{ type: "PLA", color: "branco", grams: 84 }],
    packaging: [{ skuId: "saco", quantity: 3 }],
    stock: [{ type: "PLA", color: "branco", grams: 200 }],
    skus: [{ id: "saco", name: "Saco Kraft", quantity: 1 }],
  })
  if (!done.ok) throw new Error(done.message)

  assertEquals(done.deducted, true)
  assertEquals(done.line.status, "handling")
  assertEquals(done.skus, [{ id: "saco", name: "Saco Kraft", quantity: -2 }])
  assertEquals(done.warnings, [
    "O saldo de Saco Kraft não cobre 3 un. A baixa acontece mesmo assim.",
  ])

  const unnamed = completeProduction({
    line: started.line,
    grams: [{ type: "PLA", color: "branco", grams: 84 }],
    packaging: [{ skuId: "saco", quantity: 2 }],
    stock: [{ type: "PLA", color: "branco", grams: 200 }],
    skus: [{ id: "saco", quantity: 0 }],
  })
  if (!unnamed.ok) throw new Error(unnamed.message)
  assertEquals(unnamed.skus, [{ id: "saco", quantity: -2 }])
  assertEquals(unnamed.warnings, [
    "O saldo de embalagem não cobre 2 un. A baixa acontece mesmo assim.",
  ])

  const rep = enqueueReplenishment({
    id: "reposicao-1",
    productId: "suporte",
    availability: "for_sale",
    quantity: 2,
  })
  if (!rep.ok) throw new Error(rep.message)
  const repStarted = startReplenishment(rep.replenishment, "impressora-4")
  if (!repStarted.ok) throw new Error(repStarted.message)
  const repDone = completeReplenishment({
    replenishment: repStarted.replenishment,
    grams: [{ type: "PLA", color: "branco", grams: 50 }],
    packaging: [{ skuId: "saco", quantity: 2 }],
    stock: [{ type: "PLA", color: "branco", grams: 20 }],
    skus: [{ id: "saco", name: "Saco Kraft", quantity: 1 }],
    shelfQuantity: 4,
  })
  if (!repDone.ok) throw new Error(repDone.message)
  assertEquals(repDone.skus, [{ id: "saco", name: "Saco Kraft", quantity: -1 }])
  assertEquals(repDone.warnings, [
    "O saldo de PLA branco não cobre 50 g. A baixa acontece mesmo assim.",
    "O saldo de Saco Kraft não cobre 2 un. A baixa acontece mesmo assim.",
  ])

  const missing = completeProduction({
    line: started.line,
    grams: [{ type: "PLA", color: "branco", grams: 84 }],
    packaging: [{ skuId: "inexistente", quantity: 1 }],
    stock: [{ type: "PLA", color: "branco", grams: 200 }],
    skus: [],
  })
  assertEquals(missing, { ok: false, message: "A embalagem não cobre a quantidade." })

  const invalid = completeProduction({
    line: started.line,
    grams: [{ type: "PLA", color: "branco", grams: 84 }],
    packaging: [{ skuId: "saco", quantity: 0 }],
    stock: [{ type: "PLA", color: "branco", grams: 200 }],
    skus: [{ id: "saco", quantity: 5 }],
  })
  assertEquals(invalid, { ok: false, message: "A embalagem não cobre a quantidade." })
})
