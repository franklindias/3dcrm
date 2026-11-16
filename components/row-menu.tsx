"use client"

import { DotsThreeVertical } from "@phosphor-icons/react"
import Link from "next/link"
import { useActionState, useEffect, useId, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { useHoldDrawerLock } from "@/components/drawer-lock"
import { trapTab } from "@/components/focus-trap"

export type RowMenuState = { error: string } | null

export type RowMenuConfirm = {
  title: string
  description: string
  confirmLabel: string
  pendingLabel: string
  action: (state: RowMenuState, formData: FormData) => Promise<RowMenuState>
  fields: readonly { name: string; value: string }[]
}

export type RowMenuItem = {
  label: string
  destructive?: boolean
  href?: string
  confirm?: RowMenuConfirm
}

export function RowMenu({ label, items }: { label: string; items: readonly RowMenuItem[] }) {
  const menuId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [confirming, setConfirming] = useState<RowMenuConfirm | null>(null)

  useEffect(() => {
    if (!open) return
    menuRef.current?.querySelector<HTMLElement>("[role='menuitem']")?.focus()

    function onPointer(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault()
        event.stopPropagation()
        setOpen(false)
        buttonRef.current?.focus()
        return
      }
      const menu = menuRef.current
      if (!menu) return
      const entries = [...menu.querySelectorAll<HTMLElement>("[role='menuitem']")]
      if (entries.length === 0) return
      const index = entries.findIndex((entry) => entry === document.activeElement)
      if (event.key === "ArrowDown") {
        event.preventDefault()
        entries[(index + 1) % entries.length]?.focus()
      } else if (event.key === "ArrowUp") {
        event.preventDefault()
        entries[(index - 1 + entries.length) % entries.length]?.focus()
      } else if (event.key === "Home") {
        event.preventDefault()
        entries[0]?.focus()
      } else if (event.key === "End") {
        event.preventDefault()
        entries[entries.length - 1]?.focus()
      } else if (event.key === "Tab") {
        setOpen(false)
      }
    }

    document.addEventListener("pointerdown", onPointer)
    window.addEventListener("keydown", onKey, true)
    return () => {
      document.removeEventListener("pointerdown", onPointer)
      window.removeEventListener("keydown", onKey, true)
    }
  }, [open])

  if (items.length === 0) return null

  let passedOrdinary = false

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        className="inline-flex h-11 w-11 items-center justify-center text-ink"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={(event) => {
          if (!open && event.key === "ArrowDown") {
            event.preventDefault()
            setOpen(true)
          }
        }}
      >
        <DotsThreeVertical size={16} weight="bold" aria-hidden="true" />
      </button>
      {open ? (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label={label}
          className="absolute end-0 z-20 mt-1 min-w-48 rounded-[6px] border border-line bg-surface py-1"
        >
          {items.map((item) => {
            const separator = Boolean(item.destructive && passedOrdinary)
            if (!item.destructive) passedOrdinary = true
            const className = [
              "flex h-11 w-full items-center px-3 text-left text-[13px]",
              item.destructive ? "text-failure" : "text-ink",
            ].join(" ")
            return (
              <div key={item.label}>
                {separator ? <div role="separator" className="my-1 border-t border-line" /> : null}
                {item.href ? (
                  <Link
                    href={item.href}
                    role="menuitem"
                    className={className}
                    onClick={() => setOpen(false)}
                  >
                    {item.label}
                  </Link>
                ) : (
                  <button
                    type="button"
                    role="menuitem"
                    className={className}
                    onClick={() => {
                      setOpen(false)
                      if (item.confirm) setConfirming(item.confirm)
                    }}
                  >
                    {item.label}
                  </button>
                )}
              </div>
            )
          })}
        </div>
      ) : null}
      {confirming ? (
        <ConfirmDialog
          confirm={confirming}
          onClose={() => {
            setConfirming(null)
            buttonRef.current?.focus()
          }}
        />
      ) : null}
    </div>
  )
}

export function ConfirmDialog({ confirm, onClose }: { confirm: RowMenuConfirm; onClose: () => void }) {
  const titleId = useId()
  const descriptionId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const [state, action, pending] = useActionState(confirm.action, null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  useHoldDrawerLock()

  useEffect(() => {
    panelRef.current?.querySelector<HTMLElement>("[data-cancel]")?.focus()

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault()
        event.stopPropagation()
        onCloseRef.current()
        return
      }
      const panel = panelRef.current
      if (panel) trapTab(event, panel)
    }

    window.addEventListener("keydown", onKey, true)
    return () => window.removeEventListener("keydown", onKey, true)
  }, [])

  useEffect(() => {
    if (state?.error) panelRef.current?.querySelector<HTMLElement>("[role='alert']")?.focus()
  }, [state])

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        tabIndex={-1}
        aria-label="Fechar confirmação"
        className="absolute inset-0 cursor-default bg-[#111111]/40"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        className="relative z-10 w-full max-w-sm rounded-[8px] border border-line bg-surface p-4"
      >
        <h2 id={titleId} className="text-xl font-medium text-ink">
          {confirm.title}
        </h2>
        <p id={descriptionId} className="mt-2 text-sm leading-relaxed text-muted">
          {confirm.description}
        </p>
        {state?.error ? (
          <p
            tabIndex={-1}
            role="alert"
            className="mt-4 rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure"
          >
            {state.error}
          </p>
        ) : null}
        <form action={action} className="mt-4 flex flex-wrap justify-end gap-2">
          {confirm.fields.map((field) => (
            <input key={field.name} type="hidden" name={field.name} value={field.value} />
          ))}
          <button
            type="button"
            data-cancel=""
            className="inline-flex h-11 items-center rounded-[6px] border border-line px-4 text-sm text-ink"
            onClick={onClose}
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="inline-flex h-11 items-center rounded-[6px] border border-line px-4 text-sm text-failure disabled:opacity-60"
            disabled={pending}
            aria-busy={pending}
          >
            {pending ? confirm.pendingLabel : confirm.confirmLabel}
          </button>
        </form>
      </div>
    </div>,
    document.body,
  )
}
