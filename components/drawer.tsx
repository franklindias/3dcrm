"use client"

import { X } from "@phosphor-icons/react"
import Link from "next/link"
import { createContext, use, useEffect, useId, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { useHoldDrawerLock } from "@/components/drawer-lock"
import { trapTab } from "@/components/focus-trap"

const DrawerFooterContext = createContext<HTMLElement | null>(null)

export function useDrawerFooterElement() {
  return use(DrawerFooterContext)
}

export function Drawer({
  title,
  closeHref,
  wide = false,
  footer = null,
  children,
}: {
  title: string
  closeHref: string
  wide?: boolean
  footer?: React.ReactNode
  children: React.ReactNode
}) {
  const router = useRouter()
  const titleId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const [footerElement, setFooterElement] = useState<HTMLDivElement | null>(null)
  const closeHrefRef = useRef(closeHref)
  const routerRef = useRef(router)
  closeHrefRef.current = closeHref
  routerRef.current = router
  useHoldDrawerLock()

  useEffect(() => {
    const panel = panelRef.current
    const previous = document.activeElement
    const main = document.getElementById("conteudo")
    const previousOverflow = main?.style.overflow ?? ""
    if (main) main.style.overflow = "hidden"
    panel
      ?.querySelector<HTMLElement>("input:not([type='hidden']), select, textarea")
      ?.focus()

    function close() {
      routerRef.current.replace(closeHrefRef.current, { scroll: false })
    }

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault()
        event.stopPropagation()
        close()
        return
      }
      if (panel) trapTab(event, panel)
    }

    window.addEventListener("keydown", onKey, true)
    return () => {
      window.removeEventListener("keydown", onKey, true)
      if (main) main.style.overflow = previousOverflow
      requestAnimationFrame(() => {
        if (previous instanceof HTMLElement) previous.focus()
      })
    }
  }, [])

  return (
    <div className="fixed inset-0 z-50">
      <button
        type="button"
        tabIndex={-1}
        aria-label="Fechar sem salvar"
        className="absolute inset-0 cursor-default bg-[#111111]/40"
        onClick={() => router.replace(closeHref, { scroll: false })}
      />
      <DrawerFooterContext value={footerElement}>
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`absolute inset-0 z-10 flex flex-col bg-surface min-[720px]:inset-y-0 min-[720px]:left-auto min-[720px]:border-l min-[720px]:border-line ${wide ? "min-[720px]:w-[min(720px,100vw)]" : "min-[720px]:w-[400px]"}`}
      >
        <div className="flex h-[52px] shrink-0 items-center justify-between gap-3 border-b border-line px-4">
          <h2 id={titleId} className="text-xl font-medium text-ink">
            {title}
          </h2>
          <Link
            href={closeHref}
            replace
            scroll={false}
            aria-label="Fechar"
            className="inline-flex h-11 w-11 items-center justify-center text-ink"
          >
            <X size={16} weight="bold" aria-hidden="true" />
          </Link>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">{children}</div>
        <div
          ref={setFooterElement}
          className="flex shrink-0 flex-wrap items-center justify-end gap-3 border-t border-line bg-surface px-4 py-3 empty:hidden"
        >
          {footer}
        </div>
      </div>
      </DrawerFooterContext>
    </div>
  )
}
