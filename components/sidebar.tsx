"use client"

import {
  Calculator,
  ChartLine,
  ClipboardText,
  Columns,
  Coins,
  Cube,
  GearSix,
  Printer,
  Receipt,
  ShareNetwork,
  Stack,
  Users,
  type Icon,
} from "@phosphor-icons/react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { mainSections, settingsSection } from "@/lib/sections"

const icons: Record<(typeof mainSections)[number]["href"], Icon> = {
  "/painel": ChartLine,
  "/fluxo": Columns,
  "/pedidos": Receipt,
  "/orcamentos": ClipboardText,
  "/producao": Printer,
  "/produtos": Cube,
  "/calculadora": Calculator,
  "/estoque": Stack,
  "/clientes": Users,
  "/gastos": Coins,
  "/redes": ShareNetwork,
}

function NavItem({
  href,
  label,
  Icon,
  active,
  onNavigate,
}: {
  href: string
  label: string
  Icon: Icon
  active: boolean
  onNavigate: () => void
}) {
  return (
    <li>
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        onClick={onNavigate}
        className={[
          "mx-2 flex min-h-11 items-center gap-3 rounded-full px-3 text-sm hover:text-ink",
          active ? "bg-nav-active text-ink font-medium" : "text-muted",
        ].join(" ")}
      >
        <Icon size={20} weight="bold" aria-hidden="true" />
        {label}
      </Link>
    </li>
  )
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

  const settingsActive =
    pathname === settingsSection.href || pathname.startsWith(`${settingsSection.href}/`)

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
      <nav id="secoes" aria-label="Seções" className="flex flex-1 flex-col overflow-y-auto py-2">
        <ul className="flex-1">
          {mainSections.map((section) => {
            const Icon = icons[section.href]
            const active = pathname === section.href || pathname.startsWith(`${section.href}/`)
            return (
              <NavItem
                key={section.href}
                href={section.href}
                label={section.label}
                Icon={Icon}
                active={active}
                onNavigate={onNavigate}
              />
            )
          })}
        </ul>
        <ul className="mt-auto border-t border-line pt-2">
          <NavItem
            href={settingsSection.href}
            label={settingsSection.label}
            Icon={GearSix}
            active={settingsActive}
            onNavigate={onNavigate}
          />
        </ul>
      </nav>
    </aside>
  )
}