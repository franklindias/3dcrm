"use client"

import { createContext, use, useState, type ReactNode } from "react"
import { createPortal } from "react-dom"

const DockContext = createContext<HTMLElement | null>(null)

export function OrderDock({
  active,
  children,
}: {
  active: boolean
  children: ReactNode
}) {
  const [slot, setSlot] = useState<HTMLDivElement | null>(null)
  return (
    <DockContext value={slot}>
      {children}
      {active ? (
        <div
          role="region"
          aria-label="Ações do pedido"
          className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface min-[720px]:left-[232px]"
        >
          <div
            ref={setSlot}
            className="flex flex-wrap items-center justify-end gap-3 px-4 py-3 min-[720px]:px-8"
          />
        </div>
      ) : null}
    </DockContext>
  )
}

export function DockItem({
  children,
  order = 0,
  align,
}: {
  children: ReactNode
  order?: number
  align?: "start"
}) {
  const slot = use(DockContext)
  if (!slot) return null
  return createPortal(
    <div style={{ order }} className={align === "start" ? "me-auto max-w-xl" : "flex flex-wrap items-center gap-3"}>
      {children}
    </div>,
    slot,
  )
}
