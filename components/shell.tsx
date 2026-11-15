"use client"

import { useEffect, useRef, useState } from "react"
import { DrawerLockProvider, useDrawerLocked } from "@/components/drawer-lock"
import { Header } from "@/components/header"
import { Sidebar } from "@/components/sidebar"
import { SpaNavBind } from "@/components/spa-nav-bind"

export function Shell({ email, children }: { email: string; children: React.ReactNode }) {
  return (
    <DrawerLockProvider>
      <SpaNavBind />
      <ShellFrame email={email}>{children}</ShellFrame>
    </DrawerLockProvider>
  )
}

function ShellFrame({ email, children }: { email: string; children: React.ReactNode }) {
  const locked = useDrawerLocked()
  const [open, setOpen] = useState(false)
  const [narrow, setNarrow] = useState(false)
  const wasOpen = useRef(false)

  useEffect(() => {
    const media = window.matchMedia("(max-width: 719px)")
    const onChange = () => {
      setNarrow(media.matches)
      if (!media.matches) setOpen(false)
    }
    onChange()
    media.addEventListener("change", onChange)
    return () => media.removeEventListener("change", onChange)
  }, [])

  useEffect(() => {
    if (!open) return
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open])

  useEffect(() => {
    if (open) {
      document.querySelector<HTMLElement>("#secoes a")?.focus()
    } else if (wasOpen.current) {
      document.querySelector<HTMLElement>("[aria-controls='secoes']")?.focus()
    }
    wasOpen.current = open
  }, [open])

  return (
    <div className="flex h-dvh overflow-hidden bg-canvas">
      <a href="#conteudo" className="skip-link" inert={locked ? true : undefined}>
        Ir para o conteúdo
      </a>
      {open ? (
        <button
          type="button"
          aria-label="Fechar seções"
          inert={locked ? true : undefined}
          className="fixed inset-x-0 bottom-0 top-[52px] z-20 bg-[#111111]/40 min-[720px]:hidden"
          onClick={() => setOpen(false)}
        />
      ) : null}
      <Sidebar open={open} locked={locked} onNavigate={() => setOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col bg-surface">
        <Header
          email={email}
          locked={locked}
          menuOpen={open}
          onToggleMenu={() => setOpen((current) => !current)}
        />
        <main
          id="conteudo"
          tabIndex={-1}
          inert={open && narrow ? true : undefined}
          className="flex min-h-0 flex-1 flex-col overflow-y-auto p-4 min-[720px]:p-8"
        >
          {children}
        </main>
      </div>
    </div>
  )
}
