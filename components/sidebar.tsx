"use client"

import {
  ClipboardText,
  Coins,
  Cube,
  Printer,
  Receipt,
  ShareNetwork,
  SlidersHorizontal,
  SquaresFour,
  Stack,
  Users,
  type Icon,
} from "@phosphor-icons/react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { sections } from "@/lib/sections"

const icons: Record<(typeof sections)[number]["href"], Icon> = {
  "/painel": SquaresFour,
  "/produtos": Cube,
  "/orcamentos": ClipboardText,
  "/pedidos": Receipt,
  "/producao": Printer,
  "/estoque": Stack,
  "/clientes": Users,
  "/gastos": Coins,
  "/redes": ShareNetwork,
  "/ajustes": SlidersHorizontal,
}

export function Sidebar({
  open,
  locked = false,
  onNavigate,
}: {
  open: boolean
  locked?: boolean
  onNavigate: () => void
}) {
  const pathname = usePathname()

  return (
    <aside
      inert={locked ? true : undefined}
      className={[
        "drawer z-30 w-[232px] shrink-0 flex-col border-r border-line bg-canvas font-sans overscroll-contain",
        "fixed bottom-0 left-0 top-[52px]",
        open ? "flex translate-x-0" : "max-[719px]:hidden min-[720px]:flex",
        "min-[720px]:static min-[720px]:h-dvh min-[720px]:translate-x-0",
      ].join(" ")}
    >
      <div className="flex h-[52px] items-center border-b border-line px-4">
        <Link href="/painel" translate="no" className="text-sm font-medium text-ink" onClick={onNavigate}>
          3D CRM
        </Link>
      </div>
      <nav id="secoes" aria-label="Seções" className="flex-1 overflow-y-auto py-2">
        <ul>
          {sections.map((section) => {
            const Icon = icons[section.href]
            const active = pathname === section.href || pathname.startsWith(`${section.href}/`)
            return (
              <li key={section.href}>
                <Link
                  href={section.href}
                  aria-current={active ? "page" : undefined}
                  onClick={onNavigate}
                  className={[
                    "mx-2 flex min-h-11 items-center gap-3 rounded-[6px] px-2 text-sm hover:text-ink",
                    active ? "bg-surface text-ink" : "text-muted",
                  ].join(" ")}
                >
                  <Icon size={20} weight="bold" aria-hidden="true" />
                  {section.label}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>
    </aside>
  )
}
