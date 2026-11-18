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
}: {
  options: SegmentOption[]
  activeId: string
  ariaLabel: string
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="inline-flex max-w-full flex-wrap gap-1 rounded-[10px] bg-canvas p-1"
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