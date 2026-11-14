export function formatCents(cents: number): string {
  const negative = cents < 0
  const absolute = Math.abs(cents)
  const whole = Math.trunc(absolute / 100)
  const frac = String(absolute % 100).padStart(2, "0")
  const grouped = new Intl.NumberFormat("pt-BR").format(whole)
  return `${negative ? "-" : ""}R$\u00a0${grouped},${frac}`
}

export function formatGrams(grams: number): string {
  return `${new Intl.NumberFormat("pt-BR").format(grams)}\u00a0g`
}

export function formatDate(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number)
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC" }).format(new Date(Date.UTC(year, month - 1, day)))
}

export function parseReaisToCents(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s/g, "").replace(/^R\$/i, "")
  if (!cleaned) return null

  let whole: string
  let frac = ""
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(cleaned) || /^\d+(,\d{1,2})?$/.test(cleaned)) {
    const [left, right = ""] = cleaned.replace(/\./g, "").split(",")
    whole = left
    frac = right
  } else if (/^\d+\.\d{1,2}$/.test(cleaned)) {
    const [left, right] = cleaned.split(".")
    whole = left
    frac = right
  } else {
    return null
  }

  const cents = Number(whole) * 100 + Number(frac.padEnd(2, "0"))
  if (!Number.isSafeInteger(cents)) return null
  return cents
}

export function parseGrams(raw: string, allowNegative: boolean): number | null {
  const cleaned = raw.trim().replace(/\s/g, "").replace(/\./g, "")
  if (!/^-?\d+$/.test(cleaned)) return null
  if (!allowNegative && cleaned.startsWith("-")) return null
  const value = Number(cleaned)
  if (!Number.isSafeInteger(value) || value === 0) return null
  if (!allowNegative && value < 0) return null
  return value
}

export function reaisToCents(raw: string): number | null {
  const text = raw.trim()
  if (text === "") return null
  const normalized = text.includes(",") ? text.replaceAll(".", "").replace(",", ".") : text
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null
  const [whole, fraction = ""] = normalized.split(".")
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"))
}
