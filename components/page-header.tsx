import type { ReactNode } from "react"

export function PageHeader({
  title,
  actions,
  filters,
}: {
  title: ReactNode
  actions?: ReactNode
  filters?: ReactNode
}) {
  return (
    <header className="mb-6 flex flex-col gap-4 min-[720px]:flex-row min-[720px]:items-start min-[720px]:justify-between">
      <div className="min-w-0 flex-1">
        <h1 className="text-[28px] font-medium leading-tight text-balance text-ink">{title}</h1>
        {filters ? <div className="mt-4">{filters}</div> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  )
}