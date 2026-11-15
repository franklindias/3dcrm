import Link from "next/link"
import { listRangeLabel } from "@/lib/list"

export function ListPagination({
  page,
  total,
  previousHref,
  nextHref,
}: {
  page: number
  total: number
  previousHref: string | null
  nextHref: string | null
}) {
  return (
    <nav aria-label="Paginação" className="mt-3 flex flex-wrap items-center justify-between gap-3">
      <p className="font-mono text-[13px] text-ink">{listRangeLabel(page, total)}</p>
      <div className="flex items-center gap-2 text-[13px]">
        {previousHref ? (
          <Link
            href={previousHref}
            scroll={false}
            className="inline-flex h-11 items-center px-2 text-ink underline decoration-line underline-offset-4"
          >
            Anterior
          </Link>
        ) : (
          <span aria-disabled="true" className="inline-flex h-11 items-center px-2 text-muted">
            Anterior
          </span>
        )}
        {nextHref ? (
          <Link
            href={nextHref}
            scroll={false}
            className="inline-flex h-11 items-center px-2 text-ink underline decoration-line underline-offset-4"
          >
            Seguinte
          </Link>
        ) : (
          <span aria-disabled="true" className="inline-flex h-11 items-center px-2 text-muted">
            Seguinte
          </span>
        )}
      </div>
    </nav>
  )
}
