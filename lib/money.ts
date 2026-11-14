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

export function parseSignedReaisToCents(raw: string): number | null {
  const trimmed = raw.trim().replace(/\s/g, "").replace(/^R\$/i, "")
  if (!trimmed) return null
  const negative = trimmed.startsWith("-")
  const body = negative ? trimmed.slice(1) : trimmed
  if (!body) return null
  const cents = parseReaisToCents(body)
  if (cents == null) return null
  return negative ? -cents : cents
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

export function centsToReaisInput(cents: number): string {
  const negative = cents < 0
  const absolute = Math.abs(cents)
  const whole = Math.trunc(absolute / 100)
  const frac = String(absolute % 100).padStart(2, "0")
  return `${negative ? "-" : ""}${new Intl.NumberFormat("pt-BR").format(whole)},${frac}`
}

export function parsePercentToBasisPoints(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s/g, "").replace(/%$/, "")
  if (!cleaned) return null

  let whole: string
  let frac = ""
  if (cleaned.includes(",")) {
    if (!/^\d+(,\d{1,2})?$/.test(cleaned)) return null
    const [left, right = ""] = cleaned.split(",")
    whole = left
    frac = right
  } else if (/^\d+\.\d{1,2}$/.test(cleaned)) {
    const [left, right] = cleaned.split(".")
    whole = left
    frac = right
  } else if (/^\d+$/.test(cleaned)) {
    whole = cleaned
  } else {
    return null
  }

  const basisPoints = Number(whole) * 100 + Number(frac.padEnd(2, "0"))
  if (!Number.isSafeInteger(basisPoints)) return null
  return basisPoints
}

export function basisPointsToInput(basisPoints: number): string {
  const whole = Math.trunc(basisPoints / 100)
  const frac = basisPoints % 100
  const grouped = new Intl.NumberFormat("pt-BR").format(whole)
  if (frac === 0) return grouped
  if (frac % 10 === 0) return `${grouped},${frac / 10}`
  return `${grouped},${String(frac).padStart(2, "0")}`
}

export function formatBasisPoints(basisPoints: number): string {
  return `${basisPointsToInput(basisPoints)}%`
}

export function discountToInput(
  kind: "reais" | "percent",
  reaisCents: number | null,
  basisPoints: number | null,
): string {
  if (kind === "reais") return reaisCents == null ? "" : centsToReaisInput(reaisCents)
  if (basisPoints == null) return ""
  return basisPointsToInput(basisPoints)
}

export function reaisToCents(raw: string): number | null {
  const text = raw.trim()
  if (text === "") return null
  const normalized = text.includes(",") ? text.replaceAll(".", "").replace(",", ".") : text
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null
  const [whole, fraction = ""] = normalized.split(".")
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"))
}
