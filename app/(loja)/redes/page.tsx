import type { Metadata } from "next"
import { Composer } from "@/app/(loja)/redes/composer"
import { ConnectButton } from "@/app/(loja)/redes/connect-button"
import { formatCents } from "@/lib/money"
import { createClient } from "@/lib/supabase/server"
import {
  metricView,
  type ConnectionKind,
  type MetricFact,
  type MetricView,
} from "@/supabase/functions/_shared/domain"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Redes",
}

const connections = [
  { kind: "instagram", label: "Instagram", button: "Conectar Instagram" },
  { kind: "tiktok", label: "TikTok", button: "Conectar TikTok" },
  { kind: "metaads", label: "Meta Ads", button: "Conectar Meta Ads" },
  { kind: "tiktokads", label: "TikTok Ads", button: "Conectar TikTok Ads" },
] as const

const factOrder = { followers: 0, post: 1, ads: 2 } as const

const avisos: Record<string, { tone: "ok" | "erro"; text: string }> = {
  conectado: { tone: "ok", text: "Conta conectada." },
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
}
type PostRow = {
  id: number
  body: string
  networks: string[]
  status: string
  scheduled_for: string | null
  created_at: string
}

export default async function RedesPage({
  searchParams,
}: {
  searchParams: Promise<{ aviso?: string }>
}) {
  const params = await searchParams
  const aviso = params.aviso ? avisos[params.aviso] : undefined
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
      .select("kind, account_kind, external_id, label, reach, engagement, followers, spend_centavos, results")
      .order("measured_at", { ascending: false }),
  ])

  if (accountsResult.error || postsResult.error || snapshotsResult.error) {
    return (
      <article className="enter max-w-[720px]">
        <h1 className="font-serif text-[2rem] leading-[1.1] tracking-[-0.03em] text-ink">Redes</h1>
        <p role="alert" className="mt-4 rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure">
          Não foi possível ler as redes. Recarregue a página.
        </p>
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

  return (
    <article className="enter max-w-[720px]">
      <h1 className="font-serif text-[2rem] leading-[1.1] tracking-[-0.03em] text-balance text-ink">
        Redes
      </h1>
      <p className="mt-4 text-base leading-relaxed text-muted">
        Conecte as contas e publique no Instagram, no TikTok ou nos dois.
      </p>
      {aviso ? (
        <p
          role={aviso.tone === "erro" ? "alert" : "status"}
          className={
            aviso.tone === "erro"
              ? "mt-4 rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure"
              : "mt-4 rounded-[6px] bg-[#EDF3EC] px-3 py-2 text-sm text-[#346538]"
          }
        >
          {aviso.text}
        </p>
      ) : null}

      <section className="mt-8" aria-labelledby="contas">
        <h2 id="contas" className="text-sm text-muted">
          Contas
        </h2>
        <ul className="mt-2">
          {connections.map((connection) => {
            const displayName = byKind.get(connection.kind)
            const facts = (factsByKind.get(connection.kind) ?? []).slice().sort(
              (left, right) => factOrder[left.kind] - factOrder[right.kind],
            )
            const view = metricView(connection.kind, Boolean(displayName), facts)
            return (
              <li key={connection.kind} className="border-b border-line py-4">
                <div className="flex flex-col gap-3 min-[720px]:flex-row min-[720px]:items-start min-[720px]:justify-between">
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm text-ink">{connection.label}</h3>
                    {displayName ? <p className="mt-1 text-sm text-muted">{displayName}</p> : null}
                    <Measurement view={view} />
                  </div>
                  {displayName ? null : (
                    <ConnectButton kind={connection.kind} label={connection.button} />
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      </section>

      <section className="mt-8" aria-labelledby="publicar">
        <h2 id="publicar" className="text-sm text-muted">
          Publicar
        </h2>
        <Composer
          instagramConnected={byKind.has("instagram")}
          tiktokConnected={byKind.has("tiktok")}
        />
      </section>

      <section className="mt-8" aria-labelledby="publicacoes">
        <h2 id="publicacoes" className="text-sm text-muted">
          Publicações
        </h2>
        {posts.length === 0 ? (
          <p className="mt-4 text-base leading-relaxed text-muted">
            Nenhuma publicação ainda. Escreva a primeira para o Instagram ou o TikTok.
          </p>
        ) : (
          <ul className="mt-2">
            {posts.map((post) => (
              <li key={post.id} className="border-b border-line py-4">
                <p className="text-sm text-ink">{post.body}</p>
                <p className="mt-1 text-sm text-muted">
                  {networkNames(post.networks)} · {statusLabel[post.status] ?? "Enviada"} ·{" "}
                  {formatWhen(post.scheduled_for ?? post.created_at)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </article>
  )
}

function Measurement({ view }: { view: MetricView }) {
  if (view.state !== "measured") {
    return <p className="mt-1 text-sm text-ink">{view.text}</p>
  }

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
    </div>
  )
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
