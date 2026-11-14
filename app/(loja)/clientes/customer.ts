import type { Customer } from "@/supabase/functions/_shared/domain"

export type CustomerRow = {
  id: number | string
  name: string
  phone: string
  birthday_day: number | null
  birthday_month: number | null
  archived_at: string | null
}

export function toCustomer(row: CustomerRow): Customer {
  const day = row.birthday_day
  const month = row.birthday_month
  return {
    id: String(row.id),
    name: row.name,
    phone: row.phone,
    birthday: day != null && month != null ? { day, month } : null,
    archived: row.archived_at != null,
  }
}
