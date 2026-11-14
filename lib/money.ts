const reais = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" })

export function formatCents(cents: number): string {
  return reais.format(cents / 100)
}

export function reaisToCents(raw: string): number | null {
  const text = raw.trim()
  if (text === "") return null
  const normalized = text.includes(",") ? text.replaceAll(".", "").replace(",", ".") : text
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null
  const [whole, fraction = ""] = normalized.split(".")
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"))
}
