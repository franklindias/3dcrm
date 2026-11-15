import type { ReactNode } from "react"

export function Card({
  children,
  className = "",
  ariaLabelledby,
}: {
  children: ReactNode
  className?: string
  ariaLabelledby?: string
}) {
  return (
    <section
      aria-labelledby={ariaLabelledby}
      className={["ui-card", className].filter(Boolean).join(" ")}
    >
      {children}
    </section>
  )
}