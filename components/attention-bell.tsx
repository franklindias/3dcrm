"use client"

import { Bell } from "@phosphor-icons/react"
import Link from "next/link"
import { useEffect, useId, useRef, useState } from "react"
import { readAttentionItems, type AttentionItem } from "@/lib/attention-read"

export function AttentionBell() {
  const menuId = useId()
  const [items, setItems] = useState<AttentionItem[]>([])
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let live = true
    readAttentionItems()
      .then((next) => {
        if (live) setItems(next)
      })
      .catch(() => {
        if (live) setItems([])
      })
    return () => {
      live = false
    }
  }, [])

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

  const hasItems = items.length > 0

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={hasItems ? "Avisos pendentes" : "Sem avisos"}
        onClick={() => setOpen((value) => !value)}
        className="relative inline-flex h-11 w-11 items-center justify-center text-ink"
      >
        <Bell size={18} weight="bold" aria-hidden="true" />
        {hasItems ? (
          <span
            aria-hidden="true"
            className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-attention"
          />
        ) : null}
      </button>
      {open ? (
        <div
          id={menuId}
          className="absolute right-0 z-50 mt-1 w-80 max-w-[calc(100vw-2rem)] rounded-[10px] border border-line bg-surface p-2 shadow-lg"
        >
          <p className="px-2 py-1 text-sm font-medium text-ink">Atenção</p>
          {items.length === 0 ? (
            <p className="px-2 py-2 text-sm text-muted">Nada pendente agora.</p>
          ) : (
            <ul className="max-h-72 overflow-y-auto">
              {items.map((item) => (
                <li key={item.key}>
                  <Link
                    href={item.href}
                    className="block rounded-[8px] px-2 py-2 text-sm text-ink hover:bg-canvas"
                    onClick={() => setOpen(false)}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {items.length > 0 ? (
            <Link
              href="/painel"
              className="mt-1 block rounded-[8px] px-2 py-2 text-center text-sm font-medium text-ink hover:bg-canvas"
              onClick={() => setOpen(false)}
            >
              Ver na visão geral
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}