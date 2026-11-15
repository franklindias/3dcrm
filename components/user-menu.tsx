"use client"

import type { ReactNode } from "react"
import { CaretDown, Moon, SignOut, Sun } from "@phosphor-icons/react"
import { useEffect, useId, useRef, useState } from "react"
import { signOut } from "@/app/(loja)/actions"

function applyTheme(theme: "light" | "dark") {
  document.documentElement.classList.toggle("dark", theme === "dark")
  document.documentElement.dataset.theme = theme
  localStorage.setItem("theme", theme)
}

function initialFromEmail(email: string): string {
  const trimmed = email.trim()
  if (!trimmed) return "?"
  return trimmed.charAt(0).toUpperCase()
}

export function UserMenu({ email }: { email: string }) {
  const menuId = useId()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false)
    }
    function onPointer(event: MouseEvent) {
      if (!ref.current?.contains(event.target as Node)) setOpen(false)
    }
    window.addEventListener("keydown", onKey)
    document.addEventListener("pointerdown", onPointer)
    return () => {
      window.removeEventListener("keydown", onKey)
      document.removeEventListener("pointerdown", onPointer)
    }
  }, [open])

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex h-11 max-w-[6.5rem] min-[480px]:max-w-[12rem] items-center gap-1 rounded-full border border-line bg-canvas px-2 text-sm text-ink"
      >
        <span
          aria-hidden="true"
          className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-surface text-xs font-medium"
        >
          {initialFromEmail(email)}
        </span>
        <CaretDown size={12} weight="bold" aria-hidden="true" className="text-muted" />
        <span className="sr-only">Conta: {email}</span>
      </button>
      {open ? (
        <UserMenuPanel id={menuId} className="absolute right-0 z-50 mt-1 w-52 rounded-[10px] border border-line bg-surface p-1 shadow-lg">
          <p translate="no" className="truncate px-3 py-2 text-xs text-muted">
            {email}
          </p>
          <button
            type="button"
            className="flex w-full min-h-10 items-center gap-2 rounded-[8px] px-3 text-sm text-ink hover:bg-canvas"
            onClick={() => {
              const next = document.documentElement.classList.contains("dark") ? "light" : "dark"
              applyTheme(next)
            }}
          >
            <Moon size={16} weight="bold" aria-hidden="true" className="when-light" />
            <Sun size={16} weight="bold" aria-hidden="true" className="when-dark" />
            <span className="when-light">Tema escuro</span>
            <span className="when-dark">Tema claro</span>
          </button>
          <form action={signOut}>
            <button
              type="submit"
              className="flex w-full min-h-10 items-center gap-2 rounded-[8px] px-3 text-sm text-ink hover:bg-canvas"
            >
              <SignOut size={16} weight="bold" aria-hidden="true" />
              Sair
            </button>
          </form>
        </UserMenuPanel>
      ) : null}
    </div>
  )
}

function UserMenuPanel({ id, className, children }: { id: string; className: string; children: ReactNode }) {
  return (
    <div id={id} role="menu" className={className}>
      {children}
    </div>
  )
}