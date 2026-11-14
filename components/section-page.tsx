import type { Section } from "@/lib/sections"

export function SectionPage({ section }: { section: Section }) {
  return (
    <article className="enter max-w-3xl">
      <h1 className="font-serif text-[2rem] leading-[1.1] tracking-[-0.03em] text-balance text-ink">
        {section.label}
      </h1>
      <p className="mt-4 max-w-xl text-base leading-relaxed text-muted">{section.empty}</p>
    </article>
  )
}
