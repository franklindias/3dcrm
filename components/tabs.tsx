import Link from "next/link"

export function Tabs({
  label,
  activeId,
  tabs,
}: {
  label: string
  activeId: string
  tabs: readonly { id: string; label: string; href: string }[]
}) {
  return (
    <div className="border-b border-line">
      <nav aria-label={label} className="flex gap-1">
        {tabs.map((tab) => {
          const active = tab.id === activeId
          return (
            <Link
              key={tab.id}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              scroll={false}
              className={[
                "-mb-px inline-flex h-10 items-center border-b-2 px-3 text-[13px]",
                active ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink",
              ].join(" ")}
            >
              {tab.label}
            </Link>
          )
        })}
      </nav>
    </div>
  )
}
