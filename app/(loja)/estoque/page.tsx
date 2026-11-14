import type { Metadata } from "next"
import Link from "next/link"

export const metadata: Metadata = {
  title: "Estoque",
}

const links = [
  { href: "/estoque/filamento", label: "Filamento" },
  { href: "/estoque/insumo", label: "Insumo" },
]

export default function Page() {
  return (
    <article className="enter">
      <h1 className="font-serif text-[2rem] leading-[1.1] tracking-[-0.03em] text-ink">Estoque</h1>
      <p className="mt-4 max-w-xl text-base leading-relaxed text-muted">Cada material tem a sua lista.</p>
      <nav aria-label="Materiais" className="mt-8 max-w-xl border-t border-line">
        <ul>
          {links.map((link) => (
            <li key={link.href} className="border-b border-line">
              <Link href={link.href} className="flex min-h-11 items-center text-sm text-ink">
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </article>
  )
}
