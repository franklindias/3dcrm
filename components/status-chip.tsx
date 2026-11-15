import type { ReactNode } from "react"

const tones = {
  neutral: "bg-canvas text-ink",
  success: "bg-[#d8f3dc] text-[#1b4332] dark:bg-[#2d4a32] dark:text-[#d8f3dc]",
  waiting: "bg-[#fff3cd] text-[#856404] dark:bg-[#4a3f1a] dark:text-[#fff3cd]",
  printing: "bg-[#cfe2ff] text-[#084298] dark:bg-[#1a365d] dark:text-[#cfe2ff]",
  ready: "bg-[#d8f3dc] text-[#1b4332] dark:bg-[#2d4a32] dark:text-[#d8f3dc]",
  attention: "bg-attention-bg text-attention",
  draft: "bg-canvas text-muted",
  canceled: "bg-canvas text-muted line-through",
} as const

export type StatusChipTone = keyof typeof tones

export function StatusChip({ tone, children }: { tone: StatusChipTone; children: ReactNode }) {
  return (
    <span
      className={[
        "inline-flex max-w-full items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
        tones[tone],
      ].join(" ")}
    >
      {children}
    </span>
  )
}