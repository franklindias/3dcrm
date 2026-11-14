import type { Section } from "@/lib/sections"

export function SectionPage({ section }: { section: Section }) {
  return (
    <article className="enter max-w-3xl">
      <h1 className="text-xl font-medium leading-snug text-balance text-ink">
        {section.label}
      </h1>
      <p className="mt-4 max-w-xl text-base leading-relaxed text-muted">{section.empty}</p>
    </article>
  )
}
