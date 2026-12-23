"use client"

import Link from "next/link"
import { CaretLeft, CaretRight } from "@phosphor-icons/react"
import { panelNextCalendarMonth, panelPreviousCalendarMonth } from "@/supabase/functions/_shared/domain"

function formatMonthLabel(month: string): string {
  const [year, monthNum] = month.split("-").map(Number)
  const label = new Intl.DateTimeFormat("pt-BR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, monthNum - 1, 1)))
  return label.charAt(0).toUpperCase() + label.slice(1)
}

export function MonthPicker({
  month,
  maxMonth,
  hrefForMonth,
  label,
}: {
  month: string
  maxMonth: string
  hrefForMonth?: (month: string) => string
  label?: string
}) {
  const previous = panelPreviousCalendarMonth(month)
  const next = panelNextCalendarMonth(month)
  const canGoForward = month < maxMonth
  const href = hrefForMonth ?? ((value: string) => `/painel?mes=${value}`)

  return (
    <nav aria-label="Mês" className="inline-flex items-center gap-2">
      <Link
        href={href(previous)}
        className="inline-flex h-10 w-10 items-center justify-center rounded-[8px] border border-line text-ink hover:bg-canvas"
        aria-label="Mês anterior"
      >
        <CaretLeft size={18} weight="bold" aria-hidden="true" />
      </Link>
      <span className="min-w-[10rem] px-1 text-center text-sm font-medium text-ink">{label ?? formatMonthLabel(month)}</span>
      {canGoForward ? (
        <Link
          href={href(next)}
          className="inline-flex h-10 w-10 items-center justify-center rounded-[8px] border border-line text-ink hover:bg-canvas"
          aria-label="Próximo mês"
        >
          <CaretRight size={18} weight="bold" aria-hidden="true" />
        </Link>
      ) : (
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-[8px] border border-line text-muted opacity-50">
          <CaretRight size={18} weight="bold" aria-hidden="true" />
        </span>
      )}
    </nav>
  )
}