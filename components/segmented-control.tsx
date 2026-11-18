"use client"

import Link from "next/link"

export type SegmentOption = {
  id: string
  label: string
  href: string
}

export function SegmentedControl({
  options,
  activeId,
  ariaLabel,
  stretch = false,
}: {
  options: SegmentOption[]
  activeId: string
  ariaLabel: string
  stretch?: boolean
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={[
        "max-w-full flex-wrap gap-1 rounded-[10px] bg-canvas p-1",
        stretch ? "flex w-full" : "inline-flex",
      ].join(" ")}
    >
      {options.map((option) => {
        const active = option.id === activeId
        return (
          <Link
            key={option.id}
            href={option.href}
            scroll={false}
            aria-current={active ? "true" : undefined}
            className={[
              "inline-flex min-h-9 items-center rounded-[8px] px-3 text-sm",
              stretch ? "flex-1 justify-center" : "",
              active ? "bg-surface font-medium text-ink shadow-sm" : "text-muted hover:text-ink",
            ].join(" ")}
          >
            {option.label}
          </Link>
        )
      })}
    </div>
  )
}