import type { Metadata } from "next"
import Link from "next/link"
import { sections } from "@/lib/sections"

const section = sections[5]

export const metadata: Metadata = {
  title: section.label,
}

const links = [{ href: "/estoque/filamento", label: "Filamento" }]

export default function Page() {
  return (
    <article className="enter max-w-3xl">
      <h1 className="font-serif text-[2rem] leading-[1.1] tracking-[-0.03em] text-balance text-ink">
        {section.label}
      </h1>
      <ul className="mt-8 border-t border-line">
        {links.map((link) => (
          <li key={link.href} className="border-b border-line">
            <Link href={link.href} className="flex min-h-11 items-center text-ink">
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </article>
  )
}
