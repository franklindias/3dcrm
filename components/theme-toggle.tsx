"use client"

import { Moon, Sun } from "@phosphor-icons/react"

function applyTheme(theme: "light" | "dark") {
  document.documentElement.classList.toggle("dark", theme === "dark")
  document.documentElement.dataset.theme = theme
  localStorage.setItem("theme", theme)
}

export function ThemeToggle() {
  function toggle() {
    const next = document.documentElement.classList.contains("dark") ? "light" : "dark"
    applyTheme(next)
  }

  return (
    <button
      type="button"
      onClick={toggle}
      className="inline-flex h-11 w-11 shrink-0 items-center justify-center text-ink"
    >
      <Moon size={16} weight="bold" aria-hidden="true" className="when-light" />
      <Sun size={16} weight="bold" aria-hidden="true" className="when-dark" />
      <span className="when-light sr-only">Usar tema escuro</span>
      <span className="when-dark sr-only">Usar tema claro</span>
    </button>
  )
}
