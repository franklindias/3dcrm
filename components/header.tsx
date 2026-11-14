"use client"

import { List } from "@phosphor-icons/react"
import { sectionFromPath } from "@/lib/sections"
import { signOut } from "@/app/(loja)/actions"
import { ThemeToggle } from "@/components/theme-toggle"
import { usePathname } from "next/navigation"

export function Header({
  email,
  locked = false,
  menuOpen,
  onToggleMenu,
}: {
  email: string
  locked?: boolean
  menuOpen: boolean
  onToggleMenu: () => void
}) {
  const pathname = usePathname()
  const title = sectionFromPath(pathname)?.label ?? "3D CRM"

  return (
    <header
      inert={locked ? true : undefined}
      className="flex h-[52px] shrink-0 items-center gap-1 border-b border-line bg-surface ps-[max(0.5rem,env(safe-area-inset-left))] pe-[max(0.75rem,env(safe-area-inset-right))]"
    >
      <button
        type="button"
        className="inline-flex h-11 w-11 shrink-0 items-center justify-center text-ink min-[720px]:hidden"
        aria-label={menuOpen ? "Fechar seções" : "Abrir seções"}
        aria-expanded={menuOpen}
        aria-controls="secoes"
        onClick={onToggleMenu}
      >
        <List size={16} weight="bold" aria-hidden="true" />
      </button>
      <p className="min-w-0 flex-1 truncate ps-2 text-sm text-ink min-[720px]:ps-4">{title}</p>
      <ThemeToggle />
      <p translate="no" title={email} className="min-w-0 max-w-[9rem] truncate text-sm text-muted min-[720px]:max-w-[16rem]">
        {email}
      </p>
      <form action={signOut}>
        <button
          type="submit"
          className="inline-flex h-11 shrink-0 items-center px-2 text-sm text-muted hover:text-ink"
        >
          Sair
        </button>
      </form>
    </header>
  )
}
