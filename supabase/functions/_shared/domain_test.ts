import { assertEquals } from "jsr:@std/assert@1"

import { acceptPrinter, blockedConnections } from "./domain.ts"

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
