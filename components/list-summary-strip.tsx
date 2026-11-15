import type { ReactNode } from "react"

export type ListSummaryItem = {
  id: string
  label: string
  value: ReactNode
}

export function ListSummaryStrip({ items }: { items: ListSummaryItem[] }) {
  if (items.length === 0) return null
  return (
    <div className="mb-4 grid grid-cols-1 gap-3 min-[720px]:grid-cols-2 min-[960px]:grid-cols-4">
      {items.map((item) => (
        <div
          key={item.id}
          className="rounded-[12px] border border-line bg-canvas px-4 py-3"
        >
          <p id={`resumo-${item.id}`} className="text-sm text-muted">
            {item.label}
          </p>
          <p
            aria-labelledby={`resumo-${item.id}`}
            className="mt-1 text-xl font-medium tabular-nums text-ink"
          >
            {item.value}
          </p>
        </div>
      ))}
    </div>
  )
}