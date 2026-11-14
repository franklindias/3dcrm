"use client"

import { useLayoutEffect } from "react"

function applyTheme(theme: "light" | "dark") {
  document.documentElement.classList.toggle("dark", theme === "dark")
  document.documentElement.dataset.theme = theme
}

function themeFromBrowser(): "light" | "dark" {
  const stored = localStorage.getItem("theme")
  if (stored === "light" || stored === "dark") return stored
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
}

export function ThemeSync() {
  useLayoutEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)")
    applyTheme(themeFromBrowser())
    const onChange = () => {
      const stored = localStorage.getItem("theme")
      if (stored === "light" || stored === "dark") return
      applyTheme(media.matches ? "dark" : "light")
    }
    media.addEventListener("change", onChange)
    return () => media.removeEventListener("change", onChange)
  }, [])

  return null
}
