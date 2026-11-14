import type { Metadata } from "next"
import { Composer } from "@/app/(loja)/redes/composer"
import { ConnectButton } from "@/app/(loja)/redes/connect-button"
import { createClient } from "@/lib/supabase/server"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Redes",
}

const connections = [
  {
    kind: "instagram",
    label: "Instagram",
    button: "Conectar Instagram",
    missing: "Sem medição. Falta conectar o Instagram.",
  },
  {
    kind: "tiktok",
    label: "TikTok",
    button: "Conectar TikTok",
    missing: "Sem medição. Falta conectar o TikTok.",
  },
  {
    kind: "metaads",
    label: "Meta Ads",
    button: "Conectar Meta Ads",
    missing: "Sem medição. Falta conectar a Meta Ads.",
  },
  {
    kind: "tiktokads",
    label: "TikTok Ads",
    button: "Conectar TikTok Ads",
    missing: "Sem medição. Falta conectar o TikTok Ads.",
  },
] as const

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
  const [accountsResult, postsResult] = await Promise.all([
    supabase.from("social_accounts").select("kind, display_name").order("kind"),
    supabase
      .from("social_posts")
      .select("id, body, networks, status, scheduled_for, created_at")
      .order("created_at", { ascending: false })
      .limit(20),
  ])

  if (accountsResult.error || postsResult.error) {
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
  const byKind = new Map(accounts.map((account) => [account.kind, account.display_name]))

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
            return (
              <li key={connection.kind} className="border-b border-line py-4">
                <div className="flex flex-col gap-3 min-[720px]:flex-row min-[720px]:items-center min-[720px]:justify-between">
                  <div>
                    <h3 className="text-sm text-ink">{connection.label}</h3>
                    {displayName ? (
                      <p className="mt-1 text-sm text-muted">{displayName}</p>
                    ) : (
                      <p className="mt-1 text-sm text-ink">{connection.missing}</p>
                    )}
                    {displayName ? <p className="mt-1 text-sm text-ink">Ainda sem medição.</p> : null}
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
