import type { ReactNode } from "react"
import { Navigate } from "react-router"
import { Composer } from "@/app/(loja)/redes/composer"
import { ConnectButton } from "@/app/(loja)/redes/connect-button"
import { parseRedes, redesHref, type RedesParams } from "@/app/(loja)/redes/query"
import { ReuseButton } from "@/app/(loja)/redes/reuse-button"
import { MetricTrendChart, type MetricTrendPoint } from "@/components/charts/metric-trend-chart"
import { Card } from "@/components/card"
import { PageHeader } from "@/components/page-header"
import { SegmentedControl } from "@/components/segmented-control"
import { formatCents } from "@/lib/money"
import { onlyStrings, usePageBody, useRouteSearch } from "@/lib/page"
import { sections } from "@/lib/sections"
import { createClient } from "@/lib/supabase/server"
import {
  metricView,
  type ConnectionKind,
  type MetricFact,
  type MetricView,
} from "@/supabase/functions/_shared/domain"

const section = sections.find((item) => item.href === "/redes") ?? sections[8]

const connections = [
  { kind: "instagram", label: "Instagram", button: "Conectar Instagram" },
  { kind: "tiktok", label: "TikTok", button: "Conectar TikTok" },
  { kind: "metaads", label: "Meta Ads", button: "Conectar Meta Ads" },
  { kind: "tiktokads", label: "TikTok Ads", button: "Conectar TikTok Ads" },
] as const

const factOrder = { followers: 0, post: 1, ads: 2 } as const

const avisos: Record<string, { tone: "ok" | "erro"; text: string }> = {
  conectado: { tone: "ok", text: "Conta conectada." },
  reaproveitado: { tone: "ok", text: "As contas já conectadas na Zernio passaram a valer aqui." },
  publicado: { tone: "ok", text: "Publicação enviada." },
  agendado: { tone: "ok", text: "Publicação agendada." },
  parcial: { tone: "erro", text: "A publicação saiu só em parte. Confira as contas conectadas." },
  "conexao-falhou": { tone: "erro", text: "A conexão não foi concluída. Tente de novo." },
}

const statusLabel: Record<string, string> = {
  scheduled: "Agendada",
  published: "Publicada",
  partial: "Publicada em parte",
  failed: "Recusada",
}

type AccountRow = { kind: string; display_name: string }
type SnapshotRow = {
  kind: "post" | "followers" | "ads"
  account_kind: ConnectionKind
  external_id: string
  label: string
  reach: number | string | null
  engagement: number | string | null
  followers: number | string | null
  spend_centavos: number | string | null
  results: number | string | null
  measured_at: string
}
type PostRow = {
  id: number
  body: string
  networks: string[]
  status: string
  scheduled_for: string | null
  created_at: string
}

export default function RedesPage() {
  const searchParams = useRouteSearch()
  const params = onlyStrings(searchParams) as RedesParams
  const body = usePageBody(() => renderPage(searchParams), [searchParams])
  if (params.aba && params.aba !== "publicar" && params.aba !== "contas" && params.aba !== "metricas") {
    return <Navigate replace to={redesHref({ tab: "publicar" })} />
  }
  return body
}

async function renderPage(raw: ReturnType<typeof useRouteSearch>) {
  const params = onlyStrings(raw) as RedesParams
  const state = parseRedes(params)
  const aviso = state.notice ? avisos[state.notice] : undefined
  const supabase = await createClient()
  const [accountsResult, postsResult, snapshotsResult] = await Promise.all([
    supabase.from("social_accounts").select("kind, display_name").order("kind"),
    supabase
      .from("social_posts")
      .select("id, body, networks, status, scheduled_for, created_at")
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("metric_snapshots")
      .select(
        "kind, account_kind, external_id, label, reach, engagement, followers, spend_centavos, results, measured_at",
      )
      .order("measured_at", { ascending: true }),
  ])

  if (accountsResult.error || postsResult.error || snapshotsResult.error) {
    return (
      <article className="enter">
        <PageHeader title={section.label} />
        <Card>
          <p role="alert" className="text-sm text-failure">
            Não foi possível ler as redes. Recarregue a página.
          </p>
        </Card>
      </article>
    )
  }

  const accounts = (accountsResult.data ?? []) as AccountRow[]
  const posts = (postsResult.data ?? []) as PostRow[]
  const snapshots = (snapshotsResult.data ?? []) as SnapshotRow[]
  const byKind = new Map(accounts.map((account) => [account.kind, account.display_name]))
  const factsByKind = new Map<ConnectionKind, MetricFact[]>()
  for (const row of snapshots) {
    if (!isSnapshotKind(row.kind) || !isConnectionKind(row.account_kind)) continue
    const facts = factsByKind.get(row.account_kind) ?? []
    facts.push({
      id: row.external_id,
      kind: row.kind,
      label: row.label,
      reach: numberOrNull(row.reach),
      engagement: numberOrNull(row.engagement),
      followers: numberOrNull(row.followers),
      spendCents: numberOrNull(row.spend_centavos),
      results: numberOrNull(row.results),
    })
    factsByKind.set(row.account_kind, facts)
  }

  const segmentOptions = [
    { id: "publicar", label: "Publicar", href: redesHref({ tab: "publicar" }) },
    { id: "contas", label: "Contas", href: redesHref({ tab: "contas" }) },
    { id: "metricas", label: "Métricas", href: redesHref({ tab: "metricas" }) },
  ]

  return (
    <article className="enter">
      <PageHeader
        title={section.label}
        filters={<SegmentedControl ariaLabel="Redes sociais" activeId={state.tab} options={segmentOptions} />}
      />
      {aviso ? (
        <p
          role={aviso.tone === "erro" ? "alert" : "status"}
          className={
            aviso.tone === "erro"
              ? "mb-4 rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure"
              : "mb-4 rounded-[6px] bg-[#EDF3EC] px-3 py-2 text-sm text-[#346538]"
          }
        >
          {aviso.text}
        </p>
      ) : null}

      {state.tab === "publicar" ? (
        <div className="flex flex-col gap-4">
          <Card ariaLabelledby="redes-composer">
            <h2 id="redes-composer" className="text-base font-medium text-ink">
              Publicar
            </h2>
            <p className="mt-1 text-sm text-muted">
              Conecte as contas e publique no Instagram, no TikTok ou nos dois.
            </p>
            <div className="mt-4">
              <Composer
                instagramConnected={byKind.has("instagram")}
                tiktokConnected={byKind.has("tiktok")}
              />
            </div>
          </Card>
          <Card ariaLabelledby="redes-publicacoes">
            <h2 id="redes-publicacoes" className="text-base font-medium text-ink">
              Publicações
            </h2>
            {posts.length === 0 ? (
              <p className="mt-4 text-sm leading-relaxed text-muted">
                Nenhuma publicação ainda. Escreva a primeira para o Instagram ou o TikTok.
              </p>
            ) : (
              <ul className="mt-4">
                {posts.map((post) => (
                  <li key={post.id} className="border-t border-line py-4 first:border-t-0 first:pt-0">
                    <p className="text-sm text-ink">{post.body}</p>
                    <p className="mt-1 text-sm text-muted">
                      {networkNames(post.networks)} · {statusLabel[post.status] ?? "Enviada"} ·{" "}
                      {formatWhen(post.scheduled_for ?? post.created_at)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      ) : null}

      {state.tab === "contas" ? (
        <Card ariaLabelledby="redes-contas">
          <h2 id="redes-contas" className="text-base font-medium text-ink">
            Contas
          </h2>
          {byKind.size < connections.length ? (
            <div className="mt-3">
              <ReuseButton />
            </div>
          ) : null}
          <ul className="mt-2">
            {connections.map((connection) => {
              const displayName = byKind.get(connection.kind)
              const facts = (factsByKind.get(connection.kind) ?? []).slice().sort(
                (left, right) => factOrder[left.kind] - factOrder[right.kind],
              )
              const view = metricView(connection.kind, Boolean(displayName), facts)
              return (
                <li key={connection.kind} className="border-t border-line py-4 first:border-t-0 first:pt-0">
                  <div className="flex flex-col gap-3 min-[720px]:flex-row min-[720px]:items-start min-[720px]:justify-between">
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-medium text-ink">{connection.label}</h3>
                      {displayName ? <p className="mt-1 text-sm text-muted">{displayName}</p> : null}
                      <Measurement view={view} showCharts={false} facts={facts} />
                    </div>
                    {displayName ? null : (
                      <ConnectButton kind={connection.kind} label={connection.button} />
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        </Card>
      ) : null}

      {state.tab === "metricas" ? (
        <MetricsGrid>
          {connections.map((connection) => {
            const displayName = byKind.get(connection.kind)
            const facts = (factsByKind.get(connection.kind) ?? []).slice().sort(
              (left, right) => factOrder[left.kind] - factOrder[right.kind],
            )
            const view = metricView(connection.kind, Boolean(displayName), facts)
            return (
              <Card key={connection.kind} ariaLabelledby={`metricas-${connection.kind}`}>
                <h2 id={`metricas-${connection.kind}`} className="text-base font-medium text-ink">
                  {connection.label}
                </h2>
                {displayName ? <p className="mt-1 text-sm text-muted">{displayName}</p> : null}
                <Measurement view={view} showCharts facts={facts} />
              </Card>
            )
          })}
        </MetricsGrid>
      ) : null}
    </article>
  )
}

function MetricsGrid({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-4">{children}</div>
}

function Measurement({
  view,
  showCharts,
  facts,
}: {
  view: MetricView
  showCharts: boolean
  facts: MetricFact[]
}) {
  if (view.state !== "measured") {
    return <p className="mt-3 text-sm text-ink">{view.text}</p>
  }

  const reachPoints = trendFromPosts(facts, "reach")
  const spendPoints = trendFromAds(facts)

  return (
    <div className="mt-3">
      {view.facts.map((fact) => {
        const lines = linesFor(fact)
        return (
          <div key={fact.id} className="mt-3 first:mt-0">
            {fact.kind === "followers" ? null : <p className="text-sm text-ink">{fact.label}</p>}
            <dl>
              {lines.map((line) => (
                <div key={line.label} className="flex items-baseline justify-between gap-4">
                  <dt className="text-sm text-muted">{line.label}</dt>
                  <dd className="font-mono text-sm tabular-nums text-ink">{line.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        )
      })}
      {showCharts && reachPoints.length >= 2 ? (
        <div className="mt-4">
          <p className="text-sm text-muted">Alcance por publicação</p>
          <MetricTrendChart points={reachPoints} valueLabel="Alcance" />
        </div>
      ) : null}
      {showCharts && spendPoints.length >= 2 ? (
        <div className="mt-4">
          <p className="text-sm text-muted">Gasto por anúncio</p>
          <MetricTrendChart points={spendPoints} valueLabel="Gasto" />
        </div>
      ) : null}
    </div>
  )
}

function trendFromPosts(facts: MetricFact[], field: "reach" | "engagement"): MetricTrendPoint[] {
  return facts.flatMap((fact) => {
    if (fact.kind !== "post") return []
    const value = field === "reach" ? fact.reach : fact.engagement
    if (value == null) return []
    const label = fact.label.length > 14 ? `${fact.label.slice(0, 14)}…` : fact.label
    return [{ label, value }]
  })
}

function trendFromAds(facts: MetricFact[]): MetricTrendPoint[] {
  return facts.flatMap((fact) => {
    if (fact.kind !== "ads" || fact.spendCents == null) return []
    const label = fact.label.length > 14 ? `${fact.label.slice(0, 14)}…` : fact.label
    return [{ label, value: fact.spendCents / 100 }]
  })
}

function linesFor(fact: MetricFact): { label: string; value: string }[] {
  if (fact.kind === "followers" && fact.followers != null) {
    return [{ label: "Seguidores", value: formatCount(fact.followers) }]
  }
  if (fact.kind === "post") {
    return [
      fact.reach == null ? null : { label: "Alcance", value: formatCount(fact.reach) },
      fact.engagement == null ? null : { label: "Engajamento", value: formatCount(fact.engagement) },
    ].filter((line): line is { label: string; value: string } => line != null)
  }
  return [
    fact.spendCents == null ? null : { label: "Gasto", value: formatCents(fact.spendCents) },
    fact.results == null ? null : { label: "Resultado", value: formatCount(fact.results) },
  ].filter((line): line is { label: string; value: string } => line != null)
}

function formatCount(value: number): string {
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 3 }).format(value)
}

function numberOrNull(value: number | string | null): number | null {
  if (value == null || value === "") return null
  const parsed = typeof value === "number" ? value : Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function isConnectionKind(value: string): value is ConnectionKind {
  return value === "instagram" || value === "tiktok" || value === "metaads" || value === "tiktokads"
}

function isSnapshotKind(value: string): value is MetricFact["kind"] {
  return value === "post" || value === "followers" || value === "ads"
}

function networkNames(networks: string[]): string {
  const names = [
    networks.includes("instagram") ? "Instagram" : null,
    networks.includes("tiktok") ? "TikTok" : null,
  ].filter((name): name is string => Boolean(name))
  if (names.length === 2) return "Instagram e TikTok"
  return names[0] ?? "Rede"
}

function formatWhen(value: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo",
  }).format(new Date(value))
}