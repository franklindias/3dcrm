export type PrinterDraft = {
  purchasePriceCentavos: number
  usefulLifeHours: number
  watts: number
}

export type PrinterDecision =
  | { accepted: true }
  | { accepted: false; message: string }

export function acceptPrinter(printer: PrinterDraft): PrinterDecision {
  if (!(printer.usefulLifeHours > 0)) {
    return {
      accepted: false,
      message: "A vida útil precisa ser maior que zero. Informe as horas da máquina.",
    }
  }

  return { accepted: true }
}
