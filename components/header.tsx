"use client"

import { List } from "@phosphor-icons/react"
import { AttentionBell } from "@/components/attention-bell"
import { GlobalSearch } from "@/components/global-search"
import { UserMenu } from "@/components/user-menu"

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
  return (
    <header
      inert={locked ? true : undefined}
      className="relative z-40 flex h-[52px] min-w-0 shrink-0 items-center gap-2 border-b border-line bg-surface ps-[max(0.5rem,env(safe-area-inset-left))] pe-[max(0.75rem,env(safe-area-inset-right))]"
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
      <GlobalSearch />
      <div className="ms-auto flex shrink-0 items-center gap-1">
        <AttentionBell />
        <UserMenu email={email} />
      </div>
    </header>
  )
}