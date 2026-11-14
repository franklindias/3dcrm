export const MONTHS = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
] as const

export function formatBirthday(birthday: { day: number; month: number } | null): string {
  if (!birthday) return "Sem aniversário"
  const month = MONTHS[birthday.month - 1]
  if (!month) return "Sem aniversário"
  return `${birthday.day} de ${month}`
}
