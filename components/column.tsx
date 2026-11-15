import type { ReactNode } from "react"
import Link from "next/link"
import { Card } from "@/components/card"

const headerTones = {
  waiting: "bg-attention-bg text-attention",
  printing: "bg-[#cfe2ff] text-[#084298] dark:bg-[#1a365d] dark:text-[#cfe2ff]",
  ready: "bg-[#d8f3dc] text-[#1b4332] dark:bg-[#2d4a32] dark:text-[#d8f3dc]",
} as const

export type ColumnTone = keyof typeof headerTones

export function QueueColumn({
  title,
  tone,
  count,
  progress,
  toolbar,
  children,
}: {
  title: string
  tone: ColumnTone
  count: number
  progress?: { done: number; total: number } | null
  toolbar?: ReactNode
  children: ReactNode
}) {
  const percent =
    progress && progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : null

  return (
    <Card className="flex min-w-[min(100%,18rem)] flex-1 flex-col gap-4 p-0">
      <div className={`rounded-t-[16px] px-4 py-3 ${headerTones[tone]}`}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-medium">{title}</h2>
          <span className="font-mono text-sm tabular-nums">{count}</span>
        </div>
        {progress != null && tone === "printing" ? (
          <div className="mt-2">
            <div className="h-1.5 overflow-hidden rounded-full bg-surface/60">
              <div
                className="h-full rounded-full bg-current transition-[width] motion-reduce:transition-none"
                style={{ width: `${percent ?? 0}%` }}
              />
            </div>
            <p className="mt-1 text-xs">
              {progress.done} de {progress.total} linhas prontas ou da prateleira
            </p>
          </div>
        ) : null}
      </div>
      {toolbar ? <div className="px-4">{toolbar}</div> : null}
      <div className="flex flex-col gap-3 px-4 pb-4">{children}</div>
    </Card>
  )
}

export function QueueLineCard({
  title,
  meta,
  chip,
  href,
  children,
}: {
  title: string
  meta?: ReactNode
  chip: ReactNode
  href?: string
  children?: ReactNode
}) {
  return (
    <article className="rounded-[12px] border border-line bg-canvas p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          {href ? (
            <Link href={href} className="text-sm font-medium text-ink underline decoration-line underline-offset-4">
              {title}
            </Link>
          ) : (
            <p className="text-sm font-medium text-ink">{title}</p>
          )}
          {meta ? <div className="mt-1 text-xs text-muted">{meta}</div> : null}
        </div>
        {chip}
      </div>
      {children ? <div className="mt-3">{children}</div> : null}
    </article>
  )
}