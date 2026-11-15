export type PrintUrgency = "late" | "risk" | "clear" | "open"

const urgencyRank: Record<PrintUrgency, number> = {
  late: 0,
  risk: 1,
  clear: 2,
  open: 3,
}

export function shopToday(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(now)
}

export function addCalendarDay(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!match) return iso
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])))
  date.setUTCDate(date.getUTCDate() + 1)
  const year = date.getUTCFullYear()
  const month = String(date.getUTCMonth() + 1).padStart(2, "0")
  const day = String(date.getUTCDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

export function printUrgency(promisedOn: string | null, today = shopToday()): PrintUrgency {
  if (!promisedOn) return "open"
  if (promisedOn < today) return "late"
  if (promisedOn <= addCalendarDay(today)) return "risk"
  return "clear"
}

export function urgencyRankOf(urgency: PrintUrgency): number {
  return urgencyRank[urgency]
}

export function formatPrintMinutes(minutes: number): string {
  if (!Number.isSafeInteger(minutes) || minutes <= 0) return "sem tempo"
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (hours === 0) return `${rest} min`
  if (rest === 0) return hours === 1 ? "1 h" : `${hours} h`
  return `${hours} h ${rest} min`
}
