import Link from "next/link"
import type { PanelInsight, PanelInsightTone } from "@/app/(loja)/painel/read"

const dotTone: Record<PanelInsightTone, string> = {
  failure: "bg-[#9f2f2d] dark:bg-[#f28b82]",
  attention: "bg-[#956400] dark:bg-[#f0c05a]",
  success: "bg-primary",
  neutral: "bg-muted",
}

const badgeTone: Record<PanelInsightTone, string> = {
  failure: "bg-failure-bg text-failure",
  attention: "bg-attention-bg text-attention",
  success: "bg-[#EDF3EC] text-[#346538]",
  neutral: "bg-canvas text-muted",
}

export function InsightsStrip({ insights }: { insights: readonly PanelInsight[] }) {
  if (insights.length === 0) return null

  const gridCols =
    insights.length === 1
      ? "grid-cols-1"
      : insights.length === 2
        ? "grid-cols-1 min-[720px]:grid-cols-2"
        : insights.length === 3
          ? "grid-cols-1 min-[720px]:grid-cols-3"
          : "grid-cols-1 min-[720px]:grid-cols-2 min-[1280px]:grid-cols-4"

  return (
    <section aria-label="Leituras do período">
      <div className={["grid gap-3", gridCols].join(" ")}>
        {insights.map((insight) => (
          <Link
            key={insight.id}
            href={insight.href}
            className="group flex flex-col justify-between rounded-[12px] border border-line bg-surface px-4 py-3.5 transition-colors hover:border-ink/30"
          >
            <div>
              <div className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className={["inline-block h-2 w-2 shrink-0 rounded-full", dotTone[insight.tone]].join(" ")}
                />
                <span
                  className={[
                    "rounded-full px-2 py-0.5 text-[11px] font-medium",
                    badgeTone[insight.tone],
                  ].join(" ")}
                >
                  {insight.category}
                </span>
              </div>
              <p className="mt-2 text-sm font-medium leading-snug text-ink group-hover:underline group-hover:decoration-line group-hover:underline-offset-4">
                {insight.headline}
              </p>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">{insight.detail}</p>
          </Link>
        ))}
      </div>
    </section>
  )
}
