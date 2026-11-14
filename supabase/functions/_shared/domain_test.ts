import { acceptPrinter } from "./domain.ts"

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
