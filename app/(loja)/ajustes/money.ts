export function parseReaisToCentavos(raw: string): number | null {
  const normalized = normalizeDecimal(raw, 2)
  if (normalized === null) return null
  const reais = Number(normalized)
  if (!Number.isFinite(reais) || reais < 0) return null
  const centavos = Math.round(reais * 100)
  if (!Number.isSafeInteger(centavos)) return null
  return centavos
}

export function parseRate(raw: string): string | null {
  return normalizeDecimal(raw)
}

export function parseWholeNumber(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s/g, "").replace(/^R\$/i, "")
  if (!/^\d+$/.test(cleaned) && !/^\d{1,3}(\.\d{3})+$/.test(cleaned)) return null
  const value = Number(cleaned.replace(/\./g, ""))
  if (!Number.isSafeInteger(value)) return null
  return value
}

export function formatCentavos(value: number | string): string {
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value) / 100)
}

export function formatRate(value: number | string): string {
  const number = Number(value)
  const integer = Number.isInteger(number)
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: integer ? 0 : 2,
    maximumFractionDigits: 6,
  }).format(number)
}

export function formatInteger(value: number | string): string {
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 }).format(Number(value))
}

function normalizeDecimal(raw: string, scale?: number): string | null {
  const cleaned = raw.trim().replace(/\s/g, "").replace(/^R\$/i, "")
  if (!cleaned || cleaned.length > 32) return null

  let normalized: string
  if (cleaned.includes(",")) {
    const commaScale = scale === undefined ? String.raw`\d+` : String.raw`\d{1,${scale}}`
    const pattern = new RegExp(String.raw`^(?:\d{1,3}(?:\.\d{3})*|\d+),${commaScale}$`)
    if (!pattern.test(cleaned)) return null
    normalized = cleaned.replace(/\./g, "").replace(",", ".")
  } else if (/^\d{1,3}(\.\d{3})+$/.test(cleaned)) {
    normalized = cleaned.replace(/\./g, "")
  } else if (scale === undefined) {
    if (!/^\d+(\.\d+)?$/.test(cleaned)) return null
    normalized = cleaned
  } else if (!new RegExp(String.raw`^\d+(\.\d{1,${scale}})?$`).test(cleaned)) {
    return null
  } else {
    normalized = cleaned
  }

  const [whole, fraction] = normalized.split(".")
  if (!whole || whole.length > 12) return null
  const canonicalWhole = whole.replace(/^0+(?=\d)/, "")
  if (fraction === undefined) return canonicalWhole
  const canonicalFraction = fraction.replace(/0+$/, "")
  const canonical = canonicalFraction ? `${canonicalWhole}.${canonicalFraction}` : canonicalWhole
  const value = Number(canonical)
  if (!Number.isFinite(value) || value < 0) return null
  return canonical
}
